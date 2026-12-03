# P3.2B.3 Neighborhoods Protection Rollback

## Changed Files

Added:

- `lib/protection/neighborhoodsAdapter.ts`
- `components/admin/protection/NeighborhoodsProtection.tsx`
- `tests/neighborhoods-protection.test.cjs`
- `P3_2B_3_NEIGHBORHOODS_PROTECTION_VALIDATION.md`
- `P3_2B_3_NEIGHBORHOODS_PROTECTION_ROLLBACK.md`

Modified:

- `app/[citySlug]/neighborhoods/create/page.tsx`
- `app/[citySlug]/neighborhoods/[neighborhoodSlug]/edit/page.tsx`
- `hooks/useCivicObjectMutation.ts`
- `tests/civic-object-client.test.cjs`

No shared protection-infrastructure file, shell ownership, identity,
authorization, middleware, API, database or public-detail file was changed.

## Behavior and Validation

The adapter tracks metadata and lifecycle domains, observes the shared
mutation hook, guards editor navigation and conditionally registers a native
unload listener. Existing non-Neighborhood hook callers do not pass an
observer. Browser history is not intercepted. Detailed results and the
unverified browser/live-role checks are in
[P3_2B_3_NEIGHBORHOODS_PROTECTION_VALIDATION.md](./P3_2B_3_NEIGHBORHOODS_PROTECTION_VALIDATION.md).

## Rollback Procedure

1. Restore only the P3.2B.3 changes in the Neighborhood create/edit pages and
   the shared mutation hook. Preserve unrelated work and all Places changes.
2. Remove the added Neighborhood adapter, boundary and test; revert only the
   P3.2B.3 test changes in `tests/civic-object-client.test.cjs`.
3. Keep the P3.2B.1 infrastructure and prior phase records. Remove these
   P3.2B.3 documents only if their removal is desired.
4. Run the targeted protection/civic/identity/navigation regressions, type
   check and production build. No migration or external data rollback is
   required. Mounted listeners are removed on provider unmount.
