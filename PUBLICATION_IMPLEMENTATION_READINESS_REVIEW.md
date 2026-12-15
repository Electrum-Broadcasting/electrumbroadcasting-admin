# Publication Implementation Readiness Review

**Review date:** 2026-12-14 (updated re-review)
**Scope:** Documentation review only. No code, SQL, schema, policy, trigger, RPC, or migration work was performed.

The decisions document and prior preflight report are untracked in the current worktree; they were reviewed as the authoritative inputs specified for this workstream.

For this re-review, the user's supplemental clarifications are treated as authoritative additions, with the latest sponsorship and budget clarification superseding earlier story-level sponsor-credit and net-cost assumptions. CITY_ADMIN cannot change budgets or manage sponsor allocations; publication consumes available city budget, not individual sponsor credits. CEO/PLATFORM_ADMIN control budget allocation and approve financial corrections. One original publication yields one production unit and one payout item for each payee role, with payees identified from the story; visibility actions have no additional financial effects. Financial exception workflows are out of scope for v1. The decisions file itself has not been edited.

The latest responses specify that CEO or PLATFORM_ADMIN approves retries; each production unit belongs to exactly one story, and a story may create at most one unit; visibility actions, retries, restores, republishes, and administrative actions cannot create additional units. Publication batches may contain many production units. Earlier responses specify `Publication Cost = gross_cost`, exactly one Contributor and one Editor payout item per unit with no additional items, and Failed → Authorized → future batch; a unit remains Batched until all associated items are Paid. They also define city-level sponsorship, lifecycle transitions, the historical rate record, CITY_ADMIN unit creation through publication, and CEO/PLATFORM_ADMIN correction and exception authority. Corrections and exceptions are governance authority, not a requirement to implement exception workflows in v1. The user identifies decisions/workflow, budget, rate-card, and payout-item reconciliation as documentation tasks. Identifying those tasks does not itself reconcile documents or verify deployment.

## 1. Executive summary

**Readiness assessment: Not ready for implementation planning without additional reconciliation.**

The authoritative [PUBLICATION_AND_PAYOUT_DECISIONS.md](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md) resolves several policy questions: CITY_ADMIN is the publication authority; publication is the sole event that establishes financial eligibility; one production unit represents a published story; compensation eligibility begins at publication; and subsequent visibility changes do not void eligibility.

The clarifications resolve CITY_ADMIN budget authority, remove story-level sponsor matching, define Publication Cost, specify exactly two role-based items, define principal unit and item transitions and retry authority, identify the historical financial record, and define story-to-unit cardinality and the prohibition on additional units. Material planning questions remain unresolved:

