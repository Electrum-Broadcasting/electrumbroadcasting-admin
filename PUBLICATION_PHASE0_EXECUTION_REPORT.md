# Publication Phase 0 Execution Report

**Evidence date:** 2026-12-14  
**Mode:** Read-only inspection only. No SQL, mutating RPCs, migrations, code
changes, schema changes, or data changes were performed.

The worktree already contained unrelated modified and untracked files before
this report was created; they were left untouched.

Additional catalog exports supplied for this review identify the environment as
Production and were generated 2026-12-14 14:36 PST (22:36 UTC). They contain
function definitions, trigger entries, policy expressions, table constraints,
indexes, table grants, and some columns. The exports do not identify a project
reference, and some catalog files omit important financial metadata; see §15.

## 1. Executive summary

**Overall deployment confidence:** High for the function bodies and policy,
trigger, and constraint definitions included in the catalog exports; low for
effective enforcement, because the export omits function execute ACLs, RLS
enabled/forced flags, trigger enabled state, and project identity.

**Repository vs. deployment consistency:** Materially unresolved. The deployed
catalog bodies confirm publication and financial routines that differ from the
accepted architecture. Policy exports show permissive authenticated Story
writes; table grants are broad; production-unit linkage and payout uniqueness
are not evidenced. Several functions use legacy sponsor/net-cost semantics,
and the payout path lacks verified actor checks and payment proof.

**Launch-data disposition:** The supplied assumption permits classifying
non-user history as disposable and says historical financial activity need not
be preserved. It does not authorize deletion or reset. Core budget, production,
allocation, and payout tables currently have zero rows. Existing sponsorship,
Story, and audit records remain untouched.

**User-record preservation:** The read-only Auth Admin pagination header
reported six Auth users. Public endpoints reported four `admin_users`, two
`profiles`, five `user_roles`, seven `roles`, three `contributors`, one
`game_users`, and one `sponsor_profiles` row. No user fields were included in
this report. Referenced constraints and the complete dependency boundary could
not be verified.

**Certification: PHASE 0 BLOCKED.** The exports resolve several former
unknowns, but reveal implementation conflicts and do not establish routine
execute grants, RLS activation, trigger activation, complete financial columns,
user preservation dependencies, or operational cutover safeguards.

## 2. Deployment inventory

The configured Supabase project was inspected through authenticated
PostgREST/OpenAPI metadata and read-only `HEAD` counts. Counts were refreshed
after the catalog exports were supplied. Auth-user total came from an Auth
Admin `GET` limited to one result and its pagination header; no user fields are
included in this report. The OpenAPI response identified PostgREST 14.5. The
Supabase CLI reported no accessible projects; the REST API was nevertheless
reachable. Table counts below are service-role counts, not row reads.

| Area | Present in deployment API | Current count / evidence | Missing or unknown |
|---|---|---:|---|
| Stories | `civic_stories` with `is_published`, `review_status`, `published_at`, `published_by`, `contributor_id`, `editor_id` | 17 rows | Constraints, effective RLS, and complete writer set unknown |
| Production units | `production_units` with costs, status, tier, and optional budget ID | 0 rows | No Story FK or uniqueness/index invariant in exported constraints/indexes; function bodies nevertheless reference `story_id` |
| Payouts | `payout_batches`, `payout_batch_items` | 0 / 0 | No exact-two-item/role uniqueness; exposed lifecycle routines have unsafe or incomplete transitions; provider linkage unknown |
| Budget | `city_budget` | 0 rows | Live fields differ from target; `remaining_amount_cents` is nullable with NULL default; routines spend `net_city_cost` |
| Sponsorship | `sponsor_allocations`, `sponsor_profiles`, `sponsorship_campaigns`, `sponsorship_placements`, deprecated sponsor resource | 0, 1, 1, 2 rows respectively | Credit routine reuses latest allocation without remaining-balance accounting; City Admin policy exposes allocation rows |
| Audit | `admin_action_logs`, `admin_override_logs`, `audit_logs`, `security_audit_log` | 1,102; 415; 310; 310 rows | Event semantics, retention, and financial transaction linkage unknown |
| Identity/roles | `admin_users`, `profiles`, `user_roles`, `roles`, `contributors`; Auth Admin endpoint | 4, 2, 5, 7, 3; 6 Auth users | Foreign keys, complete dependencies, and effective role policies unknown |
| Editorial review | Story review fields are exposed | No rows in known `submitted`, `in_review`, `revision_requested`, `approved`, `rejected`, or `unpublishable` statuses; one `published` row | AI-review implementation, human-review enforcement, review history, and all writers unknown |

