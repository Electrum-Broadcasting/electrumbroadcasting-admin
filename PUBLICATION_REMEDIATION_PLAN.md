# Publication Remediation Plan

**Evidence baseline:** Phase 0 catalog exports dated 2026-12-14 14:36 PST
(22:36 UTC), together with the read-only REST/OpenAPI and data census documented
in the [Phase 0 execution report](PUBLICATION_PHASE0_EXECUTION_REPORT.md).

**Status:** Planning only. This document authorizes no code, database, data, or
deployment changes.

## 1. Executive summary

This plan sequences remediation of the verified differences between the
deployed publication and payout paths and the accepted architecture in
[PUBLICATION_AND_PAYOUT_DECISIONS.md](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md).
The Phase 0 evidence-gathering work is treated as complete for planning. Its
snapshot is the baseline, not a guarantee of current deployment state; targeted
drift checks remain required immediately before implementation and release.

**Complexity: High.** The current publication path does not provide a verified,
single financial transaction. Deployed routines reference a Story link and
rate relation not exposed by the REST schema; budget calculations use legacy
net cost; payout creation, authorization, payment marking, retry, and settlement
do not meet the accepted lifecycle. Broad Story write policies and generic
`SECURITY DEFINER` routines may bypass the intended boundary if enabled and
executable.

The recommended approach is to keep publication-to-payout enablement gated
while implementation is separately authorized; contain bypasses; establish
compatible budget, rate, production-unit, and payout-item foundations; then
integrate the publication transaction and batch/payment lifecycle. Validate
failure, retry, and recovery scenarios in isolation before any production
enablement. Do not infer new payout obligations from the legacy story or
sponsor fields.

No new architectural decisions are proposed. The accepted authorities,
budget rules, one-unit/two-item invariants, lifecycle transitions, sponsor
separation, and visibility boundary remain authoritative.
The accepted AI-led launch review workflow also remains in force; publication
must consume the successful review state defined by the accepted editorial
workflow. This plan does not change editorial approval requirements.

## 2. Scope, evidence, and implementation boundaries

### In scope

- Replace or isolate publication and financial behavior that conflicts with
  the accepted architecture.
- Preserve user and role records while planning disposition of non-user data.
- Plan authorization, audit, testing, cutover, rollback, and operational gates.
- Identify remaining facts that must be rechecked before implementation or
  production release.

### Out of scope

- Reopening publication architecture decisions.
- Choosing a new financial or sponsorship model.
- Automatically converting existing stories into payable work.
- Deleting data, resetting production, changing live policies, or enabling
  payment processing under this plan.
- Specifying SQL, schema definitions, migrations, triggers, RPC signatures, or
  application code.

### Evidence interpretation

The Phase 0 report records observed routine bodies and catalog definitions, but
the exports do not bind themselves to a project reference and omit effective
function `EXECUTE` grants, RLS enabled/forced state, trigger enabled state, and
some financial-table columns. “Not exposed in the REST schema” is therefore
used as an API-surface finding; it is not treated as proof that an underlying
database object cannot exist. The production-unit relation, `rate_card`
dependency, and all effective access must be re-confirmed against the target
deployment before implementation decisions are finalized.

The Phase 0 snapshot reported zero rows in the core budget, production-unit,
sponsor-allocation, and payout tables. Refresh these counts before any rollout.
The accepted assumption that historical financial activity need not be
preserved means no historical payout migration or v1 eligibility inference is
required; it does not authorize deleting records. Preserve authentication,
identity, role, and other user records. Review user-linked stories and audit
records before any separate, authorized data disposition.

## 3. Verified mismatch and remediation matrix

