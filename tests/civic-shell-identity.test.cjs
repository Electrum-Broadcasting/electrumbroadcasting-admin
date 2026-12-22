const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const root = path.resolve(__dirname, "..");

function load(file, mocks = {}) {
  const filename = path.join(root, file);
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  mod.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  }).outputText, filename);
  return mod.exports;
}

function endpoint(result, options = {}) {
  const json = (body, init = {}) => ({ body, status: init.status ?? 200, headers: init.headers ?? {} });
  const errors = [];
  const originalError = console.error;
  console.error = (...args) => errors.push(args);
  const route = load("app/api/admin/shell-identity/route.ts", {
    "next/server": { NextResponse: { json } },
    "@/lib/admin/context": { resolveAdminContext: async () => {
      if (options.throws) throw new Error("boom");
      return result;
    } },
  });
  return { route, errors, restore: () => { console.error = originalError; } };
}

const admin = (role) => ({ ok: true, admin: { id: "a", email: "x@example.test", role, auth_uid: "u",
  user_id: "u", city_ids: ["c"], status: "active", primary_city_slug: "seattle" } });

test("identity endpoint returns only email and role with no-store for every admin role", async () => {
  for (const role of ["CEO", "PLATFORM_ADMIN", "CITY_ADMIN", "EDITOR"]) {
    const { route, restore } = endpoint(admin(role));
    try {
      const response = await route.GET();
      assert.equal(response.status, 200);
      assert.deepEqual(response.body, { email: "x@example.test", role });
      assert.equal(response.headers["Cache-Control"], "no-store");
    } finally { restore(); }
  }
});

test("identity endpoint maps failures to 401, 403 and 500 without leaking detail", async () => {
  for (const [result, status] of [
    [{ ok: false, reason: "unauthenticated" }, 401],
    [{ ok: false, reason: "no_admin" }, 403],
    [{ ok: false, reason: "inactive" }, 403],
  ]) {
    const { route, restore } = endpoint(result);
    try {
      const response = await route.GET();
      assert.equal(response.status, status);
      assert.deepEqual(Object.keys(response.body), ["error"]);
      assert.equal(response.headers["Cache-Control"], "no-store");
    } finally { restore(); }
  }
  const { route, errors, restore } = endpoint(null, { throws: true });
  try {
    const response = await route.GET();
    assert.equal(response.status, 500);
    assert.deepEqual(response.body, { error: "Unable to resolve shell identity" });
    assert.equal(errors.length, 1);
  } finally { restore(); }
});

