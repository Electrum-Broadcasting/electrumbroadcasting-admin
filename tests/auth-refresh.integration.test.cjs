const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const net = require("node:net");
const { spawn } = require("node:child_process");
const { once } = require("node:events");

const root = path.resolve(__dirname, "..");
const user = { id: "11111111-1111-4111-8111-111111111111", aud: "authenticated",
  role: "authenticated", email: "synthetic@example.test" };
const contributor = { ...user, id: "22222222-2222-4222-8222-222222222222",
  email: "contributor@example.test", user_metadata: { account_type: "contributor" } };
const mutationError = "Cookies can only be modified in a Server Action or Route Handler";
const routes = ["/", "/admin", "/seattle/places", "/seattle/places/create",
  "/seattle/places/example/edit", "/seattle/places/example", "/about"];
const expectFixed = process.env.AUTH_EXPECT_FIXED === "1";

function session(access, refresh, expiresAt) {
  const data = { access_token: access, refresh_token: refresh, expires_at: expiresAt,
    expires_in: 3600, token_type: "bearer", user };
  return "sb-127-auth-token=base64-" + Buffer.from(JSON.stringify(data)).toString("base64url");
}

function mockSupabase() {
  const calls = [];
  let adminError = false;
  let contributorDenied = false;
  let contributorPassword = null;
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    const url = new URL(req.url, "http://127.0.0.1");
    const token = req.headers.authorization?.replace(/^Bearer /, "");
    calls.push({ method: req.method, path: url.pathname, token, body });
    res.setHeader("Content-Type", "application/json");
    if (url.pathname === "/auth/v1/verify" ||
        (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "password")) {
      const params = JSON.parse(body);
      const isContributor = params.token_hash === "synthetic-contributor" || params.email === contributor.email;
      if (url.pathname === "/auth/v1/token" && isContributor && params.password !== contributorPassword) {
        res.writeHead(400).end(JSON.stringify({ error_code: "invalid_credentials", msg: "Invalid login credentials" }));
        return;
      }
      res.end(JSON.stringify({ access_token: isContributor ? "synthetic-contributor" : "synthetic-valid",
        refresh_token: "synthetic-refresh", expires_in: 3600,
        expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: "bearer",
        user: isContributor ? contributor : user }));
    } else if (url.pathname === "/auth/v1/logout") {
      res.end("{}");
    } else if (url.pathname === "/auth/v1/token") {
      const request = JSON.parse(body);
      if (!["synthetic-refresh", "synthetic-revoked-refresh"].includes(request.refresh_token)) {
        res.writeHead(400).end(JSON.stringify({ code: 400, error_code: "refresh_token_not_found",
          msg: "Synthetic refresh token is invalid" }));
        return;
      }
      res.end(JSON.stringify({ access_token: request.refresh_token === "synthetic-revoked-refresh"
        ? "synthetic-revoked" : "synthetic-renewed", refresh_token: "synthetic-new-refresh",
        expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, token_type: "bearer", user }));
    } else if (url.pathname === "/auth/v1/user") {
      if (token === "synthetic-revoked") {
        res.writeHead(401).end(JSON.stringify({ code: 401, error_code: "session_not_found",
          msg: "Synthetic session was revoked" }));
      } else if (["synthetic-valid", "synthetic-renewed", "synthetic-contributor"].includes(token)) {
        if (token === "synthetic-contributor" && req.method === "PUT") {
          contributorPassword = JSON.parse(body).password;
        }
        res.end(JSON.stringify(token === "synthetic-contributor" ? contributor : user));
      } else {
        res.writeHead(401).end(JSON.stringify({ msg: "Synthetic token is not recognized" }));
      }
    } else if (url.pathname === "/rest/v1/global_brand_settings") {
      res.end(JSON.stringify({ primary_color: "#000000", secondary_color: "#ffffff" }));
    } else if (url.pathname === "/rest/v1/global_content_settings") {
      res.end(JSON.stringify({ about_html: "<p>Diagnostic content</p>" }));
    } else if (url.pathname === "/rest/v1/admin_users") {
      if (adminError) {
        res.writeHead(500).end(JSON.stringify({ message: "Synthetic admin lookup failure" }));
        return;
      }
      res.end(JSON.stringify([{ id: user.id, auth_uid: user.id, user_id: user.id, email: user.email,
        role: "CEO", status: "active", city_ids: [], primary_city_slug: null }]));
    } else if (url.pathname === "/rest/v1/rpc/get_contributor_stories") {
      if (contributorDenied) {
        res.writeHead(403).end(JSON.stringify({ message: "active, verified Contributor required" }));
      } else {
        res.end("[]");
      }
    } else if (["/rest/v1/civic_stories", "/rest/v1/admin_override_logs"].includes(url.pathname)) {
      res.end("[]");
    } else {
      res.writeHead(404).end(JSON.stringify({ message: `Unexpected mock path ${url.pathname}` }));
    }
  });
  return { server, calls, setAdminError: (value) => { adminError = value; },
    setContributorDenied: (value) => { contributorDenied = value; } };
}