| Area | Phase 0 evidence | Required remediation | Release gate |
|---|---|---|---|
| Publication state and approval | `publish_story` checks approval but does not set `is_published`; `publish_story_with_tier` lacks the approved-review predicate and idempotency protection. Story-state counts were inconsistent with the accepted review/publication gate. | Provide one original-publication boundary that requires successful editorial review, records publication state, and cannot be bypassed by a second request. Existing inconsistent stories must not automatically become financially published. | Tested review gate, consistent publication state, and no partial or duplicate effects. |
| Publication writers and access | Repository direct Story writes exist. Catalog policies include authenticated unrestricted `INSERT`, `UPDATE`, and `DELETE` predicates; generic publication and legacy republish routines are present. Effective RLS and function grants are unknown. | Inventory and contain every direct, generic, legacy, service-role, and background writer. Enforce CITY_ADMIN publication at trusted server/database boundaries; preserve separately authorized visibility/moderation behavior without financial side effects. | Effective permissions and all callable paths are verified; no bypass can create publication or financial effects. |
| Production-unit linkage | REST schema does not expose a Story identifier. Exported constraints/indexes show no Story FK or per-Story uniqueness invariant; deployed functions reference `production_units.story_id`. | Confirm actual underlying columns and consumers. Establish and validate exactly one Story per unit and at most one unit per Story, with no second unit from retry, restore, visibility, republish, or admin action. | Constraint and transaction behavior enforce cardinality under repeated and concurrent requests. |
| Rate source and snapshots | `create_production_unit` queries `rate_card`, which is not exposed in REST metadata; the function hard-codes or expects legacy rate behavior. The REST schema has no `rate_card` path. | Reconcile the runtime rate source with the approved rate card. CEO/PLATFORM_ADMIN govern rate configuration; CITY_ADMIN selects a tier. Preserve `gross_cost`, `contributor_payout`, and `editor_payout` on the unit at publication. | Tier values and historical snapshots are verified; later rate changes cannot alter existing units. |
| Budget semantics and debit | `city_budget` exposes `total_budget_cents`, `allocated_cents`, `spent_amount_cents`, and nullable `remaining_amount_cents` with NULL default. Recalculation and budget triggers sum `net_city_cost`; inspected publication routines have no available-budget gate. | Map the existing representation to accepted total, allocated, spent, available, and reserve meanings. Make original publication consume available budget by `gross_cost` only, with atomic insufficiency and concurrency protection. CITY_ADMIN cannot change ceilings or allocations. | Exact-budget succeeds; insufficient budget and concurrent overspend fail without partial publication; no second debit. |
| Sponsor coupling and visibility | `apply_sponsor_credit` reuses the latest city allocation without remaining-balance accounting. Legacy `sponsor_credit` / `net_city_cost` fields remain. A CITY_ADMIN sponsor-allocation SELECT policy is exported. Effective policy activation/callers are unknown. | Remove sponsor matching, sponsor-credit consumption, and sponsor balances from publication. Treat sponsor revenue as city funding allocated administratively by CEO/PLATFORM_ADMIN. Restrict CITY_ADMIN to available-budget visibility. Preserve legacy data until references and disposition are separately authorized. | Publication never reads or debits a sponsor allocation; CITY_ADMIN cannot inspect individual sponsor balances through the effective access paths. |
| Payout item cardinality and creation | `payout_batch_items` REST surface has no role/type column; exported constraints show no per-unit/payee/type uniqueness. `assemble_payout_batch` creates pending items without dedupe and depends on the unexposed `pu.story_id`. | Create exactly one Contributor item and one Editor item from the Story's contributor/editor references at original publication. Store role attribution independently of payee identity; the same person may fill both roles. Items begin Pending and persist across retries. | Exactly two role items per unit, correct payees and frozen amounts, no additional items under any retry or replay. |
| Batch authorization and item status | `authorize_payout_batch` trusts supplied `ceo_id`; assembly and authorization do not enforce the accepted actor boundary in the inspected bodies. | CITY_ADMIN assembles; CEO alone authorizes payout batches. Only CEO/PLATFORM_ADMIN may approve Failed → Authorized retry; retry approval does not authorize a batch. Verify actor identity and role at trusted boundaries, not from caller-supplied IDs. | Unauthorized, forged, cross-city, duplicate, or replayed actions are rejected and audited. |
| Payment proof and settlement | `mark_payout_item_paid` marks Paid without payment proof. Settlement logic can set units to `complete` on batch updates without proving all associated items are Paid. | Couple Paid status to confirmed payment outcome. Failed items return to Authorized only after approved retry and enter a future batch. Unit moves Created → Batched → Settled only; it settles only after every associated item is Paid. Settled is final. | Provider-confirmed payment, retry, mixed outcomes, callbacks, and all-Paid settlement pass isolated tests. |
| Audit and SECURITY DEFINER safety | Publication/financial routines are `SECURITY DEFINER`, generally without function-level `search_path` configuration. Audit tables are populated, but Phase 0 counts do not prove financial event semantics or transaction linkage. | Apply least privilege, safe routine execution context, authenticated actor derivation, and explicit event recording for publication, tier, unit, budget, batch, payment, retry, and visibility actions. Visibility actions must not create financial events. | Effective ACLs, actor checks, event uniqueness, and event-to-transaction linkage are demonstrated. |
| Evidence and operations | The catalog package lacks project binding, execute ACLs, RLS/trigger activation state, full financial columns, and evidence of job callers, backup/restore, stop controls, or payment sandbox. | Record these as implementation/release gates. Verify the same target project and enabled state as the deployment being changed; verify user-data dependencies, test environment, recovery, monitoring, and stop procedures. | Current evidence is bound to the target deployment; operational and recovery sign-offs are complete. |

