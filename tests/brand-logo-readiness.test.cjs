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
    compilerOptions: {
      module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    },
  }).outputText, filename);
  return mod.exports;
}

const state = load("lib/protection/state.ts");
const { createProtectionCoordinator } = load("lib/protection/coordinator.ts", {
  "@/lib/protection/state": state,
});
const themeAdapter = load("lib/protection/themeAdapter.ts");

function fakeReact() {
  const hooks = [];
  let cursor = 0;
  let effects = [];
  let dirty = true;
  const changed = (a, b) => !a || a.length !== b.length || b.some((value, i) => !Object.is(value, a[i]));
  function useMemo(factory, dependencies) {
    const index = cursor++;
    if (!hooks[index] || changed(hooks[index].dependencies, dependencies)) {
      hooks[index] = { dependencies, value: factory() };
    }
    return hooks[index].value;
  }
  return {
    begin() { cursor = 0; dirty = false; effects = []; },
    isDirty() { return dirty; },
    invalidate() { dirty = true; },
    flushEffects() { effects.forEach((effect) => effect()); },
    useState(initial) {
      const index = cursor++;
      if (!hooks[index]) hooks[index] = { value: typeof initial === "function" ? initial() : initial };
      return [hooks[index].value, (next) => {
        const value = typeof next === "function" ? next(hooks[index].value) : next;
        if (!Object.is(value, hooks[index].value)) {
          hooks[index].value = value;
          dirty = true;
        }
      }];
    },
    useEffect(effect, dependencies) {
      const index = cursor++;
      if (!hooks[index] || changed(hooks[index].dependencies, dependencies)) {
        hooks[index] = { dependencies };
        effects.push(effect);
      }
    },
    useMemo,
    useCallback: (callback, dependencies) => useMemo(() => callback, dependencies),
  };
}

function find(node, predicate) {
  if (!node || typeof node !== "object") return undefined;
  if (predicate(node)) return node;
  for (const child of [].concat(node.props?.children ?? [])) {
    const result = find(child, predicate);
    if (result) return result;
  }
}

test("logo controls become ready after baseline initialization and retain write safeguards", async (t) => {
  const previousFetch = global.fetch;
  t.after(() => { global.fetch = previousFetch; });
  global.fetch = async () => ({
    ok: true,
    json: async () => ({
      draft: { id: "draft", status: "draft", theme_json: {}, logo_asset_id: null },
      published: { id: "published", status: "published", theme_json: {}, logo_asset_id: null },
    }),
  });

  const react = fakeReact();
  const coordinator = createProtectionCoordinator();
  const adapter = new themeAdapter.ThemeProtectionAdapter(coordinator, "theme:global", [
    "draft-theme", "publication", "raw-json", "logo-upload", "logo-association",
  ]);
  adapter.activate();
  coordinator.subscribe(react.invalidate);
  const { default: BrandSettingsSection } = load("app/admin/platform/settings/sections/BrandSettingsSection.tsx", {
    react,
    sonner: { toast: { error() {}, success() {} } },
    "@/components/admin/CEO/CollapsibleSection": { CollapsibleSection: () => null },
    "@/components/admin/themes/ThemeEditor": { ThemeEditor: () => null },
    "@/components/admin/protection/ThemeProtection": {
      useThemeProtection: (_source, _global, enabled) => ({
        adapter, ready: enabled, saving: coordinator.getSnapshot().hasSaving,
      }),
    },
    "@/lib/protection/themeAdapter": themeAdapter,
    "@/components/ui/button": { Button: () => null },
    "@/components/ui/input": { Input: () => null },
    "@/components/ui/label": { Label: () => null },
  });

  let tree;
  async function settle() {
    for (let i = 0; i < 10; i++) {
      if (react.isDirty()) {
        react.begin();
        tree = BrandSettingsSection();
        react.flushEffects();
      }
      await new Promise((resolve) => setImmediate(resolve));
      if (!react.isDirty()) return;
    }
    assert.fail("Component did not settle");
  }
  const controls = () => ({
    upload: find(tree, (node) => node.props?.id === "global-brand-logo"),
    save: find(tree, (node) => node.props?.children === "Save logo draft"),
  });

  await settle();
  assert.equal(controls().upload.props.disabled, false);
  assert.equal(controls().save.props.disabled, false);

  adapter.beginLogoUpload();
  await settle();
  assert.equal(controls().upload.props.disabled, true);
  assert.equal(controls().save.props.disabled, true);

  adapter.failLogoUpload(true);
  await settle();
  assert.equal(controls().upload.props.disabled, true);

  adapter.beginLogoAssociation();
  adapter.failLogoAssociation(true);
  await settle();
  assert.equal(controls().upload.props.disabled, true);
  assert.equal(controls().save.props.disabled, true);
});
