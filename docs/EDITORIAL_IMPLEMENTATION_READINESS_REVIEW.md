# Editorial Implementation Readiness Review

**Scope:** Readiness of the current editorial design package for implementation planning.
**Review basis:** `EDITORIAL_REVIEW_AND_PUBLICATION.md`, `EDITORIAL_MIGRATION_IMPACT_ASSESSMENT.md`, `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md`, `EDITORIAL_RECONCILIATION_ADDENDUM.md`, `EDITORIAL_UI_SPEC.md`, and `CONTRIBUTOR_UI_SPEC.md`, with existing workflow specifications consulted where they define current platform contracts.

This is a documentation review only. No schema, code, migration, or specification changes are made here.

## 1. Executive Summary

### Overall readiness

The decisions and reconciliation addendum successfully resolve the principal architectural direction: no v1 `editorial_status`; `review_status` remains the editorial lifecycle authority; `is_published` remains the public visibility authority; AI recommends, EDITOR makes editorial decisions, and CITY_ADMIN makes publication decisions; safety remains independent; and publication retains its financial consequences.

The package is **not yet internally consistent enough to enter detailed implementation planning safely**. The design documents created after the assessment have not fully propagated the reconciliations into the core editorial specification, the decisions document contains some tentative or contradictory source-management language, and the UI specifications do not fully define how their displayed states map to the canonical lifecycle. Public transparency, source snapshots, appeals, and several data-model identity references remain unclear or contradictory.

### Remaining risks and ambiguities

- The core editorial spec still defines an `editorial_status` field, `stories` references, `profiles` identities, and a human editor Publish/Decline decision that conflicts with binding decisions.
- UI labels such as Draft, Editorial Ready, Declined, and Publication Declined are not mapped consistently to canonical `review_status` and publication-decision records.
- Appeal/reconsideration outcomes are not reconciled across role authority, decision records, and contributor UI.
- Shared source reuse, source ownership, edits after publication, and source snapshots are not expressed as one unambiguous contract.
- Public report rules require private-source disclosure while the privacy treatment of source details and the admin audience's omission of EDITOR remain unspecified.
- Story-version and source-snapshot decisions are not tied to an explicit version identity for each review and published report.
- `EDITORIAL_WORKFLOW.md` retains city-specific submission policy while v1 Editorial Settings are declared platform-wide.
- The live deployment state of relevant triggers, RLS, RPCs, and story columns remains unverified by repository documents.

### Recommended next phase

The next phase should be **specification reconciliation and closure of the blockers in Section 9**, followed by a documented baseline check against deployed behavior. Planning should not proceed on the assumption that the current core editorial spec or all UI labels already comply with the binding decisions.

**ADDITIONAL RECONCILIATION REQUIRED.** The foundational role and visibility decisions are resolved, but key lifecycle mappings, decision taxonomies, source/versioning rules, and report-access rules remain incomplete or inconsistent in the current package.

## 2. Previous Conflict Review

Statuses below evaluate whether the original assessment conflict has been resolved across the *current package*, not merely whether a decision statement exists.

