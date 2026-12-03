# P3.1A Identity Delivery Assessment

Status: assessment only, 2026-12-03. Source reviewed at `39b1a32` plus the
uncommitted P3.1 pilot records. This is not a production, deployed-artifact,
real-Supabase or RLS audit. No implementation is authorized by this document.
It adds only this file to the repository.

## Summary Answers

1. **What caused the 200 → 500 regression?** Not the shell, not the admin
   lookup and not any role logic. The probe made a Server Component layout
   *await* a cookie-aware Supabase auth call on a route outside the middleware
   matcher. In Next 14.2.20 a Server Component cannot write cookies. When that
   call refreshes (expired) or removes (revoked) the session, Supabase's cookie
   adapter calls `cookieStore.set`, Next throws, and Supabase re-throws it to
   the awaiting caller. Today's city routes never await identity on the
   server, so the same illegal write surfaces only as a logged unhandled
   rejection and the response stays 200. A bare `getUser()` layout with no
   shell and no admin lookup reproduces the 500 (probe C).
2. **How do civic routes obtain identity?** Server render obtains none. Every
   page is a client component; identity is the browser Supabase session used
   for direct reads/writes (RLS-governed) and, for guarded mutations and the
   Place access flags, the same cookie sent to Route Handlers that resolve the
   admin there (writable cookie context).
3. **How does AdminShell obtain identity?** It does not. It is a prop-driven
   component (`email`, `role`, `title`, `cityId`). Each shell layout resolves
   identity with `getAdminContext()` or a guard built on it: Supabase
   `getUser()` plus a service-role `admin_users` lookup, redirecting on failure,
   behind the `/admin/:path*` middleware that pre-refreshes the session.
4. **Can shell ownership be added without changing authorization behavior?**
   Shell presentation can. Shell *identity delivery* through server-rendered
   admin context cannot, on city-slug routes, without changing expired/revoked
   outcomes (or silently dropping the shell for those sessions).
5. **Can shell ownership be separated from admin-context ownership?** Yes at
   the component level (`AdminShell` has no internal identity dependency). The
   coupling lives in the four admin layouts and in `AdminNav`/links, which are
   `/admin/*`-specific. No existing shell route separates them today.
6. **Recommended option:** Option D, route-handler-delivered shell identity
   loaded client-side, with server-rendered identity (Options B/C/F) deferred
   until AUTH-001 is separately authorized. See Recommended Path.
7. **Prerequisite before P3.1:** an approved architecture decision on the
   identity-delivery contract (new read-only identity source for the shell,
   its payload, its failure behavior and its session-matrix acceptance tests),
   or separate authorization of AUTH-001. Neither exists.

## Evidence And Method

Source review of `middleware.ts`, `lib/supabase/server.ts`,
`lib/admin/{context,guards,civicPlaceMutations,civicObjectMutations,civicEntityMutations}.ts`,
`components/admin/AdminShell.tsx`, the admin layouts, every
`app/[citySlug]/**` page and the earlier AUTH baseline/decision documents.

Discriminating experiment (scratch only, in a temp copy outside the
repository, removed afterwards): a copy of the existing isolated harness
(`tests/auth-refresh.integration.test.cjs`: real Next dev server, loopback
synthetic Supabase, synthetic sessions) with one temporary layout at
`/seattle/places/create`, comparing five variants. `@supabase/ssr` 0.5.2,
`supabase-js` 2.112.0, Next 14.2.20.

| Layout at `/seattle/places/create` | anonymous | valid | expired | invalid | revoked |
| --- | --- | --- | --- | --- | --- |
| D: none (baseline) | 200 | 200 | 200 | 200 | 200 |
| A: pilot: `getAdminContextOrNull()` + `AdminShell` | 200 | 200 | **500** | 200 | **500** |
| C: `createSupabaseServerClient().auth.getUser()` only | 200 | 200 | **500** | 200 | **500** |
| E: `createSupabaseServerClient().auth.getSession()` only | 200 | 200 | **500** | 200 | 200 |
| B: A wrapped in try/catch, children rendered unshelled on failure | 200 | 200 (shell) | 200 (no shell) | 200 | 200 (no shell) |

