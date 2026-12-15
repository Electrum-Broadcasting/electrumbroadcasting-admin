# Publication Implementation Plan

**Date:** 2026-12-14

**Status:** Planning only; no implementation or deployment authorization.

## 1. Executive summary

This plan covers the path from an editorially approved story to one original
financial publication, two role-based payout items, CEO-authorized payout
processing, and final settlement. It includes city-budget consumption, rate
capture, operational authority, visibility boundaries, audit, legacy-data
assessment, validation, and controlled rollout.

**Complexity: High.** The target is settled in
[PUBLICATION_AND_PAYOUT_DECISIONS.md](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md)
and [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md), but deployed
transaction behavior and permissions are not established. The highest risks are
direct publication writers, unverified database-side coupling, duplicate payment,
budget overspending, and protection of user records during launch-data disposition.
The Phase 0 assumptions below remove historical non-user financial-data migration
as a requirement; they do not remove the need to verify the current deployment.

**Strategy:** Verify deployment read-only first; prepare compatible financial
foundations behind a disabled cutover; integrate unit, item, budget, publication,
and audit effects as one atomic publication boundary; then connect controlled
batch/payment workflows. Validate all paths in an isolated environment before
any authorized cutover. Financial exception workflows and asset compensation are
outside v1. This plan neither changes the accepted architecture nor assumes that
the current deployment already implements it.

### Phase 0 launch assumptions

1. All non-user data is disposable.
2. User records are preserved.
3. Editorial review is AI-led at launch.
4. CITY_ADMIN is the sole story publication authority.
5. Publication requires successful editorial review.
6. No historical financial activity requires preservation.

These are planning assumptions for launch data disposition, not authorization to
delete or reset deployed data. Before any destructive action, the separately
authorized launch workstream must identify the user-record boundary, verify
referential dependencies, and obtain the applicable operational approval. The
disposability of historical financial activity removes the requirement to migrate
or reconstruct it; it does not permit treating it as evidence of new v1 eligibility.

“AI-led” describes the launch review workflow, not an automatic waiver of editorial
approval or a transfer of publication authority. The accepted publication gate
remains successful editorial review before CITY_ADMIN publishes. This plan does
not infer that AI success alone replaces any human editorial approval required by
the current editorial contract.

## 2. Implementation preconditions

### Mandatory before implementation begins

- Explicit authorization for a separate implementation workstream, with named
  owners, an isolated environment, and production change controls.
- Current, authorized read-only deployment evidence for schema, constraints,
  generated expressions, functions, triggers, policies, effective grants, and
  relevant application/service entrypoints; compare it with the repository and
  the target contract. Do not invoke potentially mutating RPCs for inspection.
- An inventory of every story visibility/publication writer and payout/budget
  writer, including deployed-only consumers, background jobs, legacy functions,
  administrative paths, and service-role access.
- A read-only inventory sufficient to distinguish user records from disposable
  non-user data, verify dependencies, and confirm the current deployment state.
  Historical financial activity need not be migrated or preserved under the Phase 0
  assumption, but the inventory must not be used to create v1 payout eligibility.
- A reviewed launch-data disposition and cutover safety process that preserves
  user records and handles references to disposable records consistently. Any
  destructive reset requires separate operational authorization; this plan does
  not authorize one.
- A dependency-aware migration and rollback review, backup/restore verification,
  monitoring ownership, a safe feature gate, and a way to stop publication and
  payment processing during an unsafe transition.
- A test environment with representative, non-production fixtures and a payment
  simulator or equivalent controlled provider sandbox; no real transfer is needed
  to validate the plan.

### Optional improvements

Operational dashboards, enhanced reconciliation reporting, and performance
optimizations may be considered after the required correctness, audit, and access
controls. They must not gate a safe implementation unless verification shows they
are necessary to operate or recover it safely.

## 3. Phased implementation plan

Phases are planning boundaries, not instructions to execute changes in this
workstream. Every implementation phase requires its own authorization and gate.

