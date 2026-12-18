# P0 Unified Shell - Workstream 1 Completion Report

Status: implementation complete; no persistence or UI integration added.

## 1. Resolver implementation

The shared resolver is implemented in [lib/admin/cityContext.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityContext.ts).

It reuses [lib/admin/permissions.ts](/workspaces/electrumbroadcasting-admin/lib/admin/permissions.ts) for existing role and city-assignment authorization.

`createCityLookup` adapts an existing Supabase client to the resolver's city lookup contract. It is reusable by server code and does not introduce a framework or database dependency.

## 2. Supported inputs

- Administrative or Contributor actor context
- Explicit city slug
- Explicit city ID
- Optional previously validated preference slug or ID
- Existing `primary_city_slug`
- Existing `city_ids`
- Existing role
- Injectable city lookup for server integration and isolated testing

## 3. Typed outcomes

The resolver returns:

- `RESOLVED`
- `GLOBAL`
- `NOT_FOUND`
- `FORBIDDEN`
- `UNAUTHENTICATED`
- `LOOKUP_FAILED`
- `UNASSIGNED`

Resolved outcomes include the city record and one source:

- `URL`
- `PREFERENCE`
- `PRIMARY`
- `ASSIGNED`
- `GLOBAL`

## 4. Resolution precedence

The implementation follows:

1. Explicit URL candidate
2. Previously validated preference candidate
3. Assigned primary city
4. CEO/PLATFORM_ADMIN Global or CITY_ADMIN/EDITOR/Contributor unassigned state

Explicit URL candidates never fall through.
Preference candidates cannot expand authorization.
Invalid primary candidates do not fall back to `city_ids[0]`.
No Oakland fallback exists.

## 5. Role behavior

- CEO: assigned city or any existing city; Global with no city candidate.
- PLATFORM_ADMIN: assigned city or any existing city; Global with no city candidate.
- CITY_ADMIN: assigned cities only; no Global; no assigned city produces `UNASSIGNED`.
- EDITOR: assigned cities only; no Global; no assigned city produces `UNASSIGNED`.
- Contributor: existing `contributors.city_id` behavior through a typed Contributor actor; explicit unassigned or cross-city candidates return the appropriate outcome.

## 6. Authorization boundaries

The resolver validates city scope but does not grant mutation authority.
Existing role assignments remain authoritative.
No RPC, RLS, grant, publication, editorial, review, or Theme contract was changed.

## 7. Changed-file inventory

Added:

- [lib/admin/cityContext.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityContext.ts)
- [tests/city-context.test.cjs](/workspaces/electrumbroadcasting-admin/tests/city-context.test.cjs)
- [P0_UNIFIED_SHELL_WORKSTREAM1_REPORT.md](/workspaces/electrumbroadcasting-admin/P0_UNIFIED_SHELL_WORKSTREAM1_REPORT.md)

No existing application file was modified.

## 8. Validation results

Passed:

- `node --test tests/city-context.test.cjs`
- `node --test tests/city-context.test.cjs tests/city-boundary.test.cjs tests/civic-shell-identity.test.cjs`
- `npx tsc --noEmit`
- `npm run build`

`npm run lint` passed with existing repository warnings.

The focused resolver suite covers:

- Valid slug and ID
- Slug/ID consistency
- Missing city
- Lookup failure
- Forbidden explicit URL
- Missing authentication
- Missing assignment
- Preference precedence and stale preference
- Primary city precedence
- Invalid primary city
- CEO/PLATFORM_ADMIN Global
- CITY_ADMIN/EDITOR Global rejection
- Contributor assigned-city behavior
- No implicit Oakland fallback

## 9. Tests unavailable

No live authenticated cross-city mutation matrix was available.
No live cookie or selector integration exists, as those belong to later workstreams.
No database migration or live production mutation was performed.

## 10. Rollback procedure

Rollback is limited and non-destructive:

1. Delete [lib/admin/cityContext.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityContext.ts).
2. Delete [tests/city-context.test.cjs](/workspaces/electrumbroadcasting-admin/tests/city-context.test.cjs).
3. Delete this report if it is to be removed with the implementation.
4. Run `npx tsc --noEmit` and `node --test tests/city-boundary.test.cjs tests/civic-shell-identity.test.cjs`.

No database rollback is required.

## 11. Remaining blockers

None are required to complete the resolver foundation.

Workstream 2 should remain a separate authorized workstream.
Active-city persistence and cookie integration remain for Workstream 3.
Selector UI and shell integration remain for Workstream 4.

## 12. Explicit final answers

1. **Where is the resolver implemented?** [lib/admin/cityContext.ts](/workspaces/electrumbroadcasting-admin/lib/admin/cityContext.ts).
2. **What are its supported inputs?** Actor role/context, explicit/preference slug or ID, primary city, city assignments, and a city lookup function.
3. **What typed outcomes does it return?** `RESOLVED`, `GLOBAL`, `NOT_FOUND`, `FORBIDDEN`, `UNAUTHENTICATED`, `LOOKUP_FAILED`, and `UNASSIGNED`.
4. **Does an explicit URL override preferences?** Yes.
5. **Can an invalid URL silently fall back?** No.
6. **Does primary city work as a valid default candidate?** Yes, only if it exists and is in the actor's assignments.
7. **Can CITY_ADMIN resolve an unassigned city?** No.
8. **Can EDITOR resolve an unassigned city?** No.
9. **Can CEO and PLATFORM_ADMIN resolve Global?** Yes.
10. **Can a preference candidate expand permission?** No.
11. **Were authorization contracts changed?** No.
12. **Were database migrations required?** No.
13. **Which tests passed?** Resolver, city boundary, civic shell identity, TypeScript, lint, and production build.
14. **Which tests failed or were unavailable?** No focused test failures. Live authenticated mutation and cookie tests were unavailable/out of scope.
15. **Is the resolver ready for Workstream 2?** Yes.

# Required Final Statement

"Unified Shell Workstream 1 is complete.

A shared server-side City Context resolution
foundation has been implemented.

City Context remains navigation and data context,
not authorization.

Existing role assignments and authorization
contracts remain authoritative.

No active-city persistence or selector UI
was implemented.

No Story, editorial, publication, Theme,
public data, or database contracts were changed.

No production data was modified.

The implementation is ready for the next
authorized workstream."
