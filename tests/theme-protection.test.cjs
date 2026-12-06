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
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      esModuleInterop: true,
    },
  }).outputText, filename);
  return mod.exports;
}

const state = load("lib/protection/state.ts");
const coordinator = load("lib/protection/coordinator.ts", {
  "@/lib/protection/state": state,
});
const { ThemeProtectionAdapter } = load("lib/protection/themeAdapter.ts");

function fixture(global = false) {
  const store = coordinator.createProtectionCoordinator();
  const domains = [
    "draft-theme",
    "publication",
    "raw-json",
    ...(global ? ["logo-upload", "logo-association"] : []),
  ];
  const adapter = new ThemeProtectionAdapter(store, "theme:test", domains);
  adapter.activate();
  const theme = { colors: { accent: "#000" }, values: ["initial"] };
  adapter.initializeDraft(theme);
  adapter.initializePublication({ draft: theme, published: theme });
  adapter.initializeRawInputs({ values: JSON.stringify(theme.values, null, 2) });
  if (global) adapter.initializeLogoAssociation("draft-logo", "published-logo");
  return { adapter, store, theme };
}

function getState(store, domain) {
  return store.getSnapshot().domains.find((item) => item.domainKey === domain).state;
}

test("raw JSON remains dirty when invalid or unapplied and is independent from draft saves", () => {
  const { adapter, store, theme } = fixture();
  const edited = { ...theme, colors: { accent: "#fff" } };
  adapter.updateDraft(edited);
  adapter.updateRaw("values", "[", "Unexpected end of JSON input");

  assert.equal(getState(store, "draft-theme").dirty, true);
  assert.equal(getState(store, "raw-json").dirty, true);

  adapter.beginDraft();
  adapter.confirmDraft(edited, edited);
  assert.equal(getState(store, "draft-theme").status, "saved");
  assert.equal(getState(store, "raw-json").status, "dirty");
});

test("confirmed Restore Defaults resets raw JSON protection state", () => {
  const { adapter, store, theme } = fixture();
  adapter.updateRaw("values", "[invalid", "Unexpected end of JSON input");
  assert.equal(getState(store, "raw-json").status, "dirty");

  adapter.beginDraft();
  adapter.confirmDraft(theme, theme);
  adapter.confirmRawReset(theme);
  assert.equal(getState(store, "raw-json").dirty, false);
  assert.equal(getState(store, "raw-json").status, "clean");
});

test("valid unapplied and formatting-only JSON edits remain independently dirty", () => {
  const { adapter, store } = fixture();
  adapter.updateRaw("values", '[ "initial" ]', "");
  assert.equal(getState(store, "raw-json").dirty, true);

  adapter.applyRaw("values", '[ "initial" ]');
  assert.equal(getState(store, "raw-json").dirty, false);
  assert.equal(getState(store, "raw-json").status, "clean");
});

test("draft confirmation preserves edits made during an in-flight save", () => {
  const { adapter, store, theme } = fixture();
  const submitted = { ...theme, colors: { accent: "#111" } };
  const latest = { ...theme, colors: { accent: "#222" } };
  adapter.updateDraft(submitted);
  adapter.beginDraft();
  adapter.updateDraft(latest);
  adapter.confirmDraft(submitted, latest);

  assert.equal(getState(store, "draft-theme").status, "dirty");
  assert.equal(getState(store, "draft-theme").hasConfirmedWrite, true);
});

test("a partial global publish leaves all affected domains unconfirmed", () => {
  const { adapter, store } = fixture(true);
  adapter.beginPublish();
  adapter.markPartialPublish();

  for (const domain of ["draft-theme", "publication", "logo-association"]) {
    assert.equal(getState(store, domain).status, "unconfirmed");
    assert.equal(adapter.canStart(domain), false);
  }
});

test("logo upload confirmation does not imply logo association", () => {
  const { adapter, store } = fixture(true);
  adapter.beginLogoUpload();
  adapter.confirmLogoUpload("new-asset");
  adapter.updateLogoAssociation("new-asset", "published-logo");

  assert.equal(getState(store, "logo-upload").status, "saved");
  assert.equal(getState(store, "logo-association").status, "dirty");

  adapter.beginLogoAssociation();
  adapter.confirmLogoAssociation("new-asset", "published-logo");
  assert.equal(getState(store, "logo-association").status, "saved");
});

test("native number validity participates in dirty state under Exception 001", () => {
  const { adapter, store, theme } = fixture();
  adapter.updateNumberValidity("radius", true);
  assert.equal(getState(store, "draft-theme").dirty, true);

  adapter.beginDraft();
  adapter.confirmDraft(theme, theme);
  assert.equal(getState(store, "draft-theme").status, "dirty");
  assert.equal(getState(store, "draft-theme").hasConfirmedWrite, true);

  adapter.updateNumberValidity("radius", false);
  assert.equal(getState(store, "draft-theme").status, "saved");
  assert.equal(getState(store, "draft-theme").dirty, false);
});
