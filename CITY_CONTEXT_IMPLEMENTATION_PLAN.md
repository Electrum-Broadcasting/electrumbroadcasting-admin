# City Context Implementation Plan

Status: accepted decisions reconciled; implementation not authorized by this document.

## Foundations

This plan uses [CITY_CONTEXT_DECISION_BRIEF.md](/workspaces/electrumbroadcasting-admin/docs/CITY_CONTEXT_DECISION_BRIEF.md) and [P0_CITY_CONTEXT_ALIGNMENT_DIAGNOSIS.md](/workspaces/electrumbroadcasting-admin/P0_CITY_CONTEXT_ALIGNMENT_DIAGNOSIS.md) as the only architectural evidence.

All decisions marked proposed in the brief are treated as accepted decisions:

- City Context is navigation and data context, never authorization.
- Existing role authority and assignments remain authoritative.
- URL city context wins.
- Unassigned/global behavior remains role-dependent.
- Primary city is the default city for an assigned user.
- Unsaved-change behavior remains deferred until the existing protection infrastructure is integrated.
- No public contract, publication rule, Theme protection, editorial RPC, contributor RPC, or story workflow is to be changed.

## 1. Settled reconciliation

### A. City selector scope

Implement the selector in the existing administrative shell.

- CEO: `Global` or any city.
- PLATFORM_ADMIN: `Global` or any city.
- CITY_ADMIN: assigned cities only.
- EDITOR: only assigned cities, following the existing editorial assignment contract.
- Contributor: no selector; the contributor remains bound to `contributors.city_id`.
- The selector never changes role, assignment, publication authority, or editorial authority.
- Existing links remain unchanged. CEO Stories and sidebars are not to be redesigned in this work.

The existing `AdminShell` and `CivicShell` presentation components are the presentation points. `AdminNav` remains the existing navigation surface.

### B. Canonical admin identity

**Recommended canonical field: `admin_users.auth_uid`.**

Evidence:

- The configured database currently has 3 `admin_users` rows.
- All 3 have `auth_uid = user_id`.
- All 3 identity IDs correspond to an `auth.users.id`.
- The application session resolver already uses `auth_uid` in [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts:30).
- Supabase login, middleware, and several guarded mutation paths already use `auth_uid`.

Implementation consequence:

- Preserve both columns during reconciliation.
- Make `auth_uid` the explicit application/session identity input.
- Make SQL and RLS helpers read `auth_uid` consistently in the bounded code files that require it.
- Preserve `user_id` for compatibility with existing audit, actor, and table semantics.
- Do not remove either column, add a migration, or run a destructive identity reconciliation.
- If a future account mismatch is detected, block it explicitly rather than guessing or falling back.

No data mismatch was found in the configured database at diagnosis time.

### C. Browser-direct mutation authorization

Cover all civic-object and Story browser mutation families in bounded workstreams.

First inventory and classify every mutation:

- Already guarded: place mutations, generic civic-object mutations, moment relationship mutations, panorama/hotspot mutations, and existing civic lifecycle mutation RPCs.
- Direct and requiring classification: Story create/edit, Entity create/edit, Event create/edit, Moment create/edit, Era create/edit, Neighborhood create/edit, Artifact create/edit, and relationship/join-table writes.
- Legacy helpers requiring reclassification: [lib/entities/saveEntity.ts](/workspaces/electrumbroadcasting-admin/lib/entities/saveEntity.ts:6), [lib/events/saveEvent.ts](/workspaces/electrumbroadcasting-admin/lib/events/saveEvent.ts:28), [lib/moments/saveMoment.ts](/workspaces/electrumbroadcasting-admin/lib/moments/saveMoment.ts:6), [lib/eras/saveEra.ts](/workspaces/electrumbroadcasting-admin/lib/eras/saveEra.ts:5), [lib/neighborhoods/saveNeighborhood.ts](/workspaces/electrumbroadcasting-admin/lib/neighborhoods/saveNeighborhood.ts:5), [lib/artifacts/saveArtifact.ts](/workspaces/electrumbroadcasting-admin/lib/artifacts/saveArtifact.ts:7), [lib/stories/saveStory.ts](/workspaces/electrumbroadcasting-admin/lib/stories/saveStory.ts:15), and story create/edit pages.

Rules:

