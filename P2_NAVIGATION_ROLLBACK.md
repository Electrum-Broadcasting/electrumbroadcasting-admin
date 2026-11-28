# P2 Navigation Rollback

## P2 Files

- `components/admin/AdminNav.tsx`: role menu, destination cleanup and active state.
- `app/admin/(protected)/dashboard/page.tsx`: remove dead Admin Users quick link.
- `tests/p2-navigation.test.cjs`: navigation and guard regression tests.
- `P2_NAVIGATION_INVENTORY.md`: pre-change inventory and decisions.
- `P2_NAVIGATION_VALIDATION_SUMMARY.md`: verification and limitations.
- `P2_NAVIGATION_ROLLBACK.md`: this rollback record.

## Changes

- Removed sidebar Reset Password and Admin Users for PLATFORM_ADMIN; removed
  the dashboard's Admin Users quick link.
- Removed nonexistent CITY_ADMIN Dashboard, Stories, Contributors, Media
  Library, City Theme and Safety links. Added a Pages link only in the
  existing assigned-city Pages shell; retained Ingestion.
- Removed nonexistent EDITOR Dashboard, Review Queue and My Assignments links.
- Changed PLATFORM_ADMIN Dashboard from `/admin` (a redirect) to the existing
  `/admin/dashboard` page. Active state now selects the most specific match.
- CEO global Safety, authentication, authorization, governance and city context
  were not changed.

## Procedure

1. Prefer redeploying the verified pre-P2 application artifact as one unit.
   This restores the previous navigation, including its known dead links.
2. If a source-level rollback is required, review the P2 diff and apply a
   reverse patch for the two implementation files only, preserving unrelated
   work. Remove the P2 tests and documents only if the release owner wants
   them removed; do not revert the existing reset review or other work.
3. Rebuild and rerun the previous release's navigation and authentication
   checks. Verify CEO, PLATFORM_ADMIN and CITY_ADMIN shell ownership and links.

No database migration, RPC, authentication configuration or data rollback is
needed. Rolling back the navigation does not fix the known reset or other
missing destinations.