async function unusedPort() {
  const server = net.createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const port = server.address().port;
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

async function waitForReady(child, getOutput) {
  const deadline = Date.now() + 30000;
  while (Date.now() < deadline) {
    if (getOutput().includes("Ready in")) return;
    if (child.exitCode !== null) throw new Error(`Next exited before readiness:\n${getOutput()}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`Timed out waiting for isolated Next server:\n${getOutput()}`);
}

test("isolated real Next and synthetic Supabase reproduce the authentication baseline", { timeout: 180000 }, async (t) => {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), "electrum-auth-baseline-"));
  const mock = mockSupabase();
  let child;
  let output = "";
  t.after(async () => {
    if (child && child.exitCode === null && child.signalCode === null) {
      const exited = once(child, "exit");
      child.kill("SIGTERM");
      let timeout;
      await Promise.race([exited, new Promise((resolve) => { timeout = setTimeout(resolve, 5000); })]);
      clearTimeout(timeout);
      if (child.exitCode === null && child.signalCode === null) {
        child.kill("SIGKILL");
        await once(child, "exit");
      }
    }
    if (mock.server.listening) await new Promise((resolve) => mock.server.close(resolve));
    fs.rmSync(temp, { recursive: true, force: true });
  });

  for (const name of ["app", "lib", "components", "hooks", "themes"]) {
    fs.cpSync(path.join(root, name), path.join(temp, name), { recursive: true });
  }
  fs.symlinkSync(path.join(root, "node_modules"), path.join(temp, "node_modules"), "dir");
  for (const name of ["middleware.ts", "tsconfig.json", "next.config.mjs", "package.json",
    "postcss.config.mjs", "tailwind.config.ts", "global.d.ts"]) {
    fs.copyFileSync(path.join(root, name), path.join(temp, name));
  }
  mock.server.listen(0, "127.0.0.1");
  await once(mock.server, "listening");
  const mockPort = mock.server.address().port;
  const nextPort = await unusedPort();
  child = spawn(process.execPath, [require.resolve("next/dist/bin/next"), "dev",
    "--hostname", "127.0.0.1", "--port", String(nextPort)], {
    cwd: temp,
    env: { PATH: process.env.PATH, HOME: temp, NODE_ENV: "development", NEXT_TELEMETRY_DISABLED: "1",
      NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${mockPort}`,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "synthetic-anon", SUPABASE_SERVICE_ROLE_KEY: "synthetic-service" },
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.on("data", (chunk) => { output += chunk.toString(); });
  child.stderr.on("data", (chunk) => { output += chunk.toString(); });
  await waitForReady(child, () => output);
  const base = `http://127.0.0.1:${nextPort}`;
  const request = (route, cookie) => fetch(base + route, {
    headers: cookie ? { cookie } : {}, redirect: "manual", signal: AbortSignal.timeout(60000),
  });
  const now = Math.floor(Date.now() / 1000);
  const scenarios = [
    ["anonymous", undefined],
    ["valid", session("synthetic-valid", "synthetic-refresh", now + 3600)],
    ["expired", session("synthetic-expired", "synthetic-refresh", now - 3600)],
    ["invalid", session("synthetic-invalid", "synthetic-invalid-refresh", now + 3600)],
    ["revoked", session("synthetic-revoked", "synthetic-refresh", now + 3600)],
  ];

  for (const [scenario, cookie] of scenarios) {
    await t.test(`${scenario} session on public, admin, city and content routes`, async () => {
      for (const route of routes) {
        const before = mock.calls.length;
        const logBefore = output.length;
        const response = await request(route, cookie);
        await response.text();
        await new Promise((resolve) => setTimeout(resolve, 100));
        const calls = mock.calls.slice(before);
        const refreshes = calls.filter((call) => call.path === "/auth/v1/token");
        if (expectFixed && scenario === "expired") {
          assert.doesNotMatch(output.slice(logBefore), /unhandledRejection/);
        }
        if (route === "/admin") {
          if (scenario === "revoked" && !expectFixed) {
            assert.equal(response.status, 500, output.slice(logBefore));
            assert.match(output.slice(logBefore), new RegExp(mutationError));
          } else if (scenario === "anonymous" || scenario === "invalid" || scenario === "revoked") {
            assert.match(response.headers.get("location") || "", /\/login/);
          } else {
            assert.match(response.headers.get("location") || "", /\/admin\/CEO/);
          }
        } else {
          assert.equal(response.status, 200, `${scenario} ${route}: ${response.status}`);
        }
        if (route.startsWith("/seattle")) {
          assert.ok(!calls.some((call) => call.path === "/auth/v1/user" || call.path === "/rest/v1/admin_users"),
            `${scenario} ${route} must not resolve identity during server render`);
        }
        if (scenario === "expired") {
          assert.ok(refreshes.length >= 1, `${scenario} ${route} should refresh`);
          if (route === "/admin") {
            assert.match(response.headers.get("set-cookie") || "", /sb-127-auth-token=/);
            assert.ok(calls.some((call) => call.path === "/auth/v1/user" && call.token === "synthetic-renewed"),
              "admin rendering should use the refreshed session");
          }
          if (route !== "/admin" && expectFixed) {
            assert.doesNotMatch(output.slice(logBefore), new RegExp(mutationError));
            assert.match(response.headers.get("set-cookie") || "", /sb-127-auth-token=/);
          } else if (route === "/") {
            assert.match(output.slice(logBefore), new RegExp(mutationError));
            assert.equal(response.headers.get("set-cookie"), null);
          }
        }
        if (scenario === "valid" || scenario === "anonymous" || scenario === "revoked" || scenario === "invalid") {
          assert.equal(refreshes.length, 0, `${scenario} ${route} should not refresh`);
        }
        if (["invalid", "revoked"].includes(scenario) && route === "/admin") {
          assert.ok(calls.some((call) => call.path === "/auth/v1/user" && call.token === `synthetic-${scenario}`));
        }
      }
    });
  }
  await t.test("shell identity endpoint responses and session effects", async () => {
    const expected = {
      anonymous: { status: 401 }, valid: { status: 200 },
      expired: { status: 200, refreshed: true }, invalid: { status: 401 },
      revoked: { status: 401, cleared: true },
    };
    for (const [scenario, cookie] of scenarios) {
      const response = await request("/api/admin/shell-identity", cookie);
      const body = await response.json();
      const want = expected[scenario];
      const setCookie = response.headers.get("set-cookie") || "";
      assert.equal(response.status, want.status, `${scenario}: ${JSON.stringify(body)}`);
      assert.equal(response.headers.get("cache-control"), "no-store");
      if (want.status === 200) {
        assert.deepEqual(body, { email: user.email, role: "CEO" });
      } else {
        assert.equal(body.email, undefined);
      }
      if (want.refreshed) assert.match(setCookie, /sb-127-auth-token=[^;]+/);
      else if (want.cleared) assert.match(setCookie, /sb-127-auth-token=;[^,]*max-age=0/i);
      else assert.equal(setCookie, "");
    }
    mock.setAdminError(true);
    try {
      const response = await request("/api/admin/shell-identity",
        session("synthetic-valid", "synthetic-refresh", now + 3600));
      assert.equal(response.status, 403);
    } finally {
      mock.setAdminError(false);
    }
  });

  await t.test("invalid refresh token is rejected by the middleware", async () => {
    const cookie = session("synthetic-expired", "synthetic-invalid-refresh", now - 3600);
    const before = mock.calls.length;
    const response = await request("/admin", cookie);
    await response.text();
    assert.ok(mock.calls.slice(before).some((call) => call.path === "/auth/v1/token"));
    assert.match(response.headers.get("location") || "", /\/login/);
  });

  await t.test("safety redirect and error response cookie propagation", async () => {
    for (const [refresh, failAdmin, expected] of [
      ["synthetic-revoked-refresh", false, 307],
      ["synthetic-refresh", true, 500],
    ]) {
      mock.setAdminError(failAdmin);
      try {
        const before = mock.calls.length;
        const cookie = session("synthetic-expired", refresh, now - 3600);
        const response = await request("/admin/cities/example/safety", cookie);
        await response.text();
        assert.equal(response.status, expected);
        assert.ok(mock.calls.slice(before).some((call) => call.path === "/auth/v1/token"));
        if (expectFixed) assert.match(response.headers.get("set-cookie") || "", /sb-127-auth-token=/);
        else assert.equal(response.headers.get("set-cookie"), null);
      } finally {
        mock.setAdminError(false);
      }
    }
  });

  await t.test("invitation callback writes its session cookie in a route handler", async () => {
    const response = await request("/auth/callback?token_hash=synthetic&type=invite");
    assert.equal(response.status, 307);
    assert.equal(new URL(response.headers.get("location")).pathname, "/set-password");
    assert.match(response.headers.get("set-cookie") || "", /sb-127-auth-token=[^;]+/);
  });

  async function submitAction(route, cookie, fields, button) {
    const page = await request(route, cookie);
    const html = await page.text();
    assert.equal(page.status, 200, `Could not load ${route}`);
    const forms = [...html.matchAll(/<form\b[\s\S]*?<\/form>/g)].map((match) => match[0]);
    const form = forms.find((value) => value.includes(button));
    assert.ok(form, `Could not find ${button} form on ${route}`);
    const action = form.match(/name="(\$ACTION_ID_[^"]+)"/);
    assert.ok(action, `Could not find server action on ${route}`);
    const body = new FormData();
    body.set(action[1], "");
    for (const [name, value] of Object.entries(fields)) body.set(name, value);
    return fetch(base + route, {
      method: "POST", headers: { origin: base, ...(cookie ? { cookie } : {}) },
      body, redirect: "manual", signal: AbortSignal.timeout(60000),
    });
  }

  await t.test("contributor invitation, password setup, login, and route protection", async () => {
    const beforePublicLogin = mock.calls.length;
    const publicLogin = await request("/contributor/login");
    assert.equal(publicLogin.status, 200);
    assert.match(await publicLogin.text(), /Contributor sign in/);
    assert.ok(!mock.calls.slice(beforePublicLogin).some((call) => call.path === "/auth/v1/user"));
    const protectedPage = await request("/contributor/stories");
    assert.equal(protectedPage.status, 307);
    assert.match(protectedPage.headers.get("location") || "", /\/contributor\/login$/);

    const callback = await request("/auth/callback?token_hash=synthetic-contributor&type=invite");
    assert.equal(callback.status, 307);
    assert.equal(new URL(callback.headers.get("location")).pathname, "/set-password");
    const invitationCookie = (callback.headers.get("set-cookie") || "").match(/sb-127-auth-token=[^;]+/)?.[0];
    assert.ok(invitationCookie);
    const beforePassword = mock.calls.length;
    const password = await submitAction("/set-password", invitationCookie, {
      password: "SyntheticPassword1!", confirm: "SyntheticPassword1!",
    }, "Set Password");
    assert.equal(password.status, 303);
    assert.match(password.headers.get("location") || "", /\/contributor\/login$/);
    assert.match(password.headers.get("set-cookie") || "", /sb-127-auth-token=;[^,]*max-age=0/i);
    const passwordCalls = mock.calls.slice(beforePassword);
    const updateIndex = passwordCalls.findIndex((call) => call.path === "/auth/v1/user" && call.method === "PUT");
    const logoutIndex = passwordCalls.findIndex((call) => call.path === "/auth/v1/logout");
    assert.ok(updateIndex >= 0 && logoutIndex > updateIndex);
    const redirectedLogin = await request(new URL(password.headers.get("location"), base).pathname);
    assert.equal(redirectedLogin.status, 200);
    assert.match(await redirectedLogin.text(), /Contributor sign in/);

    const beforeInvalidLogin = mock.calls.length;
    const invalidLogin = await submitAction("/contributor/login", undefined, {
      email: contributor.email, password: "WrongPassword1!",
    }, "Sign in");
    assert.equal(invalidLogin.status, 303);
    assert.match(invalidLogin.headers.get("location") || "", /\/contributor\/login\?error=credentials$/);
    assert.ok(!mock.calls.slice(beforeInvalidLogin).some((call) => call.path === "/rest/v1/rpc/get_contributor_stories"));

    const login = await submitAction("/contributor/login", undefined, {
      email: contributor.email, password: "SyntheticPassword1!",
    }, "Sign in");
    assert.equal(login.status, 303);
    assert.match(login.headers.get("location") || "", /\/contributor\/stories$/);
    const loginCookie = (login.headers.get("set-cookie") || "").match(/sb-127-auth-token=[^;]+/)?.[0];
    assert.ok(loginCookie);
    const stories = await request("/contributor/stories", loginCookie);
    assert.equal(stories.status, 200);
    assert.match(await stories.text(), /My Stories/);

    mock.setContributorDenied(true);
    try {
      const denied = await request("/contributor/stories", loginCookie);
      assert.equal(denied.status, 307);
      assert.match(denied.headers.get("location") || "", /\/contributor\/login\?error=access$/);
      const deniedLogin = await submitAction("/contributor/login", undefined, {
        email: contributor.email, password: "SyntheticPassword1!",
      }, "Sign in");
      assert.equal(deniedLogin.status, 303);
      assert.match(deniedLogin.headers.get("location") || "", /\/contributor\/login\?error=access$/);
    } finally {
      mock.setContributorDenied(false);
    }
  });

  await t.test("login and logout server actions write cookies and preserve redirects", async () => {
    const login = await submitAction("/login", undefined, {
      email: user.email, password: "SyntheticPassword1!", next: "/admin",
    }, "Sign In");
    assert.equal(login.status, 303);
    assert.match(login.headers.get("location") || "", /\/admin$/);
    assert.match(login.headers.get("set-cookie") || "", /sb-127-auth-token=[^;]+/);
    const cookie = session("synthetic-valid", "synthetic-refresh", now + 3600);
    const logout = await submitAction("/admin/CEO", cookie, {}, "Log out");
    assert.equal(logout.status, 303);
    assert.match(logout.headers.get("location") || "", /\/login$/);
    assert.match(logout.headers.get("set-cookie") || "", /sb-127-auth-token=;[^,]*max-age=0/i);
  });

  await t.test("password action updates the user and signs out", async () => {
    const cookie = session("synthetic-valid", "synthetic-refresh", now + 3600);
    const before = mock.calls.length;
    const response = await submitAction("/set-password", cookie, {
      password: "SyntheticPassword1!", confirm: "SyntheticPassword1!",
    }, "Set Password");
    assert.equal(response.status, 303);
    assert.match(response.headers.get("location") || "", /\/login\?success=/);
    assert.ok(mock.calls.slice(before).some((call) => call.path === "/auth/v1/user" && call.method === "PUT"));
    assert.ok(mock.calls.slice(before).some((call) => call.path === "/auth/v1/logout"));
    assert.match(response.headers.get("set-cookie") || "", /sb-127-auth-token=;[^,]*max-age=0/i);
  });
});