| Conflict from the impact assessment | Status | Finding |
|---|---|---|
| `review_status` vs. `editorial_status` | **PARTIALLY RESOLVED** | Decisions and addendum clearly prohibit `editorial_status` and make `review_status` canonical. However, `EDITORIAL_REVIEW_AND_PUBLICATION.md` §§13 and 22 still defines and adds `editorial_status`; its replacement states still appear in workflows and queues without a mapping to `review_status`. |
| EDITOR vs. CITY_ADMIN authority | **PARTIALLY RESOLVED** | Decisions, addendum, and `EDITORIAL_UI_SPEC.md` AC-001/010/013 establish AI recommendation → EDITOR decision → CITY_ADMIN publication decision. The core spec §3 still gives an “authorized editor” Publish/Decline decision, and its editorial-ready lifecycle does not precisely map to the existing Editor state flow. |
| Publication authority | **PARTIALLY RESOLVED** | CITY_ADMIN publication and its distinction from editorial approval are clear in the reconciliation and UI acceptance criteria. The core lifecycle and decision taxonomy still mix Editor publication decisions, publication decline, Editor rejection, and permanent rejection. |
| Visibility authority | **PARTIALLY RESOLVED** | `is_published` is authoritatively canonical, with existing `review_status` and safety eligibility retained. The public transparency rules contain unresolved audience/private-source details, and the core spec still asserts a new published state without an agreed mapping. |
| Safety workflow separation | **RESOLVED** | The decisions and addendum preserve independent moderation and safety holds; `EDITORIAL_UI_SPEC.md` AC-027/028 bars publication with an active hold and separates editorial, publication, moderation, and safety actions. Existing downstream specifications still require future alignment. |
| Identity references | **PARTIALLY RESOLVED** | Decisions bind `story_reviews` and `publication_decisions` to `admin_users.id`, source ownership to `contributor_id`, and prohibit new `profiles` references absent approval. The core spec §22 still explicitly references `profiles`, and uses `stories` rather than the platform's `civic_stories`. |
| Publication financial effects | **RESOLVED** | Decisions and addendum preserve publication as the event creating production/payout eligibility and affecting budgets and sponsor credits. The UI shows publication effects separately; future domain-spec updates remain required. |
| Moderation overlap | **PARTIALLY RESOLVED** | The addendum separates flags, editorial findings, publication decisions, and safety holds. `flag_reason` remains a legacy/context field without an explicit relationship to any new flag/report detail in the UI or data model; CEO/EDITOR audience and escalation boundaries also need alignment. |
| Audit ownership | **PARTIALLY RESOLVED** | The addendum distinguishes operational `admin_action_logs`, review history, and publication decision history. The package does not define a consistent actor/audience/relationship contract for the new records; the core “immutable audit log” and UI “must be logged” phrasing can still be read as treating them as one record. |
| Trigger, RPC, RLS, and deployment assumptions | **UNRESOLVED** | The prior assessment identified uncertainty about deployed trigger/RPC/policy behavior. The new design decisions do not verify live deployment state or reconcile all active story writers and public readers. |

## 3. Lifecycle Consistency Review

### Canonical fields

The authoritative decision is consistent in the decisions document, addendum, and `EDITORIAL_UI_SPEC.md` AC-002/003:

- `review_status` is the canonical editorial workflow field.
- `is_published` is the canonical public visibility field.
- No v1 `editorial_status` is introduced.

The core design document remains materially inconsistent: `EDITORIAL_REVIEW_AND_PUBLICATION.md` §13 enumerates a replacement lifecycle, and §22 explicitly proposes `editorial_status`. Its §3 also places a human editorial decision before a Published/Declined outcome without honoring the Editor/CITY_ADMIN division. The UI acceptance criteria prohibit that field, but do not rewrite or fully map the core model.

### Lifecycle references and mismatches

| Concept | Existing canonical workflow | Editorial/UI references | Remaining mismatch |
|---|---|---|---|
| Draft | Story authoring precedes `submitted`; the existing workflow's core transition table does not define Draft as a `review_status` value. | Both UI specs display Draft and Save Draft. | No mapping is stated between a saved draft and canonical review state. |
| Submission | Existing editorial contract sets `review_status = submitted`; AI review is not an existing `review_status` value. | UI uses Submitted and triggers AI review on submit. | The package does not specify whether AI processing is a review record/status only, a temporary queue display, or a new `review_status` transition. The addendum prohibits a parallel lifecycle state machine. |
| Editorial Ready | Existing Editor decision is `review_status = approved`; this is the handoff to CITY_ADMIN. | Core and UI use Editorial Ready as an AI recommendation/result and also as a Contributor list/filter state. | Must distinguish AI recommendation “Editorial Ready” from Editor approval. UI labels alone do not define this distinction or its mapping to `approved`. |
| Revision | Existing workflow uses `revision_requested` plus a boolean and notes; resubmission returns to review. | New docs display Revision Required; Contributor UI says revision requested and resubmit. | Display-term mapping, `review_status` transition, and re-review/version association are not specified consistently. |
| Editor rejection | Existing workflow uses `review_status = rejected` and describes it as case closed. | UI lists Rejected in Editor dashboard but Contributor status list uses generic Declined. | Contributor-facing `Declined` may mean Editor rejection or CITY_ADMIN decline of publication. These outcomes must not collapse. |
| CITY_ADMIN decline | Existing publication contract describes publish/unpublish, not the new decline-publication outcome. | UI says Publication Declined and captures reason/notes; `publication_decisions` draft has several generic outcomes. | No canonical lifecycle representation or permitted next action is defined for a publication decline. |
| Published | Existing public eligibility requires `review_status = published`, `is_published = true`, and no active safety hold. | UI says CITY_ADMIN Publish creates a publication event; public reports display with published stories. | Correct in principle, but the core data model and publication decision values do not consistently distinguish the decision record from the existing published state. |
| Appeals/reconsideration | Existing `EDITORIAL_WORKFLOW.md` does not define the new appeal outcomes or routes. | Core spec §19 defines several options and possible CEO review; neither UI spec provides an appeal/clarification workflow. | Eligibility, decision actor, review/status transitions, timing, and relationship to resubmission remain unresolved. |

