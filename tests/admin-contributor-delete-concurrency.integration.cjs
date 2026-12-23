const test = require("node:test");
const assert = require("node:assert/strict");
const { spawn, spawnSync } = require("node:child_process");
const { once } = require("node:events");

const enabled = process.env.ADMIN_RPC_ISOLATED_TEST === "1";
const contributor = "00000000-0000-0000-0000-000000000209";
const actor = "00000000-0000-0000-0000-000000000001";
const admin = "00000000-0000-0000-0000-000000000101";

function psql(sql) {
  const result = spawnSync("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1"], {
    input: sql, encoding: "utf8", env: process.env,
  });
  if (result.status !== 0) throw new Error(result.stderr || result.error?.message);
  return result.stdout.trim();
}

function startPsql(sql) {
  const child = spawn("psql", ["-X", "-qAt", "-v", "ON_ERROR_STOP=1"], {
    env: process.env, stdio: ["pipe", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  child.stdin.end(sql);
  return { child, output: () => ({ stdout, stderr }) };
}

test("a single-use authorization cannot be consumed concurrently", { skip: !enabled, timeout: 15000 }, async () => {
  assert.ok(
    process.env.PGHOST?.startsWith("/") || process.env.PGHOST === "127.0.0.1",
    "isolated Unix-socket or loopback database required",
  );
  assert.ok(process.env.PGDATABASE?.startsWith("admin_rpc_test_"), "isolated test database required");
  psql(`INSERT INTO public.contributors(id, city_id, is_active) VALUES
    ('${contributor}', '00000000-0000-0000-0000-000000000301', true);`);
  const token = psql(`SET ROLE authenticated;
    SELECT set_config('request.jwt.claim.sub', '${actor}', false);
    SELECT public.admin_prepare_contributor_soft_delete('${contributor}', 'concurrency');`).split("\n").at(-1);
  assert.match(token, /^[0-9a-f]{64}$/);

  const call = `SET ROLE service_role;
    SELECT set_config('request.headers', '{"x-admin-delete-authorization":"${token}"}', false);
    SELECT public.admin_soft_delete_contributor('${contributor}', '${actor}', '${admin}', 'CEO', 'concurrency');`;
  const first = startPsql(`BEGIN; ${call} SELECT 'FIRST_CONSUMED'; SELECT pg_sleep(1); COMMIT;`);
  const firstExited = once(first.child, "close");
  const readyDeadline = Date.now() + 5000;
  while (!first.output().stdout.includes("FIRST_CONSUMED")) {
    if (first.child.exitCode !== null || Date.now() > readyDeadline) {
      first.child.kill();
      throw new Error(`First consumer did not hold the transaction: ${first.output().stderr}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  const second = startPsql(call);
  const secondExited = once(second.child, "close");
  const [[firstCode], [secondCode]] = await Promise.all([firstExited, secondExited]);
  assert.equal(firstCode, 0, first.output().stderr);
  assert.notEqual(secondCode, 0);
  assert.match(second.output().stderr, /Invalid or expired contributor deletion authorization/);
  assert.equal(psql(`SELECT count(*) FROM public.admin_action_logs
    WHERE entity_id='${contributor}' AND action='contributor_soft_deleted';`), "1");
  assert.equal(psql(`SELECT count(*) FROM public.admin_contributor_delete_authorizations
    WHERE token_hash=sha256(decode('${token}','hex'));`), "0");
});

test("provisioning rollback authorization is consumed by exactly one concurrent caller", {
  skip: !enabled,
  timeout: 15000,
}, async () => {
  assert.ok(
    process.env.PGHOST?.startsWith("/") || process.env.PGHOST === "127.0.0.1",
    "isolated Unix-socket or loopback database required",
  );
  assert.ok(process.env.PGDATABASE?.startsWith("admin_rpc_test_"), "isolated test database required");

  const email = `rollback-${Date.now()}@example.test`;
  const begin = JSON.parse(psql(`SET ROLE service_role;
    SELECT public.admin_begin_contributor_provisioning(
      'Concurrent Rollback', '${email}', '', NULL, NULL, true,
      '${admin}', '${actor}'
    );`));
  assert.match(begin.operation_id, /^[0-9a-f-]{36}$/i);
  assert.match(begin.rollback_token, /^[0-9a-f]{64}$/);

  const call = `SET ROLE service_role;
    SELECT public.admin_rollback_contributor_provisioning(
      '${begin.operation_id}', '${begin.rollback_token}'
    );`;
  const first = startPsql(`BEGIN; ${call} RESET ROLE;
    SELECT 'FIRST_ROLLBACK_COMPLETE'; SELECT pg_sleep(1); COMMIT;`);
  const firstExited = once(first.child, "close");
  const readyDeadline = Date.now() + 5000;
  while (!first.output().stdout.includes("FIRST_ROLLBACK_COMPLETE")) {
    if (first.child.exitCode !== null || Date.now() > readyDeadline) {
      first.child.kill();
      throw new Error(`First rollback did not hold its transaction: ${first.output().stderr}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 20));
  }

  const second = startPsql(call);
  const secondExited = once(second.child, "close");
  const [[firstCode], [secondCode]] = await Promise.all([firstExited, secondExited]);
  assert.equal(firstCode, 0, first.output().stderr);
  assert.notEqual(secondCode, 0);
  assert.match(second.output().stderr, /Contributor provisioning rollback authorization was already consumed/);
  assert.equal(psql(`SELECT count(*) FROM public.contributors WHERE email='${email}';`), "0");
  assert.equal(psql(`SELECT count(*) FROM public.contributor_provisioning_operations
    WHERE operation_id='${begin.operation_id}' AND status='rolled_back';`), "1");
});
