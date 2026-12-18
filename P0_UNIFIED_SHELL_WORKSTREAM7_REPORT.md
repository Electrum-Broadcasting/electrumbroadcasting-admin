# P0 Unified Shell - Workstream 7 Report

Status: validation complete; no implementation, deployment, or migration was performed.

## 1. Repository integrity

Classification: **PASS WITH LIMITATION**

- Workstreams 0-6 reports are present.
- `git diff --check` passed.
- `npx tsc --noEmit` passed after the build generated stable Next.js types.
- `npm run lint` passed with existing repository warnings.
- `npm run build` passed.
- The consolidated regression suite passed 53 tests.

Unexpected changes:

- The repository contains no duplicate City Context resolver implementation.
- Workstream 6 changes include a bounded Story migration, API routes, and relationship repairs.
- No deployment or production database mutation was performed.

## 2. Migration and RPC validation

Classification: **BLOCKED**

Migration inspected:

- [supabase/migrations/20261218000000_story_mutation_boundary.sql](/workspaces/electrumbroadcasting-admin/supabase/migrations/20261218000000_story_mutation_boundary.sql)

Required live/isolated SQL validation remains incomplete:

- The workspace has no PostgreSQL role for the current user.
- Peer authentication fails for role `codespace`.
- TCP authentication requires an unavailable postgres password.
- No `.pgpass`, local DB password, or database credential is configured.
- The isolated Supabase container is unavailable.
- No sudo-based execution was used.

The configured live database was read-only inspected:

- `admin_mutate_civic_story` is absent.
- `admin_replace_civic_story_relationships` is absent.
- Existing 12 standalone city/Story RPC names are present in live OpenAPI.
- Exact live standalone function bodies could not be reconciled from read-only OpenAPI; live SQL catalog access remains unavailable.

Concrete migration defect:

- In `admin_replace_civic_story_relationships`, `v_target_city_id` is not reset before each target lookup.
- If a target row is missing, a prior target city ID can be reused and the target may incorrectly pass the city check.
- This requires an explicit migration correction before isolated execution and deployment authorization.

Migration reapplication:

- The migration uses `CREATE FUNCTION`, not `CREATE OR REPLACE FUNCTION`.
- Reapplying it against a database where the functions already exist is not supported.
- A migration should normally be applied once; reapplication is not required unless the repository defines that requirement.
- It should be verified in a disposable database before deployment.

Grants:

- Both new Story RPCs are revoked from `PUBLIC`, `anon`, and `authenticated`.
- Both are granted only to `service_role`.
- No RLS relaxation or privilege broadening is present.

## 3. Identity and authorization

Classification: **PASS WITH LIMITATION**

Local evidence:

- Application context resolves by `auth_uid`.
- Local identity tests verify matching/mismatched/missing/inactive identities.
- Mismatches fail closed.
- Existing `user_id` audit compatibility remains unchanged.
- Existing role and city tests passed.
- Contributor isolation tests passed.
- Editor, CITY_ADMIN, CEO, and PLATFORM_ADMIN role tests passed in local unit fixtures.

Live authenticated role testing remains unavailable.

## 4. City Context resolution

Classification: **PASS WITH LIMITATION**

Verified locally:

- Explicit URL precedence
- Cookie preference precedence
- Primary-city fallback
- No implicit Oakland fallback
- Missing and lookup-failure distinction
- CEO/PLATFORM_ADMIN Global
- CITY_ADMIN/EDITOR no-Global
- Stale preference invalidation
- Invalid URL no-fallback behavior
- Valid empty collections

Live route behavior and live cookie behavior remain unavailable.

## 5. Unified Shell and selector

Classification: **PASS WITH LIMITATION**

- Selector integrated into `AdminShell`, `CivicShell`, and Editor layout.
- Contributor selector remains absent.
- Existing sidebars and navigation tests passed.
- The existing CivicShell unsaved-work protection receives navigation callbacks.
- Ordinary AdminShell editing surfaces do not have demonstrated unified dirty-state protection.

Live browser behavior, refresh behavior, back/forward navigation, and selector visual state remain unavailable.

## 6. Story mutation security

Classification: **BLOCKED**

Local repository evidence:

- Active browser Story create/edit/delete calls use guarded API routes.
- Story relationship writes use a guarded API route.
- Direct browser inserts, updates, deletes, and relationship writes were not found in the active Story paths.
- Existing Contributor and Editor RPCs remain intact.
- Publication and editorial fields are not part of the new metadata payload.

Deployment blockers:

- The migration is absent from the live database.
- Migration syntax and isolated execution are unavailable.
- The target-ID stale-variable defect requires correction.
- Live cross-city and protected-state mutation tests are unavailable.

## 7. Civic-object and relationship mutations

Classification: **PASS WITH LIMITATION**

Existing guarded mutation suites passed for:

- Places
- Entities
- Events
- Moments
- Artifacts
- Neighborhoods
- Eras
- Civic relationships
- Event-Era relationships
- Moment relationships

Panorama and hotspot live/authenticated tests were not in the consolidated 53-test run.

## 8. Public experience regression

Classification: **PASS WITH LIMITATION**

Local evidence:

- Public city collection/detail route inventories use the shared public resolver.
- Invalid city and valid-empty behavior passed unit fixtures.
- Existing public navigation and shell tests passed.
- No publication filters or public DTO files were intentionally changed.

