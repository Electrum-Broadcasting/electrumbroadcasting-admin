# Authentication baseline

Baseline recorded 2026-11-23 at repository HEAD
`5187fa1d54e9a94a5c2d6fe0d89506617b8bfcce`. This is a description of
current behavior, not an authorization to change it. The working tree also
contains separate, uncommitted workflow-presentation changes.

## Clients and refresh

| Component | Current responsibility |
| --- | --- |
| [Middleware](middleware.ts) | Matches `/admin/:path*`, reads request cookies, calls `auth.getSession()` and writes Supabase cookie updates to its response. The returned `getSession` error is not inspected. A safety-route branch calls `getUser()` and checks an admin row. |
| [Server clients](lib/supabase/server.ts) | `createSupabaseServerClient` and `createSupabaseServerActionClient` both use the anonymous key and the same writable `cookies()` adapter. Both can read the caller's Supabase cookies and set or remove them; the former is also called during Server Component rendering. |
| [Browser client](lib/supabase/client.ts) | Creates a Supabase SSR browser client with browser-side session storage and refresh. |
| [Admin context](lib/admin/context.ts) | Calls `getUser()` on the cookie-aware client, then uses a separate service-role client to look up the active admin and role. |
| [Admin guards](lib/admin/guards.ts) | Apply existing role and city checks to admin context. |

Supabase may refresh while loading an expired session even though its server
client disables background auto-refresh. A refresh or removal during a Server
Component render can call `cookieStore.set`, which Next rejects. For `/`, the
root layout and home page both call [getBrandSettings](lib/settings/getBrandSettings.ts),
which creates this server client.

The middleware only mutates response cookies in application code. Installed
Next.js 14.2.20 merges middleware-set cookies into the downstream `cookies()`
store on normal responses. This behavior is version-specific; it does not mean
every replacement response or cookie shape is safe.

## Authentication flows

- **Login:** [loginAdminAction](app/admin/(auth)/actions.ts) signs in with
  Supabase, checks for an active `admin_users` row using a service-role client,
  signs out on failure, and redirects to a validated admin destination.
- **Logout:** the same file's `logoutAction` signs out using its writable
  cookie adapter and redirects to `/login`.
- **Invitation callback:** [callback route](app/auth/callback/route.ts)
  accepts an invitation token hash, calls `verifyOtp` using the shared
  writable server client, and redirects to `/set-password`; invalid links go
  to `/login`.
- **Invitation password:** [set-password page](app/set-password/page.tsx)
  checks the session; [action](app/set-password/actions.ts) validates the
  password, calls `updateUser`, signs out, and redirects to login.
- **Legacy reset:** [reset action](app/admin/(auth)/reset-password/actions.ts)
  checks an `admin_password_resets` record and updates a stored password hash.
  [Admin update-password action](app/admin/update-password/actions.ts) is a
  separate flow that reads and clears `admin_session` and updates the configured
  CEO's password. These are not the reproduced Supabase cookie writer.

## Known baseline risks

- Public and city renders do not run the admin-only middleware. An expired
  session can refresh during rendering and hit the forbidden cookie setter.
- Middleware safety redirects and error responses replace the response that
  received refreshed cookies, so those cookies are lost.
- Middleware does not explicitly update `req.cookies`; the observed normal
  admin render propagation relies on Next's middleware-cookie merge.
- Expired, invalid, revoked, chunked, and concurrent sessions have different
  behavior; a successful HTTP response alone is not proof of a healthy session.
- Shared helpers serve both rendering and writable actions/routes. Globally
  making the shared client read-only would break writable flows.

## Reproduction and tests

Prerequisites: the existing `node_modules`, Node.js with built-in `fetch` and
`node:test`, and permission to bind loopback ports. No external Supabase account,
credentials, real user session, or database is used.

```sh
node --test tests/auth-refresh.test.cjs tests/auth-refresh.integration.test.cjs
```

The integration test copies the current app and relevant configuration to a
temporary directory, links only installed dependencies, starts Next on loopback,
and runs a synthetic loopback Supabase service with synthetic keys and cookies.
It cleans up its own child process, service, and temporary directory. It does
not load `.env.local` or modify the repository's `.next` directory.

The matrix runs anonymous, unexpired valid, expired refreshable, unexpired
invalid, and unexpired revoked synthetic sessions against `/`, `/admin`,
`/seattle/places`, and `/about`. The mock rejects invalid and revoked access
tokens at `getUser`; only the admin route in this matrix verifies identity.
Invalid refresh is separately exercised on `/admin`. The scenarios describe the
mock's behavior, not a complete simulation of Supabase revocation or RLS.

On the current baseline the expired `/` request receives HTTP 200 without a
replacement session cookie, while the server logs the cookie-mutation error.
The test asserts that error rather than suppressing it. Expired `/admin`
receives a refreshed cookie and the downstream `getUser` sees the refreshed
token. The synthetic revoked `/admin` currently produces HTTP 500 and the same
render-time cookie error. The test also reproduces loss of refreshed cookies on
safety redirects and errors.

The integration suite submits real server-action forms for login, logout and
invitation password setting, and invokes the real callback route, all against
the mock. The unit suite separately tests middleware, writable and read-only
cookie contexts, and admin checks. These are not browser, real Supabase, RLS,
or production end-to-end tests.

For a future remediation, run the target acceptance checks explicitly:

```sh
AUTH_EXPECT_FIXED=1 node --test tests/auth-refresh.integration.test.cjs
```

This command **fails on the current baseline**: it expects successful public
refresh propagation without the prohibited mutation, a revoked admin session
to reach the login outcome, and preservation of safety-response cookies.
Baseline characterization assertions, including the unit tests that deliberately
assert today's defects, must be updated alongside any authorized fix; a passing
baseline alone does not establish that remediation is complete.

## Phase A validation report

- The baseline command passed 20 tests, including the 20-route scenario matrix
  and real Next action/callback requests against synthetic services.
- Authentication, civic client/mutation, relationship and panorama tests were
  run together: 92 passed. These include the pre-existing uncommitted workflow
  presentation tests.
- The future-fix acceptance command was deliberately run against the baseline
  and failed on the expired-render, revoked-admin and safety-response cases.
- Login, logout, callback, password setting, active/inactive admin checks and
  admin routing were exercised in mocks; civic behavior was covered by existing
  automated tests. No real credentials, browser interaction, production
  Supabase, deployed environment, or real database was tested. Consequently
  these results do not prove live authentication, RLS or visual UI behavior.
- No production authentication source was changed in Phase A.
