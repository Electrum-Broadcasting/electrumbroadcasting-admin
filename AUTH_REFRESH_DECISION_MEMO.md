# Authentication Refresh Decision Memo

Date: 2026-11-23. Scope: `electrumbroadcasting-admin` only. This memo makes
no implementation or deployment changes.

## Executive Summary

**Classification: combination of a correctness bug, a resilience/edge-case
issue, and an architectural violation.** A refresh-capable cookie adapter is
used during Server Component rendering even though that context cannot modify
cookies. A controlled reproduction demonstrates both an illegal write attempt
and lost refresh cookies. The fact that the trigger is conditional does not
make the behavior correct.

**Confidence in current production impact: low.** The user reports successful
production administration, ingestion, content management, workflow transitions
and deployment activity. Those reports establish successful operations, not
the absence or frequency of this failure. No production logs, session-age
distribution, incident rate, or deployment-route inventory were examined.

**Recommendation:** defer implementation until observed production impact and
the render-client failure contract are reviewed. If remediation is authorized,
prefer a narrowly scoped design where middleware owns pre-render refresh for
the actually deployed render routes, writable actions and Route Handlers retain
writable clients, and rendering cannot persist cookies. Decide and test how to
handle refresh requirements that still reach rendering; middleware coverage
alone is not a guarantee.

## Evidence and exact local sequence

The user identified `/` as the local failing route, but the original session
state and original full stack trace were not captured in this review. The
following sequence is **demonstrated with a synthetic expired session**, not
claimed as the exact unseen state of the original session:

1. A request to `/` carries an expired, refreshable Supabase session cookie.
   [`middleware.ts`](middleware.ts) matches only `/admin/:path*`, so this
   request does not go through its refresh logic.
2. Both [`app/layout.tsx`](app/layout.tsx) and [`app/page.tsx`](app/page.tsx)
   call [`getBrandSettings`](lib/settings/getBrandSettings.ts). That helper
   creates [`createSupabaseServerClient`](lib/supabase/server.ts).
3. Supabase initializes/loads the cookie-backed session. A session read can
   trigger a refresh; the synthetic auth service returns a new session.
4. Supabase's auth notification applies the new session to its cookie adapter.
   The adapter calls `cookieStore.set` in `lib/supabase/server.ts:16`, during
   Server Component rendering. Next rejects the write with **“Cookies can only
   be modified in a Server Action or Route Handler.”**
5. In the controlled test, `/` returns HTTP 200, logs the error and does not
   return a replacement session cookie. The asynchronous stack does not
   identify which of the two brand-setting callers caused each individual
   error.

The controlled [`auth-refresh.integration.test.cjs`](tests/auth-refresh.integration.test.cjs)
uses the local application and a loopback synthetic Supabase service; no real
credentials or production data are involved. It also demonstrates:

- On `/admin`, an expired synthetic session refreshes in middleware; the
  response contains the new cookie and downstream `getUser` sees the refreshed
  access token.
- A synthetic revoked session on `/admin` produces HTTP 500 and the same
  cookie-mutation error in this mock scenario. This is not proof of how every
  real revoked Supabase session behaves.
- Safety-route redirects and errors can discard cookies written to the
  middleware's original response.

The accepted [baseline](AUTH_BASELINE.md) records 20 passing baseline tests
and 92 passing auth/civic regression tests. Those tests are controlled
evidence, not production measurements.

## Production and normal admin usage

The reason production has continued to function **cannot be determined from
the available evidence**. The successful production activity reported by the
user is consistent with the system working in those operations; it does not
establish why or how frequently the defective path is encountered.

Repository and test evidence establishes mechanisms that can permit successful
requests, without establishing which occurred in production:

- `/admin/*` runs middleware `getSession`; the normal-response synthetic test
  shows a refresh can reach both the response and rendering.
- In the installed Next.js 14.2.20, middleware response cookies are merged
  into the downstream `cookies()` store. The application does not itself
  update `req.cookies`; replacement safety responses remain a demonstrated
  exception.
- If an available session does not require refresh or removal, the observed
  render-time cookie setter need not be invoked. No production session
  freshness data was reviewed.