### Version consistency

The decisions document says each AI review is for a story version and that the transparency report describes the published version only. The core `story_reviews` example includes `review_version`, but does not bind it to a frozen story version; the `publication_decisions` example has no version binding. Neither UI spec explains how the system can establish that the published report summarizes the exact published story and source state. The requirement is clear at a policy level, but not sufficiently expressed across the data and workflow specifications.

## 4. Role Authority Review

| Actor | Intended authority | Readiness finding |
|---|---|---|
| Contributor | Create/edit own stories and sources, submit, receive findings, revise/resubmit, see own publication outcome; no publication controls. | UI principles align. Source-sharing and private-source access boundaries remain incomplete. |
| AI | Provide recommendation/findings only. | Binding role is clear. The core spec's human decision wording and its lifecycle labels still need to distinguish AI recommendation from Editor decision at every point. |
| EDITOR | Make editorial decisions: approve, request revision, reject; cannot publish. | Decisions and UI AC-010 align. The core spec §3 still says authorized editor decides Publish/Decline, and the editor dashboard's “Publication Queue”/“Publication Decision” presentation does not say whether those are read-only. |
| CITY_ADMIN | Make the separate publication decision: publish or decline publication after editorial approval. | Binding authority is clear. The CITY_ADMIN decline consequences, appeal handling, and `review_status` representation are not. |
| CEO | Platform governance, safety/escalation, editorial settings access; not the CITY_ADMIN publisher under existing separation. | Settings access is clear. Core spec §19 leaves permanent-rejection appeal as “CEO Review Only or Not Eligible”; exact review authority and outcomes remain open. |
| PLATFORM_ADMIN | Platform administration and Editorial Settings access; no publication authority is added. | Settings access is clear. Transparency report “Admin” audience and new review-data access do not fully state this role's permitted visibility. |

### Role boundary ambiguity

The “Admin” audience in the authoritative transparency matrix names CITY_ADMIN, CEO, and PLATFORM_ADMIN, but omits EDITOR even though the Editor Review Screen requires AI findings and transparency preview. The UI also places “Publication Queue” and “Publication Decision” on the Editor dashboard/screen without defining whether these are viewing surfaces only. Role actions are mostly defined; read visibility and appeal authority are not fully defined.

## 5. Source Management Review

The decisions settle several important source policies: sources are first-class and reusable; source ownership is associated with `contributor_id`; contributors can upload PDFs and images; panoramas are a media subtype rather than a source type; private sources are allowed but do not count as verified; and a published story's transparency report should preserve its published source snapshot.

Remaining gaps and contradictions:

1. **Entity vs. relationship:** The decisions describe a source as an independent reusable entity and say stories link to sources through a join relationship “for example, `story_sources`.” The core spec §13 instead describes `story_sources` as rows containing `story_id` and source metadata, while §22's `assertion_sources.source_id` references `story_sources(id)` as if it were the source entity. The role of `story_sources` is not consistent.
2. **Shared source edit policy:** The decisions first say editing a shared source updates it everywhere, then explicitly reverse course and recommend restricting edits to source creator/CITY_ADMIN/CEO/PLATFORM_ADMIN. They also leave “immutable after publication or versioned” as alternatives. The later source snapshot rule says a published Story B report must not change when a shared source changes, but does not settle shared-source behavior before/after publication or how the snapshot is defined.
3. **Ownership field semantics:** `story_sources → contributor_id` is binding, but the UI calls the owner “Source Creator.” The package does not state whether `contributor_id` means source creator, current story contributor, or both when one source is linked to stories by multiple contributors.
4. **Source verification lifecycle:** Candidate values are pending, verified, private, unverifiable, and rejected. The decision document phrases the full lifecycle as “I'd lock something like,” rather than establishing transition authority and definitions. Private is a source privacy condition but is also listed alongside verification statuses; the UI presents them as one status set.
5. **Private-source exposure:** The public report must label a private source as Private Source and private sources count in Citations Submitted but not Sources Verified. It does not specify which source metadata is withheld, whether private-source counts are separate public fields, or what information the public label may reveal. The visibility matrix lists Citations Submitted and Sources Verified but not the example's Public Sources/Private Sources breakdown.
6. **Access and reuse:** UI specifies creator/admin edit rights and says Editors may comment, but Contributor UI does not specify who can view/attach a private source owned by another Contributor or whether private sources may be reused across contributors/stories.
7. **Media provenance:** The decisions require Original Source, Transformation Type, Historical Fidelity, and Generated Content Present. `EDITORIAL_UI_SPEC.md` and `CONTRIBUTOR_UI_SPEC.md` show the other provenance fields but omit Transformation Type. The core editorial spec does not incorporate this provenance contract. The source/media subtype values are broadly aligned, but the fields and enum semantics are not fully consolidated.

