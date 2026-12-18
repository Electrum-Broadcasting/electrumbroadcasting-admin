# P0 Unified Shell - Workstream 3 Completion Report

Status: implementation complete; local validation passed; no deployment performed.

## 1. Cookie implementation

Active-city persistence is implemented in [lib/admin/cityCookie.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityCookie.ts).

The cookie:

- Name: `electrum_admin_city_context`
- Storage: JSON containing only a format version, authenticated admin `auth_uid`, and either a city ID or Global marker
- Lifetime: 30 days
- Scope: `/`
- Attributes: HttpOnly, SameSite=Lax, Secure in production

The cookie contains no role, city assignment, credential, or authorization claim.

## 2. Selection operation

A focused server action is implemented in [app/admin/city-context/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/city-context/actions.ts).

The operation:

1. Resolves the canonical administrative session.
2. Rejects unauthenticated users.
3. Resolves a concrete city slug or ID through the shared resolver.
4. Rejects unauthorized city selections.
5. Allows Global only for CEO and PLATFORM_ADMIN.
6. Writes the preference only after successful resolution.

No selector UI was implemented.

## 3. Resolution precedence verification

[lib/admin/cityContext.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityContext.ts) remains authoritative:

1. Explicit URL candidate
2. Validated cookie preference
3. Valid assigned primary city
4. Role-appropriate Global or UNASSIGNED

The cookie integration validates preferences again with the current admin role and city assignments.

Malformed, mismatched-user, stale, and unauthorized preferences fail closed or fall through to primary/role behavior only where the resolver determines it safe.

## 4. Primary-city landing behavior

[app/admin/page.tsx](/workspaces/electrumbroadcasting-admin/app/admin/page.tsx) now:

- Uses `resolveAdministrativeCityContext`.
- Uses `primary_city_slug` for CITY_ADMIN fallback.
- Rechecks that a primary city is assigned.
- Rejects CITY_ADMIN access with no assigned cities.
- Does not use `city_ids[0]`.

CEO and PLATFORM_ADMIN retain their existing landing destinations.

## 5. Session and logout behavior

The preference includes `auth_uid` and is rejected if it does not belong to the current authenticated admin.

Administrative logout in [app/admin/(auth)/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/(auth)/actions.ts) clears the preference after Supabase sign-out.

Contributor logout in [app/contributor/actions.ts](/workspaces/electrumbroadcasting-admin/app/contributor/actions.ts) also clears the administrative preference, preventing reuse after role/session changes.

Role reassignment and city reassignment are revalidated through `resolveAdministrativeCityContext` and the existing resolver.

## 6. Global behavior

- CEO: Global can be selected and persisted.
- PLATFORM_ADMIN: Global can be selected and persisted.
- CITY_ADMIN: Global is rejected.
- EDITOR: Global is rejected.
- Contributor: no administrative Global behavior.

Global persistence never grants city-specific mutation authority.

## 7. URL precedence

The server selection action and resolver distinguish explicit URL candidates from preferences.

An explicit invalid or unauthorized URL candidate:

- does not persist
- does not fall through to the cookie
- does not fall through to the primary city

Automatic URL-to-cookie synchronization was not added; this remains an integration dependency for later shell/routing work.

## 8. Validation

Passed:

- `node --test tests/admin-city-persistence.test.cjs tests/admin-identity.test.cjs tests/city-context.test.cjs`
- 36 combined persistence/identity/resolver/city/shell tests
- `npx tsc --noEmit`
- `npm run lint`, with existing repository warnings
- `npm run build`

Cookie tests cover:

- City and Global encoding
- Malformed values
- Mismatched user values
- Invalid city UUID
- Cookie attributes
- Primary landing behavior
- Logout clearing
- Selection validation-before-persistence

## 9. Changed-file inventory

Added:

- [lib/admin/cityCookie.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityCookie.ts)
- [app/admin/city-context/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/city-context/actions.ts)
- [tests/admin-city-persistence.test.cjs](/workspaces/electrumbroadcasting-admin/tests/admin-city-persistence.test.cjs)
- [P0_UNIFIED_SHELL_WORKSTREAM3_REPORT.md](/workspaces/electrumbroadcasting-admin/P0_UNIFIED_SHELL_WORKSTREAM3_REPORT.md)