- Reuse existing server/RPC mutation helpers.
- Add server authorization only to paths proven to lack it.
- Never implement City Context as authorization.
- Keep publication, lifecycle, AI review, contributor ownership, editor ownership, audit, and protection behavior unchanged.
- Move browser writes to existing guarded server routes/RPCs rather than adding broad RLS grants or schema helpers.
- Keep direct reads in place only where they do not perform a mutation.

### D. Active-city persistence

Use URL-first resolution with a server-managed, HttpOnly cookie.

Precedence:

1. Validated explicit URL city.
2. Last successfully validated cookie city.
3. Valid assigned primary city.
4. Role-appropriate Global or unassigned state.

Role rules:

- CEO and PLATFORM_ADMIN: Global is valid.
- CITY_ADMIN: no Global context.
- EDITOR: no Global context; only assigned cities.
- Contributor: no administrative active-city selector.

Cookie requirements:

- Store a city ID or a city slug plus ID validation in the server cookie contract.
- Treat the cookie only as preference, never authorization.
- Revalidate the cookie against current role and `city_ids` on every request.
- Update it only after a successful city resolution.
- Never persist an invalid, missing, or unauthorized city.
- Do not use `Oakland` or any city as an implicit global fallback.
- Do not add a database active-city column.

Recommended existing infrastructure:

- Extend [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts:30) with a small city resolver.
- Reuse [lib/admin/permissions.ts](/workspaces/electrumbroadcasting-admin/lib/admin/permissions.ts:40) for authorization.
- Reuse Next server cookies, existing Supabase server clients, and existing route layouts.
- Add no new context framework or state library.

### E. Invalid city resolution

Use explicit HTTP outcomes:

- `404`: city definitively does not exist.
- `403`: city exists but the authenticated role/assignment does not authorize it.
- `401`: authentication is required but absent.
- `500`: city lookup failed due to database, service, or internal application error.

Requirements:

- Never redirect an invalid city to a default.
- Never substitute Oakland or another city.
- Never activate or persist an invalid city.
- Distinguish lookup failure from confirmed absence.
- Use explicit UI states.
- Apply the rule consistently to public `[citySlug]` collection/detail routes and administrative city routes.

### F. Navigation test fixture

The existing [tests/p2-navigation.test.cjs](/workspaces/electrumbroadcasting-admin/tests/p2-navigation.test.cjs:96) fixture failure is not a navigation defect.

It occurs because `app/admin/platform/layout.tsx` imports `ThemeProtectionBoundary`, while the test mocks `next/navigation`, `AdminShell`, `AdminContext`, and `IngestionOperations` but does not mock that alias.

Fix the fixture only:

```text
"@/components/admin/protection/ThemeProtection":
  { ThemeProtectionBoundary: ({ children }) => children }
```

Then rerun the test. No navigation architecture or role menu change is required for this fixture repair.

## 2. Exact implementation sequence

### Workstream 0: evidence and guardrails

1. Inventory all `auth_uid` and `user_id` references.
2. Inventory all direct Supabase civic mutations.
3. Confirm live/preview RLS and grant behavior for each mutation family.
4. Preserve the read-only mismatch verification result: 3 of 3 admin rows align both fields with `auth.users.id`.
5. Record any new mismatch as a blocker; do not guess or reconcile destructively.

Exit gate:

- No live identity mismatch.
- Mutation inventory complete.
- Existing RPC/RLS behavior documented.

### Workstream 1: city resolver foundation

1. Add a focused city-resolution utility alongside [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts) and [lib/admin/permissions.ts](/workspaces/electrumbroadcasting-admin/lib/admin/permissions.ts).
2. Resolve candidate city by URL slug or ID.
3. Return typed `resolved`, `not_found`, `forbidden`, `unauthenticated`, or `lookup_failed`.
4. Validate candidate city against role and assignments.
5. Resolve primary city only as a fallback after URL and cookie candidates fail.
6. Resolve Global only for CEO/PLATFORM_ADMIN.
7. Do not write the cookie until resolution succeeds.

Exit gate:

- Unit tests for all resolution precedence and failure classes.

### Workstream 2: identity alignment

