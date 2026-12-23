const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");

const contributorId = "00000000-0000-0000-0000-000000000209";
const authUserId = "00000000-0000-0000-0000-000000000009";
const existingContributorId = "00000000-0000-0000-0000-000000000208";
const adminUserId = "00000000-0000-0000-0000-000000000001";

function loadPostRoute({ completionError = null, invitationError = null } = {}) {
  const contributors = new Map([[existingContributorId, { id: existingContributorId }]]);
  const authUsers = new Set();
  const calls = [];
  const operationId = "00000000-0000-0000-0000-000000000401";
  const rollbackToken = "a".repeat(64);
  const filename = path.resolve(__dirname, "../app/api/admin/contributors/route.ts");
  const loaded = new Module(filename, module);
  loaded.filename = filename;
  loaded.paths = Module._nodeModulePaths(path.dirname(filename));
  const originalRequire = loaded.require.bind(loaded);

  function createClient() {
    return {
      auth: {
        admin: {
          listUsers: async () => ({ data: { users: [] }, error: null }),
          inviteUserByEmail: async () => {
            calls.push({ type: "invite", userId: authUserId });
            if (!invitationError) authUsers.add(authUserId);
            return {
              data: { user: invitationError ? null : { id: authUserId } },
              error: invitationError,
            };
          },
          deleteUser: async (id) => {
            calls.push({ type: "delete-auth-user", id });
            authUsers.delete(id);
            return { error: null };
          },
        },
      },
      rpc: async (name, args) => {
        calls.push({ type: "rpc", name, args });
        if (name === "admin_begin_contributor_provisioning") {
          contributors.set(contributorId, { id: contributorId });
          return {
            data: {
              operation_id: operationId,
              rollback_token: rollbackToken,
            },
            error: null,
          };
        }
        if (name === "admin_complete_contributor_provisioning") {
          return completionError
            ? { data: null, error: completionError }
            : { data: { id: contributorId }, error: null };
        }
        if (name === "admin_rollback_contributor_provisioning") {
          contributors.delete(contributorId);
          return {
            data: {
              rolled_back: true,
              already_rolled_back: false,
              auth_user_id: authUsers.has(authUserId) ? authUserId : null,
            },
            error: null,
          };
        }
        return { data: null, error: null };
      },
      from(table) {
        assert.equal(table, "contributors");
        const query = {
          select() {
            return query;
          },
          ilike() {
            return query;
          },
          limit: async () => ({ data: [], error: null }),
          eq(_column, id) {
            query.rowId = id;
            return query;
          },
          is() {
            return query;
          },
        };
        return query;
      },
    };
  }

  loaded.require = (request) => {
    if (request === "next/server") {
      return {
        NextResponse: {
          json: (body, options) => ({ body, status: options?.status ?? 200 }),
        },
      };
    }
    if (request === "@supabase/supabase-js") {
      return { createClient };
    }
    if (request === "@/lib/admin/context") {
      return {
        getAdminContext: async () => ({
          id: "00000000-0000-0000-0000-000000000101",
          user_id: adminUserId,
          role: "CEO",
        }),
      };
    }
    if (request === "@/lib/supabase/env") {
      return { SUPABASE_URL: "http://127.0.0.1", SUPABASE_SERVICE_ROLE_KEY: "synthetic" };
    }
    return originalRequire(request);
  };

  loaded._compile(
    ts.transpileModule(fs.readFileSync(filename, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
    }).outputText,
    filename,
  );

  return {
    POST: loaded.exports.POST,
    contributors,
    authUsers,
    calls,
  };
}

const request = {
  json: async () => ({
    display_name: "Synthetic Contributor",
    email: "synthetic@example.test",
    bio: "",
    city_id: null,
    avatar_url: null,
    is_active: true,
  }),
  headers: new Headers(),
};