| Phase | Boundary | Dependencies | Exit checkpoint |
|---|---|---|---|
| 0 | Read-only deployment verification and launch-data disposition | Authorized inspection | Evidence, user-data boundary, and launch-data handling accepted; unknowns explicitly gated |
| 1 | Financial data and rate foundations | 0 | Budget and new-publication historical-rate representations verified in isolation |
| 2 | Production-unit and payout-item foundations | 0, 1 | Linkage, two-item invariant, lifecycle, and compatibility verified with feature disabled |
| 3 | Atomic publication and budget integration | 1, 2 | All publication effects and guardrails pass transaction and concurrency checks |
| 4 | Batch, payment, retry, and settlement | 2, 3 | Authorization and provider-safe payment/settlement validated without live transfers |
| 5 | Administrative and visibility workflows | 3, 4 for payout controls | Role-scoped interfaces and all writer paths meet target boundaries |
| 6 | Integrated acceptance, rollout, and certification | 0–5 | Independent acceptance, recovery rehearsal, and explicit release approval |

Phase 1 and phase 2 may be prepared incrementally only if their dependencies and
compatibility are maintained. Production enablement requires the full phase 6
gate; partial financial publication or a live payout path is not a valid cutover.

## 4. Phase details

### Phase 0 — Deployment verification and legacy classification

**Purpose:** Establish actual behavior, identify launch-data and user-record
boundaries, and determine migration exposure without changing production.

**Requirements:** Obtain the read-only evidence in §5; inventory callers and
effective authorization; distinguish preserved user records from disposable
non-user data; confirm that no historical financial activity needs preservation;
establish reproducible deployment evidence, change detection, and the verification
environment. No historical financial backfill or reconstruction is required.

**Dependencies:** Inspection authorization and access to current deployment metadata.

**Affected specifications:** [Decisions](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md),
[publication workflow](docs/PUBLICATION_AND_PAYOUT.md),
[data model](docs/DATA_MODEL.md), and
[preflight](PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md).

**Affected tables:** `civic_stories`, `production_units`, `city_budget`,
`sponsor_allocations`, `payout_batches`, `payout_batch_items`, `admin_action_logs`,
and relevant identity/audit records.

**Affected workflows:** Story creation/editing, publication, moderation/visibility,
budget administration, payout, and legacy administrative paths.

**Acceptance criteria:** Evidence names each inspected definition and effective
entrypoint, records its version/environment and unknowns, identifies bypasses and
side effects, and confirms the user-record preservation boundary. Historical
non-user financial activity is marked disposable and excluded from v1 migration
and payout eligibility. Missing access, unclear user-data boundaries, or unresolved
money-moving paths block implementation.

**Risks:** Stale snapshots, incomplete inventories, accidental side effects from
RPCs, misclassifying user records as disposable, and unsupported conclusions from
empty tables.

**Rollback considerations:** No deployment changes or data reset are authorized
in phase 0. Keep only the evidence needed for verification and handle identity or
financial details with least privilege.

### Phase 1 — Financial data and rate foundations

**Purpose:** Prepare the data and configuration needed for the accepted budget,
rate, and historical-record invariants without enabling financial publication.

**Requirements:** Plan compatible representation of total, allocated, spent,
available, and reserve values; address legacy sponsor-related fields and budget
calculations; prepare authorized rate configuration and publication-time snapshots.
Preserve financial records created under the new publication contract. Historical
non-user financial activity is disposable and does not require migration,
reconstruction, or reconciliation into v1 totals.

**Dependencies:** Phase 0, including verified budget/rate readers, writers,
dependencies, and legacy disposition.

**Affected specifications:** [Decisions](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md),
[rate card](docs/RATE_CARD.md), [data model](docs/DATA_MODEL.md).

**Affected tables:** `city_budget`, `sponsor_allocations`, `production_units`,
and relevant rate configuration and audit records, subject to phase 0 evidence.

**Affected workflows:** Budget and rate administration, publication budget gate,
and financial reporting.

**Acceptance criteria:** Controlled fixtures demonstrate the §9 formulas and
thresholds, current approved tier values, permitted administrators, and preservation
of historical unit amounts. No path charges or pays a story in this phase.

**Risks:** Mistaking reserve for available budget, unverified derived columns,
duplicate debit triggers, legacy sponsor coupling, and corrupting publication-time
rate values for newly created units.