## 6. Transparency Report Review

### What is resolved

- The report is public only alongside an eligible published story; report visibility does not change the story's visibility.
- Global toggles apply at display time to public fields; per-story exceptions are excluded from v1 in `EDITORIAL_UI_SPEC.md` AC-025.
- Editorial Review and Human Editor Approval are always shown publicly in the decisions matrix.
- Raw AI output, internal notes, contributor readiness metrics, and author scores/ratings/rankings are non-public.
- Competing Interpretations is count/presence-only, displayed only when present and never enumerated.
- The report for a published story describes the published story version, not an earlier submission.
- Media Provenance is separate from the Editorial Transparency Report.

### Remaining visibility and governance gaps

- **Role completeness:** The report matrix's Admin audience omits EDITOR although Editors need the report/findings in review. The UI's meaning of Admin must be aligned with actual Editor review access.
- **Private-source detail:** A public “Private Source” label and a citation count containing private sources are required, but the public field matrix does not define separate public/private counts or identify which source attributes are suppressed. This creates a privacy and transparency-contract ambiguity.
- **Always-public fields vs. report version:** The matrix makes Human Editor Approval status and timestamp public. It does not settle whether the named editor is public; the original editorial spec §18 suggests a `Show Editor Name` setting, but the authoritative matrix and UI toggle list do not include it.
- **UI vs. field matrix:** UI AC-016 says report fields must be approved public fields, which is correct, but it does not enumerate the visibility matrix or field-specific toggles. The list is broadly aligned; exact presentation and role access are not fully specified.
- **Settings coverage:** The decisions define global toggles for citations, source verification, diversity, assertion counts, plagiarism status, and review date. The original core spec includes Show Editor Name and does not present the same complete toggle set. Editorial Settings' schema example also omits transparency toggles and provider/model settings referenced by UI.
- **Transparency and status labels:** “Editorial Review (Pass/Fail)” and “Human Editor Approval” need to remain distinct from AI recommendation, `review_status = approved`, and CITY_ADMIN publication. Current language does not fully map each public label to its source event.
- **Audit semantics:** Toggle changes are stated to be immutably logged, and UI AC-026 requires settings changes to be audit logged. The settings audit requirement is consistent, but publication decisions and review records still need a clear distinction from operational audit events (see Section 2).

## 7. UI Spec Consistency Review

| Area | Agreement | Remaining inconsistency or gap |
|---|---|---|
| Overall workflow | `EDITORIAL_UI_SPEC.md` AC-001 and `CONTRIBUTOR_UI_SPEC.md` CAC-012 refer to the authoritative Contributor → AI → EDITOR → CITY_ADMIN sequence. | Contributor UI's CAC-012 is incomplete: it ends after “authoritative lifecycle:” with no stated sequence or acceptance condition. |
| Canonical fields | Editorial UI AC-002/003 prohibits `editorial_status` and uses `review_status` / `is_published`. | Both UI specs list UI status labels without mapping them to these fields. Core editorial spec remains contradictory. |
| Contributor permissions | Both UIs keep publication actions away from contributors; Contributor UI says lifecycle is not directly mutable. | Publication decline and appeal states, restrictions on source reuse, and private-source access are not fully described. |
| Editor permissions | Editorial UI AC-010 gives only Approve / Request Revision / Reject; Editors cannot publish. | Editor dashboard includes Publication Queue and review screen includes Publication Decision without explicit read-only labeling. Core editorial spec still gives editor Publish/Decline authority. |
| CITY_ADMIN permissions | UI actions are Publish / Decline Publication; decision requires reason and notes. | No lifecycle mapping or post-decline/resubmission/appeal behavior is specified. |
| Revision | Both UIs provide contributor-visible notes and revision/resubmission. | “Revision Required” vs. existing `revision_requested` and the role of “Editorial Ready” remain unmapped. |
| Sources | Editorial UI specifies creator/admin metadata editing, reusable sources, and Editor comments; Contributor UI supports create, attach, view, remove link. | Shared record immutability/versioning and private-source access are unresolved. Contributor UI omits the detailed ownership/edit permissions. |
| Review credits | Both show a monthly balance and consume a credit on submission; Contributor UI blocks submission when none remain. | Business rules for failure, retry, refund, and reset are not finalized. The decisions explicitly defer billing/deposits/refills as monetization, but a hard submission gate still needs a defined v1 operational rule. |
| Transparency | Both show a public report and exclude raw output/internal notes from contributor/public audiences. | The UI does not reproduce the authoritative visibility matrix; Editor access and private-source disclosure are unresolved. |
| Media Provenance | Both UIs display original source, subtype, historical fidelity, and generated-content presence. | Both omit the required Transformation Type field. |
| Settings | Both/editorial UI and decisions make settings global and restrict configuration to CEO/PLATFORM_ADMIN. | The UI adds review monetization settings/additional review policy; data model and decisions do not finalize them. Original spec's Show Editor Name is not reconciled with the transparency matrix. |
| Acceptance criteria | Editorial UI supplies AC-001–028, including authority and safety constraints; Contributor UI has CAC-001–012. | CAC-012 is unfinished, and acceptance criteria do not cover appeal behavior, canonical status mapping, version snapshots, private-source disclosure, or exact media transformation data. |

