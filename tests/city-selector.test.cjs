const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");

test("one reusable City Context selector is integrated into existing shells", () => {
  const selector = path.join(root, "components/admin/CityContextSelector.tsx");
  assert.ok(fs.existsSync(selector));
  assert.match(fs.readFileSync(path.join(root, "components/admin/AdminShell.tsx"), "utf8"), /CityContextSelector/);
  assert.match(fs.readFileSync(path.join(root, "components/admin/CivicShell.tsx"), "utf8"), /CityContextSelector/);
  assert.match(fs.readFileSync(path.join(root, "app/editor/layout.tsx"), "utf8"), /CityContextSelector role="EDITOR"/);
  assert.doesNotMatch(fs.readFileSync(path.join(root, "app/contributor/layout.tsx"), "utf8"), /CityContextSelector/);
});

test("selector uses existing server action and preserves role navigation", () => {
  const source = fs.readFileSync(path.join(root, "components/admin/CityContextSelector.tsx"), "utf8");
  assert.match(source, /setActiveCityPreference/);
  assert.match(source, /role === "CEO" \? "\/admin\/CEO" : "\/admin\/dashboard"/);
  assert.match(source, /role === "EDITOR"/);
});

test("City Context API is role-aware and service-role lookup is read-only", () => {
  const source = fs.readFileSync(path.join(root, "app/api/admin/city-context/route.ts"), "utf8");
  assert.match(source, /getAdminContextOrNull/);
  assert.match(source, /globalAllowed/);
  assert.doesNotMatch(source, /\.insert\(|\.update\(|\.delete\(|\.rpc\(/);
});