Observed auth calls: baseline expired makes one `/auth/v1/token` refresh (from
the root layout brand read) and never calls `/auth/v1/user`; variant A expired
makes **two** refresh calls (two independent clients) and revoked calls
`/auth/v1/user` once. These are synthetic-mock results, not production
frequencies; real Supabase refresh-token rotation behavior with two concurrent
refreshes was not tested.

## 1. Current Civic Identity Model

Common to all city-slug surfaces:

- **Route ownership:** dynamic `app/[citySlug]/<surface>/...`; there is no
  `layout.tsx` under `[citySlug]`. Root `app/layout.tsx` only.
- **Middleware:** matcher is `/admin/:path*`; city-slug URLs never pass through
  it, so no pre-render refresh or redirect occurs.
- **Server render identity:** none. Root layout calls `getBrandSettings()`,
  which builds a cookie-aware server client for a brand read but makes no
  identity decision. This is where an expired session's refresh/cookie error
  already occurs today, as an unhandled rejection with HTTP 200.
- **Page ownership:** every page is `"use client"`; no page redirects on role.
- **Session source:** the Supabase auth cookie, read by `createBrowserClient()`
  in the browser and forwarded to Route Handlers by `fetch`.

| Surface | Identity source | Authorization source | Page / route ownership |
| --- | --- | --- | --- |
| Places | Browser session for reads; Route Handler `getAdminContextOrNull()` (Supabase `getUser` + service `admin_users`) for the access endpoint and writes | Access endpoint `getCivicPlaceCityActions` (CEO/PLATFORM_ADMIN/CITY_ADMIN + `canAccessCity`) gates Create/Edit buttons; mutation service and `admin_mutate_civic_place` RPC are authoritative; reads rely on RLS | Client pages `places`, `create`, `[placeSlug]`, `[placeSlug]/edit` |
| Events | Browser session | Browser reads and saves (`lib/events/saveEvent.ts`) under RLS; guarded `civic-objects` API exists with role/city checks (lifecycle use not traced per page) | Client pages, `app/[citySlug]/events/**` |
| Moments | Browser session; relationship edits via `civic-objects` Route Handler | RLS for reads/saves; relationship API requires CEO/PLATFORM_ADMIN/CITY_ADMIN + `canAccessCity` | Client pages |
| Neighborhoods | Browser session | RLS (`lib/neighborhoods/saveNeighborhood.ts`, browser client) | Client pages |
| Artifacts | Browser session; relationships via client helper | RLS for saves; guarded API as above | Client pages |
| Entities | Browser session for reads; `civic-entities` Route Handlers via `entityRequest` | `civicEntityMutations` role/city checks + RPC; RLS for reads | Client pages |
| Eras | Browser session | RLS (`lib/eras/saveEra.ts`) | Client pages |
| Stories (city-slug only) | Browser session | Direct `insert/update/delete` from the browser client, so RLS only | Client pages |

RLS policies were not reviewed; "RLS" above means the source relies on it, not
that it is correct.

## 2. Admin Shell Identity Model

- **Origin:** Supabase Auth cookie session validated by `getUser()` (network
  call to Auth), then a service-role `admin_users` lookup by `auth_uid` for
  role, status, city assignment (`lib/admin/context.ts`). Nothing comes from
  cookies except the session.
- **`getAdminContext()`:** redirects to `/login?error=Not authenticated`
  (unauthenticated) or `/login?error=Access denied` (no row/inactive).
  `getAdminContextOrNull()` returns null instead; both let a thrown Supabase
  error propagate.
- **Layouts:**
  - `(protected)`: `getAdminContext()`, renders `AdminShell`; no role check.
  - `CEO`: `requirePlatformAdmin()` (CEO/PLATFORM_ADMIN, else `/admin`).
  - `platform`: `getAdminContext()` + CEO/PLATFORM_ADMIN, else `/admin`.
  - `city/[cityId]`: `getAdminContext()` + role/assignment, else
    `/login?error=Unauthorized`.
  - `(dashboard)`: guard only (CEO/PLATFORM_ADMIN/CITY_ADMIN), no shell.
  - `app/admin/layout.tsx`: no auth, no shell.
- **Session requirements:** valid refreshed session plus an active
  `admin_users` row. Middleware (`/admin/:path*`) calls `getSession()` first
  and writes refreshed cookies to the response; Next 14.2.20 merges them into
  the render's `cookies()`, which is why expired `/admin` renders succeed.