## 8. Data Model Readiness

| Concept | Coverage | Readiness finding |
|---|---|---|
| `story_reviews` | Core spec lists per-run AI review results and `review_version`; decisions require `admin_users.id`. | **Insufficient for planning.** Core FK references `stories(id)` and its sample has no reviewer actor despite the identity decision; version-to-story snapshot and retry/review ownership semantics are not reconciled. |
| `story_sources` | Core spec lists source metadata; decisions define independent, reusable sources, Contributor ownership, private sources, source snapshots, and media provenance. | **Insufficient for planning.** Entity-vs-join meaning, owner field semantics, mutation/version rule, private-source access, verification transitions, and published snapshot semantics remain unresolved. |
| `publication_decisions` | Core spec lists decisions; UI requires CITY_ADMIN publish/decline and reason/notes; decisions bind actor to `admin_users.id`. | **Insufficient for planning.** Core decision enum includes `resubmission_allowed` and `permanently_rejected`, mixing publication and editorial outcomes; it references `stories(id)` and `profiles(id)`. Decision sequence, appeals, and resubmission eligibility are not reconciled. |
| `review_credits` | Core spec and both UIs show monthly credits; decisions defer billing, deposits, and refill rules from editorial implementation. | **Partially covered.** Basic monthly allocation is indicated, but profile identity in core conflicts with the no-`profiles` rule; submission blocking, failed/retried AI runs, and credit restoration are not settled. Monetization can remain deferred, but the specified v1 submission gate needs a closed operational rule. |
| `editorial_settings` | Core spec lists global access and review thresholds; UI defines global settings and toggles; decisions state platform-wide scope and no city-specific v1 policy. | **Partially covered.** Core sample lacks transparency toggles, AI provider/model fields, audit metadata, and the decision's full settings scope. Existing city-specific minimum-word policy in `EDITORIAL_WORKFLOW.md` conflicts with the global-only v1 decision. |
| `story_assertions` | Included in core proposed tables and future evidence direction. | **Deferred, not a v1 blocker.** The reconciliation addendum explicitly places assertions on the roadmap; UI defers assertion graph/mapping, but any v1 assertion counts still need a defined source of aggregate results if they appear in reports. |
| `assertion_sources` | Included in core model and future directions. | **Deferred, not a v1 blocker.** It remains roadmap functionality. Its current FK also depends on the unresolved meaning of `story_sources`, which must be addressed before any later assertion implementation. |

## 9. Implementation Planning Readiness

### Can Workspace begin implementation planning?

**Not safely for the complete v1 editorial architecture.** The high-level architecture is resolved, and some bounded planning (such as documenting the canonical visibility gate) can be informed by the decisions. However, detailed planning against the current package risks planning incompatible states, source ownership/versioning, public report disclosure, and appeal behavior.

### Blockers and recommended resolution