- Each unit belongs to exactly one story, and each story creates at most one unit, but this conflicts with the [DATA_MODEL.md](docs/DATA_MODEL.md#L743-L800) relationship allowing a unit to have many stories; the prior preflight also found no story FK in the live production-unit table.
- CEO or PLATFORM_ADMIN approves retries; unit settlement requires both associated items to be Paid. Batch states, mixed-item batching, and retry execution still require alignment. The meaning of “publication batches” relative to payout batches is not specified.
- Budget authority, available-balance arithmetic, and `Publication Cost = gross_cost` are explicit, but documentation and legacy `net_city_cost`/`sponsor_credit` fields still require reconciliation.
- Rate-card governance is changed by the decision, but the prior approval/change-control text and “workspace reads this file” language have not been reconciled.
- Payout-item creation timing, exact role count, prohibition on additional items, payee identity, and principal state transitions are explicit; documentation and enforcement across retries remain unreconciled. Financial exception workflows are explicitly out of scope for v1.
- Sponsorship funds city operations through administrative allocation, not story matching; existing documents still specify publication-time matching and credit application.
- The visibility-to-financial-effects boundary is now explicit, but the decisions document and supporting specifications do not yet record all supplied clarifications.

The prior [PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md](PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md) also records that live financial tables were empty, publication state was inconsistent, and deployed function bodies/permissions were not verified. Those findings do not invalidate the policy decisions, but they prevent treating the proposed policy as a description of current behavior.

**Implementation-planning readiness:** Planning should wait until the material open financial behavior in §10 is resolved and the authoritative decision set and supporting specifications are reconciled. The user has classified several items as document reconciliation tasks; they remain outstanding, not completed decisions or verified deployment facts.

**ADDITIONAL RECONCILIATION REQUIRED**

## 2. Publication authority review

### Decision

The authority boundary is clear at the policy level:

- CITY_ADMIN alone makes the publication decision.
- CEO and PLATFORM_ADMIN may revoke public viewability, but are not given publication authority.
- Publication is a distinct event from story creation, submission, review, approval, and revision.

See [decision: Publication Authority](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L5-L26). This is consistent with the separation in [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L12-L37): City Admin publishes; CEO has no publication rights and may perform administrative visibility actions.

### Conflicts and remaining ambiguity

No direct conflict remains about who may publish. The CEO/PLATFORM_ADMIN distinction is governance/visibility rather than publication, and the decision says visibility changes do not erase earned eligibility.

The supplemental clarification now expressly separates governance visibility from financial publication: hide, unpublish, and restore-visibility actions do not create production units, payout eligibility/items, or budget impacts. Supporting documents still need consistent editorial-field and audit semantics, but the financial effect is no longer ambiguous.

**Finding:** Publication authority and the financial effect of visibility actions are defined for this review. Editorial-field and audit behavior still needs documentation alignment.

## 3. Production unit review

### Purpose and ownership

The purpose is explicit: a production unit is the authoritative financial record for a published story and captures its cost split. It is created only at publication and is the sole origin of payout eligibility. See [decision: Production Unit Philosophy](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L63-L87) and [Financial Invariants](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L159-L173).

CITY_ADMIN creates the unit through publication; CEO/PLATFORM_ADMIN authorize payment corrections and exceptions. The decision identifies the unit as authoritative, and its referenced schema has `created_by`. Post-creation operational responsibilities and correction procedures are not otherwise specified; implementing exception workflows is outside v1.

### Lifecycle

The clarifications define **Created** when publication occurs, **Batched** when included in an approved payout batch, and **Settled** only when all associated payout items are Paid. Units move only forward and Settled is final; a unit remains Batched while an associated item is failed or awaiting retry. Items are **Pending** at publication, **Authorized** initially through a CEO-approved batch, **Paid** when payment is successfully issued, and **Failed** after an unsuccessful attempt. CEO or PLATFORM_ADMIN approves a retry; Failed may then return to Authorized before inclusion in a future batch. Retry approval does not itself grant PLATFORM_ADMIN payout-batch authorization or waive CEO batch authorization. Mixed-item batching and retry execution details are not specified. The supporting documents use incompatible state vocabularies: for example, [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L70-L105) lists editorial-style states and [DATA_MODEL.md](docs/DATA_MODEL.md#L743-L800) lists `open`, `in_progress`, `complete`, and `cancelled`.

### Publication linkage and cardinality

Each production unit belongs to exactly one story; a story may create at most one unit, and a unit may never belong to multiple stories. A story may not acquire multiple units from the same publication event. The at-most-one-per-story rule is broader: later events do not permit another unit either. Publication batches may contain many production units; this does not change the story-to-unit cardinality. The relationship between the term “publication batches” and payout batches is not specified, so no additional batch authority or lifecycle is inferred. However, [DATA_MODEL.md](docs/DATA_MODEL.md#L743-L800) says one production unit may have many stories, which conflicts with the clarified rule. The prior preflight found that the live `production_units` table has no `story_id`/`civic_story_id` column. The intended cardinality is clear, but supporting documentation and physical linkage remain inconsistent.

Repeated publication requests against an already-published story must not create another unit. Visibility actions, retries, restores, republishes, and administrative actions likewise cannot create additional units. Each unit must have exactly one Contributor and one Editor item; additional items are prohibited. The response to a duplicate request, concurrent or interrupted publication, and how the stated unit/item limits and single budget effect are enforced remain unspecified; the existing publication specification describes a conflict error.

### Financial invariants

The rate table supports `gross_cost = contributor_payout + editor_payout`, and the latest clarification defines `Publication Cost = gross_cost`. Available budget is `allocated_budget_cents - spent_amount_cents`, and organizational reserve is `total_budget_cents - allocated_budget_cents`. Publication increases `spent_amount_cents` by `gross_cost`, without sponsor matching or story-level sponsor credit. Treatment of legacy `net_city_cost` and `sponsor_credit` fields remains to be reconciled; do not carry forward the earlier per-story sponsor-credit formula as current policy.

**Finding:** Purpose, creation and retry-approval authority, lifecycle transitions, exactly-one-story-per-unit and at-most-one-unit-per-story cardinality, exact payout-item count, Publication Cost, and the no-additional-unit boundary are defined. Physical linkage, enforcement across interrupted requests and retries, and correction/audit procedures remain unreconciled.

## 4. Rate card review

### Rate ownership and values

The decision makes rates configuration rather than code and authorizes CEO and PLATFORM_ADMIN to adjust them through an administrative interface. It repeats the same tier values as [RATE_CARD.md](docs/RATE_CARD.md#L55-L66). The rate owner/operator roles are therefore clearer than before.

### Historical rate preservation

The latest clarification specifies that publication-time `gross_cost`, `contributor_payout`, and `editor_payout` preserved on the production unit constitute the historical financial record regardless of later rate-card changes. No additional rate-version or effective-date record is stated as a requirement.

### Conflicts

- [RATE_CARD.md](docs/RATE_CARD.md#L7-L15) describes the file as the authoritative source and says the workspace reads it to enforce payout logic; the decision says rates are configuration, not code. The decision prevails, but this consumer/source-of-truth text must be reconciled.
- [RATE_CARD.md](docs/RATE_CARD.md#L83-L95) requires Platform Engineering and Finance approval and several coordinated updates for rate changes. The decision instead authorizes CEO and PLATFORM_ADMIN to adjust rates through an interface. The decision prevails, but the approval/change-control relationship is unstated: it is unclear whether those approvals remain mandatory, are replaced, or are recorded by the interface.

**Finding:** Tier values, historical non-retroactivity, and the required historical financial record are clear. Configuration governance and approval/source-of-truth text need reconciliation; a separate historical rate version is not a stated prerequisite.

## 5. Budget authority review

The decision says:

- CEO / PLATFORM_ADMIN → Set Budget
- CITY_ADMIN → Manage Budget
- CITY_ADMIN → Publish story
- CEO → Authorize Payout Batch

See [decision: Budget Authority](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L44-L60).

The supplied clarification resolves the prior ambiguity: CEO/PLATFORM_ADMIN set the approved ceiling; CITY_ADMIN cannot create, increase, decrease, or reallocate ceilings, and may select tiers and consume available budget only through publication. This is the intended “operate within budget” boundary.

The further budget invariants distinguish:

- `total_budget_cents`: organizational budget assigned to the city; CEO/PLATFORM_ADMIN control it.
- `allocated_budget_cents`: amount released for CITY_ADMIN use; CEO/PLATFORM_ADMIN alone may change it.
- `spent_amount_cents`: cumulative publication spending, increased by Publication Cost (`gross_cost`).
- `available_budget_cents = allocated_budget_cents - spent_amount_cents`.
- `organizational_reserve_cents = total_budget_cents - allocated_budget_cents`, controlled by CEO/PLATFORM_ADMIN.

Publication requires available budget at least equal to `gross_cost` (Publication Cost); equality is permitted, and publication does not directly change total budget. CITY_ADMIN operates within the allocation and may request financial corrections; CEO/PLATFORM_ADMIN approve them. Financial exception workflows are out of scope for v1.

Supporting documents still contain conflicting legacy descriptions:

- [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L335-L347) says City Admins cannot insert/update/delete sponsor allocations and cannot update city-budget fields directly.
- [DATA_MODEL.md](docs/DATA_MODEL.md#L833-L868) says City Admins may select budgets and CEO may update all fields.
- [EDITORIAL_WORKFLOW.md](docs/EDITORIAL_WORKFLOW.md#L95-L105) gives City Admins authority to set/adjust a city budget ceiling.
- [EDITORIAL_WORKFLOW.md](docs/EDITORIAL_WORKFLOW.md#L328-L341) says the City Admin sets the period’s total budget.

The latest clarification supersedes publication-time sponsor matching and its earlier per-story sponsor-credit debit. Publication debits available budget by `gross_cost` via spending; it does not identify a sponsor. Handling of legacy `net_city_cost` and `sponsor_credit` fields remains unspecified. The prior preflight found live budget tables empty and a field-name mismatch (`remaining_amount_cents` vs. documented `remaining_cents`), and the current data model lacks consistent allocated/available/reserve terminology. The decision document still says “Manage Budget”; updating it and legacy workflow text will preserve the resolved authority boundary.

**Finding:** Budget authority, available-budget formula, Publication Cost as `gross_cost`, spending threshold, and correction approvers are defined. Legacy-field treatment and documentation/data-contract alignment remain open. Deployment fields and functions have not been verified against the formulas, so documentation alignment alone cannot establish current behavior.

## 6. Sponsorship revenue review

### Defined

Sponsors fund city operations, not individual stories. Sponsorship revenue contributes to city budget calculations through administrative allocation by CEO/PLATFORM_ADMIN; publication performs no sponsor matching or sponsor selection and consumes available city budget. CITY_ADMIN sees available budget, not individual sponsor balances during publication. For example, $500 plus $300 in city sponsorship revenue can support a separate $700 administrative allocation; revenue is not automatically equivalent to the allocated amount.

### Unresolved

- [PUBLICATION_AND_PAYOUT_DECISIONS.md](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L11-L26), [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L162-L178), and [RATE_CARD.md](docs/RATE_CARD.md#L69-L74) still describe story-level sponsor credits or matching; those provisions conflict with the latest clarification.
- The new clarification does not specify the administrative accounting process for recognizing or allocating revenue, or its mapping to existing `sponsor_allocations` records. It does not establish a per-story credit or authorize inferring one.
- The prior preflight found the deployed allocation table had no `status`, remaining-credit, or sponsor-ID field and no rows. That observation does not verify the new administrative revenue model.

**Finding:** The publication boundary is clear: no per-story sponsor matching, selection, individual balance exposure, or direct credit consumption. Prior story-matching eligibility, allocation-counter, and per-story sponsor no-overdraw questions are no longer publication blockers. Administrative revenue-allocation details and the old documents still need reconciliation; the available-city-budget limit remains applicable at publication.

## 7. Compensation review

### Eligibility event

The decision fully identifies **publication** as the event that creates both Contributor and Editor payout eligibility under the same production unit. Story creation, submission, AI review, approval, and revision do not create financial events. Later visibility changes do not retroactively void earned compensation. See [decision](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L11-L26), [Contributor Eligibility](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L175-L183), and [Editor Eligibility](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L185-L191).

### Remaining compensation ambiguities

- Publication has an explicit item-creation sequence: production unit, exactly one Contributor payout item, and exactly one Editor payout item. Additional items for the same unit are prohibited. This fixes item timing and role count at the policy level; it does not mean payment occurs at publication, and CEO batch authorization remains a later control.
- Payee attribution is explicit: the Contributor item payee is `story.contributor_id`, and the Editor item payee is `story.editor_id`. The rate card defines the contributor and editor payout amounts; item-level amount mapping and enforcement of the exact item count require document reconciliation. CEO or PLATFORM_ADMIN may approve a retry, after which Failed items may return to Authorized and then be included in a future batch; batch composition and execution details remain to be reconciled.
- Financial exception workflows are explicitly out of scope for v1. The published rate card governs standard publication compensation; possible future bonuses, expedited compensation, overrides, and special-project compensation do not block v1 planning.

**Finding:** Publication eligibility timing, exactly one Contributor and one Editor item with no additional items, each payee, retry sequence, and protection from visibility-based loss are clear. Item amount mapping and enforcement require documentation alignment; batch handling remains open. Exception workflows are explicitly out of scope for v1.

## 8. Financial role review

| Role | Defined boundary | Remaining question/conflict |
|---|---|---|
| Contributor | Receives eligibility at publication; Contributor payout item payee is `story.contributor_id`; no publication authority | Amount-to-item mapping and correction request procedure remain to be documented |
| EDITOR | Compensated at publication; Editor payout item payee is `story.editor_id`; does not make the publication decision | Amount-to-item mapping and payout processing remain to be documented |
| CITY_ADMIN | Sole publication authority; creates unit through publication; selects tier; consumes available city budget without sponsor matching or individual sponsor balance visibility during publication; may not change budgets or sponsor allocations; may request financial corrections | Batch execution and correction-request procedures remain unspecified |
| CEO | Sets total/allocated budgets, allocates sponsorship revenue administratively, maintains reserve, approves retries and payment corrections/exceptions, and authorizes payout batches; governance/visibility authority, not publication | Batch and retry execution procedures remain unmapped |
| PLATFORM_ADMIN | Sets total/allocated budgets, allocates sponsorship revenue administratively, maintains reserve, approves retries and payment corrections/exceptions, adjusts rates, and governs visibility; not publication authority | Retry approval does not grant payout-batch authorization; detailed correction and retry execution procedures remain unspecified |

The new clarification makes budget-setting, reserve, consumption, financial-correction approval, and payee-attribution boundaries explicit. The subordinate documents still contain superseded City Admin budget/allocation permissions that need documentation reconciliation. Financial exception workflows are out of scope for v1 and are not an implementation blocker.

## 9. Data model readiness

This is a documentation/data-contract assessment only; it does not propose schema changes.

| Object | Readiness | Reason |
|---|---|---|
| `production_units` | **Not ready** | Each unit belongs to exactly one story; a story creates at most one unit, and later actions cannot create another. DATA_MODEL says one-to-many; the prior preflight found no story FK in the live table. Document alignment and safe retry effects remain outstanding. |
| `city_budget` | **Partly ready** | Authority, available-budget formula, `Publication Cost = gross_cost`, and threshold are defined. Legacy cost fields and older budget terminology remain unreconciled. Prior preflight found no live budget rows. |
| `sponsor_allocations` | **Administrative model not reconciled** | Publication has no direct sponsor matching or balance consumption. The relationship between existing allocations and administrative revenue allocation is not established; prior preflight found no live allocations. |
| `payout_batches` | **Partly ready** | CEO-approved batch inclusion authorizes items initially and places the unit in Batched; CEO/PLATFORM_ADMIN can approve a retry returning a Failed item to Authorized before a future batch. All items must be Paid for unit settlement. Batch transitions, mixed-item batching, and retry execution remain unreconciled. Prior preflight found no live batches. |
| `payout_batch_items` | **Partly ready** | Publication creates exactly one item per role for the story-based payees; additional items are prohibited. State transitions and the retry sequence are specified. Amount mapping, enforcement, and relationships need documentation alignment. Prior preflight found no live items. |

The prior preflight is the source for deployment observations; this review did not repeat database inspection. It found empty financial tables and could not inspect deployed function bodies, triggers, effective grants, or policies. Those limitations leave implementation behavior unknown even where the target policy is now clearer.

## 10. Implementation blockers

The responses distinguish documentation reconciliation from new policy decisions. The following table assesses each previous blocker; describing an item as a documentation task does not mean the task has been completed.

| Issue | Affected specification | Assessment and rationale | Recommended resolution |
|---|---|---|---|
| Persist clarifications and reconcile superseded workflow text | [Decisions](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md); [EDITORIAL_WORKFLOW.md](docs/EDITORIAL_WORKFLOW.md#L95-L105) | **Document alignment outstanding.** The authoritative file still says “Manage Budget,” describes publication-time sponsor credit, and omits the clarified budget, unit, payout-item, lifecycle, visibility, and v1-scope rules. | Record supplied decisions and align supporting documents without altering the clarified authority boundaries. |
| Unit linkage, ownership, lifecycle, and duplicate requests | [Decisions](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L63-L87); [DATA_MODEL.md](docs/DATA_MODEL.md#L743-L800); [preflight](PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md) | **Cardinality policy resolved; reconciliation outstanding.** Each unit belongs to exactly one story, and a story may create at most one unit; subsequent actions cannot create another. Publication batches may contain many units. The data model still permits multiple stories per unit; interrupted/concurrent requests and associated financial effects need alignment. | Reconcile story linkage and state vocabulary; preserve the clarified cardinality across interrupted/concurrent requests and retries; verify deployment separately. |
| Publication Cost, budget terminology, and deployment behavior | [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L140-L160); [DATA_MODEL.md](docs/DATA_MODEL.md#L833-L868); [preflight](PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md) | **Cost policy resolved; reconciliation outstanding.** Publication Cost equals `gross_cost`; available budget and the debit/threshold are specified. Legacy per-story credit fields, existing terminology, and observed fields do not consistently represent the budget concepts. Deployment enforcement is unverified. | Align documents with the gross-cost debit, no-story-matching model, and supplied budget formula; reconcile legacy fields and separately verify deployed behavior when authorized and feasible. |
| Sponsorship revenue and administrative allocation | [Decisions](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L11-L26); [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L162-L178); [DATA_MODEL.md](docs/DATA_MODEL.md#L713-L741) | **Story-matching blocker superseded.** Publication neither selects sponsors nor consumes individual sponsor balances. Old per-story credit, matching and counter rules conflict; the mapping of administrative revenue allocation to existing records is not specified. | Remove publication-time matching from the target documentation and reconcile the administrative budget/revenue relationship without inventing allocation rules. |
| Rate source and approvals | [Decisions](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md#L141-L173); [RATE_CARD.md](docs/RATE_CARD.md#L83-L95) | **Document reconciliation outstanding.** CEO/PLATFORM_ADMIN adjustment authority and the three preserved financial amounts are defined. Whether older Engineering/Finance approvals remain necessary and how file-based wording aligns with configuration are not stated. | Reconcile source and approval text with the decisions. The stated historical record is the three preserved amounts; do not assume further audit/version requirements. |
| Payout item mapping and duplicate protection | [RATE_CARD.md](docs/RATE_CARD.md#L55-L66); [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L115-L139); [DATA_MODEL.md](docs/DATA_MODEL.md#L870-L900) | **Item-count policy resolved; document reconciliation outstanding.** Exactly one Contributor and one Editor item are required per unit, with no additional items. Payee identities and rate-card contributor/editor amounts are supplied; the documents do not yet consistently express mapping or enforcement of the invariant across retries. | Reconcile role amounts, item-to-unit relationships, and enforcement of the exact two-item rule. No v1 exception workflow is required. |
| Batch, item, payment, failure, and settlement transitions | [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L115-L139); [DATA_MODEL.md](docs/DATA_MODEL.md#L802-L831) | **Retry authority, sequence, and settlement policy resolved; reconciliation outstanding.** CEO or PLATFORM_ADMIN approves retry, and Failed → Authorized → future batch is the sequence. A unit stays Batched until all items are Paid. Existing documents disagree on settlement state; batch rejection, mixed outcomes, and retry execution need alignment. The relationship between publication batches and payout batches is unspecified. | Align documents with the supplied transitions and authorities; resolve remaining batch/retry mechanics without weakening the all-Paid settlement or two-item rules. |
| Visibility-state and audit wording | [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L12-L68); [CEO_WORKFLOW.md](docs/CEO_WORKFLOW.md#L184-L217) | **Document alignment outstanding, not a financial blocker.** Hide, unpublish, and restore have no additional financial effects; editorial/public visibility fields and audit wording differ. | Reconcile action names, fields, and audit wording while preserving the stated financial boundary. |

The preflight's inability to inspect deployed function bodies, triggers, effective grants, and policies remains a deployment-evidence limitation, not a finding that those mechanisms do or do not enforce the target rules. No deployment inspection was repeated in this documentation-only review.

## 11. Implementation readiness certification

1. **Is publication authority fully defined?** **Yes, at the governance level:** CITY_ADMIN is the sole publisher; CEO/PLATFORM_ADMIN govern public viewability, not publication. The precise visibility-field behavior still needs alignment.
2. **Is production-unit behavior sufficiently defined?** **Partly.** Each unit belongs to exactly one story; a story may create at most one unit, and subsequent actions cannot create another. One item per role, forward-only transitions, and all-items-Paid settlement are defined. Documented and deployed linkage, batch terminology, and enforcement across retries remain unreconciled.
3. **Is budget authority fully defined?** **Yes, at the policy level:** CEO/PLATFORM_ADMIN control total and allocated budgets and reserve; CITY_ADMIN consumes available budget. The available-budget formula, Publication Cost as `gross_cost`, and threshold are defined; legacy fields, document alignment, and deployment behavior remain open.
4. **Is sponsor-credit behavior sufficiently defined?** **Yes for the publication boundary:** publication does not match sponsors or consume individual credits; sponsorship revenue contributes through administrative city-budget allocation. The administrative accounting mapping and superseded documents still need reconciliation.
5. **Is payout eligibility sufficiently defined?** **Yes, for v1 eligibility and payee attribution:** publication creates exactly one Contributor item for `story.contributor_id` and one Editor item for `story.editor_id`; additional items are prohibited. Principal transitions and CEO/PLATFORM_ADMIN-approved Failed → Authorized → future batch retries are defined; amount mapping and enforcement require document alignment. Exception workflows are out of scope for v1.
6. **Is rate governance sufficiently defined?** **Partly.** CEO/PLATFORM_ADMIN authority and the three preserved historical financial amounts are stated. File-based governance and approval wording still conflict; no additional rate-version record is required by the supplied clarification.
7. **Are role authorities coherent?** **Yes, at the stated authority level:** CITY_ADMIN creates units through publication and consumes available budget; CEO/PLATFORM_ADMIN administer allocation, approve retries, and authorize payment corrections and exceptions; CEO authorizes payout batches. Retry approval does not grant PLATFORM_ADMIN batch authorization. Operational procedures remain unspecified. Financial exception workflows are out of scope for v1.
8. **Can implementation planning begin safely?** **No.** Outstanding authoritative-document conflicts, legacy cost-field treatment, and batch/retry and idempotency details need reconciliation. Publication Cost is defined as `gross_cost`; the existing deployment has not been verified to implement the target rules.

## Final certification

# PUBLICATION IMPLEMENTATION READINESS NOT CERTIFIED

**Remaining blockers**

1. Persist the supplied clarifications and reconcile superseded authority, budget, sponsorship, rate, and workflow documents.
2. Reconcile documented and deployed story linkage with exactly one story per unit and at most one unit per story; address interrupted/concurrent publication and duplicate financial effects.
3. Reconcile legacy cost fields and budget terminology with the specified `Publication Cost = gross_cost` debit; separately verify deployment behavior against the budget rules.
4. Reconcile administrative sponsorship-revenue allocation with city budgeting and existing records. Story-level sponsor matching and individual sponsor-balance consumption are superseded, not outstanding publication requirements.
5. Reconcile the rate source and approval wording. The three preserved financial amounts are the specified historical record.
6. Complete payout-item amount mapping and invariant-enforcement documentation: exactly one Contributor and one Editor item per unit, with no additional items. No v1 exception workflow is required.
7. Align batch terminology and procedures, mixed-item handling, and CEO/PLATFORM_ADMIN retry approval with Failed → Authorized → future batch and the forward-only, all-items-Paid unit-settlement rule; preserve CEO payout-batch authorization.

**ADDITIONAL RECONCILIATION REQUIRED**
