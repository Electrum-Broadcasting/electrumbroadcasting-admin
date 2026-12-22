const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const filename = path.resolve(__dirname, "../lib/admin/cityContext.ts");
const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
  compilerOptions: {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  },
}).outputText;
const mod = new Module(filename, module);
mod.filename = filename;
mod.paths = Module._nodeModulePaths(path.dirname(filename));
const originalRequire = mod.require.bind(mod);
mod.require = (id) => {
  if (id === "./permissions") {
    const permissionsFilename = path.resolve(__dirname, "../lib/admin/permissions.ts");
    const permissionsSource = ts.transpileModule(fs.readFileSync(permissionsFilename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText;
    const permissionsModule = new Module(permissionsFilename, module);
    permissionsModule.filename = permissionsFilename;
    permissionsModule.paths = Module._nodeModulePaths(path.dirname(permissionsFilename));
    permissionsModule._compile(permissionsSource, permissionsFilename);
    return permissionsModule.exports;
  }
  return originalRequire(id);
};
mod._compile(source, filename);

const { resolveCityContext } = mod.exports;

const cities = new Map([
  ["oakland", { id: "11111111-1111-4111-8111-111111111111", name: "Oakland", slug: "oakland", status: "active" }],
  ["seattle", { id: "22222222-2222-4222-8222-222222222222", name: "Seattle", slug: "seattle", status: "active" }],
]);

function lookupCity(candidate) {
  return async (requested) => {
    if (requested.slug) {
      const city = Array.from(cities.values()).find((item) => item.slug === requested.slug);
      return { city: city ?? null };
    }
    if (requested.id) {
      const city = Array.from(cities.values()).find((item) => item.id === requested.id);
      return { city: city ?? null };
    }
    return { city: null };
  };
}

function admin(role = "CITY_ADMIN", cityIds = ["11111111-1111-4111-8111-111111111111"], primary = "oakland") {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    email: "admin@example.test",
    role,
    auth_uid: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    user_id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    city_ids: cityIds,
    status: "active",
    primary_city_slug: primary,
  };
}

test("resolves a valid city slug", async () => {
  const result = await resolveCityContext({
    actor: admin(),
    explicitCity: { slug: "oakland" },
    lookupCity: lookupCity(),
  });
  assert.equal(result.outcome, "RESOLVED");
  assert.equal(result.city.id, cities.get("oakland").id);
  assert.equal(result.source, "URL");
});

test("resolves a valid city ID", async () => {
  const result = await resolveCityContext({
    actor: admin(
      "CITY_ADMIN",
      ["22222222-2222-4222-8222-222222222222"],
      "seattle",
    ),
    explicitCity: { id: cities.get("seattle").id },
    preferenceCity: { slug: "oakland" },
    lookupCity: lookupCity(),
  });
  assert.equal(result.outcome, "RESOLVED");
  assert.equal(result.city.id, cities.get("seattle").id);
  assert.equal(result.source, "URL");
});

test("rejects an ID outside the city assignment", async () => {
  const result = await resolveCityContext({
    actor: admin(),
    explicitCity: { id: cities.get("seattle").id },
    lookupCity: lookupCity(),
  });
  assert.equal(result.outcome, "FORBIDDEN");
  assert.equal(result.source, "URL");
});

test("requires slug and ID to resolve consistently", async () => {
  const result = await resolveCityContext({
    actor: admin(),
    explicitCity: { slug: "oakland", id: cities.get("seattle").id },
    lookupCity: lookupCity(),
  });
  assert.equal(result.outcome, "NOT_FOUND");
  assert.equal(result.source, "URL");
});

test("distinguishes nonexistent cities from lookup failures", async () => {
  const missing = await resolveCityContext({
    actor: admin(),
    explicitCity: { slug: "missing" },
    lookupCity: lookupCity(),
  });
  assert.equal(missing.outcome, "NOT_FOUND");

  const failed = await resolveCityContext({
    actor: admin(),
    explicitCity: { slug: "oakland" },
    lookupCity: async () => ({ city: null, error: new Error("database unavailable") }),
  });
  assert.equal(failed.outcome, "LOOKUP_FAILED");
});

test("does not silently fall back for forbidden or missing explicit URLs", async () => {
  const forbidden = await resolveCityContext({
    actor: admin(),
    explicitCity: { slug: "seattle" },
    preferenceCity: { slug: "oakland" },
    lookupCity: lookupCity(),
  });
  assert.equal(forbidden.outcome, "FORBIDDEN");
  assert.equal(forbidden.source, "URL");

  const missing = await resolveCityContext({
    actor: admin(),
    explicitCity: { slug: "missing" },
    preferenceCity: { slug: "oakland" },
    lookupCity: lookupCity(),
  });
  assert.equal(missing.outcome, "NOT_FOUND");
  assert.equal(missing.source, "URL");
});

test("missing authentication and assignments are explicit outcomes", async () => {
  const unauthenticated = await resolveCityContext({
    actor: null,
    explicitCity: { slug: "oakland" },
    lookupCity: lookupCity(),
  });
  assert.equal(unauthenticated.outcome, "UNAUTHENTICATED");

  const unassigned = await resolveCityContext({
    actor: admin("CITY_ADMIN", [], null),
    lookupCity: lookupCity(),
  });
  assert.equal(unassigned.outcome, "UNASSIGNED");
});

test("preference is behind URL and cannot expand authorization", async () => {
  const preference = await resolveCityContext({
    actor: admin("CITY_ADMIN", ["11111111-1111-4111-8111-111111111111"], null),
    preferenceCity: { slug: "oakland" },
    lookupCity: lookupCity(),
  });
  assert.equal(preference.outcome, "RESOLVED");
  assert.equal(preference.source, "PREFERENCE");

  const unauthorizedPreference = await resolveCityContext({
    actor: admin("CITY_ADMIN", ["11111111-1111-4111-8111-111111111111"], null),
    preferenceCity: { slug: "seattle" },
    lookupCity: lookupCity(),
  });
  assert.equal(unauthorizedPreference.outcome, "RESOLVED");
  assert.equal(unauthorizedPreference.city.id, cities.get("oakland").id);
  assert.equal(unauthorizedPreference.source, "ASSIGNED");
});

test("explicit URL overrides preference and primary", async () => {
  const result = await resolveCityContext({
    actor: admin("CITY_ADMIN", ["22222222-2222-4222-8222-222222222222"], "seattle"),
    explicitCity: { slug: "seattle" },
    preferenceCity: { slug: "oakland" },
    lookupCity: lookupCity(),
  });
  assert.equal(result.outcome, "RESOLVED");
  assert.equal(result.source, "URL");
});

test("preference lookup failure remains distinguishable", async () => {
  const result = await resolveCityContext({
    actor: admin("CITY_ADMIN", ["11111111-1111-4111-8111-111111111111"], "oakland"),
    preferenceCity: { slug: "oakland" },
    lookupCity: async () => ({ city: null, error: new Error("database unavailable") }),
  });
  assert.equal(result.outcome, "LOOKUP_FAILED");
  assert.equal(result.source, "PREFERENCE");
});

test("valid primary city is a default but never authorizes a different city", async () => {
  const result = await resolveCityContext({
    actor: admin("CITY_ADMIN", ["11111111-1111-4111-8111-111111111111"], "oakland"),
    lookupCity: lookupCity(),
  });
  assert.equal(result.outcome, "RESOLVED");
  assert.equal(result.source, "PRIMARY");

  const invalidPrimary = await resolveCityContext({
    actor: admin("CITY_ADMIN", ["11111111-1111-4111-8111-111111111111"], "seattle"),
    lookupCity: lookupCity(),
  });
  assert.equal(invalidPrimary.outcome, "RESOLVED");
  assert.equal(invalidPrimary.city.id, cities.get("oakland").id);
  assert.equal(invalidPrimary.source, "ASSIGNED");
});

test("CEO and PLATFORM_ADMIN can resolve Global", async () => {
  for (const role of ["CEO", "PLATFORM_ADMIN"]) {
    const result = await resolveCityContext({
      actor: admin(role, [], null),
      lookupCity: lookupCity(),
    });
    assert.equal(result.outcome, "GLOBAL");
  }
});

test("CITY_ADMIN and EDITOR cannot resolve Global", async () => {
  for (const role of ["CITY_ADMIN", "EDITOR"]) {
    const result = await resolveCityContext({
      actor: admin(role, [], null),
      lookupCity: lookupCity(),
    });
    assert.equal(result.outcome, "UNASSIGNED");
  }
});

test("Contributor stays bound to the assigned city", async () => {
  const actor = { role: "CONTRIBUTOR", city_id: cities.get("oakland").id };
  const assigned = await resolveCityContext({
    actor,
    lookupCity: lookupCity(),
  });
  assert.equal(assigned.outcome, "RESOLVED");
  assert.equal(assigned.source, "ASSIGNED");

  const forbidden = await resolveCityContext({
    actor,
    explicitCity: { slug: "seattle" },
    lookupCity: lookupCity(),
  });
  assert.equal(forbidden.outcome, "FORBIDDEN");
  assert.equal(forbidden.source, "URL");

  const missing = await resolveCityContext({
    actor: { role: "CONTRIBUTOR", city_id: null },
    lookupCity: lookupCity(),
  });
  assert.equal(missing.outcome, "UNASSIGNED");
});

test("city reassignment invalidates a stale preference", async () => {
  const stale = await resolveCityContext({
    actor: admin("CITY_ADMIN", ["22222222-2222-4222-8222-222222222222"], "seattle"),
    preferenceCity: { slug: "oakland" },
    lookupCity: lookupCity(),
  });
  assert.equal(stale.outcome, "RESOLVED");
  assert.equal(stale.source, "PRIMARY");
});

test("fallback uses the first existing assigned city in assignment order", async () => {
  const result = await resolveCityContext({
    actor: admin("CITY_ADMIN", [
      "33333333-3333-4333-8333-333333333333",
      cities.get("seattle").id,
      cities.get("oakland").id,
    ], null),
    lookupCity: lookupCity(),
  });
  assert.equal(result.outcome, "RESOLVED");
  assert.equal(result.city.id, cities.get("seattle").id);
  assert.equal(result.source, "ASSIGNED");
});

test("fallback preserves valid preference and primary before assignment order", async () => {
  const actor = admin("CITY_ADMIN", [cities.get("oakland").id, cities.get("seattle").id], "seattle");
  const primary = await resolveCityContext({ actor, lookupCity: lookupCity() });
  assert.equal(primary.city.id, cities.get("seattle").id);
  assert.equal(primary.source, "PRIMARY");
  const preference = await resolveCityContext({
    actor, preferenceCity: { slug: "oakland" }, lookupCity: lookupCity(),
  });
  assert.equal(preference.city.id, cities.get("oakland").id);
  assert.equal(preference.source, "PREFERENCE");
});

test("fallback does not fabricate a city or hide lookup failures", async () => {
  const actor = admin("CITY_ADMIN", ["33333333-3333-4333-8333-333333333333"], null);
  const missing = await resolveCityContext({ actor, lookupCity: lookupCity() });
  assert.equal(missing.outcome, "UNASSIGNED");
  const failed = await resolveCityContext({
    actor, lookupCity: async () => ({ city: null, error: new Error("database unavailable") }),
  });
  assert.equal(failed.outcome, "LOOKUP_FAILED");
  assert.equal(failed.source, "ASSIGNED");
});
