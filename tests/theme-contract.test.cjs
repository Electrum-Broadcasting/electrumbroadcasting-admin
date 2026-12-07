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

test("catalog defaults validate as the stored completion DTO", () => {
  const theme = catalog.createDefaultLovableTheme();

  assert.equal(validation.validateTheme(theme), null);
  assert.equal(Object.hasOwn(theme, "colors"), false);
  assert.equal(Object.hasOwn(theme, "radius"), false);
  assert.deepEqual(Object.keys(theme.typography).sort(), [
    "body_family_id",
    "display_family_id",
    "serif_family_id",
  ]);
  assert.equal(Object.hasOwn(theme, "card"), false);
  assert.equal(Object.hasOwn(theme, "primary_foreground"), false);
});

test("default themes are fresh objects including nested DTO objects", () => {
  const first = catalog.createDefaultLovableTheme();
  first.typography.display_family_id = "cinzel";
  first.assets.city_logo_asset_url = "https://cdn.electrumatlas.world/cities/a/logo.svg";

  const second = catalog.createDefaultLovableTheme();
  assert.equal(second.typography.display_family_id, "syne");
  assert.equal(second.assets.city_logo_asset_url, null);
});

test("validator rejects legacy and unknown root or nested keys", () => {
  const nestedColors = catalog.createDefaultLovableTheme();
  nestedColors.colors = { primary: "oklch(82% .13 85)" };
  assert.match(validation.validateTheme(nestedColors), /unsupported key "colors"/);

  const unknownStyle = catalog.createDefaultLovableTheme();
  unknownStyle.typography.legacy = "value";
  assert.match(validation.validateTheme(unknownStyle), /typography.*unsupported key/);

  const unknownMotion = catalog.createDefaultLovableTheme();
  unknownMotion.motion.platform_override = "250ms";
  assert.match(validation.validateTheme(unknownMotion), /motion.*unsupported key/);
});

test("validator enforces canonical decimal OKLCH and numeric bounds", () => {
  const decimal = catalog.createDefaultLovableTheme();
  decimal.background = "oklch(0.13 0.02 240)";
  assert.equal(validation.validateTheme(decimal), null);

  const percent = catalog.createDefaultLovableTheme();
  percent.background = "oklch(13% .02 240)";
  assert.match(validation.validateTheme(percent), /canonical decimal OKLCH/);

  const outOfRange = catalog.createDefaultLovableTheme();
  outOfRange.background = "oklch(1.01 0.02 240)";
  assert.match(validation.validateTheme(outOfRange), /lightness must be between/);

  const unsafeAlpha = catalog.createDefaultLovableTheme();
  unsafeAlpha.background = "oklch(0.13 0.02 240 / 1.1)";
  assert.match(validation.validateTheme(unsafeAlpha), /alpha must be between 0 and 1/);
});

test("validator enforces the editable base-radius bound", () => {
  const theme = catalog.createDefaultLovableTheme();
  theme.radius_base = "9px";
  assert.match(validation.validateTheme(theme), /must not exceed 8px/);
});

test("admin theme loader merges catalog defaults before global and city values", () => {
  const theme = themeLoader.loadMergedTheme(
    { primary: "oklch(0.7 0.1 80)" },
    { background: "oklch(0.1 0.01 250)" },
  );

  assert.equal(theme.primary, "oklch(0.7 0.1 80)");
  assert.equal(theme.background, "oklch(0.1 0.01 250)");
  assert.equal(Object.hasOwn(theme, "card"), false);
  assert.equal(validation.validateTheme(theme), null);
});

test("validator enforces family registry IDs, motion limits, assets, and unknown fields", () => {
  const unapprovedFamily = catalog.createDefaultLovableTheme();
  unapprovedFamily.typography.display_family_id = "not-approved";
  assert.match(validation.validateTheme(unapprovedFamily), /approved font registry ID/);

  const invalidMotion = catalog.createDefaultLovableTheme();
  invalidMotion.motion.auto_rotate_speed_dps = 7;
  assert.match(validation.validateTheme(invalidMotion), /between 0 and 6/);

  const unsafeAsset = catalog.createDefaultLovableTheme();
  unsafeAsset.assets.city_logo_asset_url = "http://example.test/logo.svg";
  assert.match(validation.validateTheme(unsafeAsset), /must use HTTPS/);

  const unknownAsset = catalog.createDefaultLovableTheme();
  unknownAsset.assets.other_url = null;
  assert.match(validation.validateTheme(unknownAsset), /assets.*unsupported key/);
});

test("runtime resolver derives colors, the completion radius hierarchy, styles, and motion", () => {
  const stored = catalog.createDefaultLovableTheme();
  const runtime = catalog.resolveTheme(stored);

  assert.equal(Object.hasOwn(stored, "card"), false);
  assert.equal(runtime.colors.card, "oklch(0.17 0.02 240)");
  assert.equal(runtime.colors.card_foreground, stored.foreground);
  assert.equal(runtime.colors.ring, stored.primary);
  assert.ok(catalog.contrastRatio(runtime.colors.destructive_foreground, stored.destructive) >= 4.5);
  assert.equal(runtime.radius_sm, "max(0px, calc(var(--radius) - 2px))");
  assert.equal(runtime.radius_md, "var(--radius)");
  assert.equal(runtime.radius_lg, "calc(var(--radius) + 2px)");
  assert.equal(runtime.radius_xl, "min(8px, calc(var(--radius) + 4px))");
  assert.equal(runtime.radius_round, "9999px");
  assert.equal(runtime.motion.effective_auto_rotate_speed, 3);
  assert.equal(runtime.motion.transition_duration_camera, 500);
  assert.equal(catalog.resolveTheme(stored, true).motion.effective_auto_rotate_speed, 0);
  assert.equal(catalog.resolveTheme(stored, true).motion.transition_duration_camera, 0);
  assert.equal(runtime.typography.home_hero_h1.weight, 800);
  assert.equal(runtime.typography.explore_tagline.font_style, "italic");
});

test("gamut normalization preserves L and H while reducing out-of-gamut chroma", () => {
  const theme = catalog.createDefaultLovableTheme();
  theme.primary = "oklch(0.6 0.4 30)";
  const normalized = catalog.normalizeThemeForIngestion(theme);

  assert.ok(normalized);
  assert.deepEqual(normalized.adjustedColorKeys, ["primary"]);
  const before = catalog.parseOklch(theme.primary);
  const after = catalog.parseOklch(normalized.theme.primary);
  assert.equal(after.l, before.l);
  assert.equal(after.h, before.h);
  assert.ok(after.c < before.c);
});

test("contrast rules hard-block below 3:1 and enforce publish thresholds", () => {
  const defaultTheme = catalog.createDefaultLovableTheme();
  assert.equal(validation.validateThemeForPublish(defaultTheme), null);
  assert.ok(catalog.getThemeContrastFindings(defaultTheme).every((finding) => finding.ratio >= finding.minimum));

  const unreadable = catalog.createDefaultLovableTheme();
  unreadable.foreground = unreadable.background;
  assert.match(validation.validateTheme(unreadable), /below 3:1/);
  assert.match(validation.validateThemeForPublish(unreadable), /below 3:1/);

  const weakCoreText = catalog.createDefaultLovableTheme();
  weakCoreText.foreground = "oklch(0.55 0 0)";
  assert.equal(validation.validateTheme(weakCoreText), null);
  assert.match(validation.validateThemeForPublish(weakCoreText), /publish minimum 4.5:1/);
});
