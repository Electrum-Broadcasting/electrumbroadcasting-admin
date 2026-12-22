const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const React = require("react");
const { renderToStaticMarkup } = require("react-dom/server");

const root = path.resolve(__dirname, "..");
const cityId = "12345678-1234-4234-8234-123456789abc";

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

const config = load("lib/admin/config.ts");
const Link = ({ href, children, ...props }) => React.createElement("a", { href, ...props }, children);

function nav(role, pathname, id) {
  const { AdminNav } = load("components/admin/AdminNav.tsx", {
    "next/link": Link,
    "next/navigation": { usePathname: () => pathname },
    "@/lib/admin/config": config,
  });
  return renderToStaticMarkup(React.createElement(AdminNav, { role, cityId: id }));
}

function links(html) {
  return [...html.matchAll(/<a\b([^>]*)>([^<]*)<\/a>/g)].map((match) => ({
    href: /href="([^"]+)"/.exec(match[1])[1],
    label: match[2],
    active: match[1].includes('aria-current="page"'),
  }));
}

test("role menus contain only the intended existing destinations", () => {
  const scenarios = [
    ["CEO", "/admin/CEO", undefined, ["/admin/CEO", "/admin/CEO/cities", "/admin/CEO/users", "/admin/CEO/stories", "/admin/CEO/contributors", "/admin/CEO/themes", "/admin/CEO/safety", "/admin/ingestion", "/admin/platform/system-logs", "/admin/platform/settings"]],
    ["PLATFORM_ADMIN", "/admin/dashboard", undefined, ["/admin/dashboard", "/admin/ingestion", "/admin/cities", "/admin/city-themes", "/admin/places", "/admin/stories", "/admin/game-scores", "/admin/media-assets", "/admin/platform/system-logs", "/admin/platform/settings"]],
    ["CITY_ADMIN", `/admin/city/${cityId}/pages`, cityId, [`/admin/city/${cityId}/pages`, "/admin/ingestion"]],
    ["CITY_ADMIN", "/admin/ingestion", undefined, ["/admin/ingestion"]],
    ["CITY_ADMIN", "/admin/ingestion", cityId, [`/admin/city/${cityId}/pages`, "/admin/ingestion"]],
    ["EDITOR", "/admin/update-password", undefined, []],
  ];
  for (const [role, pathname, id, expected] of scenarios) {
    const actual = links(nav(role, pathname, id)).map((item) => item.href);
    assert.deepEqual(actual, expected, `${role} ${pathname}`);
    for (const href of actual) {
      const route = href.replace(cityId, "[cityId]");
      const candidates = [`app${route}/page.tsx`, `app/admin/(protected)${route.slice(6)}/page.tsx`];
      assert.ok(candidates.some((candidate) => fs.existsSync(path.join(root, candidate))), href);
    }
  }
});

test("only the most specific matching destination is active", () => {
  for (const [role, pathname, id, expected] of [
    ["CEO", "/admin/CEO/stories/123", undefined, "/admin/CEO/stories"],
    ["CEO", "/admin/CEO/safety/reports", undefined, "/admin/CEO/safety"],
    ["PLATFORM_ADMIN", "/admin/stories/new", undefined, "/admin/stories"],
    ["CITY_ADMIN", `/admin/city/${cityId}/pages/new`, cityId, `/admin/city/${cityId}/pages`],
    ["PLATFORM_ADMIN", "/admin/update-password", undefined, undefined],
  ]) {
    assert.deepEqual(links(nav(role, pathname, id)).filter((item) => item.active).map((item) => item.href), expected ? [expected] : []);
  }
});

test("platform dashboard quick links omit the missing admin users list", async () => {
  const { default: Dashboard } = load("app/admin/(protected)/dashboard/page.tsx", {
    "next/link": Link,
    "@/lib/admin/config": config,
    "@/components/admin/DashboardCards": { DashboardCards: () => null },
    "@/lib/admin/data": { getTableCount: async () => 0 },
    "@/lib/admin/guards": { requirePlatformAdmin: async () => ({ role: "PLATFORM_ADMIN" }) },
    "@/app/admin/(auth)/actions": { logoutAction: "/logout-test" },
    "@/lib/supabase/server": { createSupabaseServerClient: () => ({ from: () => ({
      select() { return this; }, order() { return this; }, async limit() { return { data: [] }; },
    }) }) },
  });
  const rendered = renderToStaticMarkup(await Dashboard());
  assert.doesNotMatch(rendered, /href="\/admin\/admin-users"/);
  assert.match(rendered, /href="\/admin\/media-assets"/);
  assert.doesNotMatch(rendered, /Sign Out|PLATFORM_ADMIN|<form/);
});

