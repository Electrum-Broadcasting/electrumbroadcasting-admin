const test = require("node:test");
const assert = require("node:assert/strict");
const { createHmac } = require("node:crypto");
const http = require("node:http");
const { once } = require("node:events");
const { createClient } = require("@supabase/supabase-js");

const url = process.env.ADMIN_RPC_POSTGREST_URL;
const secret = "isolated-postgrest-test-secret-not-for-production";
const contributor = "00000000-0000-0000-0000-000000000201";
const actor = "00000000-0000-0000-0000-000000000001";
const admin = "00000000-0000-0000-0000-000000000101";

function jwt(role, sub, signingSecret = secret) {
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const unsigned = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    role, ...(sub ? { sub } : {}), exp: Math.floor(Date.now() / 1000) + 60,
  })}`;
  return `${unsigned}.${createHmac("sha256", signingSecret).update(unsigned).digest("base64url")}`;
}

async function rpc(name, token, body, extraHeaders = {}) {
  return fetch(`${url}/rpc/${name}`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}`, ...extraHeaders },
    body: JSON.stringify(body),
  });
}

test("forged service claims and untrusted headers cannot authorize contributor deletion",
  { skip: !url }, async () => {
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
    const body = {
      p_contributor_id: contributor, p_actor_user_id: actor, p_actor_admin_id: admin,
      p_actor_role: "CEO", p_reason: null,
    };
    const headers = {
      "x-admin-delete-authorization": "a".repeat(64),
      "x-forwarded-user": actor,
      "x-jwt-claim-role": "service_role",
      apikey: jwt("service_role", undefined, "attacker-controlled-signing-key"),
    };
    const forged = await rpc("admin_soft_delete_contributor",
      jwt("service_role", undefined, "attacker-controlled-signing-key"), body, headers);
    assert.equal(forged.status, 401);
    const anonymous = await rpc("admin_soft_delete_contributor", jwt("anon"), body, headers);
    assert.equal(anonymous.status, 401);
    assert.equal((await anonymous.json()).code, "42501");
    const authenticated = await rpc("admin_soft_delete_contributor", jwt("authenticated", actor), body, headers);
    assert.equal(authenticated.status, 403);
    assert.equal((await authenticated.json()).code, "42501");
  });

test("Supabase service client forwards the authorization header to PostgREST",
  { skip: !url }, async () => {
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
    const target = "00000000-0000-0000-0000-000000000202";
    const reason = "client test";
    const issued = await rpc("admin_prepare_contributor_soft_delete", jwt("authenticated", actor), {
      p_contributor_id: target, p_reason: reason,
    });
    assert.equal(issued.status, 200, await issued.clone().text());
    const authorization = await issued.json();
    const proxy = http.createServer((request, response) => {
      const upstream = http.request(`${url}${request.url.replace(/^\/rest\/v1/, "")}`, {
        method: request.method, headers: request.headers,
      }, (result) => {
        response.writeHead(result.statusCode, result.headers);
        result.pipe(response);
      });
      upstream.on("error", (error) => response.destroy(error));
      request.pipe(upstream);
    });
    proxy.listen(0, "127.0.0.1");
    await once(proxy, "listening");
    try {
      const client = createClient(`http://127.0.0.1:${proxy.address().port}`, jwt("service_role"), {
        auth: { persistSession: false, autoRefreshToken: false },
        global: { headers: { "x-admin-delete-authorization": authorization } },
      });
      const result = await client.rpc("admin_soft_delete_contributor", {
        p_contributor_id: target, p_actor_user_id: actor, p_actor_admin_id: admin,
        p_actor_role: "CEO", p_reason: reason,
      });
      assert.equal(result.error, null, JSON.stringify(result.error));
    } finally {
      await new Promise((resolve, reject) => proxy.close((error) => error ? reject(error) : resolve()));
    }
  });

test("PostgREST requires an authenticated authorization and service-only single-use deletion",
  { skip: !url }, async () => {
    assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
    const ceo = jwt("authenticated", actor);
    const cityAdmin = jwt("authenticated", "00000000-0000-0000-0000-000000000002");
    const service = jwt("service_role");
    const reason = "PostgREST test";
    const prepare = { p_contributor_id: contributor, p_reason: reason };
    const deletion = {
      p_contributor_id: contributor, p_actor_user_id: actor, p_actor_admin_id: admin,
      p_actor_role: "CEO", p_reason: reason,
    };

    assert.equal((await rpc("admin_prepare_contributor_soft_delete", cityAdmin, prepare)).ok, false);
    assert.equal((await rpc("admin_prepare_contributor_soft_delete", service, prepare)).ok, false);
    const issued = await rpc("admin_prepare_contributor_soft_delete", ceo, prepare);
    assert.equal(issued.status, 200, await issued.clone().text());
    const authorization = await issued.json();
    assert.match(authorization, /^[0-9a-f]{64}$/);
    const header = { "x-admin-delete-authorization": authorization };

    assert.equal((await rpc("admin_soft_delete_contributor", ceo, deletion, header)).ok, false);
    assert.equal((await rpc("admin_soft_delete_contributor", service, deletion)).ok, false);
    assert.equal((await rpc("admin_soft_delete_contributor",
      jwt("service_role", "00000000-0000-0000-0000-000000000002"), deletion, header)).ok, false);
    assert.equal((await rpc("admin_soft_delete_contributor", service, { ...deletion, p_reason: "other" }, header)).ok, false);
    const deleted = await rpc("admin_soft_delete_contributor", service, deletion, header);
    assert.equal(deleted.status, 204, await deleted.clone().text());
    assert.equal((await rpc("admin_soft_delete_contributor", service, deletion, header)).ok, false);
  });

test("PostgREST resolves both city-create overloads and preserves grants", { skip: !url }, async () => {
  assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/);
  const ceo = jwt("authenticated", actor);
  const service = jwt("service_role", actor);
  const ten = {
    p_name: "PostgREST Service City", p_slug: "postgrest-service", p_domain: "",
    p_status: "draft", p_incorporated_year: 1900, p_country: "US", p_state_province: "CA",
    p_latitude: 1, p_longitude: 2, p_population: 10,
  };
  assert.equal((await rpc("admin_create_city", ceo, ten)).ok, false);
  const serviceCity = await rpc("admin_create_city", service, ten);
  assert.equal(serviceCity.status, 200, await serviceCity.clone().text());
  assert.match(await serviceCity.json(), /^[0-9a-f-]{36}$/);

  const city = {
    name: "PostgREST City", slug: "postgrest-city", domain: "", status: "draft",
    incorporated_year: 1900, country: "US", state_province: "CA",
    latitude: 1, longitude: 2, population: 10, metadata: { source: "postgrest" },
  };
  const created = await rpc("admin_create_city", ceo, city);
  assert.equal(created.status, 200, await created.clone().text());
  const cityId = await created.json();
  const updated = await rpc("admin_update_city", ceo, { city_id: cityId, ...city, name: "Updated" });
  assert.equal(updated.status, 204, await updated.clone().text());
  const deleted = await rpc("admin_delete_city", ceo, { city_id: cityId, metadata: {} });
  assert.equal(deleted.status, 204, await deleted.clone().text());
});
