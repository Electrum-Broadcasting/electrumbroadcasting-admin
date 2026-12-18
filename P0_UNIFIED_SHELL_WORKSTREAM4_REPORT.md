# P0 Unified Shell - Workstream 4 Completion Report

Status: implementation complete; local validation passed; no deployment or database changes.

## 1. Selector implementation

The reusable selector is implemented in [components/admin/CityContextSelector.tsx](/workspaces/electrumbroadcasting-admin/components/admin/CityContextSelector.tsx).

It uses:

- Existing role and city assignment data
- [lib/admin/cityContext.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityContext.ts)
- [lib/admin/cityCookie.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityCookie.ts)
- [app/admin/city-context/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/city-context/actions.ts)
- Existing Radix Select and Theme styling

## 2. Shell integration

Integrated into:

- [components/admin/AdminShell.tsx](/workspaces/electrumbroadcasting-admin/components/admin/AdminShell.tsx)
- [components/admin/CivicShell.tsx](/workspaces/electrumbroadcasting-admin/components/admin/CivicShell.tsx)
- [app/editor/layout.tsx](/workspaces/electrumbroadcasting-admin/app/editor/layout.tsx)

Not introduced for Contributor layouts.

The existing `AdminNav` and link definitions remain unchanged.

## 3. Role behavior

- CEO: Global and every existing city.
- PLATFORM_ADMIN: Global and every existing city.
- CITY_ADMIN: assigned cities only, with no Global choice.
- EDITOR: assigned cities only, with no Global choice.
- Contributor: no selector.

The API at [app/api/admin/city-context/route.ts](/workspaces/electrumbroadcasting-admin/app/api/admin/city-context/route.ts) supplies role-aware city choices and does not mutate data.

## 4. Selection and navigation

Selection is sent to the existing `setActiveCityPreference` server action.

Successful destinations:

- CEO: Global `/admin/CEO`; city `/admin/city/{id}/pages`
- PLATFORM_ADMIN: Global `/admin/dashboard`; city `/admin/city/{id}/pages`
- CITY_ADMIN: city `/admin/city/{id}/pages`
- EDITOR: `/editor`

Invalid or unauthorized selections preserve the current selector state and display an error.

## 5. URL precedence

AdminShell passes explicit city ID for city routes.
CivicShell derives an explicit city slug from the current civic URL.

The City Context API resolves the explicit URL first through the existing resolver.
The selector synchronizes a successfully resolved explicit city into the existing preference mechanism.
Invalid explicit cities do not synchronize or persist.

## 6. Global behavior

Global remains navigation-only and is available only to CEO and PLATFORM_ADMIN.

It does not alter role authority or mutation authorization.

## 7. Unassigned states

The selector:

- Shows `City Context unavailable` when no assigned city choice exists.
- Shows an unselected safe state for incomplete primary/default configurations.
- Does not display unauthorized cities.
- Does not silently choose `city_ids[0]`.

## 8. Unsaved-work protection

CivicShell passes its existing `onBeforeNavigate` callback into the selector.
Selector navigation is blocked when the existing protection provider rejects it.

AdminShell surfaces do not have a unified dirty-state callback. Unsafe selector-driven navigation on those surfaces is not claimed to be protected.

No autosave or competing dirty-state system was introduced.

## 9. Sidebar integration

Existing `AdminNav` definitions remain unchanged.
Existing active-link behavior remains unchanged.
City route shells continue to receive `cityId`.

No CEO Stories links or role menus were removed or redesigned.

## 10. Validation

Passed:

- 42 combined selector/navigation/persistence/identity/resolver/city/shell tests
- `npx tsc --noEmit`
- `npm run lint`, with existing warnings
- `npm run build`

The navigation fixture failure was repaired by adding the missing ThemeProtection and selector/navigation test mocks.

## 11. Changed-file inventory

Added:

