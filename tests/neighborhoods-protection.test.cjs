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
const { NeighborhoodsProtectionAdapter } = load("lib/protection/neighborhoodsAdapter.ts");
const policy = load("lib/protection/policy.ts");
const client = load("lib/admin/civicObjectClient.ts");

function fixture() {
  const coordinator = createProtectionCoordinator();
  const adapter = new NeighborhoodsProtectionAdapter(coordinator, "neighborhoods:city:edit:record");
  adapter.activate();
  const baseline = { name: "Original", slug: "original", description: "" };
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

test("Neighborhood metadata tracks each field, reverting and unregistering", () => {
  const { coordinator, adapter, baseline } = fixture();
  for (const field of ["name", "slug", "description"]) {
    adapter.update({ ...baseline, [field]: "changed" });
    assert.equal(domain(coordinator, "metadata").dirty, true);
    adapter.update(baseline);
    assert.equal(domain(coordinator, "metadata").status, "clean");
  }
  adapter.deactivate();
  assert.equal(coordinator.getSnapshot().domains.length, 0);
});

test("Neighborhood adapter follows the real shared create hook on success and failures", async () => {
  for (const outcome of ["success", "failure", "unknown"]) {
    const { coordinator, adapter, baseline } = fixture();
    const draft = { ...baseline, name: "Changed" };
    adapter.update(draft);
    const react = fakeReact();
    const navigations = [];
    const hook = load("hooks/useCivicObjectMutation.ts", {
      react,
      "next/navigation": { useRouter: () => ({ push: () => { throw new Error("unexpected direct navigation"); } }) },
      "@/lib/admin/civicObjectClient": {
        ...client,
        civicRequest: async () => {
          if (outcome !== "success") throw new client.CivicRequestError("rejected", outcome === "unknown");
          return { result: { neighborhoodId: "id", auditId: "audit" } };
        },
      },
    });
    react.begin();
    const create = hook.useCivicCreate("neighborhood", "city", "neighborhoods");
    await create.create(draft, undefined, undefined, {
      onStart: () => adapter.begin("metadata"),
      onConfirmed: () => adapter.confirmMetadata(draft),
      onFailure: (unknown) => adapter.fail("metadata", unknown),
      navigate: (target) => navigations.push(target),
    });
    assert.equal(domain(coordinator, "metadata").status, outcome === "success" ? "saved" : outcome === "failure" ? "failed" : "unconfirmed");
    assert.equal(domain(coordinator, "metadata").dirty, outcome !== "success");
    assert.deepEqual(navigations, outcome === "success" ? ["/city/neighborhoods"] : []);
    adapter.deactivate();
  }
});

test("shared edit hook confirms lifecycle separately and preserves dirty metadata", async (t) => {
  const { coordinator, adapter, baseline } = fixture();
  adapter.update({ ...baseline, description: "draft" });
  const react = fakeReact();
  const actions = { status: "pending", isPublished: false, canEdit: true, canApprove: true, canHide: true, canRestore: true };
  const hook = load("hooks/useCivicObjectMutation.ts", {
    react,
    "next/navigation": { useRouter: () => ({ push() {} }) },
    "@/lib/admin/civicObjectClient": {
      ...client,
      civicRequest: async (_url, init) => init
        ? { result: { neighborhoodId: "id", auditId: "audit" } }
        : { actions },
    },
  });
  const originalConfirm = global.confirm;
  global.confirm = () => true;
  t.after(() => { global.confirm = originalConfirm; });
  react.begin();
  hook.useCivicEdit("neighborhood", "id", "city", "neighborhoods");
  await new Promise((resolve) => setImmediate(resolve));
  react.begin();
  const edit = hook.useCivicEdit("neighborhood", "id", "city", "neighborhoods");
  for (const action of ["approve", "hide", "restore"]) {
    await edit.transition(action, {
      onStart: () => adapter.begin("lifecycle"),
      onConfirmed: () => adapter.confirmLifecycle(),
      onFailure: (unknown) => adapter.fail("lifecycle", unknown),
    });
    assert.equal(domain(coordinator, "lifecycle").status, "saved");
    assert.equal(domain(coordinator, "metadata").dirty, true);
  }
  const updated = { ...baseline, description: "draft" };
  await edit.save(updated, undefined, {
    onStart: () => adapter.begin("metadata"),
    onConfirmed: () => adapter.confirmMetadata(updated),
    onFailure: (unknown) => adapter.fail("metadata", unknown),
    navigate: () => {},
  });
  assert.equal(domain(coordinator, "metadata").status, "saved");
  assert.equal(domain(coordinator, "metadata").dirty, false);
  adapter.deactivate();
});

test("shared edit hook keeps metadata dirty on definite and unconfirmed failures", async () => {
  for (const unknown of [false, true]) {
    const { coordinator, adapter, baseline } = fixture();
    const draft = { ...baseline, description: "unsaved" };
    adapter.update(draft);
    const react = fakeReact();
    const hook = load("hooks/useCivicObjectMutation.ts", {
      react,
      "next/navigation": { useRouter: () => ({ push() { throw new Error("unexpected redirect"); } }) },
      "@/lib/admin/civicObjectClient": {
        ...client,
        civicRequest: async (_url, init) => {
          if (init) throw new client.CivicRequestError("rejected", unknown);
          return { actions: { status: "pending", isPublished: false, canEdit: true, canApprove: false, canHide: false, canRestore: false } };
        },
      },
    });
    react.begin();
    hook.useCivicEdit("neighborhood", "id", "city", "neighborhoods");
    await new Promise((resolve) => setImmediate(resolve));
    react.begin();
    const edit = hook.useCivicEdit("neighborhood", "id", "city", "neighborhoods");
    await edit.save(draft, undefined, {
      onStart: () => adapter.begin("metadata"),
      onConfirmed: () => adapter.confirmMetadata(draft),
      onFailure: (unconfirmed) => adapter.fail("metadata", unconfirmed),
      navigate: () => { throw new Error("unexpected redirect"); },
    });
    assert.equal(domain(coordinator, "metadata").status, unknown ? "unconfirmed" : "failed");
    assert.equal(domain(coordinator, "metadata").dirty, true);
    assert.equal(adapter.canStart(), !unknown);
    adapter.deactivate();
  }
});

test("Neighborhood navigation uses Stay/Leave and blocks while saving", (t) => {
  const { coordinator, adapter, baseline } = fixture();
  const originalWindow = global.window;
  let allow = false;
  let alerted = false;
  global.window = { confirm: () => allow, alert: () => { alerted = true; } };
  t.after(() => { global.window = originalWindow; });
  const components = load("components/admin/protection/NeighborhoodsProtection.tsx", {
    react: { useCallback: (callback) => callback },
    "@/components/admin/protection/ProtectionProvider": { useProtectionCoordinator: () => coordinator },
    "@/lib/protection/neighborhoodsAdapter": { NeighborhoodsProtectionAdapter },
    "@/lib/protection/policy": policy,
  });
  const navigate = components.useNeighborhoodNavigation();
  adapter.update({ ...baseline, slug: "changed" });
  assert.equal(navigate("cancel"), false);
  assert.equal(domain(coordinator, "metadata").dirty, true);
  adapter.begin("metadata");
  assert.equal(navigate("page-link"), false);
  assert.equal(alerted, true);
  adapter.fail("metadata", false);
  allow = true;
  assert.equal(navigate("page-link"), true);
  assert.equal(domain(coordinator, "metadata").status, "abandoned");
  adapter.deactivate();
});