| Blocker | Specification / section | Reason | Recommended resolution |
|---|---|---|---|
| Superseded lifecycle and actor model remains in the core spec | `EDITORIAL_REVIEW_AND_PUBLICATION.md` §§3, 13, 17, 19, 22 | It still proposes `editorial_status`, states outside the canonical `review_status` workflow, editor Publish/Decline, `stories`, and `profiles`. | Reconcile the core spec to the binding decisions; state canonical status mappings, separate AI recommendation from Editor approval, CITY_ADMIN publication/decline, and use the approved identities/table naming consistently. |
| UI labels have no canonical lifecycle mapping | `EDITORIAL_UI_SPEC.md` §§2, 10–13, 18; `CONTRIBUTOR_UI_SPEC.md` §§2–3, 10–15 | Draft, Editorial Ready, Declined, Revision Required, and Published are shown as statuses/filters but are not mapped to canonical workflow and visibility fields. | Define each display state as a label for an existing canonical state or decision record; distinguish editor rejection from CITY_ADMIN publication decline and AI readiness from Editor approval. |
| Publication decline, rejection, and appeals are not one coherent contract | `EDITORIAL_REVIEW_AND_PUBLICATION.md` §19 and §22; both UI specs §§11–20 | The core outcome enum mixes decision types; role matrix separates them; the Contributor UI has no appeal route and shows a generic Declined status. | Reconcile the decision taxonomy and specify who may appeal, who reviews it, what happens to the existing publication decision, and how resubmission differs from appeal. |
| Source entity, sharing, ownership, and immutability are unresolved | `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md` “Contributor Sources,” “Source Ownership”; core spec §§5, 13, 22; UI source sections | Source modeled both as a reusable entity and as a per-story row; source editing “updates everywhere” conflicts with the later ownership recommendation and published snapshot requirement. | Establish one consistent source/association vocabulary, contributor ownership semantics, allowed edits, and behavior for shared sources after a story is published. Preserve the binding no-change-to-published-report rule. |
| Private-source visibility is underspecified | `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md` “Private Sources,” “Citation Counts”; `EDITORIAL_UI_SPEC.md` §§21–22; `CONTRIBUTOR_UI_SPEC.md` §§6, 15 | Private sources must be labeled publicly and included in citation counts, but what metadata is private and whether public/private counts are exposed is not decided. | Define the public disclosure boundary and authorized access to private source records while preserving the explicit private-source count/verification rules. |
| Story/review/source snapshot binding is incomplete | Decisions “Story Versioning” and “Source Snapshots”; core spec §§13, 22; UI reports §§21–22 | Transparency must describe the published version and remain unchanged when a shared source changes, but no consistent reference/snapshot contract appears across reviews, decisions, and UI. | Specify the version identity represented by each review, publication decision, and published report, and how the stated immutable snapshot expectation is maintained. |
| Editorial Settings scope conflicts with existing city-specific editorial policy | Decisions “Editorial Settings Scope”; `EDITORIAL_WORKFLOW.md` §4.3; core spec §18; Editorial UI §23 | Decisions set platform-wide policy and exclude city-specific policy in v1, while the existing editorial workflow describes a city-configured minimum word threshold. | Align the existing workflow and UI thresholds with the binding platform-wide v1 scope, and identify any city-level rule as outside v1 rather than leaving both requirements active. |
| Report audience and public toggle specifications are incomplete/inconsistent | `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md` “Public Transparency Report”; core spec §§4, 18; `EDITORIAL_UI_SPEC.md` §§22–23 | Admin audience omits EDITOR; core spec/UI differ on Show Editor Name and toggle coverage; source count fields are not aligned. | Publish one field-by-audience/toggle matrix, include the required review role(s), and align all UI/settings labels and public fields to it. |
| Required media provenance contract is incomplete in UI | Decisions “Media Provenance”; both UI specs media provenance sections and Editorial UI AC-021–023 | Decisions require Transformation Type, but neither UI spec lists it. | Align the provenance field list and transformation values across the decision, UI, and public/editorial presentation requirements. |
| Review-credit submission gate lacks v1 operational closure | Decisions “Review Credits”; `CONTRIBUTOR_UI_SPEC.md` §11 and Editorial UI §§9, 23 | Decisions defer monetization mechanics, while UI hard-blocks submission at zero credits and consumes a credit on submit. Failure/retry/refund behavior is unspecified. | Keep monetization deferred as decided, but define the minimum v1 credit behavior needed to make the specified submission gate coherent; do not make payment/deposit rules implicit. |
| Contributor UI acceptance criterion is unfinished | `CONTRIBUTOR_UI_SPEC.md` CAC-012 | It ends with “authoritative lifecycle:” but supplies no acceptance text or sequence. | Complete the criterion so it can be evaluated against the binding lifecycle. |
| Current platform baseline is not verified | Assessment §§4, 11–13; downstream schema/RLS/search specs | Repository documents note differences between target contracts and actual writers/deployed triggers. The package does not establish live schema, trigger, RPC, or RLS state. | Before detailed platform-specific planning, perform a read-only deployed-baseline characterization and reconcile any discrepancy with the documented architecture. |

