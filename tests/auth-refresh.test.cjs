const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const Module = require("node:module");
const ts = require("typescript");
const { NextRequest, NextResponse } = require("next/server");
const { getMiddlewareMatchers } = require("next/dist/build/analysis/get-page-static-info");

const root = path.resolve(__dirname, "..");
const env = {
  SUPABASE_URL: "http://127.0.0.1:12345",
  SUPABASE_ANON_KEY: "synthetic-anon",
  SUPABASE_SERVICE_ROLE_KEY: "synthetic-service",
};

function load(file, mocks) {
  const filename = path.join(root, file);
  const mod = new Module(filename, module);
  mod.filename = filename;
  mod.paths = Module._nodeModulePaths(path.dirname(filename));
  const original = mod.require.bind(mod);
  mod.require = (id) => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  }).outputText, filename);
  return mod.exports;
}

function middlewareFixture({ user = { id: "synthetic-user" }, admin = {
  role: "CEO", status: "active", auth_uid: "synthetic-user", user_id: "synthetic-user",
},
  adminError = null, refresh = true, refreshError = null } = {}) {
  const observed = [];
  const middleware = load("middleware.ts", {
    "next/server": { NextResponse },
    "@/lib/supabase/env": env,
    "@supabase/ssr": {
      createServerClient(_url, _key, { cookies }) {
        return { auth: {
          async getSession() {
            observed.push(cookies.get("session"));
            if (refresh) cookies.set("session", "refreshed", { path: "/", httpOnly: true });
            return { data: { session: null }, error: refreshError };
          },
          async getUser() { return { data: { user }, error: user ? null : new Error("invalid user") }; },
        } };
      },
    },
    "@supabase/supabase-js": {
      createClient() {
        return { from() { return { select() { return this; }, eq() { return this; },
          async maybeSingle() { return { data: admin, error: adminError }; } }; } };
      },
    },
  });
  const req = new NextRequest("http://localhost/admin/cities/example/safety", {
    headers: { cookie: "session=old" },
  });
  return { ...middleware, req, observed };
}

test("middleware matcher covers admin, editor and city content paths but not unrelated public paths", () => {
  const { config } = middlewareFixture();
  const matchers = getMiddlewareMatchers(config.matcher, {});
  const matches = (url) => matchers.some(({ regexp }) => new RegExp(regexp).test(url));
  for (const url of ["/admin", "/admin/CEO", "/admin/cities/example/safety", "/editor", "/seattle/places", "/seattle/stories"]) assert.ok(matches(url), url);
  for (const url of ["/", "/login", "/cities/seattle", "/about", "/auth/callback", "/api/public/content"]) {
    assert.equal(matches(url), false, url);
  }
});

test("middleware reads the request session and writes refreshed cookies to normal responses", async () => {
  const f = middlewareFixture();
  const response = await f.middleware(f.req);
  assert.deepEqual(f.observed, ["old"]);
  assert.equal(response.status, 200);
  assert.equal(response.cookies.get("session").value, "refreshed");
  assert.equal(response.cookies.get("session").httpOnly, true);
  assert.equal(f.req.cookies.get("session").value, "old");
});

test("baseline: middleware continues after getSession returns a refresh error", async () => {
  const f = middlewareFixture({ refresh: false, refreshError: new Error("synthetic refresh failure") });
  const response = await f.middleware(f.req);
  assert.equal(response.status, 200);
  assert.equal(response.cookies.get("session"), undefined);
});

test("baseline: safety redirects and errors discard cookies written to the original response", async () => {
  for (const [options, expected] of [
    [{ user: null }, 307],
    [{ admin: { role: "EDITOR", status: "active", auth_uid: "synthetic-user", user_id: "synthetic-user" } }, 403],
    [{ admin: { role: "CEO", status: "active", auth_uid: "synthetic-user", user_id: "different-user" } }, 403],
    [{ adminError: { message: "synthetic database error" } }, 500],
  ]) {
    const f = middlewareFixture(options);
    const original = console.error;
    console.error = () => {};
    let response;
    try { response = await f.middleware(f.req); } finally { console.error = original; }
    assert.equal(response.status, expected);
    assert.equal(response.cookies.get("session"), undefined);
  }
});

