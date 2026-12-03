# P3.1 Places Pilot Rollback

Status: implemented in the workspace, 2026-12-03, on base `39b1a32`; **not
deployed**. Contract: [P3.1B](P3_1B_IDENTITY_CONTRACT_DECISION.md) Option D.
Validation: [P3_1_PLACES_VALIDATION_SUMMARY.md](P3_1_PLACES_VALIDATION_SUMMARY.md).
This supersedes the earlier "blocked" rollback record.

## Changed Files

Added:

- `app/api/admin/shell-identity/route.ts`: identity endpoint.
- `lib/admin/shellIdentity.ts`: client loader (`loadShellIdentity`) and endpoint constant.
- `components/admin/CivicShell.tsx`: client-side fail-open shell.
- `app/[citySlug]/places/(shell)/layout.tsx`: shell owner for list and create.
- `app/[citySlug]/places/[placeSlug]/(shell)/layout.tsx`: shell owner for edit.
- `tests/civic-shell-identity.test.cjs`: endpoint, loader, shell and ownership tests.

Moved with `git mv` (content unchanged, URLs unchanged):

- `places/page.tsx` → `places/(shell)/page.tsx`
- `places/create/page.tsx` → `places/(shell)/create/page.tsx`
- `places/[placeSlug]/edit/page.tsx` → `places/[placeSlug]/(shell)/edit/page.tsx`

Modified:

- `components/admin/AdminShell.tsx`: `ROLE_DISPLAY` is now exported (one word).
- `tests/civic-object-client.test.cjs`: path of the moved edit page.
- `tests/auth-refresh.integration.test.cjs`: Place URLs in the route matrix, a
  "no identity during server render" assertion for city routes, and the
  endpoint session matrix.
- Documents: this file and the validation summary (`P3_1_PLACES_BASELINE.md` is unchanged).

Unchanged: public Place detail `places/[placeSlug]/page.tsx`, middleware,
auth, `lib/admin/context.ts`, guards, Place mutation service, Place API
routes, RLS and migrations, every other surface. (`supabase/.temp/cli-latest`
was already modified before this work and is unrelated.)

## Endpoint

`GET /api/admin/shell-identity` (Route Handler, `force-dynamic`,
`Cache-Control: no-store`). Uses the existing `resolveAdminContext()`.

| Case | Status | Body |
| --- | --- | --- |
| Active CEO, PLATFORM_ADMIN, CITY_ADMIN or EDITOR | 200 | `{ "email", "role" }` only |
| No valid session | 401 | `{ "error": "Unauthorized" }` |
| No admin row, inactive, or lookup failure | 403 | `{ "error": "Forbidden" }` |
| Unexpected error | 500 | `{ "error": "Unable to resolve shell identity" }` |

Read-only, makes no authorization decision, and is called only from the browser.

## Shell Integration Points

- List and create: `app/[citySlug]/places/(shell)/layout.tsx`.
- Edit: `app/[citySlug]/places/[placeSlug]/(shell)/layout.tsx`.
- Both layouts are synchronous Server Components that render `CivicShell`;
  neither awaits anything or reads identity.
- `CivicShell` loads identity in `useEffect`, keeps children in a stable
  position, and renders chrome only on a valid `{email, role}`.

## Validation Results

See the validation summary: unit/regression 109 passed, isolated session
matrix 12 passed, `npm run build` passed.

## Rollback Steps

1. Revert as one unit (shell and endpoint together): delete the two
   `(shell)/layout.tsx` files, `CivicShell.tsx`, `shellIdentity.ts`, and
   `app/api/admin/shell-identity/`.
2. Move the three pages back (`git mv`) to `places/page.tsx`,
   `places/create/page.tsx` and `places/[placeSlug]/edit/page.tsx`, and
   restore the path in `tests/civic-object-client.test.cjs`.
3. Optionally revert the `ROLE_DISPLAY` export and remove
   `tests/civic-shell-identity.test.cjs`; revert the endpoint test and the
   `/seattle` assertion in the integration test (the Place URL additions pass
   on the baseline too).
4. Redeploy. No database, auth configuration, permissions or data rollback is
   needed. Sessions that the endpoint refreshed or cleared are ordinary
   Supabase session state and need no restoration.

Removing only the layouts (leaving the endpoint) is also safe; the endpoint is
inert on its own. After any rollback rerun the session matrix and Place tests.
