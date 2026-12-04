const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
function load(file, mocks = {}) {
  const filename = path.join(root, file);
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = loaded.require.bind(loaded);
  loaded.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  loaded._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, filename);
  return loaded.exports;
}

const state = load("lib/protection/state.ts");
const { createProtectionCoordinator } = load("lib/protection/coordinator.ts", {
  "@/lib/protection/state": state,
});
const adapterModule = load("lib/protection/momentsAdapter.ts");

function fixture() {
  const coordinator = createProtectionCoordinator();
  const adapter = new adapterModule.MomentsProtectionAdapter(coordinator, "moments:city:edit:id");
  adapter.activate();
  adapter.initialize("metadata", "metadata-0");
  adapter.initialize("typed", "typed-0");
  adapter.initialize("graph", "graph-0");
  return { coordinator, adapter };
}

function status(coordinator, domain) {
  return coordinator.getSnapshot().domains.find((item) => item.domainKey === domain).state;
}

test("Moment persistence domains track independently and preserve confirmed writes on later edits", () => {
  const { coordinator, adapter } = fixture();
  adapter.update("metadata", "metadata-1");
  assert.equal(status(coordinator, "metadata").dirty, true);
  assert.equal(status(coordinator, "typed").dirty, false);
  assert.equal(status(coordinator, "graph").dirty, false);

  adapter.begin("metadata");
  adapter.confirmDraft("metadata", "metadata-1");
  adapter.update("metadata", "metadata-2");
  assert.equal(status(coordinator, "metadata").status, "dirty");
  assert.equal(status(coordinator, "metadata").hasConfirmedWrite, true);
  adapter.update("typed", "typed-1");
  assert.equal(status(coordinator, "graph").dirty, false);
  adapter.deactivate();
});

test("typed retry context remains saver-owned and stable through repeated uncertainty", () => {
  const { coordinator, adapter } = fixture();
  const retryContext = { key: "saver-key", fingerprint: "exact-payload" };
  adapter.begin("typed");
  adapter.setRetryPending(retryContext.key, retryContext.fingerprint);
  for (let attempt = 0; attempt < 2; attempt++) {
    adapter.startTypedRetry();
    adapter.setRetryPending(retryContext.key, retryContext.fingerprint);
    assert.deepEqual(status(coordinator, "typed").retryContext, retryContext);
    assert.throws(() => adapter.setRetryPending(retryContext.key, "changed"), /identity changed/);
  }
  adapter.startTypedRetry();
  adapter.confirmDraft("typed", "typed-0");
  assert.equal(status(coordinator, "typed").retryContext, undefined);
  adapter.deactivate();
});

test("graph verification never unlocks a write without evidence the prior response settled", () => {
  const { coordinator, adapter } = fixture();
  adapter.update("graph", "desired");
  adapter.begin("graph");
  adapter.markGraphVerificationRequired(false);
  assert.equal(adapter.verifyGraph("desired"), "unresolved");
  assert.equal(status(coordinator, "graph").status, "unconfirmed");

  adapter.markGraphVerificationRequired(true);
  assert.equal(adapter.verifyGraph("observed"), "changed");
  assert.equal(status(coordinator, "graph").status, "dirty");
  assert.equal(adapter.canStart("graph"), true);

  adapter.update("graph", "new-desired");
  adapter.begin("graph");
  adapter.markGraphVerificationRequired(true);
  assert.equal(adapter.verifyGraph("new-desired"), "matched");
  assert.equal(status(coordinator, "graph").status, "saved");
  adapter.deactivate();
});

test("Moment graph reads paginate completely and reject incomplete response shapes", async () => {
  const rows = Array.from({ length: 1001 }, (_, index) => ({
    from_type: "moment", from_id: "moment-id", to_type: "story", to_id: `target-${index}`,
  }));
  const ranges = [];
  const supabase = {
    from() {
      let start = 0;
      let end = Infinity;
      const builder = {
        select() { return this; },
        eq() { return this; },
        range(from, to) { start = from; end = to; ranges.push([from, to]); return this; },
        then(resolve) { return Promise.resolve({ data: rows.slice(start, end + 1), error: null }).then(resolve); },
      };
      return builder;
    },
  };
  const result = await adapterModule.loadMomentGraphRelationships(supabase, "moment-id");
  assert.equal(result.length, 1001);
  assert.deepEqual(ranges, [[0, 999], [1000, 1999]]);
  await assert.rejects(adapterModule.loadMomentGraphRelationships({
    from() {
      return { select() { return this; }, eq() { return this; }, range() { return this; },
        then(resolve) { return Promise.resolve({ data: null, error: null }).then(resolve); } };
    },
  }, "moment-id"), /incomplete response/);
});

test("only recognizable database responses establish graph-operation settlement", () => {
  assert.equal(adapterModule.momentGraphErrorHasResponse({
    code: "23505", message: "duplicate key", details: "row exists", hint: "",
  }), true);
  assert.equal(adapterModule.momentGraphErrorHasResponse({
    code: "PGRST116", message: "not found", details: "", hint: "",
  }), true);
  assert.equal(adapterModule.momentGraphErrorHasResponse({ status: 409 }), true);
  assert.equal(adapterModule.momentGraphErrorHasResponse({ code: "EPIPE" }), false);
  assert.equal(adapterModule.momentGraphErrorHasResponse({ code: "ETIMEDOUT" }), false);
  assert.equal(adapterModule.momentGraphErrorHasResponse({ status: 700 }), false);
  assert.equal(adapterModule.momentGraphErrorHasResponse({ code: "ECONNRESET" }), false);
  assert.equal(adapterModule.momentGraphErrorHasResponse(new Error("network lost")), false);
});