test("onboarding failure uses the bound rollback RPC before deleting only its Auth identity", async () => {
  const previousCallback = process.env.CONTRIBUTOR_INVITE_CALLBACK_URL;
  process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = "http://localhost/auth/callback";
  const state = loadPostRoute({ completionError: new Error("synthetic completion failure") });
  const originalError = console.error;
  console.error = () => {};

  try {
    const response = await state.POST(request);

    assert.equal(response.status, 500);
    assert.deepEqual(state.calls.filter((call) => call.type === "invite"), [
      { type: "invite", userId: authUserId },
    ]);
    assert.deepEqual(
      state.calls.filter((call) => call.type === "rpc").map(({ name }) => name),
      [
        "admin_begin_contributor_provisioning",
        "admin_complete_contributor_provisioning",
        "admin_rollback_contributor_provisioning",
      ]
    );
    assert.ok(state.calls.some((call) => call.type === "delete-auth-user" && call.id === authUserId));
    assert.equal(state.calls.some((call) => call.type === "delete-contributor"), false);
    assert.equal(state.contributors.has(contributorId), false);
    assert.equal(state.contributors.has(existingContributorId), true);
    assert.equal(state.authUsers.has(authUserId), false);
  } finally {
    console.error = originalError;
    if (previousCallback === undefined) delete process.env.CONTRIBUTOR_INVITE_CALLBACK_URL;
    else process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = previousCallback;
  }
});

test("successful Contributor provisioning does not hard-delete either identity or profile", async () => {
  const previousCallback = process.env.CONTRIBUTOR_INVITE_CALLBACK_URL;
  process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = "http://localhost/auth/callback";
  const state = loadPostRoute();

  try {
    const response = await state.POST(request);

    assert.equal(response.status, 201);
    assert.deepEqual(state.calls.filter((call) => call.type === "invite"), [
      { type: "invite", userId: authUserId },
    ]);
    assert.deepEqual(
      state.calls.filter((call) => call.type === "rpc").map(({ name }) => name),
      [
        "admin_begin_contributor_provisioning",
        "admin_complete_contributor_provisioning",
        "log_admin_action",
        "log_admin_action",
      ]
    );
    assert.equal(state.calls.some((call) => call.type === "delete-auth-user"), false);
    assert.equal(state.calls.some((call) => call.type === "delete-contributor"), false);
    assert.equal(state.contributors.has(contributorId), true);
    assert.equal(state.contributors.has(existingContributorId), true);
    assert.equal(state.authUsers.has(authUserId), true);
  } finally {
    if (previousCallback === undefined) delete process.env.CONTRIBUTOR_INVITE_CALLBACK_URL;
    else process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = previousCallback;
  }
});

test("failed invitation rolls back its row without deleting an unrelated Auth identity", async () => {
  const previousCallback = process.env.CONTRIBUTOR_INVITE_CALLBACK_URL;
  process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = "http://localhost/auth/callback";
  const state = loadPostRoute({ invitationError: new Error("synthetic invite failure") });
  const originalError = console.error;
  console.error = () => {};

  try {
    const response = await state.POST(request);

    assert.equal(response.status, 500);
    const rollback = state.calls.find(
      (call) => call.type === "rpc" && call.name === "admin_rollback_contributor_provisioning"
    );
    assert.equal(rollback.args.p_operation_id, "00000000-0000-0000-0000-000000000401");
    assert.equal(rollback.args.p_rollback_token, "a".repeat(64));
    assert.equal(state.calls.some((call) => call.type === "delete-auth-user"), false);
    assert.equal(state.calls.some((call) => call.type === "delete-contributor"), false);
    assert.equal(state.contributors.has(contributorId), false);
    assert.equal(state.contributors.has(existingContributorId), true);
    assert.equal(state.authUsers.has(authUserId), false);
  } finally {
    console.error = originalError;
    if (previousCallback === undefined) delete process.env.CONTRIBUTOR_INVITE_CALLBACK_URL;
    else process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = previousCallback;
  }
});