test("protected shell passes a resolved active city without making it an explicit URL", async () => {
  const { default: ProtectedLayout } = load("app/admin/(protected)/layout.tsx", {
    "@/lib/admin/context": { getAdminContext: async () => ({
      role: "CITY_ADMIN", auth_uid: "auth", email: "city@example.test",
      city_ids: [cityId], primary_city_slug: null,
    }) },
    "@/lib/admin/cityCookie": { resolveAdministrativeCityContext: async () => ({
      outcome: "RESOLVED", city: { id: cityId, name: "Oakland" },
    }) },
    "@/components/admin/AdminShell": { AdminShell: () => null },
    "@/components/ui/ToastProvider": { ToastProvider: ({ children }) => children },
    "@/components/admin/protection/ThemeProtection": { ThemeProtectionBoundary: ({ children }) => children },
  });
  const layout = await ProtectedLayout({ children: "page" });
  const shell = layout.props.children.props.children;
  assert.equal(shell.props.activeCityId, cityId);
  assert.equal(shell.props.cityName, "Oakland");
  assert.equal(shell.props.cityId, undefined);
});

test("CITY_ADMIN landing resolves an assignment without a primary or preference", async () => {
  const permissions = load("lib/admin/permissions.ts");
  const { resolveCityContext } = load("lib/admin/cityContext.ts", { "./permissions": permissions });
  const actor = {
    role: "CITY_ADMIN", auth_uid: "auth", city_ids: [cityId], primary_city_slug: null,
  };
  const { default: Landing } = load("app/admin/page.tsx", {
    "next/navigation": { redirect: (destination) => { throw new Error(`redirect:${destination}`); } },
    "@/lib/admin/context": { getAdminContext: async () => actor },
    "@/lib/admin/cityCookie": { resolveAdministrativeCityContext: async (_uid, resolvedActor) => (
      resolveCityContext({
        actor: resolvedActor,
        lookupCity: async ({ id }) => ({ city: id === cityId ? { id, name: "Oakland" } : null }),
      })
    ) },
    "@/components/admin/AdminShell": { AdminShell: ({ children }) => children },
  });
  await assert.rejects(Landing(), new RegExp(`redirect:/admin/city/${cityId}/pages`));
  assert.deepEqual(actor.city_ids, [cityId]);
  assert.equal(actor.primary_city_slug, null);
});

test("unassigned CITY_ADMIN stays signed in and city lookup failures are distinct", async () => {
  let actor = { role: "CITY_ADMIN", email: "city@example.test", auth_uid: "auth", city_ids: [], primary_city_slug: null };
  let outcome = "UNASSIGNED";
  const { default: Landing } = load("app/admin/page.tsx", {
    "next/navigation": { redirect: (destination) => { throw new Error(`redirect:${destination}`); } },
    "@/lib/admin/context": { getAdminContext: async () => actor },
    "@/lib/admin/cityCookie": { resolveAdministrativeCityContext: async () => ({ outcome }) },
    "@/components/admin/AdminShell": { AdminShell: ({ children }) => children },
  });
  assert.match(renderToStaticMarkup(await Landing()), /account is active, but no cities are currently assigned/);
  actor = { ...actor, city_ids: [cityId] };
  assert.match(renderToStaticMarkup(await Landing()), /assigned cities could not be resolved/);
  outcome = "LOOKUP_FAILED";
  assert.match(renderToStaticMarkup(await Landing()), /Unable to load your assigned cities/);
});

test("other roles retain their existing landing redirects", async () => {
  let role;
  const { default: Landing } = load("app/admin/page.tsx", {
    "next/navigation": { redirect: (destination) => { throw new Error(`redirect:${destination}`); } },
    "@/lib/admin/context": { getAdminContext: async () => ({ role, city_ids: [] }) },
    "@/lib/admin/cityCookie": {},
    "@/components/admin/AdminShell": { AdminShell: ({ children }) => children },
  });
  for (const [value, destination] of [
    ["CEO", "/admin/CEO"], ["PLATFORM_ADMIN", "/admin/dashboard"], ["EDITOR", "/editor"],
  ]) {
    role = value;
    await assert.rejects(Landing(), new RegExp(`redirect:${destination}$`));
  }
});