- **Failure conditions:** anonymous/invalid → redirect to login; no row or
  inactive → login redirect; revoked unexpired token → HTTP 500 at `/admin`
  (documented baseline defect, same cookie-write mechanism); service lookup
  error → treated as no admin.
- **Shell itself:** `AdminShell` only formats props. It depends on
  `logoutAction`, `/admin/update-password`, and `AdminNav` links that all point
  at `/admin/*` routes; `AdminNav` filters by role and `cityId`.

## 3. Behavior Change Analysis

**Original 200.** On `/seattle/places/create` nothing in the server render
awaits identity. The only cookie-aware call is the root layout's brand read.
For an expired session, supabase-js refreshes inside the PostgREST fetch
wrapper; the `onAuthStateChange` handler (`@supabase/ssr`) tries
`cookieStore.set`, Next throws, and the failure becomes a logged
`unhandledRejection` detached from the request. The brand query succeeds with
the renewed token, so the page renders 200 and the refreshed cookie is lost
(already recorded in AUTH baseline). For a revoked session the access token is
unexpired and nothing calls `getUser()`, so the revoked state is never
discovered server-side; the brand read is served with the bearer token (mock
behavior; real PostgREST accepting a stateless JWT is an inference). Anonymous,
valid and invalid behave identically.

**500 after shell ownership.**
- *Expired:* the layout's `getUser()`/`getSession()` loads the session, forces a
  refresh, the adapter's cookie write throws, and `_notifyAllSubscribers`
  re-throws it to the awaited call. The throw is inside the render, so Next
  returns 500. The layout's client is separate from the root layout's, so two
  refreshes are issued.
- *Revoked:* `getUser()` gets 401 `session_not_found`, supabase-js removes the
  session, the adapter's cookie removal throws, same propagation.
- *Invalid* stays 200 because the failed `getUser()` returns an error object
  without a session removal/cookie write in this mock.

**Component that introduced the difference.** The server-side, awaited,
cookie-aware auth read in a layout (`createSupabaseServerClient()` auth
methods, reached through `getAdminContextOrNull()`), in a request path with no
middleware pre-refresh. Variant C proves `AdminShell`, the service lookup and
role logic are not required to reproduce it; variant E shows even `getSession()`
reproduces the expired case.

## 4. Access Parity Assessment

| Contract | Civic city-slug routes | Shell (`/admin`) routes | Parity |
| --- | --- | --- | --- |
| Identity | None server-side; browser session + per-request Route Handler resolution | Server `getUser()` + `admin_users` row before render | No |
| Authorization | Mostly RLS and Route Handler guards; pages do not gate | Layout/guard role and city checks with redirects | No |
| Session / refresh | No middleware; refresh occurs incidentally during brand read, cookie write fails silently | Middleware refreshes and writes cookies before render | No |
| Anonymous | 200 page; protected data/API calls fail (API 401) | Redirect to login | No |
| Expired | 200 (cookie lost) | Refreshed and rendered | No |
| Revoked | 200 (undetected) | 500 (baseline defect) | No |
| Invalid | 200 | Redirect to login | No |
| Failure contract | Page never fails on identity; API returns 401/403/500 JSON | Redirects; 500 on revoked | No |

The two models share the same Supabase cookie and the same admin resolver only
inside Route Handlers. They do not share any render-time contract, so shell
ownership by existing layouts cannot be parity-preserving.

## 5. Shell Ownership Decoupling Assessment

- **Presentation without admin-context requirements:** possible.
  `AdminShell` needs only `email`, `role`, `title`; nothing inside it calls the
  resolver. Its `Change password`/logout controls and `AdminNav` links are
  admin-area specific and would need a decision for civic contexts (not made
  here). Role-less rendering is not currently supported: `role` is required and
  drives nav.
- **Navigation independent of protected-layout assumptions:** `AdminNav` is a
  client component using `usePathname()` and role; it has no layout coupling.
  Its content is admin-URL specific, and city-slug paths match no link, so no
  item would be active.
- **Existing patterns:** `(dashboard)` layout (guard, no shell); `app/admin`
  layout (no guard, no shell); Route Handlers using `getAdminContextOrNull`
  where cookie writes are legal; the Place list's client-side call to the
  access endpoint, which tolerates 401/403 by simply hiding actions; and
  `/set-password`, an out-of-middleware server page that already calls
  `getUser()` and shares the same exposure. None delivers identity to a
  presentation-only shell outside `/admin`.