Modified:

- [app/admin/page.tsx](/workspaces/electrumbroadcasting-admin/app/admin/page.tsx)
- [app/admin/(auth)/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/(auth)/actions.ts)
- [app/contributor/actions.ts](/workspaces/electrumbroadcasting-admin/app/contributor/actions.ts)

Existing Workstream 1 and 2 files remain the authority and were not replaced.

## 10. Rollback procedure

Remove or restore:

- [lib/admin/cityCookie.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityCookie.ts)
- [app/admin/city-context/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/city-context/actions.ts)
- [tests/admin-city-persistence.test.cjs](/workspaces/electrumbroadcasting-admin/tests/admin-city-persistence.test.cjs)
- [app/admin/page.tsx](/workspaces/electrumbroadcasting-admin/app/admin/page.tsx)
- [app/admin/(auth)/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/(auth)/actions.ts)
- [app/contributor/actions.ts](/workspaces/electrumbroadcasting-admin/app/contributor/actions.ts)

Clear existing `electrum_admin_city_context` cookies in a browser or replace the cookie module in a rollback build.

No database rollback is required.

## 11. Deployment dependencies

No deployment was performed.

The standalone RPC source changes from Workstream 2 remain unreconciled with live database deployment:

- Determine whether the live RPC functions already use `auth_uid`.
- Create and deploy a timestamped migration only if source and live database differ.
- Deploy application and RPC changes in a compatible order.
- Run live authenticated role/city validation before enabling the selector.

No migration or live SQL was applied for Workstream 3.

## 12. Remaining blockers

- Live authenticated logout and refresh behavior was not exercised.
- Live cross-user cookie inheritance was not exercised.
- Automatic explicit URL-to-cookie synchronization is intentionally deferred to later shell/routing integration.
- No live deployment verification was performed.

## 13. Explicit final answers

1. **Where is active-city persistence implemented?** [lib/admin/cityCookie.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityCookie.ts) and [app/admin/city-context/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/city-context/actions.ts).
2. **What does the cookie store?** Format version, current `auth_uid`, and one city ID or Global marker.
3. **How is the cookie protected?** HttpOnly, Secure in production, SameSite=Lax, root path, and 30-day expiration.
4. **Is it revalidated on every request?** The resolver/cookie helpers revalidate preference candidates against current actor and assignment data whenever they are used.
5. **Does an explicit URL override the cookie?** Yes in `resolveAdministrativeCityContext`.
6. **Does the cookie override primary city?** Yes, after it is successfully revalidated.
7. **Does primary_city_slug establish the appropriate default?** Yes for CITY_ADMIN fallback.
8. **What happens when no primary city exists?** The resolver returns role-appropriate UNASSIGNED or Global; no `city_ids[0]` fallback is used.
9. **Can an unauthorized cookie become active?** No.
10. **Can CITY_ADMIN or EDITOR select Global?** No.
11. **Does logout clear the preference?** Yes for administrative and contributor logout flows.
12. **Can another user inherit authority?** No; the cookie is bound to `auth_uid` and preferences are revalidated.
13. **Were existing role permissions changed?** No.
14. **Were database migrations required?** No.
15. **Were any Workstream 4 UI changes made?** No.
16. **Which tests passed?** 36 combined persistence/resolver/identity/city/shell tests, TypeScript, lint, and build.
17. **Which tests failed or were unavailable?** No local test failures. Live authenticated, live cookie, and live deployment testing unavailable.
18. **What coordinated deployment work remains?** Reconcile and deploy standalone RPC source changes if live SQL differs.
19. **Is Workstream 3 ready for closure?** Yes for local repository implementation.
20. **Can Workstream 4 begin?** Yes.

# Required Final Statement

"Unified Shell Workstream 3 is complete.

Server-managed active-city persistence has been
implemented and locally validated.

Explicit URL City Context remains authoritative.

Persisted preferences are revalidated against
current roles and city assignments.

Existing primary-city defaults and Global
role restrictions are preserved.

City Context remains navigation and data context,
not authorization.

No selector UI was implemented.

No publication, editorial, Theme, Story workflow,
or public data contracts were changed.

No production database or user records were modified.

No deployment was performed.

The implementation is ready for Workstream 4:
Unified Shell City Selector."