**Rollback considerations:** Use a reviewed compatibility and restore strategy;
compare before/after totals for the new financial system. Do not remove or revert
financial records created under the new contract. Disposition of disposable legacy
data remains subject to separate reset authorization. If money-moving operations
have begun, freeze and reconcile in-flight activity before any rollback.

### Phase 2 — Production-unit and payout-item foundations

**Purpose:** Prepare the logical story-to-unit relationship and the two payable
roles, without enabling a partial publication transaction.

**Requirements:** Plan the authoritative linkage, uniqueness, preserved amounts,
payee attribution, item existence before batching, lifecycle representation, and
compatibility with legacy consumers. The same person may occupy both story roles;
the invariant is one item per role, not necessarily two different people.

**Dependencies:** Phases 0 and 1; reliable story identities and rate snapshots.

**Affected specifications:** [Decisions](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md),
[data model](docs/DATA_MODEL.md), [publication workflow](docs/PUBLICATION_AND_PAYOUT.md).

**Affected tables:** `civic_stories`, `production_units`, `payout_batch_items`;
`payout_batches` and identity records for compatibility verification.

**Affected workflows:** Unit creation, role-based payout eligibility, future batch
membership, visibility restoration, and duplicate protection.

**Acceptance criteria:** Isolated validation establishes exactly one story per
unit, at most one unit per story, exactly one Contributor and one Editor item,
correct payees/amounts, and no additional item. Pending items can exist before a
batch; old constraints and delete cascades cannot erase or duplicate earned items.

**Risks:** The preflight found no production-unit story FK; the legacy documented
item inventory requires a batch association. The actual constraints and consumers
are unverified. Missing or invalid story payees can otherwise create partial effects.

**Rollback considerations:** Keep new behavior disabled; preserve linkage and item
evidence created by the new contract. Legacy financial records may be treated as
disposable under the Phase 0 assumption, but no reset is authorized by this plan.
Reconcile staged changes before restoring compatibility.

### Phase 3 — Atomic publication and budget integration

**Purpose:** Establish one controlled financial publication boundary for the
accepted unit, payout-item, budget, and audit effects.

**Requirements:** CITY_ADMIN city scope, successful AI-led editorial review and any
editorial approval required by the existing editorial contract, active city and safety
gates, tier selection, valid payees, rate capture, available-budget check, gross-cost
spending, story publication metadata, one unit, two Pending items, and audit must
succeed together or leave no partial financial effects. Publication must not match
sponsors. Restrict or route every identified direct and legacy writer so it cannot
bypass the boundary. Preserve separate visibility actions.

**Dependencies:** Phases 1 and 2, full phase 0 writer/function/trigger inventory,
and Phase 0 confirmation that historical non-user data is excluded from new
eligibility.

**Affected specifications:** [publication workflow](docs/PUBLICATION_AND_PAYOUT.md),
[editorial workflow](docs/EDITORIAL_WORKFLOW.md), [rate card](docs/RATE_CARD.md),
[data model](docs/DATA_MODEL.md).

**Affected tables:** `civic_stories`, `production_units`, `payout_batch_items`,
`city_budget`, `admin_action_logs`; `sponsor_allocations` must not be consumed by
publication.

**Affected workflows:** Original publication, budget gating, direct story saves,
legacy RPCs, audit, and visibility restoration.

**Acceptance criteria:** Concurrent and interrupted requests produce at most one
complete publication and no duplicate debit, unit, item, or event. Insufficient
budget and invalid inputs leave all financial effects absent. Exact-budget
publication succeeds; publication at any shortfall fails.

**Risks:** Competing writers, partial commits, double debit from old triggers,
authorization bypass, stale budget checks, and treating visibility restoration
as a new publication.

**Rollback considerations:** Keep cutover disabled until end-to-end gates pass.
After a committed publication, do not erase or reverse its financial record as
an application rollback; stop new publication, preserve audit evidence, and
reconcile under authorized operational procedures.

### Phase 4 — Batch, payment, retry, and settlement

**Purpose:** Make existing eligible items payable through the approved role
boundaries without creating extra liabilities or duplicate transfers.

