# P0 Unified Shell - Workstream 2 Completion Report

Status: implementation complete; no production records or migrations changed.

## 1. Identity reference classification

### A. Authentication/session identity

Canonical application lookup is `admin_users.auth_uid`.

Aligned:

- [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts)
- [app/admin/(auth)/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/(auth)/actions.ts)
- [middleware.ts](/workspaces/electrumbroadcasting-admin/middleware.ts)
- [app/api/admin/shell-identity/route.ts](/workspaces/electrumbroadcasting-admin/app/api/admin/shell-identity/route.ts)

These paths resolve the authenticated Supabase user to an active `admin_users` row by `auth_uid`.

### B. Role/city authorization lookup

The application context now returns `identity_mismatch` when `auth_uid` or `user_id` differs from the authenticated Supabase user ID.

Application role/city resolution remains in [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts) and [lib/admin/permissions.ts](/workspaces/electrumbroadcasting-admin/lib/admin/permissions.ts).

### C. Audit and actor references

Preserved:

- `admin.user_id` in [lib/admin/logging.ts](/workspaces/electrumbroadcasting-admin/lib/admin/logging.ts)
- Existing `actor_user_id`, `target_user_id`, and `p_actor_user_id` contracts
- Existing audit actor relationships

These are application/audit identities, not canonical session lookup fields.

### D. Foreign-key relationships

No foreign keys or identity columns were changed.

### E. Existing RPC contract parameters

No RPC function signatures or RPC inputs/outputs were changed.

Guarded RPC parameters remain unchanged, including `p_actor_auth_uid`.

### F. Historical SQL compatibility

Historical migrations and RLS files that use `admin_users.user_id = auth.uid()` were not modified.

The configured database has 3/3 matching `auth_uid` and `user_id` rows, and each matches `auth.users.id`. Therefore these historical lookups remain behaviorally compatible with the current data.

## 2. Confirmed mismatches

No live identity mismatch was found in the configured database.

The application now detects future mismatch rather than falling back to email or silently selecting another row.

## 3. Corrections implemented

### Application

- Added an `identity_mismatch` failure in [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts).
- Added fail-close checks for differing `auth_uid` or `user_id`.
- Updated login to reject a row if either identity field differs from `authUser.id`.
- Updated middleware safety authorization to reject mismatched identity fields.
- Preserved `user_id` as a compatibility/audit field.

### Standalone RPC sources

Updated city and Story moderation RPC source files to look up active administrators by `auth_uid`:

- `admin_create_city.sql`
- `admin_delete_city.sql`
- `admin_freeze_city.sql`
- `admin_freeze_story.sql`
- `admin_hide_city.sql`
- `admin_hide_story.sql`
- `admin_republish_city.sql`
- `admin_republish_story.sql`
- `admin_unfreeze_city.sql`
- `admin_unfreeze_story.sql`
- `admin_update_city.sql`
- `admin_update_story_status.sql`

No RPC signatures or return values changed.

## 4. References intentionally preserved

Preserved `user_id` usage for:

- Audit actor fields
- Existing application actor parameters
- Legacy compatibility in historical migrations
- Existing foreign-key and logging relationships

No `user_id` reference was removed or renamed.

## 5. SQL/RLS impact

No new live RLS policy or function migration was required.

The `rls.sql` canonical helper and application login/context already use `auth_uid`.
Most guarded RPCs receive a verified `p_actor_auth_uid` and validate it against `admin_users.auth_uid`.

Historical SQL helpers that compare `user_id = auth.uid()` were left unchanged because:

- both fields currently match `auth.users.id`;
- direct historical migration edits are prohibited;
- no live mismatch was found;
- no SQL migration is needed to preserve current behavior.

Live redeployment of standalone RPC source files remains an operational deployment question if those source files are not already applied by another process. No migration was added to avoid speculative live SQL changes.

## 6. Database migration determination

No migration was created.

No identity columns, foreign keys, grants, RLS policies, RPC signatures, or role assignments changed.

## 7. Validation results

Passed:

