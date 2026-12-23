# Consolidated Admin RPC Production Release

## Status

Prepared and locally testable. Production SQL execution, Git push, Vercel
deployment, and migration-ledger changes are **not authorized**. All production
execution outcomes remain **PENDING**.

## Target and provenance

- Intended production project: `qrzmaawstnmwytshwpon`.
- Production app baseline: `5a07cea357f0e034a73bdd5f03bdf8ea52dcd402`.
- RPC integration candidate: `7d5c219647069f12e7255b2926473dc738f4acdf`.
- Intended production operator: `@ElectrumBroadcasting`, pending confirmation.
- No pending migration is reported applied.
- Direct SQL execution does not update the Supabase migration ledger. Do not
  insert or repair historical ledger rows and do not use `supabase db push`.

## Ordered SQL and integrity

Execute only
[`supabase/releases/20261223_admin_rpc_consolidated_release.sql`](../../supabase/releases/20261223_admin_rpc_consolidated_release.sql),
once, through the SQL Editor after separate production authorization. It is one
transaction built from these unchanged source migrations, in this order:

| Order | Source migration | SHA-256 | Depends on |
| --- | --- | --- | --- |
| 1 | `supabase/migrations/20261219000000_admin_rpc_reconciliation.sql` | `b66350e1dfaa5123f5b9654c641c767175a9544a51d526f232bc932dc89115ed` | Existing production schema prerequisites |
| 2 | `supabase/migrations/20261219000001_admin_city_optional_domain.sql` | `d6888e0471cfb27213e2f53e506f73bcd3852cc31798026cb6bacc2e904a6434` | Order 1; enforces nullable city domains and preserves uniqueness |
| 3 | `supabase/migrations/20261219000002_contributor_provisioning_delete_control.sql` | `2058697379ba736213e40ddf127403169907b51ee1312d20a0fa668ea7a24ef4` | Contributor/Auth schema and order 1 |

Combined artifact SHA-256:
`c7df8540bb468982bd529436ef874827d38b02288f24628d972583ae4a06efa0`.
The approved reconciliation source hash matches its required value. Only each
source file's outer `BEGIN`/`COMMIT` wrapper is omitted in the bundle, and one
outer `BEGIN`/`COMMIT` wraps the complete ordered sequence; the source bodies
are copied in order. The final source's
`NOTIFY pgrst, 'reload schema'` remains inside the transaction and is delivered
at commit. The package hash is recalculated from the actual final artifact.

Application and test file hashes are recorded in
[`20261223_admin_rpc_release_files.sha256`](20261223_admin_rpc_release_files.sha256).

## Included application changes

- `app/api/admin/cities/route.ts`
- `app/api/admin/cities/[id]/route.ts`
- `app/api/admin/contributors/route.ts`
- `app/cities/page.tsx`
- `components/admin/cities/CityForm/CityFormTypes.ts`
- `lib/admin/normalizeCityDomain.ts`
- `lib/database.types.ts`
- `supabase/rpc/admin_create_city.sql`
- `supabase/rpc/admin_update_city.sql`

The Contributor provisioning route uses the begin/complete/rollback RPCs.
Rollback is row- and operation-bound, single-use, and returns an Auth user ID
only when that Auth identity is tied to the same failed provisioning operation.
The administrative Contributor DELETE route remains default-off and must
continue returning `503`; do not set `CONTRIBUTOR_DELETE_ENABLED=true`.

## Included documentation and tests

- `README.md`
- `tests/admin-rpc-reconciliation.integration.sql`
- `tests/admin-rpc-postgrest-setup.sql`
- `tests/admin-story-trigger-compatibility.integration.sql`
- `tests/admin-story-trigger-definitions.fixture.sql`
- `tests/admin-contributor-delete-concurrency.integration.cjs`
- `tests/contributor-provisioning-rollback.test.cjs`
- `tests/city-domain-normalization.test.cjs`
- `tests/contributor-delete-production-preflight.sql`
- `supabase/releases/20261223_admin_rpc_consolidated_release.sql`