**Requirements:** CITY_ADMIN assembles batches; CEO authorizes them. Track each
item's Pending, Authorized, Paid, and Failed behavior; CEO or PLATFORM_ADMIN may
approve Failed → Authorized for a future batch without gaining batch authorization.
Maintain the same two items across retries. A unit is Batched only after approved
batch inclusion and remains Batched until both items are Paid. Payment processing
must use stable external payment identity and reconcile provider outcomes before
retrying ambiguous attempts.

**Dependencies:** Phases 2 and 3, verified provider and authorization interfaces,
and an isolated provider test facility.

**Affected specifications:** [Decisions](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md),
[publication workflow](docs/PUBLICATION_AND_PAYOUT.md), [CEO workflow](docs/CEO_WORKFLOW.md).

**Affected tables:** `payout_batches`, `payout_batch_items`, `production_units`,
and existing payment/audit records identified in phase 0.

**Affected workflows:** Batch assembly, CEO authorization/rejection, payment
execution, callback/reconciliation, failure, approved retry, and settlement.

**Acceptance criteria:** Unauthorized actors cannot authorize batches or retries;
multiple units can be processed without duplicating items. Mixed success/failure
leaves affected units Batched; only all-Paid units settle. Duplicate callbacks,
timeouts, retries, and process restarts do not create an additional transfer.

**Risks:** Provider success followed by local failure, uncertain provider status,
duplicate dispatch or callbacks, repeated batch authorization, and treating a
failed item as settled.

**Rollback considerations:** Stop dispatch and retries first; reconcile in-flight
provider transactions against local records before re-enabling or rolling back.
Never assume reverting application/database state reverses an external transfer.

### Phase 5 — Administrative and visibility workflows

**Purpose:** Connect approved operational touchpoints to the guarded boundaries.

**Requirements:** Provide CITY_ADMIN publication, available-budget, tier, and batch
assembly touchpoints; CEO batch authorization; CEO/PLATFORM_ADMIN budget, rate,
and retry approval touchpoints; and role-appropriate Contributor/Editor visibility.
Governance hide, unpublish, restore, and republish stay separate from financial
publication and must not remove or block earned items.

**Dependencies:** Phase 3 for publication; phase 4 for payment controls; phase 0 for
all existing writers, effective permissions, and audit paths.

**Affected specifications:** [editorial workflow](docs/EDITORIAL_WORKFLOW.md),
[CITY_ADMIN workflow](docs/CITY_ADMIN_WORKFLOW.md),
[CEO workflow](docs/CEO_WORKFLOW.md), [publication workflow](docs/PUBLICATION_AND_PAYOUT.md).

**Affected tables:** `civic_stories`, `city_budget`, `production_units`,
`payout_batches`, `payout_batch_items`, `admin_action_logs`, and role records.

**Affected workflows:** Admin screens and APIs, editorial handoff, role-scoped
budget/rate management, payout approval, retry approval, and visibility.

**Acceptance criteria:** Each role can perform only its accepted actions, sees
appropriate city-scoped data, and cannot bypass guards through UI, API, direct
writes, or service-role operations. Visibility actions create no new financial
events, budget effects, units, or items.

**Risks:** A hidden UI control without server enforcement, platform-admin retry
authority mistaken for batch authority, and legacy visibility paths creating money
effects or blocking earned payout.

**Rollback considerations:** Disable the new controls while preserving underlying
records and audit history; do not restore an unsafe direct-write path.

### Phase 6 — Integrated acceptance, rollout, and certification

**Purpose:** Prove the whole boundary in isolation and authorize a controlled
transition only after operational readiness is demonstrated.

**Requirements:** Complete §12, reconcile writer inventories and user-record
preservation, verify disposable non-user launch data is not treated as v1 history,
rehearse failure/recovery and cutover, confirm operational owners and alerting,
verify restoration from backup, and collect independent release sign-off.

**Dependencies:** Phases 0–5 and explicit release authorization.

**Affected specifications:** All publication, payout, budget, rate, editorial, and
role documents referenced above.

**Affected tables:** All phase 0–5 tables and any verified deployment-side
dependencies; no table changes are performed by this planning document.

**Affected workflows:** Full publication-to-payout flow, legacy stories,
moderation, monitoring, recovery, and cutover.