test("admin context verifies identity and rejects inactive administrators", async () => {
  let active = true;
  let verified = 0;
  const context = load("lib/admin/context.ts", {
    "@/lib/supabase/env": env,
    "@/lib/supabase/server": { createSupabaseServerClient: () => ({ auth: {
      async getUser() { verified++; return { data: { user: { id: "synthetic-user", email: "u@example.test" } }, error: null }; },
    } }) },
    "@supabase/supabase-js": { createClient: () => ({ from: () => ({
      select() { return this; }, eq() { return this; },
      async maybeSingle() { return { data: { id: "admin", auth_uid: "synthetic-user", user_id: "synthetic-user",
        role: "CEO", status: active ? "active" : "inactive", city_ids: [] }, error: null }; },
    }) }) },
  });
  const success = await context.resolveAdminContext();
  assert.equal(success.ok, true);
  assert.equal(success.admin.role, "CEO");
  active = false;
  assert.deepEqual(await context.resolveAdminContext(), { ok: false, reason: "inactive" });
  assert.equal(verified, 2);
});

test("both shared adapters attempt writes and removals, which fail in a read-only render store", () => {
  for (const name of ["createSupabaseServerClient", "createSupabaseServerActionClient"]) {
    let adapter;
    const server = load("lib/supabase/server.ts", {
      "@/lib/supabase/env": env,
      "./env": env,
      "next/headers": { cookies: () => ({
        get: () => ({ value: "old" }),
        set: () => { throw new Error("Cookies can only be modified in a Server Action or Route Handler"); },
      }) },
      "@supabase/ssr": { createServerClient: (_url, _key, options) => { adapter = options.cookies; return {}; } },
    });
    server[name]();
    assert.equal(adapter.get("session"), "old");
    assert.throws(() => adapter.set("session", "new", {}), /Cookies can only be modified/);
    assert.throws(() => adapter.remove("session", {}), /Cookies can only be modified/);
  }
});

test("shared writable client forwards set and remove cookie options in route/action stores", () => {
  const writes = [];
  let adapter;
  const server = load("lib/supabase/server.ts", {
    "./env": env,
    "next/headers": { cookies: () => ({ get: () => ({ value: "old" }), set: (...args) => writes.push(args) }) },
    "@supabase/ssr": { createServerClient: (_url, _key, options) => { adapter = options.cookies; return {}; } },
  });
  server.createSupabaseServerClient();
  adapter.set("session", "new", { path: "/", httpOnly: true });
  adapter.remove("session", { path: "/", maxAge: 0 });
  assert.deepEqual(writes, [
    ["session", "new", { path: "/", httpOnly: true }],
    ["session", "", { path: "/", maxAge: 0 }],
  ]);
});