## 4. Recommended remediation sequence

Phases are dependent and require separate implementation authorization. They
are not a grant to make changes.

### Phase 1 — Authorize, bind, and contain

**Purpose:** Establish a safe execution boundary before modifying financial
behavior.

**Work:** Name owners and approvers; identify the exact target project and
environment; capture a versioned pre-change baseline; verify effective RLS,
routine grants, trigger states, current callers, scheduled jobs, external
payment paths, and underlying financial columns; verify backup/restore and
stop controls. Use the resulting inventory to decide, under separate
authorization, how unsafe legacy publication and payout paths will be
prevented from bypassing the replacement. Do not disable unrelated moderation
or visibility controls without verifying their purpose and dependencies.

**Dependencies:** Explicit implementation authorization and access to
deployment metadata and operational owners.

**Exit criteria:** Every writer and effective permission is accounted for;
current deployment is bound to the evidence; a safe feature gate and
stop/recovery process are ready. If a financial caller or access path remains
unknown, do not enable new publication-to-payout behavior.

### Phase 2 — Resolve launch-data and compatibility boundaries

**Purpose:** Prevent legacy state from being mistaken for new v1 financial
activity.

**Work:** Refresh the census; map Story, identity, contributor/editor, audit,
sponsorship, budget, and legacy financial references. Preserve Auth users,
identities, and role records. Classify non-user content and legacy sponsor/net
cost fields under the accepted disposable-data assumption, but perform no
deletion or reset without separate approval. Define how inconsistent existing
Story visibility/review states are handled for launch. Exclude all existing
Stories from new payout eligibility unless they undergo the accepted original
publication event.

**Dependencies:** Phase 1 evidence and a reviewed user-record dependency
boundary.

**Exit criteria:** No historical story, legacy field, or empty-table
assumption is used to infer a new payable unit; user references remain
preserved; any data disposition has explicit authorization.

### Phase 3 — Align budget and rate foundations

**Purpose:** Establish the accepted financial inputs before integrating
publication.

**Work:** Reconcile the deployed budget representation with the accepted
definitions of total, allocated, spent, available, and organizational
reserve. Replace reliance on `net_city_cost` for publication spending with
the accepted `gross_cost` contract. Determine whether the runtime rate source
exists outside the REST-exposed schema; align it to the approved rate card
without hard-coded stale values. Enforce CEO/PLATFORM_ADMIN budget and rate
governance. CITY_ADMIN receives available-budget information only.

**Dependencies:** Phases 1–2; complete schema, trigger, and consumer inventory.

**Exit criteria:** Budget calculations, nullable/derived values, constraints,
and all readers/writers are understood. Controlled tests prove exact,
insufficient, and concurrent budget cases. Rate snapshots are immutable for
already published units.

### Phase 4 — Establish production-unit and payout-item invariants

**Purpose:** Establish durable publication liabilities before enabling their
creation.

**Work:** Resolve the actual Story-to-unit storage and constraint gap.
Enforce one unit per Story and one Story per unit. Preserve the selected tier
and three approved amounts. Ensure the payout representation records item
role separately from payee, supports exactly one Contributor and one Editor
item, starts items Pending at publication, and permits failed-item reuse
without creating additional items. Reconcile existing batch foreign keys,
delete behavior, consumers, and the absence of role/type on the exposed payout
surface.

**Dependencies:** Phases 1–3 and verified Story/payee identity references.

**Exit criteria:** Constraint and transaction tests establish cardinality,
role attribution, same-person dual roles, amount preservation, and safe
behavior under concurrent/retried requests. No payout processing is enabled.

### Phase 5 — Replace publication with one guarded transaction