test("login and password pages do not advertise unavailable account workflows", () => {
  const mocks = {
    "@/components/admin/AuthCard": { AuthCard: ({ children, footerLinkHref }) => React.createElement(
      "div", null, children, footerLinkHref && React.createElement("a", { href: footerLinkHref }, "footer"),
    ) },
    "@/components/admin/auth/PasswordField": { PasswordField: () => null },
    "@/app/admin/(auth)/actions": { loginAdminAction: "/login-test" },
  };
  for (const file of ["app/login/page.tsx", "app/admin/(auth)/login/page.tsx"]) {
    const { default: Login } = load(file, mocks);
    const html = renderToStaticMarkup(React.createElement(Login, {}));
    assert.match(html, /Contact a Platform Administrator/);
    assert.doesNotMatch(html, /href="\/(?:admin\/)?(?:reset-password|create-account|\(auth\)\/forgot-password)/);
  }
  const { default: PasswordPage } = load("app/admin/(protected)/update-password/page.tsx");
  const html = renderToStaticMarkup(React.createElement(PasswordPage));
  assert.match(html, /Password changes are unavailable/);
  assert.doesNotMatch(html, /<form/);
});

test("admin shell labels only a resolved active city and keeps selector URL context separate", () => {
  const { AdminShell } = load("components/admin/AdminShell.tsx", {
    "next/link": Link,
    "@/app/admin/(auth)/actions": { logoutAction: "/logout-test" },
    "@/components/admin/AdminNav": { AdminNav: ({ cityId: id }) => React.createElement("nav", { "data-city": id }) },
    "@/components/admin/CityContextSelector": { CityContextSelector: ({ explicitCity }) => (
      React.createElement("div", { "data-explicit": explicitCity?.id ?? "none" })
    ) },
    "@/components/admin/AdminShellTitle": {
      AdminShellTitleProvider: ({ children }) => children,
      AdminShellTitleDisplay: () => null,
    },
    "@/components/ui/button": { Button: ({ children, ...props }) => React.createElement("button", props, children) },
  });
  const render = (props) => renderToStaticMarkup(React.createElement(AdminShell, {
    email: "city@example.test", role: "CITY_ADMIN", title: "Admin", ...props,
  }));
  const active = render({ activeCityId: cityId, cityName: "Oakland" });
  assert.match(active, /Active city: Oakland/);
  assert.match(active, new RegExp(`data-city="${cityId}"`));
  assert.match(active, /data-explicit="none"/);
  assert.doesNotMatch(render({}), /No city assigned|Active city:/);
  assert.match(render({ cityId, cityName: "Oakland" }), new RegExp(`data-explicit="${cityId}"`));
  assert.match(render({ cityContextError: true }), /role="alert"[^>]*>Unable to resolve City Context/);
});

test("existing city, platform and ingestion route guards preserve their role boundaries", async () => {
  let admin = { role: "CITY_ADMIN", city_ids: [cityId], email: "admin@example.test" };
  const mocks = {
    "next/navigation": {
      redirect: (destination) => { throw new Error(`redirect:${destination}`); },
      notFound: () => { throw new Error("not-found"); },
    },
    "@/lib/admin/context": { getAdminContext: async () => admin },
    "@/lib/admin/cityCookie": { resolveAdministrativeCityContext: async (_uid, _actor, explicit) => (
      explicit.id === "missing"
        ? { outcome: "NOT_FOUND" }
        : { outcome: "RESOLVED", city: { id: explicit.id, name: "Oakland" } }
    ) },
    "@/components/admin/AdminShell": { AdminShell: ({ children }) => children },
    "@/components/admin/protection/ThemeProtection": {
      ThemeProtectionBoundary: ({ children }) => children,
    },
    "@/components/admin/ingestion/IngestionOperations": { IngestionOperations: () => null },
  };
  const { default: CityLayout } = load("app/admin/city/[cityId]/layout.tsx", mocks);
  const { default: PlatformLayout } = load("app/admin/platform/layout.tsx", mocks);
  const { default: IngestionPage } = load("app/admin/(protected)/ingestion/page.tsx", mocks);
  await CityLayout({ children: null, params: { cityId } });
  await assert.rejects(CityLayout({ children: null, params: { cityId: "unassigned" } }), /redirect:.*Unauthorized/);
  await assert.rejects(PlatformLayout({ children: null }), /redirect:\/admin/);
  await IngestionPage();
  for (const role of ["CEO", "PLATFORM_ADMIN"]) {
    admin = { ...admin, role };
    await CityLayout({ children: null, params: { cityId } });
    await assert.rejects(CityLayout({ children: null, params: { cityId: "missing" } }), /not-found/);
    await PlatformLayout({ children: null });
    await IngestionPage();
  }
  admin = { ...admin, role: "EDITOR" };
  await assert.rejects(IngestionPage(), /redirect:\/admin/);
});