- `node --test tests/admin-identity.test.cjs tests/city-context.test.cjs tests/civic-shell-identity.test.cjs tests/city-boundary.test.cjs`
- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`

Lint passes with existing repository warnings.

Identity tests cover:

- Matching `auth_uid` and `user_id`
- Mismatched `auth_uid`
- Mismatched `user_id`
- Missing auth session
- Missing admin row
- Inactive admin
- Login and middleware identity checks
- Standalone RPC source alignment
- Audit compatibility

## 8. Changed-file inventory

Modified:

- [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts)
- [app/admin/(auth)/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/(auth)/actions.ts)
- [middleware.ts](/workspaces/electrumbroadcasting-admin/middleware.ts)
- 12 files under [supabase/rpc/](/workspaces/electrumbroadcasting-admin/supabase/rpc)

Added:

- [tests/admin-identity.test.cjs](/workspaces/electrumbroadcasting-admin/tests/admin-identity.test.cjs)
- [P0_UNIFIED_SHELL_WORKSTREAM2_REPORT.md](/workspaces/electrumbroadcasting-admin/P0_UNIFIED_SHELL_WORKSTREAM2_REPORT.md)

No existing resolver contract was changed.

## 9. Rollback procedure

Restore:

- [lib/admin/context.ts](/workspaces/electrumbroadcasting-admin/lib/admin/context.ts)
- [app/admin/(auth)/actions.ts](/workspaces/electrumbroadcasting-admin/app/admin/(auth)/actions.ts)
- [middleware.ts](/workspaces/electrumbroadcasting-admin/middleware.ts)
- the 12 standalone RPC source files

Delete:

- [tests/admin-identity.test.cjs](/workspaces/electrumbroadcasting-admin/tests/admin-identity.test.cjs)
- [P0_UNIFIED_SHELL_WORKSTREAM2_REPORT.md](/workspaces/electrumbroadcasting-admin/P0_UNIFIED_SHELL_WORKSTREAM2_REPORT.md)

No database rollback is required.

## 10. Remaining blockers

- Live authenticated-role testing was unavailable.
- Standalone RPC source redeployment was not applied by this workstream.
- Historical SQL helpers using `user_id = auth.uid()` remain behaviorally equivalent only while both fields continue to match.
- Future identity drift is fail-closed in application context, login, and middleware.

## 11. Explicit final answers

1. **Is auth_uid consistently used for canonical administrative identity?** Yes in application session resolution and the standalone city/Story RPC sources changed here.
2. **Which application references changed?** Admin context, login action, and middleware.
3. **Which SQL/RLS references changed?** 12 standalone RPC source lookups changed to `auth_uid`; no RLS policy or migration changed.
4. **Which user_id references were preserved?** Audit actor fields and established compatibility references.
5. **Were any existing RPC contracts changed?** No; signatures and outputs are unchanged.
6. **Were any role permissions changed?** No.
7. **Were any city assignments changed?** No.
8. **Was a database migration necessary?** No.
9. **Are mismatched identities rejected safely?** Yes in application context, login, and middleware.
10. **Do existing administrative sessions work?** Existing matching sessions are preserved.
11. **Do CITY_ADMIN and EDITOR boundaries remain intact?** Yes.
12. **Do CEO and PLATFORM_ADMIN retain authority?** Yes.
13. **Were audit relationships preserved?** Yes.
14. **Which tests passed?** 30 identity/resolver/city/shell tests, TypeScript, lint, and build.
15. **Which tests failed or were unavailable?** No test failures. Live authenticated SQL/RLS validation was unavailable.
16. **Is Workstream 2 ready for closure?** Yes, subject to normal deployment of standalone RPC sources.
17. **Can Workstream 3 begin?** Yes after source RPC deployment is accepted by normal repository operations.

# Required Final Statement

"Unified Shell Workstream 2 is complete.

Canonical administrative identity resolution
is aligned with admin_users.auth_uid.

Existing user_id compatibility and audit
relationships remain intact.

Role permissions and city assignments remain
unchanged.

Existing authentication and authorization
boundaries are preserved.

No active-city persistence or selector UI
was implemented.

No publication, editorial, Theme, public data,
or Story workflow contracts were changed.

No production user records were modified.

The implementation is ready for Workstream 3:
Active-City Persistence."
