# Editorial Specification Reconciliation Report

**Scope:** Documentation-only alignment of the editorial architecture package.
**Binding authority:** `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md`.
**Implementation, schema, policy, and migration changes:** None.

## 1. Modified Specifications

| Specification | Modified sections | Summary |
|---|---|---|
| `EDITORIAL_RECONCILIATION_ADDENDUM.md` | §§2–6, 9–13, Approved Architectural Reconciliations | Added canonical display mappings; clarified source entity, ownership, verification, snapshots, private-source reporting, and Media Provenance; aligned audiences, settings scope, publication outcomes, appeals, and the complete reconciliation checklist. |
| `EDITORIAL_REVIEW_AND_PUBLICATION.md` | §§3–10, 13–19, 21–22 | Replaced the parallel lifecycle and conflated outcomes with the existing `review_status` workflow; separated AI recommendation, EDITOR decision, and CITY_ADMIN publication; aligned report, source, settings, appeal, audit, and conceptual-record descriptions. Removed proposed schema/SQL language and unauthorized identity/state references. |
| `EDITORIAL_UI_SPEC.md` | §§2, 4, 7–20, 22–26 | Aligned UI labels and actions; defined source ownership, private-source and snapshot behavior; added required Transformation Type; aligned report audiences/toggles, appeals, global settings, publication authority, and acceptance criteria. |
| `CONTRIBUTOR_UI_SPEC.md` | §§2–3, 6–7, 10–16, including CAC-012 | Distinguished AI recommendation, editorial outcomes, and publication outcomes; documented source permissions, verification, private-source handling, snapshots, and provenance; completed CAC-012 with the canonical lifecycle and appeal rules. |
| `EDITORIAL_WORKFLOW.md` | §§3–9 | Integrated AI as a recommendation stage; retained existing Editor states; defined source review concepts and global thresholds; aligned rejection, revision, appeals, CITY_ADMIN publication, and Publication Declined behavior. |
| `DATA_MODEL.md` | §3.9, §7.5.e, §10, §14, §8.1/Search/RLS references | Documented lifecycle/publication authority, source and report visibility, identity and audit distinctions, global settings, and conjunctive public-search eligibility. No schema definitions were changed. |
| `SUPABASE_RLS_GUIDE.md` | §§1.1, 3–7 | Distinguished public tables/allowlisted fields from private editorial data; aligned story eligibility and role/source/report access boundaries. No policy implementation was added. |
| `STORY_PAGE_MODEL.md` | §§2–5, 6, 10–11 | Added the published-story-only public report gate, source snapshot behavior, report audiences, and separate Media Provenance presentation; clarified global versus per-story settings and audit-history distinctions. |

## 2. Reconciliation Summary

- `review_status` remains the canonical editorial workflow state; `is_published` remains the canonical public visibility state. No v1 `editorial_status` lifecycle is defined.
- Authority is separated as AI recommendation → EDITOR editorial decision → CITY_ADMIN publication decision. Editorial approval does not publish.
- `Rejected` and `Publication Declined` are distinct outcomes. Rejected and Publication Declined may be appealed; Revision Required is handled by revise-and-resubmit and is not appealable.
- Publication remains the final human action before public visibility and the event associated with production units, payout eligibility, city budgets, and sponsor credits.
- Sources are first-class reusable entities. Ownership uses `contributor_id`; edit permissions, verification states, private-source treatment, and stable published snapshots are stated consistently.
- Public transparency output is limited to approved fields and an eligible published story. Its audiences, global toggles, private-source treatment, and competing-interpretation display are aligned.
- Media Provenance remains separate from the Editorial Transparency Report and includes required Transformation Type.
- Safety holds, moderation, and community reports remain independent; editorial or publication actions cannot bypass an active safety hold.
- Operational audit history remains distinct from editorial review and publication-decision history.
- Editorial Settings and public transparency toggles are platform-wide in v1; city-specific editorial thresholds are excluded.
- Assertion-level evidence mapping, evidence graphs, advanced analytics, and future evidence navigation remain roadmap items rather than v1 blockers.

## 3. Final Consistency Review

The reconciled package was checked across:

- `EDITORIAL_REVIEW_AND_PUBLICATION.md`
- `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md`
- `EDITORIAL_RECONCILIATION_ADDENDUM.md`
- `EDITORIAL_UI_SPEC.md`
- `CONTRIBUTOR_UI_SPEC.md`
- `EDITORIAL_WORKFLOW.md`
- `DATA_MODEL.md`
- `SUPABASE_RLS_GUIDE.md`
- `STORY_PAGE_MODEL.md`

| Required consistency check | Result |
|---|---|
| Canonical lifecycle: `review_status`; visibility: `is_published`; no parallel v1 state | Reconciled. Remaining `editorial_status` mentions are explicit prohibitions, not a proposed field or state. |
| AI recommendation → EDITOR decision → CITY_ADMIN publication decision | Reconciled across workflow and UI. |
| Editorial approval distinct from financially significant publication | Reconciled; existing publication and payout contracts remain authoritative. |
| Reusable source entity, ownership, snapshots, and verification states | Reconciled; private is not verified and published snapshots are stable. |
| Transparency audiences, public visibility, global toggles, and competing interpretations | Reconciled; public reports require story eligibility and do not enumerate interpretations. |
| Independent safety workflow and active safety-hold gate | Reconciled. |
| Separate Media Provenance with required Transformation Type | Reconciled across editorial, UI, Contributor, and Story Page specifications. |
| Appeal mapping for Rejected, Publication Declined, and Revision Required | Reconciled consistently. |
| Global-only Editorial Settings; no city-specific v1 thresholds | Reconciled. |
| Contributor/Editor/CITY_ADMIN UI roles and acceptance criteria | Reconciled with the approved authority and visibility boundaries. |

## 4. Remaining Conflicts

No remaining architectural contradictions, authority conflicts, lifecycle conflicts, or visibility conflicts were identified within the nine-document package reviewed.

The review-credit billing, deposit, and refill policy remains undecided in the authoritative decisions. It is explicitly non-blocking for editorial review and remains outside this reconciliation's implementation-readiness certification. Deferred assertion/evidence-graph features likewise remain roadmap items.

## 5. Validation

This workstream changed Markdown documentation only. No code, schema, RLS policy, RPC, SQL, migration, or implementation artifact was created or changed. `git diff --check` completed without whitespace errors.

## 6. Determination

**SPECIFICATIONS SUCCESSFULLY RECONCILED**

**IMPLEMENTATION READINESS CERTIFIED**

The editorial architecture package is internally consistent and ready for implementation planning.