1. Confirm `auth_uid` in `resolveAdminContext`.
2. Align each SQL/RLS helper that resolves an admin from Auth with `auth_uid`.
3. Preserve `user_id` compatibility in audit and existing actor parameters.
4. Add mismatch-safe errors instead of fallback to email or another identifier.
5. Do not add a schema migration or destructive backfill.

Exit gate:

- Synthetic matching and mismatched identity tests.
- No authenticated role/session regression.

### Workstream 3: cookie and active-city persistence

1. Add a server action or route to select a city.
2. Use the resolver and assignment check before setting the cookie.
3. Reject Global for CITY_ADMIN/EDITOR.
4. Clear cookie safely on logout or invalidation.
5. Update existing ADMIN landing to use primary slug instead of `city_ids[0]`.
6. Make URL resolution authoritative wherever URL context exists.

Exit gate:

- Refresh/navigation tests preserve context correctly.
- Unauthorized cookie and forged city requests fail.

### Workstream 4: existing shell selector

1. Add a small selector to `AdminShell`.
2. Add equivalent city presentation to `CivicShell` only if the shell is actively used.
3. Pass the resolved city and authorized city list into existing shells.
4. Keep `AdminNav` destinations and role menus unchanged.
5. Ensure Editor and Contributor shells remain separate and do not acquire unrelated permissions.

Exit gate:

- Role/selector matrix passes.
- Existing sidebars are unchanged except for receiving the resolved city.

### Workstream 5: invalid city integration

1. Update shared public city resolution to distinguish lookup failure from absence.
2. Replace empty-list behavior for invalid slugs with the explicit result contract.
3. Add 404/403/401/5xx handling to existing administrative city layouts.
4. Do not change public route structure or public data contracts.

Exit gate:

- Public and administrative invalid-city tests pass.

### Workstream 6: browser mutation hardening

Perform bounded family workstreams:

1. Story create/edit.
2. Place create/edit/lifecycle.
3. Generic civic objects: entities, events, moments, eras, neighborhoods, artifacts.
4. Relationships and join tables.
5. Media, panorama, and hotspot mutations.

For each family:

1. Identify existing RPC/API guard.
2. Route the browser to that guard.
3. Recheck city ID and existing record ownership server-side.
4. Preserve outcome/protection semantics.
5. Add positive and negative tests.

Exit gate:

- No browser mutation path accepts an unvalidated city ID or existing record from an unauthorized city.

### Workstream 7: regression and fixture repair

1. Fix the `ThemeProtectionBoundary` mock in `p2-navigation.test.cjs`.
2. Add City Context unit/integration tests.
3. Run targeted tests, `tsc --noEmit`, lint, build, and available SQL integration suites.
4. Verify no publication, Theme, public contract, or editorial/RPC changes.

## 3. Changed-file inventory

### Likely foundation changes

- [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts)
- [lib/admin/permissions.ts](/workspaces/electrumbroadcasting-admin/lib/admin/permissions.ts)
- [lib/admin/guards.ts](/workspaces/electrumbroadcasting-admin/lib/admin/guards.ts)
- [app/admin/page.tsx](/workspaces/electrumbroadcasting-admin/app/admin/page.tsx)
- [app/admin/(protected)/layout.tsx](/workspaces/electrumbroadcasting-admin/app/admin/(protected)/layout.tsx)
- [app/admin/city/[cityId]/layout.tsx](/workspaces/electrumbroadcasting-admin/app/admin/city/[cityId]/layout.tsx)
- [components/admin/AdminShell.tsx](/workspaces/electrumbroadcasting-admin/components/admin/AdminShell.tsx)
- [components/admin/CivicShell.tsx](/workspaces/electrumbroadcasting-admin/components/admin/CivicShell.tsx)
- [components/admin/AdminNav.tsx](/workspaces/electrumbroadcasting-admin/components/admin/AdminNav.tsx)
- [middleware.ts](/workspaces/electrumbroadcasting-admin/middleware.ts)

Likely new focused files:

- `lib/admin/cityContext.ts`
- `lib/admin/cityCookie.ts`
- `components/admin/CityContextSelector.tsx`
- `app/admin/city-context/actions.ts`

Names can change if existing repository conventions provide a better location.

### Identity and authorization files to inspect/modify where evidence confirms mismatch

