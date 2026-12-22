const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");

test("Contributor DELETE is disabled by default before admin or database access", async () => {
  const original = process.env.CONTRIBUTOR_DELETE_ENABLED;
  delete process.env.CONTRIBUTOR_DELETE_ENABLED;
  let adminLookups = 0;
  let databaseClients = 0;
  let sessionClients = 0;
  const filename = path.resolve(__dirname, "../app/api/admin/contributors/[id]/route.ts");
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const originalLoad = Module._load;

  Module._load = function (request, parent, isMain) {
    if (request === "next/server") {
      return { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } };
    }
    if (request === "@supabase/supabase-js") {
      return { createClient: () => { databaseClients++; return {}; } };
    }
    if (request === "@/lib/admin/context") {
      return { getAdminContext: async () => { adminLookups++; return {}; } };
    }
    if (request === "@/lib/supabase/server") {
      return { createSupabaseServerClient: () => { sessionClients++; return {}; } };
    }
    if (request === "@/lib/supabase/env") {
      return { SUPABASE_SERVICE_ROLE_KEY: "synthetic", SUPABASE_URL: "http://127.0.0.1" };
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  let DELETE;
  try {
    try {
      const source = fs.readFileSync(filename, "utf8");
      loaded._compile(ts.transpileModule(source, {
        compilerOptions: {
          module: ts.ModuleKind.CommonJS,
          target: ts.ScriptTarget.ES2022,
          esModuleInterop: true,
        },
      }).outputText, filename);
      DELETE = loaded.exports.DELETE;
    } finally {
      Module._load = originalLoad;
    }

    const response = await DELETE(
      { json: async () => { throw new Error("request body should not be read"); } },
      { params: { id: "00000000-0000-0000-0000-000000000001" } },
    );

    assert.equal(response.status, 503);
    assert.deepEqual(response.body, {
      error: "Contributor deletion is temporarily unavailable",
    });
    assert.equal(adminLookups, 0);
    assert.equal(databaseClients, 0);
    assert.equal(sessionClients, 0);
  } finally {
    if (original === undefined) delete process.env.CONTRIBUTOR_DELETE_ENABLED;
    else process.env.CONTRIBUTOR_DELETE_ENABLED = original;
  }
});