**Acceptance criteria:** All §12 gates pass in the isolated environment, user
records are preserved, disposable non-user data has an approved disposition,
deployed definitions match reviewed artifacts, and no bypass, unverified double
debit, or unresolved payment outcome remains at release.

**Risks:** Deployment drift after verification, old and new writers operating
simultaneously, downtime, and external transfers that cannot be undone.

**Rollback considerations:** Exercise stop conditions and reconciliation first.
No rollback may remove committed publication evidence or assume a provider
payment was reversed. Resume only after consistency and ownership are confirmed.

## 5. Deployment verification plan

The [preflight](PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md) is a 2026-12-11
snapshot, not current deployment proof. Its older documented sponsor-credit model
is superseded by the reconciled decisions; its observations remain useful evidence.
No deployment inspection occurs in this planning workstream.

| Assumption or preflight finding | Read-only verification before implementation | Gate |
|---|---|---|
| Deployed schema and generated types represent actual constraints | Compare approved catalog/metadata exports, API shape, generated types, and repository history for columns, keys, constraints, defaults, generated expressions, and status values. | Record exact differences and dependencies. |
| `production_units` can be linked uniquely to stories | Inspect all deployed relations and constraints, including indirect links; preflight found no story FK on the unit table. | Establish actual linkage and any legacy gap; do not infer a key from types. |
| Payout items can exist before batching and survive retries | Inspect actual nullability, foreign keys, delete behavior, statuses, and consumers. The documented legacy inventory requires a batch ID, but actual enforcement remains unverified. | Identify compatibility work needed for exactly two persistent items per unit. |
| Publication RPCs implement the target transaction | Obtain versioned deployed definitions and dependency graphs for `publish_story`, `publish_story_with_tier`, and `create_production_unit`; compare callers and trigger effects. | Verify actual behavior and authorization without invoking potentially mutating RPCs. |
| Other financial RPCs are safe or inactive | Inspect definitions, grants, callers, and side effects of `recalculate_city_budget`, `apply_sponsor_credit`, `assemble_payout_batch`, `authorize_payout_batch`, and `mark_payout_item_paid`. | Map or isolate legacy coupling; no per-story sponsor credit in target publication. |
| Direct and legacy writers cannot bypass controls | Trace repository and deployed consumers of story create/edit, service-role operations, moderation, `admin_update_story_status`, `admin_republish_story`, and related paths. Inspect effective grants and RLS. | Account for every writer, including hidden/background callers and visibility-only paths. |
| Budget values mean allocated, spent, and available | Verify live field definitions, `remaining_amount_cents` expression/nullability, triggers, recalculation behavior, and financial consumers. | Produce an evidence-based legacy-to-target mapping; do not infer equivalence from names. |
| Launch-data and user-record boundary is understood | Reconfirm user records and references from authorized metadata; refresh the privacy-preserving census only as needed for reset safety. Preflight snapshot found 17 stories (13 publicly flagged; one with published review status; 13 published rows missing `published_by`) and zero rows in inspected financial tables. | Preserve user records; non-user records and historical financial activity may be excluded/disposed under the assumption, but no destructive reset is implied. Empty tables do not prove no RPC side effects or external payments. |
| Batch authorization, payment, and logging work as named | Inspect effective role checks, grants, provider integration, payment identifiers, audit taxonomy, callback/retry dependencies, and settlement definitions. Preflight did not find tracked payment integration or function bodies. | No real payout until provider and access evidence plus isolated validation are complete. |
| Inspection remains valid at cutover | Compare reviewed definitions, grants, writer inventory, and data census to the deployment again immediately before release. | Drift requires re-verification and re-approval. |

Use authorized read-only metadata and audit access with least privilege; do not
export credentials or unnecessary personal/financial data. Missing function,
trigger, policy, grant, or provider evidence is a blocker, not proof of absence.

## 6. Production-unit implementation planning

- Preserve one original financial publication per story: each unit belongs to
  exactly one story, and a story may create at most one unit. Multiple units may
  be grouped in a publication batch, without changing story cardinality.
- Establish and verify the actual relationship before selecting a compatible
  storage/constraint approach; do not rely on an unverified physical FK.