### Explicit final answers

1. **Are any architectural contradictions still present?** Yes. The core specification and existing workflow documents still contain assumptions superseded by decisions, and source/review/report data semantics are not yet internally consistent.
2. **Are any authority conflicts still present?** The intended AI → EDITOR → CITY_ADMIN authority is resolved. Residual role ambiguities remain around Editor publication-queue visibility, transparency report access, and CEO-only appeal review.
3. **Are any lifecycle conflicts still present?** Yes. Canonical field authority is decided, but status labels, AI processing, editor rejection, publication decline, resubmission, and appeals are not mapped consistently.
4. **Are any visibility conflicts still present?** Yes. The story visibility gate is resolved; transparency visibility for private sources, Editor access, editor-name disclosure, and exact public fields is not.
5. **Are any implementation-blocking ambiguities still present?** Yes. Source reuse/edit/snapshot semantics, the publication/appeal taxonomy, lifecycle display mapping, report audience, version association, and the existing city-specific threshold conflict block coherent detailed planning.
6. **Can implementation planning begin safely?** Not for the full v1 system until the listed blocker specifications are reconciled. A bounded read-only platform baseline review may proceed as prerequisite evidence, but it does not close the product/specification questions.

## 10. Specification Update Roadmap

Priorities are for documentation closure; this review does not modify any of these documents.

### Critical Before Implementation

| Specification | Affected sections | Priority rationale |
|---|---|---|
| `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md` | Contributor Sources, Source Ownership, Source Verification States, Publication Decision Taxonomy, Story Versioning, Source Snapshots, Public Transparency Report | **Critical Before Implementation.** Several statements are tentative (“recommendation,” “something like”) or internally inconsistent; the final source version/edit and visibility contracts must be unambiguous. |
| `EDITORIAL_RECONCILIATION_ADDENDUM.md` | §§1–12, especially §§3, 5–7, 9, 11–12 | **Critical Before Implementation.** It predates the expanded source/report decisions and does not include them, including source sharing/snapshots, source states, global settings scope, and public report field visibility. |
| `EDITORIAL_REVIEW_AND_PUBLICATION.md` | §§3–10, 13–19, 21–22 | **Critical Before Implementation.** It retains the rejected lifecycle/identity model, conflicts on who decides publication, and leaves decline/appeal and version semantics unsettled. |
| `EDITORIAL_UI_SPEC.md` | §§2, 4, 7–10, 11–20, 22–26 | **Critical Before Implementation.** Needs canonical state labels, report audience/fields, private-source rules, role visibility, appeals, source snapshot, and Transformation Type alignment. |
| `CONTRIBUTOR_UI_SPEC.md` | §§2–3, 6–7, 10–16/CAC-012 | **Critical Before Implementation.** Needs state/decision mapping, private-source ownership/access, snapshot/provenance fields, exhausted-credit behavior, appeal visibility, and completion of CAC-012. |
| `EDITORIAL_WORKFLOW.md` | §§3–9, especially §4.3 and revision/resubmission sections | **Critical Before Implementation.** Existing canonical state rules and city-specific word threshold must align with the editorial v1 scope and the decision flow. |
| `DATA_MODEL.md` | §§3.9, 7.5.e, 10, 14 and search/RLS sections | **Critical Before Implementation.** Must align table/identity references, review/decision/source semantics, public fields, audit distinctions, and existing visibility gates. |
| `SUPABASE_RLS_GUIDE.md` | §§3–7 | **Critical Before Implementation.** New source/review/report access cannot be planned until private-source and audience access are settled. |
| `STORY_PAGE_MODEL.md` | §§2–5, 10–11 | **Critical Before Implementation.** Public report access must be specified against the existing story eligibility gate and published-version snapshot. |

### Required During Implementation