The RPC integration fixture executes the exact consolidated artifact. It
covers authorization/auditing, optional domains, direct DELETE/TRUNCATE
denial, provisioning rollback, single-use replay/concurrency, and Auth FK
cascade protection. Story-trigger compatibility is exercised separately with
synthetic dependencies.

Validation against the corrected final artifact:

- PostgreSQL 16.16 synthetic fixture: passed end-to-end; exact bundle was
  executed within one transaction.
- PostgREST 12.2.3 integration: 4/4 passed, including auth/authorization,
  service-role header forwarding, city overload resolution, and grants.
- SQL concurrency: 2/2 passed for soft-delete authorization and provisioning
  rollback replay.
- Contributor/City application tests: 21/21 passed.
- Story-trigger compatibility: passed on synthetic dependencies.
- TypeScript check: passed.
- Repository lint: passed; existing warnings remain in unrelated paths.
- Production build: passed with synthetic local environment settings.
- `git diff --check`, SQL parsing, and final source-hash verification: passed.

## Completed production evidence

The supplied production metadata exports are dated December 22, 2026:

- Effective table security: `contributors` has RLS enabled, not forced; the
  reported effective `anon`, `authenticated`, and `service_role` privileges
  all allow DELETE and TRUNCATE before this release.
- Policies: authenticated Contributor access is SELECT-only; service role has
  an ALL policy. The narrow table privilege revokes are therefore required and
  preserve service-role SELECT/INSERT/UPDATE.
- Constraints: `contributors_auth_user_id_fkey` is `ON DELETE CASCADE`.
  Contributor references to `fraud_contributor_state` and `payout_batch_items`
  use NO ACTION/RESTRICT; the rollback only targets a newly provisioned row.
- Trigger export confirms the Auth-to-Contributor cascade.
- Planned-object conflict check: production result reported as zero matching
  names. No repeat catalog investigation is planned.

The result files supplied in the active workspace were
`table_privileges.csv` (16:04 PST), `inspect_table_security.csv` (16:03 PST),
`inspect_table_policies.csv` (16:06 PST), `inspect_contributor_constraints.csv`
(16:07 PST), and `inspect_contributor_triggers.csv` (16:14 PST); the safeguard
trigger export was regenerated at 16:19 PST. The zero-conflict result was
provided separately.

These are pre-release observations, not evidence that the new SQL has been
applied. The released database must still be checked after execution.

## Controlled execution order

1. Before execution, confirm the SQL Editor is connected to project
   `qrzmaawstnmwytshwpon`, confirm the named operator, select the exact
   recoverable backup point, and pause Contributor provisioning for the
   database-first transition.
2. Execute the single consolidated artifact in the SQL Editor. Do not execute
   source migrations separately, use `supabase db push`, or edit migration
   history. If any statement errors, do not continue or retry a partial script;
   confirm the transaction did not commit and escalate for review.
3. After commit, verify the table DELETE/TRUNCATE privileges are denied to
   `anon`, `authenticated`, and `service_role`; verify the provisioning RPCs
   are present and callable through PostgREST as service role; and verify
   `cities.domain` is nullable with its existing uniqueness constraint intact.
   The bundle's transactional PostgREST notification should refresh the cache;
   if it has not, use the documented schema reload and verify RPC discovery.
4. Deploy the compatible application candidate through the existing Vercel Git
   integration only after the database checks pass. Keep Contributor DELETE
   disabled; check unset/false configuration and verify the endpoint still
   returns `503` without invoking a delete RPC.
5. Resume Contributor provisioning only after the new application route and
   operation-bound rollback RPC have been verified. Record every result,
   operator, timestamp, and evidence link below.

## Recovery and residual risk

- The SQL package is transactional. A pre-commit failure should leave the
  transaction unapplied; confirm this before taking any further action.
- After commit, do not reverse the changes by restoring old grants, dropping
  safeguards, or replaying historical migrations. Prefer a forward corrective
  SQL/application release.
