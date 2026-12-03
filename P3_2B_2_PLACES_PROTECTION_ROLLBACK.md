# P3.2B.2 Places Protection Rollback

No server mutation, identity, authorization, permission, middleware or RLS
files were changed. No database or external state requires rollback.

## Changed Files

Added:

- `lib/protection/placesAdapter.ts`
- `components/admin/protection/PlacesProtection.tsx`
- `tests/places-protection.test.cjs`
- `P3_2B_2_PLACES_PROTECTION_VALIDATION.md`
- `P3_2B_2_PLACES_PROTECTION_ROLLBACK.md`

Modified:

- `app/[citySlug]/places/(shell)/layout.tsx`
- `app/[citySlug]/places/(shell)/create/page.tsx`
- `app/[citySlug]/places/[placeSlug]/(shell)/layout.tsx`
- `app/[citySlug]/places/[placeSlug]/(shell)/edit/page.tsx`
- `components/admin/CivicShell.tsx` — optional navigation callback used only
  by Places protection; existing callers retain their prior behavior.
- `tests/civic-object-client.test.cjs`
- `tests/civic-shell-identity.test.cjs`

The shared P3.2B.1 coordinator, provider, policy, state model and tests were
not modified.

## Adapter and Navigation Behavior

The Places-specific adapter registers one metadata domain and one independent
lifecycle domain per editor source. It tracks baselines, save confirmation,
definitive failure, unconfirmed outcomes and explicit abandonment. It does
not call APIs, authorize users, or alter persistence.

The Places route boundary guards same-tab app-managed links and programmatic
navigation, and conditionally registers native `beforeunload` protection.
Back/forward behavior is not intercepted and remains unverified. Public Place
detail remains outside both Places protection route groups.

## Validation Summary

The dedicated validation record is
[P3_2B_2_PLACES_PROTECTION_VALIDATION.md](./P3_2B_2_PLACES_PROTECTION_VALIDATION.md).
It records automated checks and the browser/live-role scenarios that could not
be run in this workspace. Do not treat unavailable browser or role checks as
passed.

## Rollback Procedure

1. Restore the two Places route layouts and the create/edit pages to their
   pre-P3.2B.2 contents. This removes Places provider mounting and form
   registration without changing the existing URLs.
2. Remove the optional `onBeforeNavigate` click/submit handling from
   `CivicShell.tsx`; leave all other shell behavior and existing callers
   unchanged.
3. Remove the Places-only adapter, boundary and test files listed above, and
   remove the P3.2B.2 validation/rollback records if the rollback is intended
   to remove its documentation as well.
4. Revert only the P3.2B.2 changes in the two existing test files. Preserve
   unrelated worktree changes.
5. Keep all P3.2B.1 infrastructure files and the accepted P3.2A/P3.2B
   documents.
6. Rerun the focused regression tests, TypeScript check and production build.

There are no browser listeners to clean up after the route provider unmounts;
the conditional `beforeunload` listener is removed by its effect cleanup.
