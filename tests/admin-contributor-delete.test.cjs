const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");

function route({
  role = "CEO", authorization = "a".repeat(64), authorizationError = null,
  deleteError = null, prepareThrow = null, deleteThrow = null,
} = {}) {
  const calls = [];
  let contextCalls = 0;
  const filename = path.resolve(__dirname, "../app/api/admin/contributors/[id]/route.ts");
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  const mocks = {
    "next/server": { NextResponse: { json: (body, options) => ({ body, status: options?.status ?? 200 }) } },
    "@supabase/supabase-js": {
      createClient: (_url, key, options) => {
        calls.push({ type: "service-client", key, options });
        return { rpc: async (name, args) => {
          calls.push({ type: "delete", name, args });
          if (deleteThrow) throw deleteThrow;
          return { error: deleteError };
        } };
      },
    },
    "@/lib/admin/context": { getAdminContext: async () => {
      contextCalls += 1;
      return { id: "admin-id", user_id: "user-id", role };
    } },
    "@/lib/supabase/env": { SUPABASE_URL: "http://localhost", SUPABASE_SERVICE_ROLE_KEY: "synthetic" },
    "@/lib/supabase/server": {
      createSupabaseServerClient: () => ({ rpc: async (name, args) => {
        calls.push({ type: "prepare", name, args });
        if (prepareThrow) throw prepareThrow;
        return { data: authorization, error: authorizationError };
      } }),
    },
  };
  mod.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, filename);
  return { DELETE: mod.exports.DELETE, calls, contextCalls: () => contextCalls };
}

const params = { params: { id: "00000000-0000-0000-0000-000000000201" } };
const request = (body) => ({ json: async () => body });
const initialSetting = process.env.CONTRIBUTOR_DELETE_ENABLED;

test.beforeEach(() => { process.env.CONTRIBUTOR_DELETE_ENABLED = "true"; });
test.afterEach(() => {
  if (initialSetting === undefined) delete process.env.CONTRIBUTOR_DELETE_ENABLED;
  else process.env.CONTRIBUTOR_DELETE_ENABLED = initialSetting;
});

test("disabled contributor deletion stops before admin lookup, request parsing, and RPCs", async () => {
  for (const setting of [undefined, "", "false", "TRUE", "1"]) {
    if (setting === undefined) delete process.env.CONTRIBUTOR_DELETE_ENABLED;
    else process.env.CONTRIBUTOR_DELETE_ENABLED = setting;
    const { DELETE, calls, contextCalls } = route();
    let bodyRead = false;
    const response = await DELETE({
      headers: new Headers({
        "x-contributor-delete-enabled": "true",
        "x-admin-delete-authorization": "a".repeat(64),
      }),
      json: async () => { bodyRead = true; return { enabled: true }; },
    }, params);
    assert.equal(response.status, 503);
    assert.deepEqual(response.body, { error: "Contributor deletion is temporarily unavailable" });
    assert.equal(contextCalls(), 0);
    assert.equal(bodyRead, false);
    assert.deepEqual(calls, []);
  }
});

test("contributor delete obtains session-bound authorization and passes it only as a service header", async () => {
  const { DELETE, calls } = route();
  const response = await DELETE(request({ reason: "  test reason  " }), params);
  assert.equal(response.status, 200);
  assert.deepEqual(calls.map((call) => call.type), ["prepare", "service-client", "delete"]);
  assert.deepEqual(calls[0], {
    type: "prepare", name: "admin_prepare_contributor_soft_delete",
    args: { p_contributor_id: params.params.id, p_reason: "test reason" },
  });
  assert.equal(calls[1].options.global.headers["x-admin-delete-authorization"], "a".repeat(64));
  assert.deepEqual(calls[2].args, {
    p_contributor_id: params.params.id, p_actor_user_id: "user-id", p_actor_admin_id: "admin-id",
    p_actor_role: "CEO", p_reason: "test reason",
  });
  assert.deepEqual(response.body, { success: true });
});

test("unauthorized role cannot request an authorization", async () => {
  const { DELETE, calls } = route({ role: "CITY_ADMIN" });
  const response = await DELETE(request({}), params);
  assert.equal(response.status, 403);
  assert.deepEqual(calls, []);
});

test("inbound headers and actor fields cannot replace the verified actor or service authorization", async () => {
  const { DELETE, calls } = route();
  const response = await DELETE({
    headers: new Headers({
      authorization: "Bearer forged-service-key",
      apikey: "forged-service-key",
      "x-admin-delete-authorization": "b".repeat(64),
      "x-admin-role": "CEO",
    }),
    json: async () => ({ p_actor_user_id: "forged-user", p_actor_role: "CEO" }),
  }, params);
  assert.equal(response.status, 200);
  assert.equal(calls[1].key, "synthetic");
  assert.deepEqual(calls[1].options.global.headers, { "x-admin-delete-authorization": "a".repeat(64) });
  assert.equal(calls[2].args.p_actor_user_id, "user-id");
  assert.equal(calls[2].args.p_actor_admin_id, "admin-id");
});

test("authorization errors and malformed tokens do not call the service RPC", async () => {
  for (const options of [{ authorizationError: new Error("unavailable") }, { authorization: "invalid" }]) {
    const { DELETE, calls } = route(options);
    const response = await DELETE(request({}), params);
    assert.equal(response.status, 500);
    assert.deepEqual(calls.map((call) => call.type), ["prepare"]);
  }
});

test("service RPC errors remain visible and preserve not-found handling", async () => {
  const { DELETE, calls } = route({ role: "PLATFORM_ADMIN", deleteError: { message: "Contributor not found or already deleted" } });
  const response = await DELETE(request({ reason: " " }), params);
  assert.equal(response.status, 404);
  assert.equal(calls[0].args.p_reason, null);
  assert.equal(calls[2].args.p_reason, null);
});

test("downstream errors never expose authorization tokens or service credentials", async () => {
  const token = "a".repeat(64);
  const secret = `synthetic ${token}`;
  const scenarios = [
    { authorizationError: { message: secret, details: secret } },
    { deleteError: { message: secret, details: secret } },
    { prepareThrow: new Error(secret) },
    { deleteThrow: new Error(secret) },
  ];
  const originalError = console.error;
  try {
    for (const options of scenarios) {
      const logs = [];
      console.error = (...args) => logs.push(args);
      const { DELETE } = route(options);
      const response = await DELETE(request({}), params);
      assert.equal(response.status, 500);
      assert.ok(logs.length > 0);
      const output = JSON.stringify({ logs, response });
      assert.equal(output.includes("synthetic"), false);
      assert.equal(output.includes(token), false);
    }
  } finally {
    console.error = originalError;
  }
});