**Purpose:** Make original CITY_ADMIN publication the only event creating
publication-related financial effects.

**Work:** Require successful editorial review, valid city/safety state, valid
tier, valid Contributor and Editor payees, and available budget at least
`gross_cost`. Atomically record publication state, create the single
Production Unit, create exactly two Pending role items, debit `gross_cost`,
and record the required audit events. Enforce idempotency and concurrency
protection. Remove sponsor matching/credit from this path. Route or prevent
direct Story writes, generic publication, and legacy republish paths from
creating or bypassing financial publication.

**Dependencies:** Phases 1–4 and verified writer inventory.

**Exit criteria:** All effects commit together or none do; repeated,
concurrent, interrupted, and resumed calls result in one unit, two items, one
budget debit, and one original publication event. The authority check uses
authenticated identity and city scope, not a caller-supplied actor ID.

### Phase 6 — Correct batch, payment, retry, and settlement behavior

**Purpose:** Process the two existing items without adding liabilities or
duplicating transfers.

**Work:** CITY_ADMIN assembles multi-unit batches; CEO authorization moves
eligible items to Authorized. Record payment as Paid only after confirmed
provider success. Record unsuccessful attempts as Failed. CEO or
PLATFORM_ADMIN may approve a failed item to return to Authorized for a future
batch; preserve the same item. Keep units Batched until all their items are
Paid, then settle them. Ensure batch updates cannot independently settle a
unit.

**Dependencies:** Phases 1 and 4–5; isolated payment-provider sandbox or
simulator, stable external payment identity, and confirmed reconciliation
ownership.

**Exit criteria:** Actor, provider, callback, replay, timeout, failure, retry,
and all-Paid settlement tests pass. No real disbursement occurs in validation.

### Phase 7 — Secure visibility, governance, and audit paths

**Purpose:** Ensure role permissions and non-financial visibility actions do
not bypass or mutate financial state.

**Work:** Align effective grants and RLS policies with the accepted role
boundaries. Restrict publication to CITY_ADMIN; keep CEO/PLATFORM_ADMIN
governance and visibility separate; keep CEO batch authorization distinct
from retry approval. Remove CITY_ADMIN sponsor-balance visibility. Ensure
Hide, Unpublish, Restore Visibility, republish, and moderation do not create
units, payout items, budget effects, or financial events. Secure
`SECURITY DEFINER` routines with least privilege, a safe execution context,
explicit actor validation, and reviewed caller access. Keep audit events
append-oriented and attributable.

**Dependencies:** Phases 1, 5, and 6; complete list of RPC, application,
service-role, and scheduled callers.

**Exit criteria:** Effective access tests pass for every role and entrypoint;
visibility actions are financially inert; required financial actions are
auditable and unauthorized paths fail closed.

### Phase 8 — Integrated acceptance and controlled rollout

**Purpose:** Certify the replacement as one end-to-end publication and payout
workflow.

**Work:** Run all acceptance categories in §6 in isolation; rehearse
publication stop, payment stop, backup restore, and ambiguous provider
outcome reconciliation. Recompare deployment artifacts and access immediately
before release. Use an explicitly approved rollout gate, monitoring owner,
and rollback/forward-recovery procedure.

**Dependencies:** Phases 1–7, independent review, and explicit production
release authorization.

**Exit criteria:** All critical tests pass; no unexplained writer or financial
side effect remains; user records are verified preserved; monitoring and
recovery owners accept responsibility; no release is based solely on a
successful UI demonstration.

## 5. Migration and compatibility planning requirements

This section identifies planning requirements only; it does not specify a
schema or migration.

- **Story linkage:** The REST-exposed Production Unit shape and exported
  constraints do not establish the accepted one-to-one relation. Verify the
  actual relation, references, constraints, and deletion behavior before
  selecting a compatible migration approach.
- **Rate source:** The deployed creation function references `rate_card`, not
  exposed by the REST schema. Verify whether this relation exists and how it
  is accessed. Do not assume the runtime source is absent or substitute
  hard-coded function values.
- **Budget representation:** Map `allocated_cents` and nullable
  `remaining_amount_cents` to the accepted accounting semantics only after
  inspecting complete columns, defaults, constraints, generated expressions,
  triggers, and all consumers. Do not treat `remaining_amount_cents` as
  available budget merely by name.
