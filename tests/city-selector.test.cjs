const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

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
  assert.match(source, /role === "CEO" \? "\/admin\/CEO"/);
  assert.match(source, /role === "PLATFORM_ADMIN" \? "\/admin\/dashboard"/);
  assert.match(source, /role === "EDITOR"/);
});

test("city switching requests confirmation before saving or navigating", async () => {
  const filename = path.join(root, "components/admin/CityContextSelector.tsx");
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  let select;
  const events = [];
  let allowed = false;
  const context = { current: { kind: "city", city: { id: "city-1" } }, cities: [{ id: "city-1" }, { id: "city-2" }] };
  const states = [context, null, false];
  let stateIndex = 0;
  const mocks = {
    react: { ...React, useState: () => [states[stateIndex++], () => {}], useEffect: () => {} },
    "next/navigation": { useRouter: () => ({
      push: (href) => events.push(`navigate:${href}`), refresh: () => events.push("refresh"),
    }) },
    "@/app/admin/city-context/actions": { setActiveCityPreference: async (target) => {
      events.push(`save:${target.id}`);
      return { ok: true, result: { outcome: "RESOLVED", city: { id: target.id } } };
    } },
    "@/components/ui/select": {
      Select: ({ children, onValueChange }) => { select = onValueChange; return children; },
      SelectContent: ({ children }) => children,
      SelectItem: ({ children }) => children,
      SelectTrigger: ({ children }) => children,
      SelectValue: () => null,
    },
  };
  mod.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
  }).outputText, filename);
  renderToStaticMarkup(React.createElement(mod.exports.CityContextSelector, {
    role: "CITY_ADMIN", onBeforeNavigate: () => { events.push("confirm"); return allowed; },
  }));
  await select("city-2");
  assert.deepEqual(events, ["confirm"]);
  allowed = true;
  await select("city-2");
  assert.deepEqual(events, ["confirm", "confirm", "save:city-2", "navigate:/admin/city/city-2/pages", "refresh"]);
});

test("City Context API surfaces resolution failures instead of reporting unassigned", async () => {
  const filename = path.join(root, "app/api/admin/city-context/route.ts");
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  let outcome;
  const mocks = {
    "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    "@supabase/supabase-js": { createClient: () => ({ from: () => ({
      select() { return this; }, order() { return Promise.resolve({ data: [], error: null }); },
    }) }) },
    "@/lib/admin/context": { getAdminContextOrNull: async () => ({ role: "CEO", auth_uid: "user", city_ids: [] }) },
    "@/lib/supabase/env": {},
    "@/lib/admin/cityCookie": { resolveAdministrativeCityContext: async () => ({ outcome }) },
  };
  mod.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText, filename);
  for (const [result, status] of [["LOOKUP_FAILED", 500], ["NOT_FOUND", 404], ["FORBIDDEN", 403]]) {
    outcome = result;
    assert.equal((await mod.exports.GET(new Request("http://localhost/api/admin/city-context"))).status, status);
  }
});

test("City Context API is role-aware and service-role lookup is read-only", () => {
  const source = fs.readFileSync(path.join(root, "app/api/admin/city-context/route.ts"), "utf8");
  assert.match(source, /getAdminContextOrNull/);
  assert.match(source, /globalAllowed/);
  assert.doesNotMatch(source, /\.insert\(|\.update\(|\.delete\(|\.rpc\(/);
});
