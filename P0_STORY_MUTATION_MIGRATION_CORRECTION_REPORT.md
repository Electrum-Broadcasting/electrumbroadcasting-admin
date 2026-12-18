# P0 Story Mutation Migration Correction Report

Status: corrected in the unapplied migration; isolated SQL execution remains blocked.

## Exact correction

Before every target lookup in `admin_replace_civic_story_relationships`, the migration now executes:

```sql
v_target_city_id := NULL;
```

After the current target lookup:

- `v_target_city_id IS NULL` raises `Story relationship target not found`.
- A non-null target city different from `p_expected_city_id` raises `Story relationship target is outside the Story city`.

This prevents a missing target following a valid target from inheriting the previous target's city.

## Preserved behavior

The correction preserves:

- Existing RPC signature
- Existing role authorization
- Story city assignment validation
- Published, frozen, safety-hold, and review-status protection
- Target type allowlist
- Service-role-only execution grants
- Existing publication and editorial semantics

No RLS, grant, table, or historical migration change was made.

## Validation

Passed:

- 7 focused browser/Story relationship hardening tests
- Static regression asserting reset-before-lookup
- Static missing-target-following-valid-target ordering
- `npx tsc --noEmit`
- `npm run lint`, with existing repository warnings
- `npm run build`
- `git diff --check`

Not performed:

- PostgreSQL migration execution
- Migration reapplication
- Authorization behavior inside a live PostgreSQL transaction
- Live RPC grant verification

## SQL execution status

The local PostgreSQL 16 cluster is running, but the workspace user has no matching PostgreSQL role.

Available attempts:

- Peer authentication fails for role `codespace`.
- TCP authentication requires an unavailable postgres password.
- No `.pgpass` or database credential is configured.
- No isolated Supabase database container is available.
- No sudo-based execution was used.

Therefore, the migration was not executed.

## Remaining deployment blockers

- Obtain an isolated disposable PostgreSQL role/database or authenticated local Supabase stack.
- Execute the migration once with `ON_ERROR_STOP=1`.
- Test missing target after valid target.
- Test cross-city target after valid target.
- Test nonexistent target after valid target.
- Test unauthorized role and CITY_ADMIN cross-city rejection.
- Test frozen/published/safety-held/submitted/approved/rejected protection.
- Reconcile live RPC deployment and standalone RPC source changes.

The migration is not declared deployment-ready.