test("login and logout use writable cookies and retain their redirects", async () => {
  const previous = { url: process.env.NEXT_PUBLIC_SUPABASE_URL, key: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY };
  process.env.NEXT_PUBLIC_SUPABASE_URL = env.SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = env.SUPABASE_ANON_KEY;
  const writes = [];
  let clearedCityCookie = 0;
  const actions = load("app/admin/(auth)/actions.ts", {
    "@/lib/supabase/env": env,
    "@/lib/admin/cityCookie": { clearActiveCityCookie: () => { clearedCityCookie++; } },
    "next/headers": { cookies: () => ({ get: () => undefined, set: (...args) => writes.push(args) }) },
    "next/navigation": { redirect: (url) => { throw new Error(`redirect:${url}`); } },
    "@supabase/ssr": { createServerClient: (_url, _key, { cookies }) => ({ auth: {
      async signInWithPassword() {
        cookies.set("session", "signed-in", { path: "/" });
        return { data: { user: { id: "synthetic-user" } }, error: null };
      },
      async signOut() { cookies.remove("session", { path: "/", maxAge: 0 }); },
    } }) },
    "@supabase/supabase-js": { createClient: () => ({ from: () => ({
      select() { return this; }, eq() { return this; },
      async maybeSingle() { return { data: {
        status: "active", role: "CEO", auth_uid: "synthetic-user", user_id: "synthetic-user",
      }, error: null }; },
    }) }) },
  });
  try {
    const form = new FormData();
    form.set("email", "synthetic@example.test");
    form.set("password", "synthetic-password");
    form.set("next", "/admin/CEO");
    await assert.rejects(actions.loginAdminAction(form), /redirect:\/admin\/CEO/);
    await assert.rejects(actions.logoutAction(), /redirect:\/login/);
    assert.deepEqual(writes.map(([name, value]) => [name, value]), [["session", "signed-in"], ["session", ""]]);
    assert.equal(clearedCityCookie, 1);
  } finally {
    if (previous.url === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    else process.env.NEXT_PUBLIC_SUPABASE_URL = previous.url;
    if (previous.key === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    else process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = previous.key;
  }
});

test("invitation callback retains success and invalid-link redirects", async () => {
  let verified;
  const callback = load("app/auth/callback/route.ts", {
    "next/server": { NextResponse },
    "@/lib/supabase/server": { createSupabaseServerClient: () => ({ auth: {
      async verifyOtp(params) { verified = params; return { error: null }; },
    } }) },
  });
  const good = await callback.GET(new NextRequest("http://localhost/auth/callback?token_hash=synthetic&type=invite"));
  assert.equal(new URL(good.headers.get("location")).pathname, "/set-password");
  assert.deepEqual(verified, { token_hash: "synthetic", type: "invite" });
  const bad = await callback.GET(new NextRequest("http://localhost/auth/callback?type=invite"));
  assert.equal(new URL(bad.headers.get("location")).pathname, "/login");
});

test("contributor invitations require a trusted callback and pass it with contributor metadata", async () => {
  const previous = process.env.CONTRIBUTOR_INVITE_CALLBACK_URL;
  let createdClients = 0;
  let invitation;
  const row = { id: "profile", display_name: "Contributor", email: "contributor@example.test" };
  const client = {
    auth: { admin: {
      async listUsers() { return { data: { users: [] }, error: null }; },
      async inviteUserByEmail(...args) {
        invitation = args;
        return { data: { user: { id: "auth-user" } }, error: null };
      },
    } },
    from() {
      return {
        select() { return this; }, ilike() { return this; },
        async limit() { return { data: [], error: null }; },
        insert() { return this; }, update() { return this; }, eq() { return this; }, is() { return this; },
        async single() { return { data: row, error: null }; },
        async maybeSingle() { return { data: row, error: null }; },
      };
    },
    async rpc() { return { error: null }; },
  };
  const route = load("app/api/admin/contributors/route.ts", {
    "next/server": { NextResponse },
    "@/lib/admin/context": { getAdminContext: async () => ({ role: "CEO", user_id: "admin" }) },
    "@/lib/supabase/env": env,
    "@supabase/supabase-js": { createClient: () => { createdClients++; return client; } },
  });
  const request = () => new Request("https://untrusted.example/api/admin/contributors", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ display_name: "Contributor", email: row.email, city_id: null, avatar_url: null }),
  });
  const originalError = console.error;
  try {
    console.error = () => {};
    for (const value of ["", "https://admin.example.test/", "https://admin.example.test/auth/callback?other=1", "http://admin.example.test/auth/callback"]) {
      process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = value;
      assert.equal((await route.POST(request())).status, 503);
      assert.equal(createdClients, 0);
    }
    process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = "https://admin.example.test/auth/callback";
    const response = await route.POST(request());
    assert.equal(response.status, 201);
    assert.deepEqual(invitation, [row.email, {
      data: { account_type: "contributor" }, redirectTo: "https://admin.example.test/auth/callback",
    }]);
    assert.equal((await response.json()).invitation_sent, true);
  } finally {
    console.error = originalError;
    if (previous === undefined) delete process.env.CONTRIBUTOR_INVITE_CALLBACK_URL;
    else process.env.CONTRIBUTOR_INVITE_CALLBACK_URL = previous;
  }
});

test("admin invitations retain their existing Supabase call", async () => {
  let invitation;
  let inserted;
  const service = {
    auth: { admin: {
      async listUsers() { return { data: { users: [] }, error: null }; },
      async inviteUserByEmail(...args) {
        invitation = args;
        return { data: { user: { id: "admin-auth-user" } }, error: null };
      },
    } },
    from() {
      return {
        select() { return this; }, ilike() { return this; },
        async limit() { return { data: [], error: null }; },
        async insert(value) { inserted = value; return { error: null }; },
      };
    },
  };
  const route = load("app/api/admin/users/route.ts", {
    "next/server": { NextResponse },
    "@/lib/supabase/server": {},
    "@/lib/supabase/env": env,
    "@/lib/admin/context": { getAdminContext: async () => ({ role: "CEO", id: "admin" }) },
    "@/lib/admin/guards": {},
    "@supabase/supabase-js": { createClient: () => service },
  });
  const response = await route.POST(new Request("https://admin.example.test/api/admin/users", {
    method: "POST", headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "admin@example.test", role: "EDITOR" }),
  }));
  assert.equal(response.status, 200);
  assert.deepEqual(invitation, ["admin@example.test"]);
  assert.equal(inserted.auth_uid, "admin-auth-user");
});