| Specification | Affected sections | Priority rationale |
|---|---|---|
| `CITY_ADMIN_WORKFLOW.md` | §§4, 8, 11, audit sections | **Required During Implementation.** Align Publication Queue and effects with the final decision/decline model. |
| `CEO_WORKFLOW.md` | §§5, 10.5, audit and role sections | **Required During Implementation.** Clarify settings, visibility of review data, and any CEO appeal role without changing publication authority. |
| `PUBLICATION_AND_PAYOUT.md` | §§2–3, 9, 11–12 | **Required During Implementation.** Preserve CITY_ADMIN publication as the atomic financial event and clarify decline effects. |
| `RATE_CARD.md` | §§2–3, 6–7 | **Required During Implementation.** Confirm editorial review/credit behavior does not alter compensation/rates. |
| `ARCHITECTURE.md` | Admin identity and trusted-operation sections | **Required During Implementation.** Align actor attribution and privileged review/public report access with `admin_users.id` and Contributor ownership rules. |
| `SEARCH_MODEL.md`, `SEARCH_INDEXING_GUIDE.md`, `SEARCH_ROUTING_GUIDE.md` | Story eligibility, indexing, stale route, and public field sections | **Required During Implementation.** Keep all public search behavior on the canonical story visibility/safety gate. |
| `HOTSPOT_MODEL.md`, `HOTSPOT_WORKFLOW.md` | Story target eligibility sections | **Required During Implementation.** Preserve story publication and safety requirements for public targets. |
| `PROTECTION_LIVE_ROLE_MATRIX.md`, `STORY PROTECTION VALIDATION MATRIX.md` | Story mutation and role-coverage sections | **Required During Implementation.** Characterize permissions and lifecycle protection for the resolved roles and states. |

### Can Be Updated Later

| Specification | Affected sections | Priority rationale |
|---|---|---|
| `SEARCH_RESULT_CARD_SPEC.md`, `FRONTEND_SEARCH_INTEGRATION_SPEC.md` | Story result fields and report/evidence surfaces, only if surfaced in search | **Can Be Updated Later.** The current reconciliation does not require adding editorial details or report fields to search results. |
| `AI_INGESTION.md` | AI responsibility/domain boundaries | **Can Be Updated Later.** Clarify separation from AI editorial review if provider or workflow overlap is introduced; it is not a v1 editorial decision contract. |
| `CONTRIBUTING.md` | No civic editorial workflow section currently defined | **Can Be Updated Later.** It is an engineering contribution guide, not the source of Contributor story policy. |
| `EDITORIAL_REVIEW_AND_PUBLICATION.md` §§11–12 and §20 roadmap | AI-assisted seed content, evidence navigation, analytics | **Can Be Updated Later.** Deferred features do not block v1 review, subject to the explicit roadmap boundary. |

## 11. Implementation Phase Recommendation

These are planning phases only, not implementation tasks:

1. **Phase 1 — Close specification decisions:** Reconcile the critical documents in Section 10, preserving the binding architecture while defining display-state mapping, decline/appeal behavior, sources, snapshots, report audiences, and v1 credit gating.
2. **Phase 2 — Establish the platform baseline:** Compare current deployed story schema, identity references, triggers, RPCs, RLS, and public eligibility behavior to the checked-in contracts.
3. **Phase 3 — Data and access planning:** Once business rules are complete, plan the conceptual record relationships, ownership, version association, visibility, and audit boundaries without assuming unapproved schema details.
4. **Phase 4 — Workflow and service planning:** Plan the Contributor → AI → EDITOR → CITY_ADMIN paths, including failure, retry, resubmission, decline, safety, and financial boundaries.
5. **Phase 5 — Interface and acceptance planning:** Align Contributor, Editor, CITY_ADMIN, CEO, and PLATFORM_ADMIN screens and testable acceptance criteria to the closed workflow and visibility matrix.
6. **Phase 6 — Cross-system validation planning:** Specify how public Story Pages, search, hotspots, collections, APIs, audit, and financial publication effects will be validated against one eligibility and authority contract.
7. **Phase 7 — Migration and rollout planning:** Only after the preceding contracts and baseline are approved, plan data compatibility, staged rollout, and rollback considerations.

## Final Determination

**SPECIFICATION CONFLICTS REMAIN**

The authoritative decisions have resolved the central architectural questions and should not be reopened: `review_status` and `is_published` remain canonical; AI recommends, EDITOR decides editorially, CITY_ADMIN decides publication; safety remains independent; identities follow the specified `admin_users.id`/`contributor_id` rules; and publication remains financially significant.

However, the current authoritative design package is not yet a fully reconciled implementation-planning contract. The core editorial spec still contains superseded fields, identities, and role wording; the UI status vocabulary is not mapped to the canonical lifecycle; publication decline and appeals are not consistently represented; source entity/reuse/edit/version rules and private-source disclosure are incomplete; transparency report access and toggles conflict across documents; media provenance omits a required field in both UI specs; global settings conflict with an existing city-specific threshold; and the Contributor acceptance criteria are unfinished. These issues must be reconciled in the specifications before detailed implementation planning can proceed safely.