- [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts)
- [middleware.ts](/workspaces/electrumbroadcasting-admin/middleware.ts)
- [app/admin/(auth)/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/(auth)/actions.ts)
- SQL/RPC helpers that currently match `admin_users.user_id = auth.uid()`
- RLS helpers that currently use `user_id`

No file is to be changed merely for naming consistency if behavior is already correct.

### Mutation family files

- [app/[citySlug]/stories/create/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/stories/create/page.tsx)
- [app/[citySlug]/stories/[storySlug]/edit/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/stories/[storySlug]/edit/page.tsx)
- [lib/stories/saveStory.ts](/workspaces/electrumbroadcasting-admin/lib/stories/saveStory.ts)
- [lib/entities/saveEntity.ts](/workspaces/electrumbroadcasting-admin/lib/entities/saveEntity.ts)
- [lib/events/saveEvent.ts](/workspaces/electrumbroadcasting-admin/lib/events/saveEvent.ts)
- [lib/moments/saveMoment.ts](/workspaces/electrumbroadcasting-admin/lib/moments/saveMoment.ts)
- [lib/eras/saveEra.ts](/workspaces/electrumbroadcasting-admin/lib/eras/saveEra.ts)
- [lib/neighborhoods/saveNeighborhood.ts](/workspaces/electrumbroadcasting-admin/lib/neighborhoods/saveNeighborhood.ts)
- [lib/artifacts/saveArtifact.ts](/workspaces/electrumbroadcasting-admin/lib/artifacts/saveArtifact.ts)
- [lib/protection/storyRelationships.ts](/workspaces/electrumbroadcasting-admin/lib/protection/storyRelationships.ts)
- [lib/admin/civicObjectMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectMutations.ts)
- [lib/admin/civicEntityMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicEntityMutations.ts)
- [lib/admin/civicPlaceMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicPlaceMutations.ts)
- Matching create/edit pages for entities, events, moments, eras, neighborhoods, artifacts, and places.

Every listed file is provisional until its mutation helper is classified in Workstream 0.

### Invalid-city files

- Public collection/detail pages under [app/[citySlug]/](/workspaces/electrumbroadcasting-admin/app/[citySlug])
- [app/cities/[slug]/page.tsx](/workspaces/electrumbroadcasting-admin/app/cities/[slug]/page.tsx)
- Public city API routes under [app/api/public/](/workspaces/electrumbroadcasting-admin/app/api/public)
- [app/[citySlug]/moments/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/moments/page.tsx)
- [app/[citySlug]/places/(shell)/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/places/(shell)/page.tsx)

### Test fixture

- [tests/p2-navigation.test.cjs](/workspaces/electrumbroadcasting-admin/tests/p2-navigation.test.cjs)

## 4. Database migration determination

No application schema migration is required for the accepted implementation.

Existing schema already provides:

- `admin_users.city_ids`
- `admin_users.primary_city_slug`
- `admin_users.auth_uid`
- `admin_users.user_id`
- `contributors.city_id`
- City and civic-record `city_id` relationships

No migration is needed for:

- Active-city persistence.
- A city selector.
- Cookie persistence.
- Invalid city status.
- Role or assignment behavior.

A migration would be required only if verification reveals a missing relationship or constraint that cannot be enforced by existing code and RPCs. That is not established.

The existing [supabase/backfill_admin_user_ids.sql](/workspaces/electrumbroadcasting-admin/supabase/backfill_admin_user_ids.sql) is a diagnostic/non-destructive reconciliation script. It should not be applied until future live evidence shows mismatch; it must not be used as an identity migration for this implementation.

## 5. Authorization validation matrix

| Actor | Global | Assigned city | Unassigned city | Invalid slug | No assignment | Expected |
|---|---|---|---|---|---|---|
| CEO | Allowed | Allowed | N/A | 404 | N/A | Existing CEO authority |
| PLATFORM_ADMIN | Allowed | Allowed | N/A | 404 | N/A | Existing platform authority |
| CITY_ADMIN | Forbidden | Allowed | 403 | 404 | Unassigned state | Existing assignment only |
| EDITOR | Forbidden | Allowed | 403 | 404 | Existing Editor route behavior | Assignment-only editorial scope |
| Contributor | Forbidden | Existing assigned city only | 403 | 404 | Existing Contributor access failure | Existing contributor RPC authority |
| Anonymous | Forbidden | 401 | 401 | 404 or 401 precedence | 401 | No city activation or mutation |