## 6. Integration Options

| | Behavior | Compatibility | Complexity | Migration risk | P3 phases | P4 City Context |
| --- | --- | --- | --- | --- | --- | --- |
| **A. Shell consumes existing civic identity** | Existing identity is the browser session only; role/status/assignment are not exposed to the browser (admin lookup is service-role), so A reduces to D or exposes new data | Preserves pages if client-side | Low–medium, but incomplete alone | Low for responses; undefined role source | Needs D's endpoint anyway | Same as D |
| **B. Civic routes adopt admin-context model** | Server `getAdminContext()` on city routes | Breaks anonymous (redirect), expired/revoked (500 or redirect), public detail | Medium | **High; violates parity gate** | Blocks all | Would pull City Context behind auth |
| **C. Hybrid by route type** (server identity under `/admin`, client-delivered on city-slug) | Two delivery mechanisms | Preserves both existing contracts | Medium | Medium; two mechanisms to keep consistent | Fits phased slices | Fine if D's contract is stable |
| **D. Route-Handler identity, client-loaded shell** | Page SSR unchanged; a client shell requests a read-only identity from a Route Handler (writable cookie context, `getAdminContextOrNull`), renders shell on success, nothing/anonymous otherwise | Server responses for all five sessions unchanged by construction (no render-time auth); requires a new endpoint URL | Medium | Medium: new surface; shell appears post-hydration; browser and Route Handler may both refresh (rotation race untested); one more request for anonymous visitors | Reusable for every P3 slice | Natural source for city-aware context |
| **E. Tolerant server read** (variant B) | try/catch around resolver | Statuses preserved in the matrix, but expired/revoked admins lose the shell, refresh cookie still not persisted, double refresh | Low | Medium–high: masks AUTH-001, shell visibility becomes session-state dependent, errors swallowed | Weak | Weak |
| **F. Middleware pre-refresh for city routes (AUTH-001)** | Extends/changes middleware so server identity is safe | Changes auth behavior and likely revoked/expired responses (500 → login) | High | High; explicitly out of scope; needs its own matrix | Enables B/C | Enables server-rendered City Context |

## 7. Recommended Path

1. Do not proceed with any server-rendered identity (B, E, or the original
   probe) on city-slug routes while AUTH-001 is deferred.
2. Pursue **Option D** as the design candidate: the page render stays exactly
   as today (so URLs, anonymous/expired/revoked HTTP results and public detail
   are unchanged by construction), and the shell obtains `{email, role,
   citySlug/city access}` from a new read-only Route Handler that reuses
   `getAdminContextOrNull()` in the only context where cookie writes are
   legal. Required design decisions before authorization:
   - the endpoint's URL, payload (no role information beyond what the shell
     needs), 401/403 behavior, and that it never changes permissions;
   - what the shell shows while loading and for anonymous/unauthorized users
     (page content must remain visible and unchanged);
   - handling of the browser-versus-Route-Handler refresh race and removal of
     the second render-time refresh;
   - which `AdminNav`/logout/password links apply on city-slug routes.
3. Keep Option F (AUTH-001) as the alternative gate if the project wants
   server-rendered shell identity later; do not smuggle it into P3.
4. Re-run before any pilot: the existing synthetic session matrix on the four
   Place URLs (anonymous, valid, expired, invalid, revoked must remain
   200/200/200/200/200 on the page), the role/assignment matrix, public-detail
   checks and a browser check that the page content renders regardless of the
   endpoint result.

**Prerequisite for P3.1:** architectural review and explicit authorization of
the identity-delivery contract above (or of AUTH-001), including the new
endpoint and acceptance matrix. Until then P3.1 stays blocked.

## Limits

Synthetic mock only; no production traffic, real Supabase refresh-token
rotation, RLS, browser or viewport behavior was observed. Per-surface lifecycle
wiring to the `civic-objects` API was not traced for every page. Findings about
real PostgREST handling of revoked JWTs are inference.

## Required Final Statement

No implementation was performed.

This assessment explains the identity-delivery dependency discovered by the
Places pilot.

P3.1 remains blocked pending architectural review and authorization.
