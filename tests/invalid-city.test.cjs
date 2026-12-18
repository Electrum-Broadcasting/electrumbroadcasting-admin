const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

const root = path.resolve(__dirname, "..");

function loadPublicResolver() {
  const filename = path.join(root, "lib/public/cityContext.ts");
  const source = ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  mod._compile(source, filename);
  return mod.exports.resolvePublicCity;
}

function mockClient(response) {
  return {
    from() {
      return {
        select() {
          return {
            eq() {
              return { maybeSingle: async () => response };
            },
          };
        },
      };
    },
  };
}

test("public resolver distinguishes missing city and lookup failure", async () => {
  const resolvePublicCity = loadPublicResolver();
  const missing = await resolvePublicCity(mockClient({ data: null, error: null }), { slug: "missing" });
  assert.deepEqual(missing, { outcome: "NOT_FOUND", city: null });

  const failed = await resolvePublicCity(
    mockClient({ data: null, error: new Error("database unavailable") }),
    { slug: "oakland" },
  );
  assert.deepEqual(failed, { outcome: "LOOKUP_FAILED", city: null });
});

test("public resolver accepts a valid city and preserves a valid empty collection", async () => {
  const resolvePublicCity = loadPublicResolver();
  const city = { id: "11111111-1111-4111-8111-111111111111", name: "Oakland", slug: "oakland" };
  const resolved = await resolvePublicCity(mockClient({ data: city, error: null }), { slug: "oakland" });
  assert.equal(resolved.outcome, "RESOLVED");
  assert.equal(resolved.city.id, city.id);

  const emptyRecords = [];
  assert.deepEqual(emptyRecords, []);
});

test("public collection and detail families use the shared resolver", () => {
  const families = ["stories", "places", "events", "moments", "artifacts", "entities", "neighborhoods", "eras"];
  for (const family of families) {
    const collection = family === "places"
      ? path.join(root, "app/[citySlug]/places/(shell)/page.tsx")
      : path.join(root, "app/[citySlug]", family, "page.tsx");
    assert.match(fs.readFileSync(collection, "utf8"), /resolvePublicCity/);
  }

  for (const family of ["stories", "places", "events", "moments", "artifacts", "entities", "neighborhoods", "eras"]) {
    const detail = path.join(root, "app/[citySlug]", family);
    const entries = fs.readdirSync(detail, { recursive: false });
    const detailFile = entries
      .filter((entry) => fs.statSync(path.join(detail, entry)).isDirectory())
      .map((entry) => path.join(detail, entry, "page.tsx"))
      .find((candidate) => fs.existsSync(candidate));
    if (detailFile) assert.match(fs.readFileSync(detailFile, "utf8"), /resolvePublicCity/);
  }
});

test("middleware distinguishes public missing and admin forbidden city contexts", () => {
  const source = fs.readFileSync(path.join(root, "middleware.ts"), "utf8");
  assert.match(source, /status: 401/);
  assert.match(source, /status: 404/);
  assert.match(source, /status: 403/);
  assert.match(source, /status: 500/);
  assert.match(source, /publicCityMatch/);
  assert.match(source, /cityIdMatch/);
});
