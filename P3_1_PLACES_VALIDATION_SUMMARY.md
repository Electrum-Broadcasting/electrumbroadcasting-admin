# P3.1 Places Pilot Validation

Status: **implemented in the workspace; not deployed; not production-verified.**
Base `39b1a32`. Contract: [P3.1B](P3_1B_IDENTITY_CONTRACT_DECISION.md) Option D.
Baseline: [P3_1_PLACES_BASELINE.md](P3_1_PLACES_BASELINE.md). Rollback and file
inventory: [P3_1_PLACES_ROLLBACK.md](P3_1_PLACES_ROLLBACK.md).

History: the earlier server-rendered shell probe returned HTTP 500 for
synthetic expired and revoked sessions (see
[P3.1A](P3_1A_IDENTITY_DELIVERY_ASSESSMENT.md)). This revision delivers
identity asynchronously instead.

## Implementation Summary

- New `GET /api/admin/shell-identity` returning only `{email, role}`.
- Client `CivicShell` loads it after hydration and fails open.
- Route groups `(shell)` own Place list, create and edit; public detail is
  outside them. URLs are unchanged (the build lists the same four routes).
- No server render calls `getAdminContext`, `getUser` or `getSession` for
  these pages beyond the pre-existing root-layout brand read.

## Five-Session Matrix (isolated Next + synthetic Supabase)

Page responses on `/seattle/places`, `/seattle/places/create`,
`/seattle/places/example/edit` and `/seattle/places/example`:

| Session | Baseline | After pilot |
| --- | --- | --- |
| Anonymous | 200 | 200 |
| Valid | 200 | 200 |
| Expired | 200 | 200 |
| Invalid | 200 | 200 |
| Revoked | 200 | 200 |

Additional per-request assertion: no `/auth/v1/user` or `admin_users` call
occurs while rendering any city route.

Identity endpoint responses (separately):

| Session | Status | Body | Session effect |
| --- | --- | --- | --- |
| Anonymous | 401 | no email | none |
| Valid | 200 | `{email, role}` only | none |
| Expired (refreshable) | 200 | `{email, role}` | **refreshed session cookie is set** |
| Invalid | 401 | no email | none |
| Revoked | 401 | no email | **session cookie is cleared** |
| Valid, admin lookup failing | 403 | error only | none |

So the endpoint does alter session state: it persists an expired session's
refresh (previously lost on these pages) and clears a revoked session's cookie.
Page responses are unaffected. Place list/edit already triggered this through
the existing access endpoint; create and the shell now also trigger it. This is
the documented, accepted side effect from P3.1B. Real Supabase refresh-token
rotation with a concurrent browser refresh was not tested.

## Authorization Comparison

No authorization source changed: Place mutation service, Place API routes,
`lib/admin/context.ts`, guards, RPCs, middleware, RLS and the pages' own code
are untouched (pages only moved between route groups). Page and API
outcomes for anonymous, EDITOR, inactive, assigned/unassigned CITY_ADMIN,
CEO and PLATFORM_ADMIN therefore derive from unchanged code; this is a
source-level comparison plus existing tests, not a live role matrix. The
endpoint is verified for all four roles (200), no admin row/inactive (403) and
unauthenticated (401), by unit tests with a mocked resolver. Shell state is
consumed by nothing but the shell itself.

## Checks Completed

- `node --test tests/auth-refresh.integration.test.cjs`: 12 passed (includes
  the page matrix above, the no-server-identity assertion and the endpoint
  matrix).
- `node --test tests/civic-shell-identity.test.cjs`: 6 passed (endpoint
  statuses/payload/no-store/read-only; loader fail-open for 401, 403, 500,
  network error, bad JSON, bad role; shell renders only the page with no effect
  run during server render; route-group ownership; public detail has no shell
  or loader).
- Regression: `civic-object-client`, `civic-object-mutations`,
  `civic-entity-client`, `civic-entity-mutations`, `moment-relationships`,
  `panoramas`, `hotspots`, `auth-refresh`, `osm-ingestion-routes`,
  `p2-navigation` and the new test together: 109 passed.
- `npm run build`: compiled successfully; routes `/[citySlug]/places`,
  `/create`, `/[placeSlug]` and `/[placeSlug]/edit` unchanged.

## Not Validated

No browser or viewport testing, so first-paint/hydration behavior, layout of
the chrome beside the pages, back/reload/deep-link behavior, the Place
create/edit/lifecycle workflows, coordinates/years/neighborhood and panorama or
ingestion links were not exercised interactively. Those pages' code is
unchanged and covered only by existing unit tests. No live role/assignment
matrix, real Supabase, RLS or production traffic was used. The shell's loading
timeout (10 s) and unmount handling are untested beyond the loader's
fail-open unit tests. These should be checked before release.