Additional matrix checks:

| Operation | Same city | Cross city | Forged city ID | Missing city | Cookie mismatch |
|---|---|---|---|---|---|
| Story create | Allowed to Contributor | Forbidden | 403/404 | 404 | Cookie ignored |
| Story edit | Allowed to owner | Forbidden | 403/404 | 404 | Cookie ignored |
| Story submit | Existing RPC rules | Existing RPC rules | Existing RPC rules | 404 | Existing RPC rules |
| Editor claim/decision | Existing RPC rules | Forbidden | 403/404 | 404 | Cookie ignored |
| Civic place/object create | Existing role/assignment rules | Forbidden | 403/404 | 404 | Cookie ignored |
| Civic place/object edit | Existing role/assignment rules | Forbidden | 403/404 | 404 | Cookie ignored |
| Relationship write | Existing object-city checks | Forbidden | 403/404 | 404 | Cookie ignored |
| Publication | Existing workflow rules | Existing workflow rules | Existing workflow rules | Existing workflow rules | City never overrides workflow |

## 6. Regression test requirements

### City Context unit tests

- URL slug resolution.
- URL ID resolution.
- Primary slug fallback.
- Cookie fallback.
- CEO/PLATFORM_ADMIN Global.
- CITY_ADMIN and Editor no-Global.
- Missing assignment.
- Invalid slug.
- Confirmed absence.
- Lookup failure.
- Unauthorized city.
- Cookie unauthorized after reassignment.
- Cookie stale after city deletion.
- Logout cookie behavior.

### Navigation tests

- Existing role menu expectations remain unchanged.
- Existing most-specific active-link behavior remains unchanged.
- City route links preserve the active city.
- Direct URL city wins over cookie and primary.
- Primary city overrides array order.
- Cookie updates only after successful resolution.
- `p2-navigation.test.cjs` fixture mock repaired.

### Mutation tests

For every modified family:

- Same-city success.
- Cross-city rejection.
- Forged city ID rejection.
- Forged object ID rejection.
- Missing city 404.
- Unauthorized role 403.
- Anonymous 401.
- Duplicate/conflict behavior preserved.
- Ambiguous outcome behavior preserved.
- Audit record behavior preserved.
- Relationship write failure leaves existing protection behavior intact.

### Existing suite requirements

- `node --test tests/city-boundary.test.cjs`
- `node --test tests/civic-shell-identity.test.cjs`
- `node --test tests/p2-navigation.test.cjs`
- Existing editorial SQL integration suite.
- Existing story city-eligibility SQL integration suite.
- Existing civic mutation and protection suites.
- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`

No suite should be used to relax authorization or publication semantics.

## 7. Explicit implementation boundaries

Implementation will not:

- Change existing role ranks or role permissions.
- Change `city_ids` or contributor city assignments.
- Change publication or `is_published` authority.
- Change story review statuses or AI gates.
- Change contributor or editor RPC contracts.
- Change Theme systems or Theme protection.
- Change public data schemas or public route structure.
- Change public collection/detail contracts except explicit invalid-context handling.
- Add an active-city database column.
- Add a database migration without evidence that schema support is missing.
- Use a cookie or active city as authorization.
- Create a city selector outside the existing administrative shells.
- Redesign sidebars or CEO Stories.
- Set `Oakland` as a global default.
- Redirect forbidden or invalid cities to defaults.
- Run a destructive identity reconciliation.
- Modify production data.

Implementation may:

- Reuse existing server city resolution and RPC/API mutation helpers.
- Replace unguarded browser direct writes with existing guarded server/RPC implementations.
- Add typed 401/403/404/5xx city-resolution responses.
- Add a server-managed preference cookie.
- Add a primary-city fallback.
- Align SQL and app identity to `auth_uid` where behavior is confirmed mismatched.
- Add bounded tests and fixtures.

## 8. Remaining implementation blocker

The architectural decisions are settled. Implementation may proceed when the Workstream 0 live verification gate is accepted:

- no `auth_uid`/`user_id` mismatch,
- every browser-direct mutation path classified,
- no hidden grant/RLS behavior that broadens access,
- invalid-city handling has an existing UI pattern for each route family.

Until those verification results are captured, no implementation should begin.