- If application deployment fails, keep Contributor provisioning paused and
  Contributor DELETE disabled. The previous provisioning route performs direct
  cleanup and is not compatible with the new direct DELETE restriction.
- A backup restore is the recovery alternative only after explicit approval.
  The latest reported backup is December 22, 2026; its exact timestamp and
  selectable restore point are not recorded here. Restore options and the
  ability to initiate a restore are visible in the Supabase Dashboard; the
  specific operator identity/role must be confirmed there. Restore success and
  timing have not been tested.
- Restoring to a point before the latest available backup may lose all data
  written after that point. The exact RPO depends on the selected point and is
  unknown until confirmed. Restore downtime and RTO are unverified and may
  exceed the planned release window.
- This release blocks API-role Contributor DELETE/TRUNCATE and guards Auth
  deletion cascades to Contributor rows. It does not revoke unrelated
  `service_role` capabilities or remove trusted database-owner/dashboard
  authority. Auth Admin deletion of users with no linked Contributor remains a
  privileged path outside this narrow control.

## Decisions and owners before separately authorized execution

1. **Operator — owner: `@ElectrumBroadcasting`:** Confirm the named person who
   will execute the file in the dashboard for project
   `qrzmaawstnmwytshwpon`.
2. **Backup/RPO — owner: `@ElectrumBroadcasting`:** Confirm the exact latest
   restorable point and accept that restoring to it may lose all later writes.
   Recommendation: do not proceed until the timestamp and recovery point are
   visible and captured.
3. **Recovery/RTO — owner: `@ElectrumBroadcasting`:** Explicitly accept that
   restoration has not been tested and its downtime is unknown. Recommendation:
   authorize a maintenance window sized for an unbounded restore rather than
   promising an unverified recovery time.
4. **Database-first pause — owner: `@ElectrumBroadcasting`:** Confirm
   Contributor provisioning can be paused from SQL commit through compatible
   application verification. Recommendation: require this short change freeze;
   old route cleanup is incompatible with the new grants.
5. **Residual privileged access — owner: `@ElectrumBroadcasting`:** Accept that
   database owners/dashboard operators retain privileged powers and
   service-role Auth Admin remains able to delete unlinked Auth accounts.
   Recommendation: keep this release narrowly scoped; Contributor DELETE
   remains disabled and no broad service-role revocation is included.

## Outcomes

All production outcomes are **PENDING**: SQL execution, post-commit database
checks, PostgREST verification, application deployment, route gate check,
provisioning resumption, and recovery verification. No production SQL, push,
deployment, or migration-ledger change has been performed for this package.

## Production Authorization — 23 December 2026

**Authorization status:** CONDITIONAL GO
**Execution status:** NOT EXECUTED

- **Sole operator:** @ElectrumBroadcasting
- **Production project:** `qrzmaawstnmwytshwpon`
- **Release commit:** `3dacc1d`
- **Approved artifact:** `supabase/releases/20261223_admin_rpc_consolidated_release.sql`
- **Approved SHA-256:** `c7df8540bb468982bd529436ef874827d38b02288f24628d972583ae4a06efa0`
- **Backup recovery point:** 2026-12-23 10:23:54 UTC
- **Restore option:** Visible in Supabase dashboard
- **Recovery risks:** Accepted; restoration untested, RTO unverified, potential post-backup data loss acknowledged
- **CEO account:** Confirmed in `auth.users` and `public.admin_users`; relationship intact; no changes authorized
- **Contributor provisioning:** Paused; no Contributors will be added
- **Residual authority:** Accepted only as documented in the release record
- **service_role:** No broad revocation authorized

### Execution conditions

1. Confirm live production preconditions before execution.
2. Execute the consolidated SQL artifact once, and only once.
3. Do not execute `20261219000000_admin_rpc_reconciliation.sql` separately.
4. Do not use `supabase db push` or modify historical migration records.
5. Verify database postconditions before deploying the compatible application.
6. Stop if any precondition or postcondition fails.

**Production execution remains pending until live preconditions pass.**