- Unit creation is part of the original atomic publication, not draft, editorial
  approval, retry, restore, republish, or governance visibility.
- Preserve the selected tier and three historical financial amounts. Units advance
  Created → Batched → Settled only; settlement requires both role-based items
  Paid, and Settled is final.
- Plan protection for concurrent requests, partial failure, process restart, and
  duplicate delivery; every path must converge on the existing unit without
  repeating budget, item, or event effects.
- Do not infer v1 eligibility, units, dates, rates, payees, or obligations from
  disposable historical non-user records. No historical financial backfill is
  required; any reset still requires separate authorization and user-data protection.

## 7. Payout-item implementation planning

- Original publication creates exactly one Contributor item and one Editor item
  per unit, with no additional items. Payees are `story.contributor_id` and
  `story.editor_id`; amounts are the unit's preserved `contributor_payout` and
  `editor_payout`, respectively.
- Validate both role references and amounts before commit; a missing, invalid,
  or unauthorized payee must surface an error without partial publication. A
  later unavailable payment account must not create another item.
- Items start Pending before batch membership. Initial Authorized status follows
  CEO-approved batch inclusion; successful payment yields Paid, unsuccessful
  payment Failed. CEO/PLATFORM_ADMIN may approve Failed → Authorized for a future
  batch, without creating another item or authorizing that batch.
- Plan role-specific uniqueness and safe handling of retries, concurrent requests,
  same-person Contributor/Editor roles, existing batch associations, and legacy
  cascade behavior. Visibility changes cannot delete, suspend, or block eligibility.

## 8. Batch processing implementation planning

Batch assembly depends on existing eligible items and city/budget context.
CITY_ADMIN assembles; CEO authorizes or rejects the batch. CEO/PLATFORM_ADMIN retry
approval is a separate authority and must not authorize the future payout batch.
Any required batch membership representation and status handling are implementation
details, not new publication policy.

Plan for multi-unit batches, partial successes, provider replays, rejected batches,
and an item retried in a later batch while retaining one role-specific item.
Keep a unit Batched until both of its items are Paid; then and only then may it
become Settled. A batch's completion must not imply that a unit with a Failed
item is settled.

Before any real disbursement, verify provider integration, stable payment identity,
delivery/callback authentication, payment confirmation, and reconciliation of
ambiguous outcomes. An unresolved timeout is not proof of failure; prevent
redispatch until provider status is determined. Payout processing must not debit
the publication budget a second time.

## 9. Budget implementation planning

| Concept | Required meaning |
|---|---|
| Total budget | Organizational budget assigned to a city, controlled by CEO/PLATFORM_ADMIN. |
| Allocated budget | Portion released for city operations, controlled by CEO/PLATFORM_ADMIN. |
| Spent amount | Cumulative publication spending, increased by the original publication's `gross_cost`. |
| Available budget | Allocated budget minus spent amount. |
| Organizational reserve | Total budget minus allocated budget. |

Plan validated city/period association, correct cent-based arithmetic, budget
administration authority, and reconciliation of legacy fields and existing data.
Publication requires available budget **greater than or equal to** `gross_cost`;
equal succeeds, less fails without any financial effect. Concurrent publications
must not both spend the same available funds. Publication changes spent/available,
not total/allocated/reserve directly.

Sponsor revenue informs administrative city-budget allocation; publication
does not match sponsors, inspect individual sponsor balances, or deduct a
story-level credit. Legacy `net_city_cost` and `sponsor_credit` treatment requires
verified migration/compatibility planning, not an alternative debit calculation.

## 10. Rate governance implementation planning

CEO/PLATFORM_ADMIN adjust configured rates through the administrative interface;
CITY_ADMIN selects the tier but cannot change rates. Verify that configuration is
available and valid at publication and record actor, tier selection, relevant
authorization, and financial effects in the audit trail without exposing sensitive
details.

At original publication, preserve `gross_cost`, `contributor_payout`, and
`editor_payout` as the historical financial record; their sum invariant and USD
cents must hold. Rate changes affect future publication only. Reconcile existing
configuration, consumers, and any historical values before migration; do not
retroactively reprice or infer missing historical rates. An extra rate-version
record is not an accepted prerequisite.

