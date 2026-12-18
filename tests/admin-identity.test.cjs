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
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
    },
  }).outputText, filename);
  return mod.exports;
}

function contextModule(row, authUserId = "auth-111") {
  const authClient = {
    auth: {
      getUser: async () => ({
        data: { user: authUserId ? { id: authUserId, email: "admin@example.test" } : null },
        error: authUserId ? null : new Error("missing"),
      }),
    },
  };
  const serviceClient = {
    from: () => ({
      select: function () { return this; },
      eq: function () { return this; },
      maybeSingle: async () => ({ data: row, error: null }),
    }),
  };
  return load("lib/admin/context.ts", {
    "next/navigation": { redirect: (destination) => { throw new Error(`redirect:${destination}`); } },
    "@supabase/supabase-js": { createClient: () => serviceClient },
    "@/lib/supabase/server": { createSupabaseServerClient: () => authClient },
    "@/lib/supabase/env": {
      SUPABASE_URL: "https://example.test",
      SUPABASE_SERVICE_ROLE_KEY: "test-service-key",
    },
  });
}

test("matching auth_uid and user_id resolves the same active administrator", async () => {
  const row = {
    id: "admin-1",
    email: "admin@example.test",
    role: "CITY_ADMIN",
    status: "active",
    city_ids: ["city-1"],
    user_id: "auth-111",
    auth_uid: "auth-111",
    primary_city_slug: "oakland",
  };
  const { resolveAdminContext } = contextModule(row);
  const result = await resolveAdminContext();
  assert.equal(result.ok, true);
  assert.equal(result.admin.auth_uid, "auth-111");
  assert.equal(result.admin.user_id, "auth-111");
  assert.equal(result.admin.role, "CITY_ADMIN");
});

test("mismatched auth_uid or user_id fails closed", async () => {
  for (const row of [
    {
      id: "admin-1", email: "admin@example.test", role: "CEO", status: "active",
      city_ids: [], user_id: "auth-111", auth_uid: "auth-222", primary_city_slug: null,
    },
    {
      id: "admin-1", email: "admin@example.test", role: "CEO", status: "active",
      city_ids: [], user_id: "auth-222", auth_uid: "auth-111", primary_city_slug: null,
    },
  ]) {
    const { resolveAdminContext } = contextModule(row);
    const result = await resolveAdminContext();
    assert.deepEqual(result, { ok: false, reason: "identity_mismatch" });
  }
});

test("missing auth_uid session, admin record, or inactive record remains distinct", async () => {
  const missingUser = contextModule(null, null);
  assert.deepEqual(await missingUser.resolveAdminContext(), { ok: false, reason: "unauthenticated" });

  const missingRow = contextModule(null);
  assert.deepEqual(await missingRow.resolveAdminContext(), { ok: false, reason: "no_admin" });

  const inactive = contextModule({
    id: "admin-1", email: "admin@example.test", role: "CITY_ADMIN", status: "inactive",
    city_ids: ["city-1"], user_id: "auth-111", auth_uid: "auth-111", primary_city_slug: "oakland",
  });
  assert.deepEqual(await inactive.resolveAdminContext(), { ok: false, reason: "inactive" });
});

test("application login and middleware use auth_uid and reject identity mismatch", () => {
  const loginSource = fs.readFileSync(path.join(root, "app/admin/(auth)/actions.ts"), "utf8");
  assert.match(loginSource, /\.eq\("auth_uid", authUser\.id\)/);
  assert.match(loginSource, /admin\.auth_uid !== authUser\.id/);
  assert.match(loginSource, /admin\.user_id !== authUser\.id/);

  const middlewareSource = fs.readFileSync(path.join(root, "middleware.ts"), "utf8");
  assert.match(middlewareSource, /\.eq\("auth_uid", user\.id\)/);
  assert.match(middlewareSource, /admin\.auth_uid !== user\.id/);
  assert.match(middlewareSource, /admin\.user_id !== user\.id/);
});

test("standalone city and Story RPC sources use auth_uid", () => {
  const files = [
    "supabase/rpc/admin_create_city.sql",
    "supabase/rpc/admin_delete_city.sql",
    "supabase/rpc/admin_freeze_city.sql",
    "supabase/rpc/admin_freeze_story.sql",
    "supabase/rpc/admin_hide_city.sql",
    "supabase/rpc/admin_hide_story.sql",
    "supabase/rpc/admin_republish_city.sql",
    "supabase/rpc/admin_republish_story.sql",
    "supabase/rpc/admin_unfreeze_city.sql",
    "supabase/rpc/admin_unfreeze_story.sql",
    "supabase/rpc/admin_update_city.sql",
    "supabase/rpc/admin_update_story_status.sql",
  ];
  for (const file of files) {
    const source = fs.readFileSync(path.join(root, file), "utf8");
    assert.match(source, /auth_uid = auth\.uid\(\)/, file);
  }
});

test("audit and actor compatibility references remain in place", () => {
  const loggingSource = fs.readFileSync(path.join(root, "lib/admin/logging.ts"), "utf8");
  assert.match(loggingSource, /actor_user_id:\s*admin\.user_id/);

  const lifecycleSource = fs.readFileSync(
    path.join(root, "supabase/migrations/20261117220000_civic_lifecycle_helpers.sql"),
    "utf8",
  );
  assert.match(lifecycleSource, /v_admin\.auth_uid IS DISTINCT FROM p_actor_auth_uid/);
});
