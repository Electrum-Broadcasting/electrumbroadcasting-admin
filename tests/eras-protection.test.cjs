const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");
function load(file, mocks = {}) {
  const filename = path.join(root, file);
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  mod.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, filename);
  return mod.exports;
}

const state = load("lib/protection/state.ts");
const { createProtectionCoordinator } = load("lib/protection/coordinator.ts", { "@/lib/protection/state": state });
const { ErasProtectionAdapter } = load("lib/protection/erasAdapter.ts");
const policy = load("lib/protection/policy.ts");
const client = load("lib/admin/civicObjectClient.ts");

function fixture() {
  const coordinator = createProtectionCoordinator();
  const adapter = new ErasProtectionAdapter(coordinator, "eras:city:edit:record");
  adapter.activate();
  const baseline = {
    name: "Original", slug: "original", description: "",
    startYear: 1900, endYear: null, startYearBadInput: false, endYearBadInput: false,
  };
  adapter.initialize(baseline);
  return { coordinator, adapter, baseline };
}
function domain(coordinator, key) {
  return coordinator.getSnapshot().domains.find((entry) => entry.domainKey === key).state;
}
function fakeReact() {
  let cursor = 0;
  const states = [];
  const effects = [];
  return {
    begin() { cursor = 0; },
    useState(initial) {
      const index = cursor++;
      if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
      return [states[index], (value) => { states[index] = value; }];
    },
    useEffect(effect, dependencies) {
      const index = cursor++;
      if (!effects[index] || dependencies.some((value, i) => value !== effects[index][i])) {
        effects[index] = dependencies;
        effect();
      }
    },
  };
}

test("Era fields and browser badInput are dirty until restored to baseline", () => {
  const { coordinator, adapter, baseline } = fixture();
  for (const [field, value] of [
    ["name", "Changed"], ["slug", "changed"], ["description", "changed"],
    ["startYear", -1], ["endYear", 10000000000], ["endYearBadInput", true],
  ]) {
    adapter.update({ ...baseline, [field]: value });
    assert.equal(domain(coordinator, "metadata").dirty, true, field);
    adapter.update(baseline);
    assert.equal(domain(coordinator, "metadata").status, "clean", field);
  }
  adapter.deactivate();
  assert.equal(coordinator.getSnapshot().domains.length, 0);
});

test("Era success advances only the submitted baseline and does not erase invalid local input", () => {
  const { coordinator, adapter, baseline } = fixture();
  const draft = { ...baseline, endYear: null, endYearBadInput: true };
  adapter.update(draft);
  adapter.begin("metadata");
  adapter.confirmMetadata(draft);
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.update({ ...draft, endYearBadInput: false });
  assert.equal(domain(coordinator, "metadata").status, "saved");
  adapter.deactivate();
});

test("Era shared create hook preserves failed and unconfirmed edits and confirms successful saves", async () => {
  for (const outcome of ["success", "failure", "unknown"]) {
    const { coordinator, adapter, baseline } = fixture();
    const draft = { ...baseline, startYear: 2020, endYear: 1900 };
    adapter.update(draft);
    const react = fakeReact();
    const destinations = [];
    const hook = load("hooks/useCivicObjectMutation.ts", {
      react,
      "next/navigation": { useRouter: () => ({ push: () => { throw new Error("unexpected redirect"); } }) },
      "@/lib/admin/civicObjectClient": {
        ...client,
        civicRequest: async () => {
          if (outcome !== "success") throw new client.CivicRequestError("rejected", outcome === "unknown");
          return { result: { eraId: "id", auditId: "audit" } };
        },
      },
    });
    react.begin();
    const create = hook.useCivicCreate("era", "city", "eras");
    await create.create({ name: draft.name, start_year: draft.startYear, end_year: draft.endYear }, undefined, undefined, {
      onStart: () => adapter.begin("metadata"),
      onConfirmed: () => adapter.confirmMetadata(draft),
      onFailure: (unknown) => adapter.fail("metadata", unknown),
      navigate: (target) => destinations.push(target),
    });
    assert.equal(domain(coordinator, "metadata").status, outcome === "success" ? "saved" : outcome === "failure" ? "failed" : "unconfirmed");
    assert.equal(domain(coordinator, "metadata").dirty, outcome !== "success");
    assert.deepEqual(destinations, outcome === "success" ? ["/city/eras"] : []);
    assert.equal(adapter.canStart(), outcome !== "unknown");
    adapter.deactivate();
  }
});