The uploaded files improve catalog visibility, but do not constitute a complete
effective-access snapshot. `catalog_grants.csv` contains table privileges only,
not function `EXECUTE` ACLs. `catalog_policies.csv` does not include whether RLS
is enabled or forced, and `catalog_triggers.csv` does not include enabled state.
`catalog_columns.csv` has no rows for several financial tables that appear in
the REST schema and other exports. The export package also omits a project
reference, so its environment label cannot independently bind it to the
configured REST endpoint. No `story_reviews` or `publication_decisions`
endpoint was present in the exposed public API.

## 3. Publication writer inventory

### Repository evidence

- Story creation inserts and may update `civic_stories`, including
  `is_published`, through the browser client in
  [stories/create/page.tsx](app/%5BcitySlug%5D/stories/create/page.tsx#L278).
  The edit path also directly updates `is_published` in
  [stories/edit/page.tsx](app/%5BcitySlug%5D/stories/%5BstorySlug%5D/edit/page.tsx#L362).
- The shared [saveStory helper](lib/stories/saveStory.ts#L86) directly updates
  `is_published`; it is used by public and protected Story editors.
- The [moderation API](app/api/admin/stories/moderate/route.ts) calls the
  service-role path in [storyModeration.ts](lib/admin/storyModeration.ts#L45).
  Its tracked SQL implementation supports visibility/safety actions and writes
  `admin_action_logs`; it does not implement ordinary publication or financial
  effects ([moderation migration](supabase/migrations/20261106174000_admin_story_moderation.sql#L3)).
- Tracked legacy RPC definitions include `admin_republish_story`,
  `admin_update_story_status`, `admin_hide_story`, and freeze/unfreeze
  functions. The first two can set `is_published = true`; the status RPC also
  has a delete branch. A tracked migration revokes legacy RPC execution from
  `anon` and `authenticated`, but whether it is applied and the current
  effective grants are unknown
  ([legacy definitions](supabase/rpc/admin_republish_story.sql#L1),
  [revocation migration](supabase/migrations/20261106220000_revoke_legacy_story_mutation_rpcs.sql#L1)).
- Tracked SQL creates a Story publication guard requiring a published panorama
  when the city toggle is enabled
  ([panorama requirement migration](supabase/migrations/20261113190400_city_panorama_requirement.sql#L19)).
  It also creates a search-index synchronization trigger
  ([search-index migration](supabase/migrations/20261116230000_search_index_repair.sql#L345)).
  The catalog export confirms both triggers, plus a page-settings trigger, but
  does not report enabled/disabled state
  ([catalog triggers](docs/csv_files/catalog_triggers.csv)).
- The deployed `civic_stories` policy export includes authenticated
  `UPDATE`, `INSERT`, and `DELETE` policies with unrestricted `true` predicates,
  alongside table grants for those operations. Because policies are permissive,
  the role-specific policy does not narrow the unrestricted policy. RLS
  enabled/forced state is absent from the export, so effective access still
  requires that flag; the exported policy design itself is not CITY_ADMIN-only
  ([catalog policies](docs/csv_files/catalog_policies.csv),
  [catalog grants](docs/csv_files/catalog_grants.csv)).

### Deployment-only or unresolved writers

The catalog body for `publish_civic_item(item_type, item_id)` dynamically
updates the named table's `is_published` field, with no table allowlist or
editorial/role check in the body. `publish_item_and_links` calls it. This is a
generic Story visibility writer if invoked with the Story table name.
`publish_scheduled_posts()` updates `posts`, not Stories, so it is not itself a
Story writer. Function execute grants and scheduled-job configuration remain
unknown. No mutating RPC was invoked.

## 4. Production-unit verification

The refreshed REST schema includes `id`, `city_id`, `city_budget_id`,
cost/payout fields, `status`, and `content_tier`, but no Story identifier. The
catalog constraints list a city FK, budget FK, creator FK, and tier check; no
Story FK or unique Story index appears in the constraints/index exports. The
table has zero rows. The accepted one-Story/one-Production-Unit invariant is
therefore not enforced by the exported schema.

The deployed `create_production_unit` body inserts a `story_id` and queries a
`rate_card` relation, neither of which appears in the refreshed REST schema or
the uploaded column export. `publish_story_with_tier` also inserts
`production_units.story_id`. No such operations were executed; the definitions
are inconsistent with the exposed schema and appear unable to complete as
written. The column export itself omits financial-table rows, so this finding
is cross-checked against the refreshed REST schema
([catalog functions](docs/csv_files/catalog_functions.csv),
[catalog columns](docs/csv_files/catalog_columns.csv)).

## 5. Payout-item verification

The deployed `payout_batch_items` surface includes `payout_batch_id`, `city_id`,
`civic_story_id`, `production_unit_id`, `payee_id`, `description`,
`amount_cents`, and `status`; the table has zero rows. Exported constraints
show FKs and an amount check, but no per-unit/payee/type uniqueness invariant.
The item table has no role/type column in the REST schema.

The deployed `assemble_payout_batch` body creates a new pending batch and
inserts pending items from open units without an existing-item/deduplication
check or a unit Batched transition. It joins units through `pu.story_id`, which
is absent from the exposed unit schema. `authorize_payout_batch` trusts the
supplied `ceo_id` and changes pending to submitted without validating the
authenticated actor. `mark_payout_item_paid` unconditionally sets an item to
paid; it does not verify payment. No retry routine was found in the export.

## 6. Publication function verification

The following RPC names and argument schemas were present in the deployed
PostgREST API. The later catalog export supplies function bodies and security
definer metadata for these routines; it does not supply their execute ACLs.

| RPC | Purpose indicated by name/signature | Repository/deployment status | Risk / unknown |
|---|---|---|---|
| `publish_story(story_id, city_admin_id)` | Story publication | Deployed body is `SECURITY DEFINER`; requires `review_status='approved'` | Updates review status and publisher metadata but not `is_published`; trusts the supplied actor ID |
| `publish_story_with_tier(story_id, city_admin_id, content_tier)` | Tiered Story publication | Deployed body is `SECURITY DEFINER` | No approved-status predicate or idempotency check; hard-codes rates; no budget gate; inserts missing `story_id`; calls missing `create_payout_candidates` |
| `create_production_unit(story_id, city_admin_id)` | Production-unit creation | Deployed body is `SECURITY DEFINER` | Queries absent `rate_card` surface and inserts absent `story_id`; no actor validation or dedupe |
| `apply_sponsor_credit(production_unit_id)` | Sponsor credit | Deployed body is `SECURITY DEFINER` | Reuses the latest city allocation up to gross cost; no remaining-balance accounting or no-overdraw guard |
| `recalculate_city_budget(city_id)` | Budget recalculation | Deployed body is `SECURITY DEFINER` | Recalculates spending from `net_city_cost`, not accepted `gross_cost` |
| `assemble_payout_batch(admin_id, city_id)` | Batch assembly | Deployed body is `SECURITY DEFINER` | No dedupe or actor check; creates pending items, leaves unit lifecycle unchanged, and depends on absent `pu.story_id` |
| `authorize_payout_batch(batch_id, ceo_id)` | Batch authorization | Deployed body is `SECURITY DEFINER` | Trusts supplied `ceo_id`; no role/authentication validation in body |
| `mark_payout_item_paid(item_id)`, `mark_batch_paid(batch_id)` | Payment/settlement status | Deployed bodies are `SECURITY DEFINER` | Item function marks Paid without payment proof; batch function only checks item statuses |
| `publish_civic_item(item_type, item_id)`, `publish_item_and_links(item_type, item_id)` | Generic publication | Deployed bodies are `SECURITY DEFINER` | Dynamic table update with no allowlist, role, or editorial check in body |
| `publish_scheduled_posts()` | Scheduled post publication | Deployed body is `SECURITY DEFINER` | Updates `posts`, not Stories; job schedule/caller remains unknown |
| `admin_moderate_story` | Safety/visibility moderation | Deployed body included; tracked role/city checks are present | Effective execute ACL and trigger state still unknown |
| Legacy Story visibility RPCs | Republish/hide/freeze/status | Deployed bodies included; `admin_republish_story` checks active admin but not accepted publication authority | Execute ACLs remain unknown; republish can set `is_published=true` |

The definitions show `SECURITY DEFINER` ownership by `postgres` for the
publication and financial RPCs, generally with no function-level `search_path`
configuration. The uploaded grants export is table-only, so callers' ability
to execute these routines remains unverified
([catalog functions](docs/csv_files/catalog_functions.csv),
[catalog grants](docs/csv_files/catalog_grants.csv)).

## 7. Budget system verification

The live `city_budget` API exposes `total_budget_cents`, `allocated_cents`,
`spent_amount_cents`, `remaining_amount_cents`, and `status`; it has zero rows.
The accepted contract uses total, allocated, spent, available, and reserve
concepts, with available equal to allocated minus spent. The deployment surface
does not expose the target field names `allocated_budget_cents`,
`available_budget_cents`, or `organizational_reserve_cents`.

The catalog column export identifies `remaining_amount_cents` as a nullable
bigint with a NULL default, not a generated value. The budget trigger and
`recalculate_city_budget` both set spent amount to the sum of
`production_units.net_city_cost`. This contradicts the accepted publication
debit of `gross_cost`; no available-budget gate appears in the inspected
publication function bodies. The table has checks for total, allocation, and
spent values, but the export does not supply their expressions or a reserve
formula. Budget RLS activation and function execute grants remain unknown.

## 8. Sponsorship system verification

`sponsor_allocations` exposes `city_budget_id`, `city_id`, `sponsor_name`,
`sponsor_ref`, `amount_cents`, and audit fields; it has zero rows. It does not
expose a sponsor ID, allocation status, or remaining-balance field. The
deployment also has one sponsor profile, one campaign, and two placements.
`civic_stories` retains story-level sponsor display/media fields, and
`production_units` retains `sponsor_credit` and `net_city_cost`.

The deployed `apply_sponsor_credit` body selects the newest allocation for a
city and caps a single credit at gross cost. It does not check status, track or
decrement remaining allocation, or prevent reuse of that allocation for another
unit. The `city_admin_select_sponsor_allocations` policy permits CITY_ADMIN
reads of allocation rows if RLS is enabled, contrary to the accepted
available-budget-only visibility boundary. The export does not establish RLS
activation or whether any caller executes the RPC.

## 9. User preservation boundary

| Record class | Evidence | Disposition boundary |
|---|---|---|
| Authentication | Auth Admin pagination reported six users; Auth records are not in the public PostgREST schema | Must preserve; no user details were included |
| Admin identities | `admin_users` has four rows and exposes `user_id`, `auth_uid`, role and status fields | Must preserve; deployed FK and identity mapping constraints unknown |
| Profiles | `profiles` has two rows with `user_id` | Must preserve pending identity mapping |
| Role records | `roles` has seven rows; `user_roles` has five | Required authorization dependencies; treat as launch-candidate and preserve pending role-boundary verification |
| Contributor identities | `contributors` has three rows and an `auth_user_id` field | Preserve or review as user-linked identity/payee data; linkage constraints unknown |
| Sponsor identity | `sponsor_profiles` has one row and a `user_id` field | Requires review for user linkage before any disposition |
| Required city dependencies | `cities` has 115 rows; role scopes and contributor records can refer to cities | Launch-candidate; dependency and launch-scope review required |

No records were modified. Public API counts and exposed column names do not
establish foreign-key behavior or prove that a later reset would preserve all
user-linked references.

## 10. Launch-data disposition

“Disposable” is a classification under the supplied launch assumptions, not
authorization to delete, reset, or clean up data.

| Data | Current evidence | Classification | Rationale / boundary |
|---|---:|---|---|
| Auth users, admin identities, profiles, role mappings, contributor identities | 6 Auth users; public counts in §9 | **Launch-Candidate / Must Preserve** | User and authorization records are explicitly preserved; user-linked identities must not be discarded |
| Cities | 115 | **Launch-Candidate** | Operational dependency for scopes and content; retain only after launch-scope review |
| Stories | 17 | **Requires Review** | Non-user content is disposable under the assumption, but Stories reference user-linked contributors/editors and have inconsistent publication fields |
| Production units, city budgets, sponsor allocations, payout batches/items | 0 in each core table | **Disposable** | No historical financial activity exists in these tables in this snapshot; do not infer v1 eligibility from legacy fields or RPC names |
| Sponsorship campaigns/placements and sponsor profile | 1 campaign, 2 placements, 1 profile | **Requires Review** | Non-user sponsorship history is disposable by assumption, but the profile is user-linked and the new city-funded model is unverified |
| Admin/audit logs | 1,102 admin actions, 415 overrides, 310 in each audit endpoint | **Requires Review** | Logs may contain actor/user identifiers; the no-financial-history assumption does not itself classify user-linked audit content |

No deletion or reset was performed or authorized.

## 11. Authorization and access review

| Role | Accepted boundary | Deployment evidence |
|---|---|---|
| Contributor | Cannot publish; may own/payee-map work | Contributor records exist; effective publication grants unknown |
| EDITOR | Editorial review only; not publication authority | Repository editorial contract requires review before City Admin publication; deployed review enforcement unknown |
| CITY_ADMIN | Sole publication authority; operates within approved budget | Direct Story writes exist in repository; deployed RLS/grants and publication RPC role checks unknown |
| CEO | Budget governance and payout-batch authorization; not Story publication | `authorize_payout_batch` is exposed with `ceo_id`; role validation unknown |
| PLATFORM_ADMIN | Budget/governance authority and approved retry authority | Effective deployment permissions and retry path unknown |

The catalog policy export lists unrestricted authenticated write policies on
`civic_stories`, and the table-grant export lists authenticated INSERT, UPDATE,
and DELETE privileges. If RLS is enabled, permissive policies combine with OR,
so the `true` update/insert/delete policies are not narrowed by the
role-specific policies. The export omits RLS enabled/forced state; therefore
effective policy application is not established.

The export also gives CITY_ADMIN `ALL` on payout items and production units,
while budget policy entries give CEO `ALL` and CITY_ADMIN `SELECT`; no
PLATFORM_ADMIN budget policy appears. CITY_ADMIN has a sponsor-allocation
SELECT policy. These policy definitions do not match several accepted authority
and visibility boundaries if active. The catalog body for
`admin_moderate_story` validates active admin identity, city scope, and
role-specific moderation operations. The function execute grants for it and
the legacy functions are not in the supplied grants file, so applied
permissions cannot be certified.

## 12. Risk register

| Risk | Severity / likelihood | Evidence | Mitigation before implementation |
|---|---|---|---|
| Direct Story writes bypass the accepted publication boundary | Critical / confirmed policy design; effective RLS state unknown | Authenticated `true` write policies and table privileges; generic SECURITY DEFINER publisher | Establish RLS state and routine ACLs; treat current writers as unsafe until proven unavailable |
| Tiered publication violates review/budget/idempotency rules | Critical / confirmed in function body | No approved-status predicate, no `is_published` write, no budget gate; repeated call inserts again | Keep publication unavailable until the accepted transaction is implemented and verified |
| Production-unit linkage is unsupported by exported schema | Critical / confirmed | No Story FK/unique index; REST columns omit `story_id`; functions still reference it | Treat as a known implementation gap; no financial publication certification |
| Payout item creation and settlement are unsafe/incomplete | Critical / confirmed in function bodies | Missing `create_payout_candidates`; batch duplicates possible; `mark_payout_item_paid` blindly marks Paid; settlement trigger is unconditional | No live payout processing until approved creation, authorization, payment proof, retry, and settlement are verified |
| Budget debit uses net rather than gross cost | High / confirmed | Trigger and recalculation sum `net_city_cost`; no publication budget check | Treat legacy budget behavior as incompatible with the accepted contract |
| Sponsor allocations can be reused and exposed | High / confirmed policy/function design; effective RLS unknown | Latest allocation credited without remaining-balance decrement; CITY_ADMIN allocation SELECT policy | Do not treat sponsor credit as compatible with city-funded publication |
| Legacy/generic paths remain possible | High / execute grants unknown | SECURITY DEFINER generic publisher and republish function; routine ACLs/jobs absent | Confirm execute grants and scheduled callers before any publication enablement |
| User data may be orphaned by launch-data disposition | High / possible | User-linked Story, contributor, role, and city fields; constraints unknown | Verify dependency and preservation boundary; no destructive actions in this phase |
| Trigger execution state remains uncertain | Medium / confirmed inventory, unknown enabled state | Export lists relevant triggers but omits trigger enabled flags | Obtain enabled-state metadata before treating trigger effects as active |
| Catalog package may not be bound to the inspected API project | Medium / possible | Production label/timestamp but no project reference; columns export omits finance tables | Confirm project reference and provide complete financial column export |

The refreshed data census was performed near the catalog export timestamp.
Current audit counts are broad substring matches only: `admin_action_logs`
contains 12 actions with “publish” and none with “budget”, “payout”,
“production”, or “sponsor”; `admin_override_logs` contains 17 actions with
“publish”/“republish” and 32 with “hide”. These counts do not establish event
meaning or financial effects. Story-state counts are 13 with `is_published =
true`, one with `review_status = 'published'`, two published rows missing
`published_at`, 13 published rows missing `published_by`, and zero rows where
`is_published = true` and `review_status = 'approved'`. These are inconsistent
with a verifiable editorial/publication gate.

## 13. Implementation preconditions review

| Phase 0 precondition from [implementation plan](PUBLICATION_IMPLEMENTATION_PLAN.md#L54) | Status | Evidence |
|---|---|---|
| Separate implementation authorization, owners, isolated environment, and production controls | **Not satisfied** | This workstream authorizes read-only inspection only; no implementation authorization or controls were verified |
| Current evidence for schema, constraints, functions, triggers, policies, grants, and entrypoints | **Partially satisfied** | Function/trigger/policy/constraint/index definitions supplied; function ACLs, RLS state, trigger enabled state, complete finance columns, and project binding remain unknown |
| Inventory every publication/financial writer, including deployed-only jobs and service-role access | **Partially satisfied** | Function bodies and repository paths inspected; execute grants, job schedules, and external callers remain unknown |
| User/non-user data and dependencies inventoried sufficiently | **Partially satisfied** | Counts and some constraints inspected; catalog columns omit finance tables and user-reference graph is incomplete |
| Reviewed launch-data disposition and cutover safety process | **Not satisfied** | Data classified under supplied assumptions; no operational cutover/reset process was verified or authorized |
| Migration/rollback, backup/restore, monitoring, feature gate, and stop controls verified | **Not satisfied** | Catalog exports do not include operational backup, recovery, monitoring, feature-gate, or stop-control evidence |
| Non-production fixtures and payment simulator/provider sandbox verified | **Not satisfied** | No financial implementation or payment-provider integration was found in tracked code; test/sandbox environment not established |

The Phase 0 assumptions are accepted for classification only. They do not
resolve the observed publication-state mismatch, prove editorial gating, or
authorize data changes.

## 14. Implementation authorization recommendation

1. **Can Phase 1 begin safely?** No. Mandatory Phase 0 preconditions remain open.
2. **Are deployment blockers present?** Yes: transaction bodies, grants,
   policies, triggers, constraints, unit-to-Story linkage, and budget formulas
   are not verified; the deployed publication state is inconsistent.
3. **Are undocumented publication paths present?** Yes. Direct Story writes are
   present in tracked application code, and generic/scheduled publication RPCs
   are exposed without verified callers or effects.
4. **Are undocumented financial paths present?** Yes. Catalog function bodies
   are available, but deployment-only financial RPCs lack verified repository
   call sites; effective execute grants, trigger activation, and external jobs
   remain unknown.
5. **Are user-record preservation concerns present?** No data was changed, and
   six Auth users plus user-linked public identity records were observed.
   Preservation dependencies and backup/restore safeguards remain unverified,
   so destructive disposition is not safe or authorized.
6. **Does deployment materially diverge from the approved publication
   architecture?** Yes. Direct visibility writers remain, deployed production
   units lack a Story link, budget terminology differs, old sponsor-credit
   interfaces remain, and deployed review/authority behavior is unverified.

### Remaining blockers

1. The catalog package does not identify a project reference and omits
   function-execute ACLs, RLS enabled/forced flags, and trigger enabled state.
   The export therefore cannot prove which listed policies and routines are
   effectively available in the configured production project.
2. The production-unit schema has no exposed Story identifier, Story FK, or
   per-Story uniqueness constraint/index, while deployed functions reference
   `production_units.story_id`. The payout and publication definitions are not
   compatible with the exposed schema.
3. `civic_stories` has broad authenticated table privileges and permissive
   `true` write policies. RLS activation is missing, so effective access cannot
   be certified; the exported policy design does not establish CITY_ADMIN-only
   publication.
4. `publish_story_with_tier` does not require prior approval, does not set
   `is_published`, has no duplicate guard or budget gate, and invokes a payout
   candidate function absent from the function export. The generic
   `publish_civic_item` body can set `is_published` without an editorial or
   role check. Existing Story-state counts remain inconsistent with the
   accepted gate.
5. Existing financial routines use `net_city_cost` rather than `gross_cost`,
   permit sponsor-allocation reuse, trust a caller-supplied CEO ID, and allow
   marking payout items Paid without payment proof. Batch duplication, retry,
   and settlement behavior do not match the accepted lifecycle.
6. Function execution rights, live RPC callers, scheduled jobs, and external
   financial/payment paths remain unknown. `publish_scheduled_posts` itself
   targets `posts`, but generic publication and legacy Story functions remain
   relevant writers.
7. The supplied catalog columns are incomplete for financial relations, and
   user-linked FK/dependency and preservation safeguards remain insufficiently
   evidenced.
8. Backup/restore, rollout/stop controls, monitoring ownership, and an isolated
   payment-test environment have not been verified.

# PHASE 0 BLOCKED