- **Payout item roles:** The exposed item surface lacks role/type. Determine
  how role identity can be represented and constrained independently of
  `payee_id`; same-person Contributor and Editor assignments must remain two
  role items.
- **Batch compatibility:** Reconcile any batch-item association requirement
  with items that originate Pending at publication and can be retried in a
  future batch. Confirm FK/nullability/delete behavior and ensure a retry
  reuses the original item.
- **Legacy cost and sponsor fields:** `net_city_cost` and `sponsor_credit`
  must not calculate the target publication debit. Inventory readers and
  writers before deprecation or removal. Preserve or dispose of existing
  non-user data only through a separately authorized disposition process.
- **Existing Stories and financial rows:** Do not backfill payout units,
  items, or budget debits from existing publication flags, audit text, or
  sponsor data. The Phase 0 snapshot had no rows in core financial tables;
  refresh before execution. Any unexpected existing financial rows require
  classification before migration, even though historical activity need not
  be preserved for v1.
- **Users and audits:** Preserve Auth users, profiles, admins, role mappings,
  and contributor identities. Determine whether story and audit references
  are user-linked before any non-user cleanup. No reset or deletion is
  authorized by this plan.
- **Deployment order:** Plan changes so a partially deployed system cannot
  run old and new publication/budget/payout writers simultaneously. Keep new
  financial publication disabled until all required controls and acceptance
  gates are met.

## 6. Validation and certification gates

All tests must use an isolated environment, representative fixtures, and a
payment simulator or provider sandbox. These are acceptance requirements,
not tests authored or executed by this planning document.

| Category | Required pass condition |
|---|---|
| Review and publication authority | Only CITY_ADMIN can publish a story in its authorized city after successful editorial review; contributors, editors, CEO, and PLATFORM_ADMIN cannot publish. |
| Publication transaction and idempotency | Publication state, one unit, two Pending items, one gross-cost debit, and required audit evidence commit together or not at all. Concurrent/repeated calls cannot duplicate any effect. |
| Budget | Below-cost balance blocks with no effects; exact and above-cost balances succeed. Concurrent publications cannot overspend. Spent increases once by `gross_cost`; payout processing does not debit it again. |
| Production-unit cardinality | A Story has at most one unit; each unit belongs to exactly one Story. Retry, visibility changes, restore, republish, and admin actions cannot add a unit. |
| Rate and historical record | Approved tier values and payout-sum invariant are correct at publication. Subsequent rate changes do not modify an existing unit's tier or amounts. |
| Payout-item cardinality | Exactly one Contributor and one Editor item per unit, attributed from the Story and carrying the preserved role amount. Same-person dual roles still produce two distinct role items; no third item can be created. |
| Batch authorization | CITY_ADMIN may assemble; CEO alone may authorize. Retry approval by CEO/PLATFORM_ADMIN does not authorize a batch. Forged actor IDs, cross-city requests, replay, and unauthorized access fail. |
| Payment, retry, and settlement | Paid requires confirmed successful payment; unsuccessful attempt is Failed. Approved Failed → Authorized reuses the same item for a future batch. Unit remains Batched until all associated items are Paid; Settled cannot regress. |
| Sponsorship separation | Publication does not select sponsors, read individual sponsor balances, consume sponsor allocation, or create sponsor-credit effects. CITY_ADMIN sees available budget only. |
| Visibility and moderation | Hide, unpublish, restore, republish, and safety actions change only their intended visibility/moderation state and audit record; no unit, item, budget, or financial event is created or erased. |
| Permissions and writer inventory | Effective RLS, table grants, function execute grants, service-role paths, scheduled jobs, and all known direct/legacy paths satisfy the accepted authority boundary. |
| Audit and operational recovery | Actor, city, tier, unit, budget, batch, payment, retry, and visibility events are attributable and non-duplicated. Stop controls, backup restore, monitoring, and provider ambiguity reconciliation are rehearsed. |

### Certification checkpoints

1. **Foundation certified:** Budget and rate semantics, actual schema, and
   migration compatibility are reviewed before unit/item work proceeds.
2. **Publication boundary certified:** One atomic, idempotent publication
   passes review, authority, budget, cardinality, and audit tests before any
   production publication enablement.
3. **Payout certified:** Authorization, provider confirmation, retry, and
   settlement tests pass before any live transfer.