Under normal authenticated admin usage, the middleware session-read path runs
for matching requests. Protected render paths such as
[`lib/admin/context.ts`](lib/admin/context.ts) also call `getUser`, which
loads the session and verifies the user. Supabase-backed data calls may load a
session as well. **A render-time cookie write is conditional**, not an
inevitable result of each request: it can arise when a render-side client
needs to refresh, remove or otherwise update a session. Its production
frequency is unknown and cannot be calculated from this repository.

## Installed Supabase behavior

The inspected installation is Next.js 14.2.20, `@supabase/ssr` 0.5.2 and
`@supabase/auth-js` / `@supabase/supabase-js` 2.112.0. These are installed
versions, not a guarantee about another deployment.

- `createServerClient` sets `autoRefreshToken: false` for its server client,
  but registers an auth-state listener. Its initial session emission loads the
  session; disabling background auto-refresh does **not** disable refresh
  during a session read.
- `getSession()`, `getUser()` without an explicit JWT, initial-session
  notification and data requests that obtain the session access token can
  load the session. In this installed version, a session inside a 90-second
  expiry margin can be refreshed. Explicit `refreshSession()` and an expired
  `setSession()` can also trigger refresh.
- Cookie **read** hooks run to obtain the session. A refresh request can reach
  Supabase and return rotated credentials **before** the cookie **write** hook
  is invoked. Rejecting that later write prevents cookie mutation, but does not
  undo a completed refresh.
- `getUser()` can also cause session removal after an invalid session response;
  handling refresh alone does not cover every attempted write.
- The default SSR client does not provide a demonstrated switch here that
  makes `getSession()` read an expired session while guaranteeing no refresh.
  Preventing refresh before it occurs requires a deliberately designed
  boundary or a different read strategy. Its compatibility and failure
  behavior have not been established by the current tests.

These observations come from the installed `@supabase/ssr` server-client and
cookie adapter, `@supabase/auth-js` session-loading and refresh code, and
`@supabase/supabase-js` access-token lookup. Do not treat
`getSession().user` as verified identity: current admin authorization uses
`getUser()` and the `admin_users` lookup.

## If middleware is authoritative, can rendering need refresh?

**Ideally not on the normal, successful, covered path; yes in practice it
must still be handled.** Next can propagate middleware-set cookies into
`cookies()` during the same render, and the synthetic normal admin test
demonstrates that path. But current middleware does not cover `/`, city paths
or other non-admin renders, and its safety branch can replace the cookie-bearing
response. Even after an authorized coverage and propagation change, refresh
failure, invalid or revoked sessions, token rotation, concurrent requests,
expiry during a long request, and response replacement remain cases to test.
This list identifies risks, not measured production incidents.

An intended middleware invariant is therefore not a sufficient reason for a
render client to silently discard cookie updates or assume refresh is
impossible. The precise exceptional-path behavior requires an explicit design
and integration tests.

## User-visible risk if unchanged

| Outcome | Evidence |
| --- | --- |
| Server logs an illegal cookie mutation while `/` returns HTTP 200 without a refreshed cookie. | **Demonstrated** with a synthetic expired session; not necessarily visible on that page. |
| Admin request returns HTTP 500 after a mocked revoked-session response. | **Demonstrated** in the synthetic revoked-session test; not verified against real Supabase or production. |
| Middleware safety redirect or error loses refreshed cookies. | **Demonstrated** in controlled tests; subsequent production consequences not measured. |
| Unexpected reauthentication, repeated refresh, stale session, intermittent failed page/action, or login loop. | **Plausible/theoretical** consequences of failed or lost propagation; none established here as a production incident. |
| Existing normal operations continue working. | **Reported** by the user for production; synthetic normal admin and action tests also pass, but do not validate production end-to-end. |

## Render client options