test("identity endpoint is read-only", () => {
  const source = fs.readFileSync(path.join(root, "app/api/admin/shell-identity/route.ts"), "utf8");
  assert.deepEqual([...source.matchAll(/export async function (\w+)/g)].map((m) => m[1]), ["GET"]);
  assert.doesNotMatch(source, /service|\.rpc\(|\.insert\(|\.update\(|\.delete\(|city_ids|auth_uid/);
});

test("loader fails open and exposes only email and role", async () => {
  const { loadShellIdentity } = load("lib/admin/shellIdentity.ts");
  const respond = (status, body) => async () => ({ ok: status >= 200 && status < 300, status, json: async () => body });
  const ok = await loadShellIdentity({ fetcher: respond(200, { email: "a@b.test", role: "CEO", auth_uid: "x", city_ids: [] }) });
  assert.deepEqual(ok, { email: "a@b.test", role: "CEO" });
  for (const fetcher of [
    respond(401, { error: "Unauthorized" }), respond(403, { error: "Forbidden" }), respond(500, {}),
    respond(200, null), respond(200, { email: "a@b.test", role: "ROOT" }), respond(200, { role: "CEO" }),
    async () => { throw new TypeError("network"); },
    async () => ({ ok: true, json: async () => { throw new SyntaxError("bad json"); } }),
  ]) {
    assert.equal(await loadShellIdentity({ fetcher }), null);
  }
  const requests = [];
  await loadShellIdentity({ fetcher: async (url, init) => { requests.push({ url, init }); return { ok: false }; } });
  assert.equal(requests[0].url, "/api/admin/shell-identity");
  assert.equal(requests[0].init.cache, "no-store");
  assert.equal(requests[0].init.method, undefined);
});

test("shell renders only the page before identity loads and never during server render", () => {
  let loads = 0;
  const { CivicShell } = load("components/admin/CivicShell.tsx", {
    "next/link": ({ children }) => children,
    "next/navigation": { usePathname: () => "/oakland/places" },
    "@/app/admin/(auth)/actions": { logoutAction: "/logout-test" },
    "@/components/admin/AdminNav": { AdminNav: () => React.createElement("nav") },
    "@/components/admin/AdminShell": { ROLE_DISPLAY: {} },
    "@/components/admin/CityContextSelector": { CityContextSelector: () => null },
    "@/components/ui/button": { Button: () => null },
    "@/lib/admin/shellIdentity": { loadShellIdentity: async () => { loads += 1; return null; } },
  });
  const html = renderToStaticMarkup(React.createElement(CivicShell, { title: "Places" },
    React.createElement("main", null, "page")));
  assert.equal(html, "<div><div><div><main>page</main></div></div></div>");
  assert.equal(loads, 0);
});

test("civic sidebar receives only the currently resolved city", () => {
  let activeCity = null;
  let pathname = "/oakland/places";
  let resolved;
  let hook = 0;
  const mocks = {
    react: {
      ...React,
      useState: () => (++hook === 1
        ? [{ email: "city@example.test", role: "CITY_ADMIN" }, () => {}]
        : [activeCity, (value) => { activeCity = value; }]),
      useEffect: () => {},
      useCallback: (callback) => callback,
    },
    "next/navigation": { usePathname: () => pathname },
    "@/app/admin/(auth)/actions": { logoutAction: "/logout-test" },
    "@/components/admin/AdminNav": { AdminNav: ({ cityId }) => React.createElement("nav", { "data-city": cityId ?? "none" }) },
    "@/components/admin/AdminShell": { ROLE_DISPLAY: {} },
    "@/components/admin/CityContextSelector": { CityContextSelector: ({ onResolvedCityChange }) => {
      resolved = onResolvedCityChange;
      return null;
    } },
    "@/components/ui/button": { Button: () => null },
    "@/lib/admin/shellIdentity": { loadShellIdentity: async () => null },
  };
  const { CivicShell } = load("components/admin/CivicShell.tsx", mocks);
  const render = () => {
    hook = 0;
    return renderToStaticMarkup(React.createElement(CivicShell, { title: "Places" }, "page"));
  };
  assert.match(render(), /data-city="none"/);
  resolved({ id: "oakland-id", slug: "oakland", name: "Oakland" });
  assert.match(render(), /data-city="oakland-id"/);
  pathname = "/seattle/places";
  assert.match(render(), /data-city="none"/);
  resolved({ id: "seattle-id", slug: "seattle", name: "Seattle" });
  assert.match(render(), /data-city="seattle-id"/);
});

test("shell ownership covers Place list, create and edit but not public detail or identity", () => {
  const layouts = [
    "app/[citySlug]/places/(shell)/layout.tsx",
    "app/[citySlug]/places/[placeSlug]/(shell)/layout.tsx",
  ];
  for (const file of layouts) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.match(source, /<PlacesProtectionBoundary title="Places">/);
    assert.doesNotMatch(source, /getAdminContext|resolveAdminContext|auth\.get|supabase|await |async /);
  }
  const protectionBoundary = fs.readFileSync(
    path.join(root, "components/admin/protection/PlacesProtection.tsx"),
    "utf8",
  );
  assert.match(protectionBoundary, /<ProtectionProvider>/);
  assert.match(protectionBoundary, /<CivicShell title={title} onBeforeNavigate={requestNavigation}>/);
  for (const file of ["app/[citySlug]/places/(shell)/page.tsx", "app/[citySlug]/places/(shell)/create/page.tsx",
    "app/[citySlug]/places/[placeSlug]/(shell)/edit/page.tsx"]) {
    assert.ok(fs.existsSync(path.join(root, file)), file);
  }
  const detail = "app/[citySlug]/places/[placeSlug]/page.tsx";
  assert.ok(fs.existsSync(path.join(root, detail)));
  const source = fs.readFileSync(path.join(root, detail), "utf8");
  assert.doesNotMatch(source, /CivicShell|shell-identity|shellIdentity/);
  assert.ok(!fs.existsSync(path.join(root, "app/[citySlug]/places/layout.tsx")));
  assert.ok(!fs.existsSync(path.join(root, "app/[citySlug]/places/[placeSlug]/layout.tsx")));
});
