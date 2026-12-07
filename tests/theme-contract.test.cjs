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

const catalog = load("src/lib/lovable-theme.ts");
const validation = load("lib/themes/validateTheme.ts", {
  "@/src/lib/lovable-theme": catalog,
});
const themeLoader = load("lib/themes/loadTheme.ts", {
  "@/src/lib/lovable-theme": catalog,
});

test("catalog defaults validate as a complete flat Lovable DTO", () => {
  const theme = catalog.createDefaultLovableTheme();

  assert.equal(validation.validateTheme(theme), null);
  assert.equal(Object.hasOwn(theme, "colors"), false);
  assert.equal(Object.hasOwn(theme, "radius"), false);
  assert.ok(catalog.COLOR_TOKENS.every(({ key }) => typeof theme[key] === "string"));
});

test("default themes are fresh objects including nested typography", () => {
  const first = catalog.createDefaultLovableTheme();
  first.typography.body.size = "1px";

  const second = catalog.createDefaultLovableTheme();
  assert.equal(second.typography.body.size, "16px");
});

test("validator rejects legacy and unknown root or nested keys", () => {
  const nestedColors = catalog.createDefaultLovableTheme();
  nestedColors.colors = { primary: "oklch(82% .13 85)" };
  assert.match(validation.validateTheme(nestedColors), /unsupported key "colors"/);

  const unknownStyle = catalog.createDefaultLovableTheme();
  unknownStyle.typography.body.legacy = "value";
  assert.match(validation.validateTheme(unknownStyle), /typography\.body.*unsupported key/);

  const unknownMotion = catalog.createDefaultLovableTheme();
  unknownMotion.motion.platform_override = "250ms";
  assert.match(validation.validateTheme(unknownMotion), /motion.*unsupported key/);
});

test("validator enforces canonical percentage OKLCH and numeric bounds", () => {
  const decimal = catalog.createDefaultLovableTheme();
  decimal.background = "oklch(0.13 0.02 240)";
  assert.match(validation.validateTheme(decimal), /percentage-lightness OKLCH/);

  const outOfRange = catalog.createDefaultLovableTheme();
  outOfRange.background = "oklch(101% .02 240)";
  assert.match(validation.validateTheme(outOfRange), /lightness must be between/);

  const unsafeAlpha = catalog.createDefaultLovableTheme();
  unsafeAlpha.border = "oklch(100% 0 0 / 1.1)";
  assert.match(validation.validateTheme(unsafeAlpha), /alpha is outside/);
});

test("validator enforces the editable base-radius bound", () => {
  const theme = catalog.createDefaultLovableTheme();
  theme.radius_base = "9px";
  assert.match(validation.validateTheme(theme), /must not exceed 8px/);
});

test("admin theme loader merges catalog defaults before global and city values", () => {
  const theme = themeLoader.loadMergedTheme(
    { primary: "oklch(70% .1 80)" },
    { background: "oklch(10% .01 250)" },
  );

  assert.equal(theme.primary, "oklch(70% .1 80)");
  assert.equal(theme.background, "oklch(10% .01 250)");
  assert.equal(theme.card, catalog.defaultLovableTheme.card);
  assert.equal(validation.validateTheme(theme), null);
});