## 11. Operational workflow planning

| Role | Touchpoints and dependencies | Approval boundary |
|---|---|---|
| Contributor | Submits/revises stories and receives the Contributor item using `story.contributor_id`. | Cannot publish, select tier, alter budget, or authorize payout. |
| EDITOR | Participates in the AI-led launch review workflow as required by the editorial contract and receives the Editor item using `story.editor_id`. | Successful editorial review is a publication prerequisite; editorial approval is not financial publication, and EDITOR cannot publish or select tier. |
| CITY_ADMIN | Reviews city-scoped approved queue and available budget, selects tier, publishes, and assembles batches. | Cannot change budget ceilings, sponsor allocations/rules, rates, or authorize payout batches. |
| CEO | Sets/allocates budgets, maintains reserve, adjusts rates, authorizes/rejects payout batches, approves retry and financial corrections/exceptions, and governs visibility. | Governance does not grant story-publication authority. |
| PLATFORM_ADMIN | Sets/allocates budgets, maintains reserve, adjusts rates, approves retry and financial corrections/exceptions, and governs visibility. | Retry approval does not grant payout-batch authorization or story-publication authority. |

AI-led review does not, by itself, waive any human approval required by the current
editorial contract. Controls must be enforced at trusted boundaries, not just
displayed in the UI.
Approval of an exception does not introduce an exception workflow into v1.
Visibility audit is distinct from a new financial event.

## 12. Testing and validation plan

Run all financial and payment scenarios in an isolated environment using controlled
fixtures and provider simulation. Each category is a release gate; no tests are
created or executed by this planning workstream.

| Category | Acceptance gate |
|---|---|
| Publication flows | Story with successful AI-led editorial review and any approval required by the existing editorial contract publishes only by assigned CITY_ADMIN with valid tier/payees; all specified story, unit, two-item, budget, and audit effects commit together. Review alone produces none. Rejection, safety hold, missing payee, or failed write produces no partial effects. |
| Budget validation | For each tier, below-cost balance blocks, exact balance succeeds, and above-cost succeeds. Spent increases once by gross cost; total/allocated/reserve do not change directly. Concurrent requests cannot overspend; no sponsor matching or second debit occurs. |
| Production unit creation | Exactly one unit belongs to the story; no unit belongs to multiple stories and no story gets a second unit. Verify Created → Batched → Settled and finality, including concurrent and interrupted requests. |
| Payout item creation | Exactly one Contributor and one Editor item have the story payees and preserved role amounts, even if both roles have the same payee. Items exist Pending before batch inclusion; no retries, visibility actions, or duplicate deliveries create more. |
| Batch authorization | Multiple units can be batched. Only CEO authorizes the payout batch; CITY_ADMIN assembles; PLATFORM_ADMIN retry approval cannot authorize the batch. Reject unauthorized, cross-city, duplicate, or replayed authorization attempts. |
| Settlement | Both associated items Paid are required for Settled; a Failed, Pending, or Authorized item keeps the unit Batched. A batch with mixed results must not settle an unpaid unit; settled units do not regress. |
| Retry handling | A Failed item returns to Authorized only after CEO/PLATFORM_ADMIN approval and can enter a future batch without a new item/unit. Duplicate callbacks, timeouts, process restarts, and provider ambiguity cannot cause duplicate payment. |
| Duplicate publication protection | Simultaneous, repeated, interrupted, and resumed requests yield one committed unit, two items, one debit, and one financial publication; no partial or duplicate effects remain. |
| Visibility effects | Hide, unpublish, restore, republish, and governance actions create no financial events, units, items, or budget effects and do not void, suspend, or block earned compensation. Visibility audit remains separate. |
| Historical financial record | Each published unit retains its captured tier and three amounts after subsequent rate changes. Verify standard 5,000/3,000/2,000, feature 12,000/7,200/4,800, and investigation 25,000/16,250/8,750 cents using the approved starting card. |
| Launch data, authority, and audit | User records remain intact; disposable non-user history is not automatically backfilled into v1; effective grants and all writer paths enforce role/city boundaries; required publication, tier, budget, and payout evidence is attributable and consistent. |
| Recovery and cutover | Rehearsed disablement, backup/restore, in-flight provider reconciliation, and drift checks preserve committed financial records. No legacy bypass or unresolved in-flight payment remains before release. |

