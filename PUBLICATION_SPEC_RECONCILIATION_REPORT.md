# Publication Specification Reconciliation Report

**Date:** 2026-12-14

**Scope:** Specification reconciliation only. No code, SQL, schema, policy, trigger,
RPC, migration, or deployed data was changed or inspected.

The accepted decisions in [PUBLICATION_AND_PAYOUT_DECISIONS.md](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md)
are the target policy. The earlier [preflight](PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md)
and [readiness review](PUBLICATION_IMPLEMENTATION_READINESS_REVIEW.md) remain
historical snapshots, not evidence that the reconciled target is deployed.

## Specifications reconciled

| Specification | Sections modified, removed, or rewritten | Rationale |
|---|---|---|
| [PUBLICATION_AND_PAYOUT_DECISIONS.md](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md) | Rewrote publication authority, budget, production philosophy, rate governance, and eligibility; removed the embedded schema/trigger excerpt and replaced sponsor-credit rules with city-level revenue, item/lifecycle, retry, and visibility decisions. | Persist the accepted decisions canonically without presenting an old schema excerpt as the target or proof of deployment. |
| [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md) | Rewrote §§1–12, including roles, publication, production economy, batching, budget, sponsorship, payout, audit, glossary, and queue. Removed per-story sponsor matching/credits, net-cost debit, pending-item removal on unpublish, and conflicting settlement descriptions. | Align workflow with gross-cost spending, exact role-based items, no financial effects from visibility, and approved retry and settlement rules. |
| [DATA_MODEL.md](docs/DATA_MODEL.md) | Updated story publication note, §§3.17–3.21, §§7.5.a–d, and audit examples. Removed conflicting unit cardinality, old target status/authority claims, and story-credit audit language; retained legacy field inventories labeled as such. | Separate target logical invariants from legacy field descriptions and unverified deployed policies. |
| [RATE_CARD.md](docs/RATE_CARD.md) | Updated §§1, 4, 6, and 7; removed story-level credit/net-cost formula and mandatory file-based runtime/approval wording. | Record gross-cost publication, administrative rate authority, and preserved historical financial amounts. |
| [EDITORIAL_WORKFLOW.md](docs/EDITORIAL_WORKFLOW.md) | Updated overview, §§2.2, 7.1, 9–10, and error states; removed story-linked sponsor checks, CITY_ADMIN budget-setting/allocation authority, optional unit attachment, and unpublish-related payout blocking. | Keep editorial approval separate from publication and align financial effects and role boundaries. |
| [CEO_WORKFLOW.md](docs/CEO_WORKFLOW.md) | Updated §§2, 6, and 10.5; narrowed broad civic authority wording for story publication. | Record CEO/PLATFORM_ADMIN budget and retry authority, CEO-only batch authorization, and non-financial visibility actions. |
| [CITY_ADMIN_WORKFLOW.md](docs/CITY_ADMIN_WORKFLOW.md) | Updated §§1–2, 4–5, 11, and audit table; removed story-level sponsor matching, net-cost debit, direct unit-state and payout-item removal language. | Align CITY_ADMIN publication, budget, payout, and visibility workflow. |
| [STORY_PAGE_MODEL.md](docs/STORY_PAGE_MODEL.md) | Updated §§3.6–3.7, 4.8, 8, and 9; removed contradictory assumed physical story/unit lookup examples. | Distinguish sponsor presentation from story funding and document unverified physical story linkage. |
| [SPONSORSHIP_PLACEMENT_MODEL.md](docs/SPONSORSHIP_PLACEMENT_MODEL.md) | Updated §§4.1 and 6.3; replaced “single-story sponsorship” wording with display-placement terminology. | Preserve sponsor placement presentation while clarifying that sponsors fund cities, not individual stories. |
| [EDITORIAL_RECONCILIATION_ADDENDUM.md](docs/EDITORIAL_RECONCILIATION_ADDENDUM.md) | Updated financial reconciliation, compatibility table, and decision summary. | Remove superseded publication-time sponsor-credit claims. |
| [EDITORIAL_MIGRATION_IMPACT_DECISIONS.md](docs/EDITORIAL_MIGRATION_IMPACT_DECISIONS.md) | Updated “Editorial Approval Is Not Publication.” | Replace the superseded sponsor-credit effect with gross-cost city spending. |
| [EDITORIAL_IMPLEMENTATION_PLAN.md](docs/EDITORIAL_IMPLEMENTATION_PLAN.md) | Updated publication-scope statements, acceptance matrix, and financial risk entry. | Keep the existing editorial plan consistent with target publication effects without producing a new implementation plan. |

No schema, SQL, RPC, trigger, or RLS implementation was created or modified.
Other pre-existing worktree changes were not part of this reconciliation.

## Reconciled conflicts

- CITY_ADMIN alone publishes; CEO/PLATFORM_ADMIN govern visibility. Visibility
  actions do not create or reverse financial publication effects.
- CEO/PLATFORM_ADMIN set total and allocated budgets and maintain reserve;
  CITY_ADMIN operates within available budget. Available equals allocated minus
  spent; Publication Cost is `gross_cost` and increases spent at publication.
- Sponsor revenue funds city operations through administrative allocation.
  Publication performs no story-level sponsor matching or credit consumption.
- Each production unit belongs to exactly one story; each story creates at most
  one unit. Later actions cannot create another. Batches may contain many units.
- Publication creates exactly one Contributor and one Editor payout item using
  the story payees and the unit's corresponding preserved payout amounts.
- Units advance Created → Batched → Settled; all associated items must be Paid
  before settlement. Failed items may return to Authorized for a future batch
  after CEO/PLATFORM_ADMIN approval; CEO retains payout-batch authorization.
- The unit's preserved `gross_cost`, `contributor_payout`, and `editor_payout`
  constitute its historical financial record.

## Unresolved contradictions and verification limits

**Genuine unresolved architectural conflicts:** None identified in the reconciled
target specifications. Historical reports retain their original observations and
superseded descriptions; they do not override the decisions document.

**Remaining work is not a new policy decision:** The prior preflight did not verify
deployed function bodies, triggers, grants, or policies, and found no story FK on
the deployed production-unit table. The legacy documented item inventory requires
a batch association while target items arise at publication. Actual deployed
fields, constraints, linkage, budget functions, payout behavior, and treatment of
legacy sponsor-related fields require separate verification. Implementation planning
must also address operational mechanics such as safe retries and batch membership
without altering the accepted invariants; this workstream did not produce that plan.

## Final certification

1. **Were all publication decisions successfully propagated?** Yes, across the
   reconciled current specifications listed above.
2. **Do any publication specifications still contradict the decision document?**
   None identified among those reconciled. Historical reports and explicitly
   labeled legacy field inventories are not statements of target behavior.
3. **Do any unresolved architectural conflicts remain?** None identified.
4. **Is a new publication architecture decision required?** No.
5. **Are remaining blockers limited to deployment verification?** No. Deployment
   verification is outstanding, and subsequent implementation planning must resolve
   legacy-field and operational mechanics consistent with the accepted decisions.

# PUBLICATION SPECIFICATIONS SUCCESSFULLY RECONCILED