- [components/admin/CityContextSelector.tsx](/workspaces/electrumbroadcasting-admin/components/admin/CityContextSelector.tsx)
- [app/api/admin/city-context/route.ts](/workspaces/electrumbroadcasting-admin/app/api/admin/city-context/route.ts)
- [tests/city-selector.test.cjs](/workspaces/electrumbroadcasting-admin/tests/city-selector.test.cjs)
- [P0_UNIFIED_SHELL_WORKSTREAM4_REPORT.md](/workspaces/electrumbroadcasting-admin/P0_UNIFIED_SHELL_WORKSTREAM4_REPORT.md)

Modified:

- [components/admin/AdminShell.tsx](/workspaces/electrumbroadcasting-admin/components/admin/AdminShell.tsx)
- [components/admin/CivicShell.tsx](/workspaces/electrumbroadcasting-admin/components/admin/CivicShell.tsx)
- [app/editor/layout.tsx](/workspaces/electrumbroadcasting-admin/app/editor/layout.tsx)
- [tests/civic-shell-identity.test.cjs](/workspaces/electrumbroadcasting-admin/tests/civic-shell-identity.test.cjs)
- [tests/p2-navigation.test.cjs](/workspaces/electrumbroadcasting-admin/tests/p2-navigation.test.cjs)

Existing identity and persistence implementation remains unchanged.

## 12. Rollback procedure

Remove the selector import/render from:

- `AdminShell.tsx`
- `CivicShell.tsx`
- `app/editor/layout.tsx`

Remove:

- `CityContextSelector.tsx`
- `app/api/admin/city-context/route.ts`
- `tests/city-selector.test.cjs`

Revert only the test mock additions in the navigation and shell test fixtures.

No database rollback is required.

## 13. Deployment dependencies

- Live authenticated browser testing remains unavailable.
- Live selector appearance and refresh behavior is not yet verified.
- Standalone RPC source deployment reconciliation remains outstanding.
- Unsaved-edit protection for ordinary `AdminShell` editing surfaces has not been demonstrated.

No deployment or database changes were performed.

## 14. Explicit final answers

1. **Where is the selector implemented?** [components/admin/CityContextSelector.tsx](/workspaces/electrumbroadcasting-admin/components/admin/CityContextSelector.tsx).
2. **Which existing shells use it?** `AdminShell`, `CivicShell`, and the Editor layout.
3. **Does CEO have Global and all cities?** Yes.
4. **Does PLATFORM_ADMIN have Global and all cities?** Yes.
5. **Does CITY_ADMIN see only assigned cities?** Yes.
6. **Does EDITOR see only assigned cities?** Yes.
7. **Is Contributor behavior unchanged?** Yes.
8. **Does selection use the existing server action?** Yes.
9. **Does the selected city persist?** Yes through the existing 30-day preference cookie.
10. **Does an explicit URL override the selector?** Yes.
11. **Are unauthorized selections rejected?** Yes by the existing server action and resolver.
12. **Are existing sidebar destinations preserved?** Yes.
13. **Does Global remain navigation-only?** Yes.
14. **Are unsaved edits protected?** Existing CivicShell protection intercepts them; ordinary AdminShell dirty-state protection remains unverified.
15. **Were authorization contracts changed?** No.
16. **Were database migrations required?** No.
17. **Which tests passed?** 42 selector/navigation/persistence/identity/resolver/city/shell tests, TypeScript, lint, and build.
18. **Which tests failed or were unavailable?** No focused test failures remain. Live browser and database verification unavailable.
19. **What integration dependencies remain?** Live authenticated browser verification and ordinary AdminShell unsaved-state integration.
20. **Can Workstream 5 begin?** Yes.

# Required Final Statement

"Unified Shell Workstream 4 is complete.

A role-aware City Context selector has been
integrated into existing administrative shells.

The selector uses the established City Context
resolver and server-managed persistence mechanism.

Authorized administrative roles can select
the appropriate city or Global context.

Existing role and city-assignment permissions
remain authoritative.

Existing navigation destinations are preserved.

No publication, editorial, Theme, Story workflow,
or public data contracts were changed.

No database changes or production deployment
were performed.

The implementation is ready for Workstream 5:
Invalid-City Integration."