4. **Release certified:** All roles, entrypoints, visibility paths, operational
   recovery, and deployment drift checks pass; owners and release authority
   explicitly approve production enablement.

Any failed critical gate blocks its dependent phase. A correction to
implementation does not constitute a new architectural decision unless it
reveals a genuine contradiction in the accepted decision record.

## 7. Risk register

| Risk | Severity | Mitigation / stop condition |
|---|---|---|
| Uncontained direct Story writes or generic/legacy publication routine bypasses the new transaction | Critical | Complete entrypoint and effective-access inventory; contain bypasses before enablement. Stop release if any callable bypass remains. |
| Double debit from legacy trigger plus new publication logic | Critical | Inventory enabled triggers and all budget writers; test one publication produces exactly one gross-cost debit. |
| Duplicate Production Units or payout items under retries/concurrency | Critical | Enforce cardinality and idempotency at trusted data/transaction boundaries; stress simultaneous and replayed requests. |
| False Paid status or duplicate external transfer | Critical | Require provider-confirmed outcome, stable payment identity, callback authentication, and ambiguity reconciliation. Do not retry an unresolved transfer. |
| Budget overspend or null/incorrect available balance | Critical | Resolve nullable `remaining_amount_cents` semantics; use atomic validation/debit and concurrency tests. |
| Actor spoofing or overly broad SECURITY DEFINER privileges | Critical | Derive actor from authenticated context; validate roles and city scope; review execution context, search path, grants, and callers. |
| Stale `net_city_cost` / sponsor-credit consumer continues to affect publication | High | Inventory every reader/writer and trigger; ensure no concurrent old/new calculation path. Never use sponsor allocation as a publication debit. |
| Existing visible stories are mistaken for new eligible publications | High | Explicitly exclude legacy state from v1 financial eligibility; define reviewed launch treatment without inferring obligations. |
| User or audit references orphaned during launch-data disposition | High | Preserve user records; map dependencies; require separate approval and recovery plan for any deletion/reset. |
| Catalog evidence differs from current target deployment | High | Bind versioned evidence to exact project and re-check immediately before implementation and release. |
| Visibility controls accidentally create or void financial obligations | High | Test every hide/unpublish/restore/republish path for zero financial effects and preservation of earned items. |
| Production downtime or inconsistent mixed-version operation | High | Stage behind a feature gate, prevent old/new writers from overlapping, rehearse stop and recovery, and define ownership before rollout. |

## 8. Authorization boundaries and recommendation

### Safest first implementation workstream

After separate authorization, begin with a narrowly scoped implementation
readiness and containment workstream: bind the target project, verify the
current enabled permissions and callers, establish a safe stop/feature gate,
and prepare isolated fixtures and recovery controls. This does not repeat the
completed Phase 0 evidence gathering; it verifies that the target has not
drifted and that the implementation team can safely act on the known baseline.

### Do not proceed until

- Existing publication and budget writers are accounted for and cannot bypass
  the replacement transaction.
- Actual budget/rate relations, financial columns, constraints, triggers, and
  all effective grants are verified.
- The one-Story/one-unit and exactly-two-role-items invariants can be enforced.
- Payment-provider confirmation, retry authorization, and settlement behavior
  are testable without real transfers.
- User-record preservation, backups, stop controls, monitoring, and rollback
  or forward-recovery ownership are confirmed.

### Never implement out of sequence

- Do not enable publication before the review gate, budget gate, unit/item
  cardinality, idempotency, and writer containment are complete.
- Do not authorize live payouts before batch authority, payment confirmation,
  retry, duplicate-transfer protection, and settlement are tested.
- Do not interpret visibility restoration or legacy `is_published` values as
  new publication events.
- Do not add sponsor matching, sponsor credit consumption, or a net-cost
  alternative to the accepted gross-cost debit.
- Do not delete/reset data, modify user records, or treat historical
  non-user records as payable v1 work without separate applicable
  authorization.

### Final recommendation

Implement in the order: authorize and contain → classify compatibility and
launch data → align budget/rates → establish unit/item invariants → replace
publication transaction → correct payout lifecycle → secure governance and
visibility → integrated acceptance and controlled rollout.

Keep publication and payout disabled behind explicit operational gates until
their respective certification checkpoints pass. Reconfirm target-project
identity, effective permissions, triggers, callers, and data census before
production release.

**PUBLICATION REMEDIATION PLAN COMPLETE**
