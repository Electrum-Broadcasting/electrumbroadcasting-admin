const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

function loadModule(relativePath, mocks = {}) {
  const filename = path.join(root, relativePath);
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
    if (Object.hasOwn(mocks, id)) return mocks[id];
    if (id === "@/lib/admin/normalizeCityDomain") {
      return loadModule("lib/admin/normalizeCityDomain.ts");
    }
    throw new Error(`Unexpected import: ${id}`);
  };
  mod._compile(source, filename);
  return mod.exports;
}

test("normalizes blank city domains to null and trims nonblank values", () => {
  const { normalizeCityDomain } = loadModule("lib/admin/normalizeCityDomain.ts");
  assert.equal(normalizeCityDomain(""), null);
  assert.equal(normalizeCityDomain(" \t "), null);
  assert.equal(normalizeCityDomain(null), null);
  assert.equal(normalizeCityDomain(undefined), null);
  assert.equal(normalizeCityDomain("  city.example  "), "city.example");
});

async function runCityRoute({ path: routePath, method, body }) {
  let written;
  const query = Promise.resolve({ error: null });
  const supabase = {
    from(table) {
      assert.equal(table, "cities");
      return {
        insert(value) {
          written = value;
          return query;
        },
        update(value) {
          written = value;
          return {
            eq(column, id) {
              assert.equal(column, "id");
              assert.equal(id, "city-id");
              return query;
            },
          };
        },
      };
    },
  };
  const response = { json: (value, init) => ({ value, status: init?.status ?? 200 }) };
  const route = loadModule(routePath, {
    "next/server": { NextResponse: response },
    "@/lib/supabase/server": { createSupabaseServerClient: () => supabase },
  });
  const handler = method === "POST" ? route.POST : route.PATCH;
  const request = {
    json: async () => body,
  };
  const result = method === "POST"
    ? await handler(request)
    : await handler(request, { params: { id: "city-id" } });
  return { result, written };
}

test("direct city create and update routes persist blank domains as NULL", async () => {
  const create = await runCityRoute({
    path: "app/api/admin/cities/route.ts",
    method: "POST",
    body: { name: "First", slug: "first", domain: "   ", status: "draft" },
  });
  assert.equal(create.result.status, 200);
  assert.equal(create.written.domain, null);

  const update = await runCityRoute({
    path: "app/api/admin/cities/[id]/route.ts",
    method: "PATCH",
    body: { name: "First", slug: "first", domain: "", status: "draft" },
  });
  assert.equal(update.result.status, 200);
  assert.equal(update.written.domain, null);
});

test("direct city routes preserve distinct nonblank domains", async () => {
  for (const [method, routePath] of [
    ["POST", "app/api/admin/cities/route.ts"],
    ["PATCH", "app/api/admin/cities/[id]/route.ts"],
  ]) {
    const { written } = await runCityRoute({
      path: routePath,
      method,
      body: { name: "City", slug: "city", domain: " city.example ", status: "draft" },
    });
    assert.equal(written.domain, "city.example");
  }
});