| Option | Behavior | Risk, compatibility and operational consequences |
| --- | --- | --- |
| **A. Fail before refresh is required** | Rendering reads valid sessions but explicitly fails when refresh or a session mutation would be needed; no token exchange is sent from render. | Strong boundary, but a write-hook-only exception is too late. Requires a supported, tested pre-refresh boundary or a distinct read design. Changes the new client's edge-case behavior and may produce user-visible errors or reauthentication unless recovery is designed. Existing writable clients must remain unchanged. |
| **B. Allow render refresh** | Use Supabase's normal session loading and refresh in render. | Best compatibility with session reads, but a normal cookie write is prohibited there. Throwing after refresh can strand rotated credentials; swallowing writes can hide desynchronization. Not sufficient by itself. |
| **C. Middleware-owned refresh with explicit exceptional recovery** | Refresh in a writable pre-render context; propagate cookies; rendering uses a read-only boundary with a defined failure/recovery path if session changes are still required. Actions and Route Handlers remain writable. | Preferred direction, but requires coordinated route coverage, response handling, and caller classification. Exceptional recovery, concurrency and real-session behavior are unresolved. Middleware expansion affects more requests and must be tested before deployment. |

Option C is an architecture direction, not an authorization to implement
Phase B or later phases. Neither a blanket silent catch nor a globally
read-only replacement for the existing shared server client is recommended.

## Risk assessment

| Risk | Assessment |
| --- | --- |
| Correctness and framework contract | **Confirmed locally:** render-time mutation is rejected by Next. |
| Session loss or desynchronization | **Demonstrated lost response cookies** in synthetic safety cases; actual user impact remains unmeasured. |
| Availability and authorization | **Synthetic admin 500 demonstrated**; real-world rate and severity unknown. Preserve `getUser`, active-admin and role checks in any later work. |
| Remediation regression | **Medium:** matcher changes, refresh failures, response replacement, cookie chunks, races and writable callbacks/actions have a broad interaction surface. |
| Production prevalence | **Unknown:** reported successful operations do not measure error rate or affected users. |

## Repository boundary

The findings above are from files present in **electrumbroadcasting-admin**.
That repository contains a root layout, `/`, public-named route groups, city
routes and civic routes; their presence here does not establish where each is
deployed. See [ADMIN_AUTH_SCOPE_REPORT.md](ADMIN_AUTH_SCOPE_REPORT.md).

**electrumbroadcasting-city** is a separate repository and was not inspected.
No claim is made about its clients, routes, production behavior, or ownership
of a deployment. No cross-repository changes are proposed.

## Recommendation, impact and rollback

1. First obtain sanitized, aggregate production evidence: error counts,
   affected route families, response status and relevant timing, without
   collecting cookies, access tokens or refresh tokens.
2. If a fix is authorized, prototype middleware-owned refresh and response
   propagation in an isolated environment, while retaining writable callback
   and action clients and existing authorization. Define the render-side
   refresh/removal failure contract before selecting its API.
3. Validate normal and exceptional sessions, simultaneous requests, cookie
   chunks/removals, redirects/errors, sign-in/out, OTP and password flows,
   admin permissions, and deployed route coverage. Do not deploy a partial
   split.

Expected user impact is **not quantifiable** from current evidence. A successful
fix should prevent the demonstrated failures; its own exceptional-path UX
depends on the decision and tests. Implementation complexity is **medium to
high** because the current server client is shared by render and writable
callers. Roll back a future isolated auth change as a coordinated deployment;
use [AUTH_ROLLBACK_REFERENCE.md](AUTH_ROLLBACK_REFERENCE.md) and preserve
unrelated work. Rollback restores the known defect and is containment, not
remediation.

## Open questions

- Are these exact package versions, route families and middleware matcher
  deployed in production?
- How many production requests log this error, on which route families, and
  are users affected? What is the rate relative to total traffic?
- What should a user see when refresh, session removal, or propagation fails
  before or during rendering?
- Can the chosen render boundary prevent a token exchange before it occurs,
  while preserving required read and `getUser` behavior?
- How do real Supabase token rotation, revoked sessions, concurrent requests,
  and chunked cookies behave in the intended deployment?
- Which admin-repository public/city routes are actually deployed and require
  middleware coverage?

Phase B remains paused; later phases remain unauthorized pending review.

**Based on available evidence, this issue is classified as a combination of a
correctness bug, resilience issue, and architectural violation, and
production-impact confidence is low: the defect is reproducible with
synthetic sessions, but production failures and frequency have not been
measured.**