Live public browser verification and search/autocomplete/timeline/panorama acceptance remain unavailable.

## 9. Deployment readiness

Classification: **BLOCKED**

Required sequence:

1. Correct the migration target-city variable defect.
2. Obtain a non-privileged PostgreSQL role or isolated Supabase database.
3. Apply a full repository migration set or a complete disposable prerequisite fixture.
4. Execute the Story migration once with `ON_ERROR_STOP=1`.
5. Reconcile live standalone RPC definitions against repository source.
6. Apply or reconcile standalone RPC changes using controlled migration deployment.
7. Apply the new Story migration with the application routes deployed only after RPC availability.
8. Run authenticated role/city smoke tests.
9. Run public smoke tests.
10. Monitor and verify audit behavior.

Database-first is recommended for the Story RPC migration because application routes call RPCs that do not exist before migration.

Standalone RPC reconciliation may require a migration if live definitions differ from repository source.

Rollback:

- No migration has been applied.
- Repository rollback is limited to restoring migration/API/application files.
- Live SQL rollback would require explicit SQL down procedures or restoring a database backup.
- There is no tested SQL down migration.
- A database backup is required before coordinated deployment.

No production data transformation or backup operation was performed.

## 10. Outstanding defect inventory

| Area | Classification | Defect or limitation |
|---|---|---|
| Migration SQL | BLOCKED | Not executed in PostgreSQL |
| Story relationship target city | FAIL | `v_target_city_id` is not reset before each target lookup |
| Migration reapplication | PASS WITH LIMITATION | `CREATE FUNCTION` requires once-only deployment |
| Live standalone RPC reconciliation | BLOCKED | Live SQL bodies unavailable; OpenAPI presence only |
| Live authenticated authorization | BLOCKED | Credentials/session unavailable |
| Unsaved ordinary AdminShell protection | DEFERRED | CivicShell protection exists; ordinary AdminShell dirty-state protection is not demonstrated |
| Live browser/public behavior | DEFERRED | Browser validation unavailable |
| Live RPC deployment | BLOCKED | New Story RPCs absent live |

## 11. Live acceptance checklist

Before deployment:

- Execute migration in disposable PostgreSQL with `ON_ERROR_STOP=1`.
- Confirm both Story RPC signatures.
- Test create/edit/delete and cross-city/role/protected-state cases.
- Confirm service-role-only grants.
- Confirm no RLS privilege expansion.
- Reconcile standalone city/Story RPC definitions.
- Verify application and database compatibility.
- Take database backup.

After deployment:

- Authenticate CEO, PLATFORM_ADMIN, CITY_ADMIN, Editor, and Contributor accounts.
- Test assigned/unassigned and cross-city access.
- Test cookie refresh/logout/reassignment.
- Test Story create/edit/delete/relationship states.
- Test published/frozen/safety-hold/submitted/approved/rejected protections.
- Test public collection/detail routes and invalid-city outcomes.
- Review audit entries.

## 12. Required final determination

Classification summary:

- Workstreams 0-6 internally consistent: **PASS WITH LIMITATION**
- Regression tests: **PASS**
- Story migration isolated execution: **BLOCKED**
- Standalone RPC deployment requirements: **BLOCKED**
- Authorization boundaries: **PASS WITH LIMITATION**
- City Context/selector: **PASS WITH LIMITATION**
- Active browser-direct mutations: **PASS WITH LIMITATION**
- Unsaved-work protection: **PASS WITH LIMITATION**
- Deployment compatibility: **BLOCKED**

Final answers:

- Are Workstreams 0-6 internally consistent? Locally consistent, but the migration is not isolated-tested and has a confirmed target-city defect.
- Are all regression tests passing? Consolidated 53-test suite passed locally.
- Has the Story mutation migration executed successfully in isolation? No.
- Are standalone RPC deployment requirements resolved? No; live exact SQL definitions remain unavailable.
- Are authorization boundaries intact? Local evidence is strong; live authenticated evidence is unavailable.
- Are City Context and selector behaviors consistent? Locally consistent.
- Are active browser-direct mutation vulnerabilities closed? Story paths and relationship paths are routed to APIs; live RPC availability remains absent.
- Is unsaved-work protection sufficient for deployment? No for ordinary AdminShell surfaces; CivicShell protection exists.
- Are database/application deployment steps compatible? Not yet proven.
- What remains unverified until live deployment? Authenticated roles, live cookies, live RPC grants, live public routes, browser switching, and unsaved-edit behavior.
- What blockers remain? Migration execution/defect correction, live RPC reconciliation, and live authenticated/browser verification.
- Is Unified Shell ready for coordinated deployment? **No-GO**.

# Required Final Statement

"Unified Shell Workstream 7 is complete.

Repository integrity and local regression validation
have been evaluated.

The consolidated local suite passes.

The Story mutation migration is not ready for deployment:
isolated PostgreSQL execution is blocked by credential
limitations, and a target-city variable defect requires
correction before deployment authorization.

Live standalone RPC reconciliation is incomplete.

Live authenticated, browser, and production smoke testing
remains unavailable.

Unsaved-work protection for ordinary AdminShell surfaces
is not demonstrated.

The final recommendation is NO-GO for coordinated
deployment until the SQL blocker, live RPC reconciliation,
and live acceptance prerequisites are resolved."
