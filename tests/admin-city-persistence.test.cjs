const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

function loadCityCookie({ raw, cities = [] } = {}) {
  const filename = path.join(root, "lib/admin/cityCookie.ts");
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod.require = (id) => {
    if (id === "next/headers") return { cookies: () => ({ get: () => raw ? { value: raw } : undefined, set: () => {} }) };
    if (id === "@supabase/supabase-js") return { createClient: () => ({
      from: () => ({
        select: () => {
          let column;
          let value;
          return {
            eq(key, selected) { column = key; value = selected; return this; },
            async maybeSingle() { return { data: cities.find((city) => city[column] === value) ?? null, error: null }; },
          };
        },
      }),
    }) };
    if (id === "@/lib/supabase/env") {
      return { SUPABASE_URL: "https://example.test", SUPABASE_SERVICE_ROLE_KEY: "test" };
    }
    if (id === "./cityContext") {
      const resolverFilename = path.join(root, "lib/admin/cityContext.ts");
      const resolverSource = ts.transpileModule(fs.readFileSync(resolverFilename, "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      }).outputText;
      const resolverModule = new Module(resolverFilename, module);
      resolverModule.filename = resolverFilename;
      resolverModule.paths = Module._nodeModulePaths(path.dirname(resolverFilename));
      resolverModule.require = (nested) => {
        if (nested === "./permissions") {
          const permissionsFilename = path.join(root, "lib/admin/permissions.ts");
          const permissionsSource = ts.transpileModule(fs.readFileSync(permissionsFilename, "utf8"), {
            compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
          }).outputText;
          const permissionsModule = new Module(permissionsFilename, module);
          permissionsModule.filename = permissionsFilename;
          permissionsModule.paths = Module._nodeModulePaths(path.dirname(permissionsFilename));
          permissionsModule._compile(permissionsSource, permissionsFilename);
          return permissionsModule.exports;
        }
        throw new Error(`Unexpected nested import: ${nested}`);
      };
      resolverModule._compile(resolverSource, resolverFilename);
      return resolverModule.exports;
    }
    throw new Error(`Unexpected import: ${id}`);
  };
  mod._compile(source, filename);
  return mod.exports;
}

test("cookie preference encodes and decodes city and Global values", () => {
  const { encodeCityPreference, decodeCityPreference } = loadCityCookie();
  const authUid = "11111111-1111-4111-8111-111111111111";
  const cityId = "22222222-2222-4222-8222-222222222222";

  const city = encodeCityPreference(authUid, { kind: "city", cityId });
  assert.deepEqual(decodeCityPreference(city, authUid), { kind: "city", cityId });

  const global = encodeCityPreference(authUid, { kind: "global" });
  assert.deepEqual(decodeCityPreference(global, authUid), { kind: "global" });
});

test("cookie preference rejects malformed, mismatched-user, and invalid city values", () => {
  const { encodeCityPreference, decodeCityPreference } = loadCityCookie();
  const authUid = "11111111-1111-4111-8111-111111111111";
  assert.equal(decodeCityPreference("{not-json", authUid), null);
  assert.equal(decodeCityPreference(
    encodeCityPreference("33333333-3333-4333-8333-333333333333", { kind: "global" }),
    authUid,
  ), null);
  assert.equal(decodeCityPreference(
    JSON.stringify({ version: 1, auth_uid: authUid, city_id: "not-a-uuid" }),
    authUid,
  ), null);
});

test("cookie options are HttpOnly, Lax, and root-scoped", () => {
  const { activeCityCookieOptions } = loadCityCookie();
  const options = activeCityCookieOptions();
  assert.equal(options.httpOnly, true);
  assert.equal(options.sameSite, "lax");
  assert.equal(options.path, "/");
  assert.equal(options.maxAge, 60 * 60 * 24 * 30);
});

test("Global preference is preserved for platform roles but never overrides an explicit or assigned city", async () => {
  const authUid = "11111111-1111-4111-8111-111111111111";
  const city = { id: "22222222-2222-4222-8222-222222222222", slug: "oakland", name: "Oakland" };
  const raw = JSON.stringify({ version: 1, auth_uid: authUid, global: true });
  const { resolveAdministrativeCityContext } = loadCityCookie({ raw, cities: [city] });
  for (const role of ["CEO", "PLATFORM_ADMIN"]) {
    const actor = { role, city_ids: [], primary_city_slug: city.slug };
    assert.equal((await resolveAdministrativeCityContext(authUid, actor)).outcome, "GLOBAL");
    const explicit = await resolveAdministrativeCityContext(authUid, actor, { slug: city.slug });
    assert.equal(explicit.outcome, "RESOLVED");
    assert.equal(explicit.city.id, city.id);
    assert.equal((await resolveAdministrativeCityContext(authUid, actor, { slug: "missing" })).outcome, "NOT_FOUND");
  }
  const cityAdmin = { role: "CITY_ADMIN", city_ids: [city.id], primary_city_slug: null };
  const assigned = await resolveAdministrativeCityContext(authUid, cityAdmin);
  assert.equal(assigned.outcome, "RESOLVED");
  assert.equal(assigned.city.id, city.id);
  const forbidden = await resolveAdministrativeCityContext(authUid, {
    ...cityAdmin, city_ids: [],
  }, { id: city.id });
  assert.equal(forbidden.outcome, "FORBIDDEN");
});

test("CITY_ADMIN landing delegates city selection to the resolver", () => {
  const source = fs.readFileSync(path.join(root, "app/admin/page.tsx"), "utf8");
  assert.match(source, /resolveAdministrativeCityContext/);
  assert.match(source, /primary_city_slug/);
  assert.doesNotMatch(source, /city_ids\[0\]/);
});

test("logout and contributor logout clear the active-city preference", () => {
  const adminLogout = fs.readFileSync(path.join(root, "app/admin/(auth)/actions.ts"), "utf8");
  assert.match(adminLogout, /clearActiveCityCookie/);

  const contributorLogout = fs.readFileSync(path.join(root, "app/contributor/actions.ts"), "utf8");
  assert.match(contributorLogout, /clearActiveCityCookie/);
});

test("selection action validates before persistence", () => {
  const source = fs.readFileSync(
    path.join(root, "app/admin/city-context/actions.ts"),
    "utf8",
  );
  assert.match(source, /getAdminContextOrNull/);
  assert.match(source, /resolveCityContext/);
  assert.match(source, /persistActiveCityPreference/);
  assert.match(source, /context\.role !== "CEO" && context\.role !== "PLATFORM_ADMIN"/);
  assert.match(source, /kind: "city"/);
});