test("Era shared edit hook preserves metadata through lifecycle actions and save outcomes", async (t) => {
  const originalConfirm = global.confirm;
  global.confirm = () => true;
  t.after(() => { global.confirm = originalConfirm; });
  for (const outcome of ["success", "failure", "unknown"]) {
    const { coordinator, adapter, baseline } = fixture();
    const draft = { ...baseline, startYear: 2020, endYear: 1900 };
    adapter.update(draft);
    const react = fakeReact();
    const destinations = [];
    const actions = { status: "pending", isPublished: false, canEdit: true, canApprove: true, canHide: true, canRestore: true };
    const hook = load("hooks/useCivicObjectMutation.ts", {
      react,
      "next/navigation": { useRouter: () => ({ push: () => { throw new Error("unexpected redirect"); } }) },
      "@/lib/admin/civicObjectClient": {
        ...client,
        civicRequest: async (_url, init) => {
          if (!init) return { actions };
          if (init.method === "PATCH" && outcome !== "success") {
            throw new client.CivicRequestError("rejected", outcome === "unknown");
          }
          return { result: { eraId: "id", auditId: "audit" } };
        },
      },
    });
    react.begin();
    hook.useCivicEdit("era", "id", "city", "eras");
    await new Promise((resolve) => setImmediate(resolve));
    react.begin();
    const edit = hook.useCivicEdit("era", "id", "city", "eras");
    for (const action of ["approve", "hide", "restore"]) {
      await edit.transition(action, {
        onStart: () => adapter.begin("lifecycle"),
        onConfirmed: () => adapter.confirmLifecycle(),
        onFailure: (unknown) => adapter.fail("lifecycle", unknown),
      });
      assert.equal(domain(coordinator, "metadata").dirty, true, action);
    }
    await edit.save({ start_year: draft.startYear, end_year: draft.endYear }, undefined, {
      onStart: () => adapter.begin("metadata"),
      onConfirmed: () => adapter.confirmMetadata(draft),
      onFailure: (unknown) => adapter.fail("metadata", unknown),
      navigate: (target) => destinations.push(target),
    });
    assert.equal(domain(coordinator, "metadata").status, outcome === "success" ? "saved" : outcome === "failure" ? "failed" : "unconfirmed");
    assert.equal(domain(coordinator, "metadata").dirty, outcome !== "success");
    assert.deepEqual(destinations, outcome === "success" ? ["/city/eras"] : []);
    assert.equal(adapter.canStart(), outcome !== "unknown");
    adapter.deactivate();
  }
});

test("lifecycle confirmation leaves dirty Era metadata intact", () => {
  const { coordinator, adapter, baseline } = fixture();
  adapter.update({ ...baseline, startYear: -50 });
  for (const action of ["approve", "hide", "restore"]) {
    adapter.begin("lifecycle");
    adapter.confirmLifecycle();
    assert.equal(domain(coordinator, "metadata").dirty, true, action);
  }
  adapter.deactivate();
});

test("Era guard offers Stay and Leave and blocks during save", (t) => {
  const { coordinator, adapter, baseline } = fixture();
  const previous = global.window;
  let leave = false;
  let alerts = 0;
  global.window = { confirm: () => leave, alert: () => { alerts++; } };
  t.after(() => { global.window = previous; });
  const components = load("components/admin/protection/ErasProtection.tsx", {
    react: { useCallback: (callback) => callback },
    "@/components/admin/protection/ProtectionProvider": { useProtectionCoordinator: () => coordinator },
    "@/lib/protection/erasAdapter": { ErasProtectionAdapter },
    "@/lib/protection/policy": policy,
  });
  const navigate = components.useEraNavigation();
  adapter.update({ ...baseline, endYearBadInput: true });
  assert.equal(navigate("cancel"), false);
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.begin("metadata");
  assert.equal(navigate("page-link"), false);
  assert.equal(alerts, 1);
  adapter.fail("metadata", false);
  leave = true;
  assert.equal(navigate("page-link"), true);
  assert.equal(domain(coordinator, "metadata").status, "abandoned");
  adapter.deactivate();
});