## 13. Implementation risks

Likelihood is qualitative planning assessment, not an observed incident rate.

| Risk | Severity | Likelihood | Mitigation |
|---|---|---|---|
| Deployment drift or untracked function/trigger behavior | Critical | High | Read-only definition and dependency inventory; compare again at cutover; block on missing evidence. |
| Legacy sponsor, budget, linkage, or batch fields misinterpreted | High | High | Verify actual metadata and consumers; map explicitly; preserve historical values and audit. |
| Duplicate or partial publication financial events | Critical | High | One atomic guarded boundary; concurrency/idempotency and fault-injection validation; inventory all writers. |
| Duplicate payout or ambiguous provider outcome | Critical | Medium | Stable payment identity, authenticated reconciliation, duplicate-callback tests, and no retry until uncertain outcomes are resolved. |
| Budget miscalculation or concurrent overspend | Critical | High | Verify actual derived fields; validate formula and exact threshold; enforce safe concurrent consumption and reconcile totals. |
| Authorization or city-scope bypass | Critical | Medium | Verify effective grants, policies, service-role and direct writers; test every role and entrypoint. |
| Disposable historical records mistakenly treated as v1 financial eligibility | High | Medium | Exclude legacy non-user financial activity from v1 totals and eligibility; do not reconstruct payments or charges from disposable records. |
| User records lost during launch-data disposition | Critical | Low | Explicitly identify and preserve user/authentication records and dependencies; reset only after separate authorization and a verified recovery rehearsal. |
| Downtime or incompatible migration | High | Medium | Rehearse compatibility, backup/restore, stop conditions, and cutover; keep feature disabled until full validation. |
| Loss of earned items or failed-item settlement | Critical | Medium | Preserve the two-item invariant across batches and retries; all-Paid settlement gate; test cascades and mixed outcomes. |
| Historical rates altered by later changes | High | Medium | Preserve the three publication-time amounts; verify migration and rate-change regression. |
| Audit gaps or visibility/financial event conflation | High | High | Reconcile audit paths and actor identities; validate separate visibility events and exactly-once financial effects. |

## 14. Implementation authorization boundaries

- **Safely first:** Phase 0 read-only verification and classification, only with
  explicit access authorization. After separate implementation approval, isolated
  compatibility foundations may be prepared behind disabled financial entrypoints.
- **Wait for prerequisites:** Publication integration waits for verified writers,
  compatible budget/rate, unit/item foundations, and historical disposition.
  Batch/payment work waits for persistent items, authorization, and provider
  evidence. Production release waits for integrated acceptance and release sign-off.
- **Never out of sequence:** Do not publish through a path that omits any required
  unit, item, budget, authorization, or audit effect; enable real payment before
  provider reconciliation and CEO authorization are proven; retry an ambiguous
  payment before provider status is resolved; or run automatic legacy payout or
  budget backfill without separately authorized disposition.
- This document authorizes no code, migration, SQL, schema, RLS, RPC, trigger,
  external transfer, or production change.

## 15. Final recommendation

**Sequence:** Read-only verification → disabled financial and rate foundations →
unit/item foundations → atomic publication and budget integration → controlled
batch/payment workflow → role/visibility integration → isolated acceptance and
explicitly authorized rollout.

**First implementation workstream:** After phase 0 is certified and implementation
is separately authorized, begin the disabled financial-data/rate foundation with
legacy compatibility and recovery controls. Do not enable publication or payment
as part of that first workstream.

**Verification checkpoints:** Before implementation, confirm deployed metadata,
writers, grants, user-record dependencies, launch-data disposition, and current
provider state. Recheck deployment drift and provider state before cutover.

**Certification checkpoints:** Phase 0 evidence, user-data boundary, and launch-data
disposition; foundation
compatibility; atomic publication and duplicate/budget tests; batch/retry/provider
safety; role/visibility enforcement; integrated acceptance, recovery rehearsal,
and release authorization. Failed or unavailable evidence blocks the relevant gate.

# PUBLICATION IMPLEMENTATION PLAN COMPLETE
