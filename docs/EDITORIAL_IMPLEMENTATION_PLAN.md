# Editorial Implementation Plan

**Status:** Planning only; implementation is not authorized by this document.
**Authority:** `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md` and the certified reconciliation package.
**Scope:** Future phased implementation of the v1 editorial architecture.

## 1. Executive Summary

The editorial work is a high-complexity, cross-system change spanning story lifecycle handling, reusable sources, review orchestration, role-scoped decisions, publication economics, transparency, media provenance, search, RLS, audit, and three user-facing workflows. It is not a standalone CRUD feature.

The highest-risk areas are:

1. Preserving the joint public eligibility contract: `review_status = published`, `is_published = true`, and no active `safety_hold`.
2. Preserving CITY_ADMIN-only publication and its production-unit, gross-cost budget debit, and payout effects, without story-level sponsor credits.
3. Safely introducing source ownership, private-source handling, and immutable published source snapshots.
4. Maintaining consistent authorization and identity attribution (`admin_users.id` for administrative review/publication actors; `contributor_id` for source ownership).
5. Ensuring new search/report/UI paths do not expose unpublished content, private sources, internal review records, raw AI output, or safety-held stories.
6. Confirming deployed trigger, RLS, and legacy direct-write behavior before depending on repository documentation.

**Recommended order:** characterize the deployed contracts; establish additive data and access foundations; implement global settings and sources; implement contributor review and EDITOR decisions; integrate CITY_ADMIN publication; expose reports and provenance; then validate every visibility and financial consumer before broad release.

Implementation complexity is **High**. Use small release gates, preserve existing fields and history, and require phase acceptance before dependent work begins.

## 2. Dependency Analysis

### 2.1 Dependency chains

```text
Current-system characterization
    ↓
Editorial data / identity / access foundation
    ├── Global Editorial Settings
    └── Reusable Sources ── Media Provenance capture
             ↓
       AI review orchestration
             ↓
       Contributor review experience
             ↓
       EDITOR decision workflow
             ↓
       CITY_ADMIN publication workflow
             ├── existing finance and safety gates
             └── publication decision history
                     ↓
             Transparency Report
                     ↓
        Story Page / public visibility integration
                     ↓
 Search / Hotspots / Collections / Public APIs
                     ↓
          Validation and certification
```

### 2.2 Dependency matrix

| Area | Depends on | Enables / consumed by |
|---|---|---|
| Current-system characterization | Certified specs and repository/deployment access | Every phase; identifies deployed schema, policies, triggers, writers, and migration state. |
| Data and identity foundation | Current-system characterization; binding identity and lifecycle decisions | Sources, reviews, publication decisions, settings, audit, and authorization. |
| Global Editorial Settings | Data/access foundation; CEO and PLATFORM_ADMIN scope | Contributor readiness, AI review policy, public report toggles, and settings UI. |
| Sources | Data/access foundation; Contributor identity and ownership rules | AI review, EDITOR review, report counts, private-source disclosure, source snapshots, and media provenance. |
| Media Provenance capture | Source foundation and media upload/attachment contracts | Contributor source/media UI, Editor review, public Story Page presentation. |
| AI reviews | Sources; settings; version/submission context; authorized orchestration | Contributor findings and Editor review queue. Does not transition story lifecycle. |
| Contributor UI | Sources, settings/readiness rules, review results, publication outcome visibility | Contributor submission, revision, resubmission, and appeal flows. |
| EDITOR UI/workflow | AI findings, sources/provenance, existing `review_status` contract, audit model | Editorial approval, revision request, rejection, and City Admin handoff. |
| CITY_ADMIN UI/workflow | EDITOR approval, existing publication gates, safety checks, finance/audit contracts | Published or Publication Declined outcome. |
| Transparency Report | Review/source history, published source snapshot, global toggles, report audience rules, publication gate | Contributor/Admin report views and eligible public Story Pages. |
| Search and public consumers | Final publication/visibility contract, Story Page behavior, deployed trigger/index state | Public search, hotspots, collections, APIs, and route validation. |

### 2.3 Entity order and boundaries

Planning for `story_sources` must distinguish the reusable source entity from the story-to-source association; the exact physical representation is a data-model planning decision, not a reason to make a source story-owned. `story_reviews` depends on source references and review/submission version semantics. `publication_decisions` depends on the existing editorial approval and CITY_ADMIN publication contract. `editorial_settings` is platform-wide. `review_credits` and monetization are separable from the core editorial path: the binding decisions leave billing, deposits, and refill rules unresolved and non-blocking for editorial review.

`story_assertions` and `assertion_sources` remain deferred roadmap concepts. They are not dependencies for v1 source review or report counts.

## 3. Phased Implementation Plan

The following ten implementation phases are recommended. Phase 0 is a non-implementation preflight gate. Each phase should be separately authorized and accepted before dependent phases proceed.

| Phase | Name | Primary exit condition |
|---|---|---|
| 0 | Deployment and compatibility preflight | Existing story, finance, trigger, RLS, audit, and search behavior is characterized and documented. |
| 1 | Editorial data and access foundation | Additive data planning, identity, lifecycle, authorization, and audit contracts are approved without a parallel lifecycle. |
| 2 | Global Editorial Settings | Platform-wide settings have approved rules, ownership, visibility, and audit acceptance. |
| 3 | Contributor Sources | Reusable source ownership, verification, private-source handling, snapshots, and provenance capture are validated. |
| 4 | Contributor Review Workflow | Submission, AI recommendation, findings, revision/resubmission, and Contributor-visible results work without AI controlling lifecycle. |
| 5 | EDITOR Workflow | Review queue and editorial decisions use existing `review_status` and preserve the separation from publication. |
| 6 | CITY_ADMIN Publication | Publication and Publication Declined preserve safety, finance, visibility, and audit contracts. |
| 7 | Editorial Transparency Reports | Audience-specific report views respect published-only public visibility, snapshots, toggles, and privacy. |
| 8 | Media Provenance Presentation | Provenance is complete and consistent across source/media authoring, review, and eligible public surfaces. |
| 9 | Cross-System Integration | Search, Story Pages, hotspots, collections, APIs, RLS, audit, finance, and trigger contracts agree on the approved eligibility and authority rules. |
| 10 | Validation and Certification | End-to-end evidence passes the validation matrix and all phase owners accept the release gate. |

## 4. Phase Details

### Phase 0 — Deployment and Compatibility Preflight

**Purpose:** Establish actual platform behavior before future implementation depends on incomplete or conflicting repository evidence.

**Requirements:** Confirm deployed schema and generated-type differences, including `published_by`; deployed RLS and role mappings; existing direct story writers; publication and moderation paths; financial side effects; search-index trigger state; Story Page settings trigger state; and panorama publication requirements. Preserve baseline observations and current regression behavior.

**Dependencies:** None; this is the prerequisite to Phase 1.

**Affected specifications:** `DATA_MODEL.md`, `EDITORIAL_WORKFLOW.md`, `PUBLICATION_AND_PAYOUT.md`, `CITY_ADMIN_WORKFLOW.md`, `CEO_WORKFLOW.md`, `SEARCH_INDEXING_GUIDE.md`, `STORY_PAGE_MODEL.md`, `SUPABASE_RLS_GUIDE.md`.

**Affected UI surfaces:** Existing Contributor story editor/publication controls, Editor workflow, CITY_ADMIN publication queue, CEO moderation/safety controls, public Story Page and search.

**Affected backend areas:** Deployed story schema/types, direct writers, publication processing, audit logs, RLS, panorama guard, search synchronization, Story Page settings.

**Acceptance criteria:** Every deployed-versus-documented discrepancy relevant to the editorial path is recorded; existing public eligibility and financial outcomes have baseline tests or reproducible acceptance evidence; uncertain triggers and policies are not treated as deployed until verified.

**Risks:** An undocumented production writer or policy could invalidate assumptions. The search repair migration is documented as draft and must not be presumed deployed.

**Rollback considerations:** No behavior changes occur in this phase. Any inability to inspect a critical deployed contract blocks dependent implementation rather than being handled by assumption.

### Phase 1 — Editorial Data and Access Foundation

**Purpose:** Establish the approved conceptual data boundaries and compatibility rules before feature-specific persistence is introduced.

**Requirements:** Map each editorial record to the correct owner and identity; retain `review_status` and `is_published`; define the relationship between reusable sources and story associations; separate AI/editorial review history from CITY_ADMIN publication decisions and operational audit history; classify public, Contributor, Editor, and Admin access. Do not define `editorial_status`, use `profiles` as a new editorial identity, or make assertion graph entities a v1 prerequisite.

**Dependencies:** Phase 0.

**Affected specifications:** `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md`, `EDITORIAL_RECONCILIATION_ADDENDUM.md`, `DATA_MODEL.md`, `SUPABASE_RLS_GUIDE.md`, `EDITORIAL_WORKFLOW.md`.

**Affected UI surfaces:** No feature UI is required; access needs are captured for later Contributor, Editor, CITY_ADMIN, and Settings screens.

**Affected backend areas:** Additive data model planning, identity resolution, authorization boundaries, audit record ownership, migration compatibility review.

**Acceptance criteria:** A reviewed entity/relationship inventory and role-access matrix cover sources, reviews, publication decisions, credits, settings, snapshots, and report data; old story fields and writers remain mapped; no migration drops or repurposes existing fields.

**Risks:** Ambiguous identity or source/association modeling can create irreversible ownership errors. Existing fields such as `review_status`, `revision_notes`, `published_at`, `published_by`, `safety_hold`, and `flag_reason` have legacy consumers.

**Rollback considerations:** Prefer additive and reversible data evolution. No destructive changes to existing story fields or history are eligible in this phase.

### Phase 2 — Global Editorial Settings

**Purpose:** Provide a single platform-wide policy source for editorial thresholds and report-display toggles.

**Requirements:** Confirm CEO/PLATFORM_ADMIN ownership, global-only scope, setting defaults, audit expectations, and the difference between public display toggles and always-private items. Do not add city-specific editorial thresholds. Review-credit billing, deposits, and refill policies remain out of scope until separately decided.

**Dependencies:** Phase 1.

**Affected specifications:** Editorial Settings in `EDITORIAL_REVIEW_AND_PUBLICATION.md`; `EDITORIAL_UI_SPEC.md`; `DATA_MODEL.md`; `SUPABASE_RLS_GUIDE.md`; existing `CEO_WORKFLOW.md` global-setting boundaries.

**Affected UI surfaces:** Editorial Settings for CEO/PLATFORM_ADMIN; global transparency controls.

**Affected backend areas:** Global settings persistence, role authorization, audit visibility, settings consumption by readiness/report behavior.

**Acceptance criteria:** Settings are global, authorized only to the approved roles, auditable, and applied consistently; no city-level override exists; public toggles cannot reveal internal notes, raw AI output, readiness-only metrics, author rankings, or private source details.

**Risks:** Inconsistent setting reads can yield city-specific behavior or divergent report output. Over-broad admin authorization can grant CITY_ADMIN or EDITOR settings powers not approved by the architecture.

**Rollback considerations:** A settings feature can be disabled or reverted to its approved default behavior without changing `review_status`, `is_published`, or stored review/report history.

### Phase 3 — Contributor Sources and Provenance Capture

**Purpose:** Establish the reusable source library and capture source/media provenance before AI and editorial review depend on it.

**Requirements:** Support independent reusable sources and story links; preserve source creator ownership through `contributor_id`; enforce the approved edit boundary; support `pending`, `verified`, `private`, `unverifiable`, and `rejected`; distinguish private from verified; capture required Transformation Type for applicable media; define source snapshots at publication and ensure later source edits do not change published reports.

**Dependencies:** Phases 1 and 2; existing media-asset/upload contract must be confirmed.

**Affected specifications:** `EDITORIAL_REVIEW_AND_PUBLICATION.md`, `EDITORIAL_UI_SPEC.md`, `CONTRIBUTOR_UI_SPEC.md`, `EDITORIAL_WORKFLOW.md`, `DATA_MODEL.md`, `SUPABASE_RLS_GUIDE.md`, `STORY_PAGE_MODEL.md`.

**Affected UI surfaces:** Contributor Sources tab/library, source attach/view/edit, source verification indicator, image/panorama provenance fields.

**Affected backend areas:** Source ownership, source-story associations, verification authorization, media metadata, source snapshot capture, Contributor/admin access.

**Acceptance criteria:** A source can exist without a story and be reused; removing a story association does not delete the source; only the owner and approved administrators can edit source metadata; Editors may review/comment but not edit; private sources are not public, count toward Citations Submitted but not Sources Verified; source snapshots remain stable after publication.

**Risks:** Shared-source edits may alter historical public disclosures if snapshot semantics are incomplete. Private-source detail leakage or incorrect ownership can expose protected contributor information.

**Rollback considerations:** Disable source editing/attachment entry points without deleting source records or published snapshots. Preserve existing source links and media; do not revert a published snapshot to a mutable source record.

### Phase 4 — Contributor Review Workflow

**Purpose:** Deliver a complete Contributor submission and feedback loop while keeping AI advisory and lifecycle transitions human-governed.

**Requirements:** Submission begins the existing review workflow; AI findings and recommendations attach to the relevant submission/version; AI must not set `review_status`, approve/reject, publish, clear safety holds, or make content public. Support review completion, Contributor-visible findings, revision notes, resubmission, and permitted appeal visibility. Contributor sees only their own report/results and never raw AI output or internal editorial notes.

**Dependencies:** Phases 1–3; minimum global settings from Phase 2.

**Affected specifications:** `EDITORIAL_REVIEW_AND_PUBLICATION.md`, `CONTRIBUTOR_UI_SPEC.md`, `EDITORIAL_UI_SPEC.md`, `EDITORIAL_WORKFLOW.md`, `DATA_MODEL.md`, `SUPABASE_RLS_GUIDE.md`.

**Affected UI surfaces:** Contributor dashboard, story list, Review tab, submission confirmation, review results, revision/resubmit, own-story outcomes and appeals.

**Affected backend areas:** Submission orchestration, AI review orchestration, review version/history, quota/credit boundary if authorized, Contributor data access, notifications.

**Acceptance criteria:** AI completion alone leaves lifecycle and public visibility unchanged; Contributor can submit, see authorized findings, revise/resubmit on Revision Required, and see an appeal action only for Rejected or Publication Declined; Contributors cannot directly set workflow or publication state.

**Risks:** Retried or failed AI requests can consume credits twice or create misleading success states. Review results could be attached to a different story revision. Credit billing/refill rules are unresolved and must not be invented.

**Rollback considerations:** Disable AI execution or the new review view independently while preserving submitted stories and existing Editor workflow. Do not silently convert failed AI runs into approval or a successful review.

### Phase 5 — EDITOR Workflow

**Purpose:** Integrate AI findings and source evidence into the existing Editor queue and decision workflow.

**Requirements:** Use existing `review_status` transitions for `in_review`, `revision_requested`, `approved`, and `rejected`; preserve mandatory revision notes and existing review-field semantics; store review history separately from operational logs; allow EDITOR review of sources/provenance/AI findings but not source metadata editing, publication, or the audience-specific Transparency Report.

**Dependencies:** Phases 1–4.

**Affected specifications:** `EDITORIAL_WORKFLOW.md`, `EDITORIAL_UI_SPEC.md`, `EDITORIAL_REVIEW_AND_PUBLICATION.md`, `DATA_MODEL.md`, `SUPABASE_RLS_GUIDE.md`.

**Affected UI surfaces:** Editor dashboard, review queue, single-story review screen, findings panel, revision and decision panel.

**Affected backend areas:** Editor assignment/claiming, review decisions, existing story-field writers, editorial history, audit integration, queue filtering.

**Acceptance criteria:** Only EDITOR may record editorial approve/revision/reject outcomes; the UI and backend use the existing lifecycle; approval queues the story for CITY_ADMIN; revision notes are Contributor-visible; Editor actions never set `is_published = true`; all transitions meet the existing audit contract.

**Risks:** Legacy direct writes may bypass the guarded workflow; parallel status representations can drift; publication controls or transparency audience data may leak into the Editor view.

**Rollback considerations:** The Editor interface can be gated or disabled while preserving existing review fields and audit history. Do not roll back by resetting approved/rejected/revision states without an audited, authorized recovery path.

### Phase 6 — CITY_ADMIN Publication Workflow

**Purpose:** Integrate editorial approval with the existing final publication transaction and distinguish Publication Declined from editorial Rejected.

**Requirements:** CITY_ADMIN is the publication authority. Published requires the existing approval, city, budget, safety, and applicable panorama checks. Preserve the target atomic publication effects: `review_status`, `is_published`, `published_at`, `published_by`, production unit, tier/rate-card effects, gross-cost budget debit, two payout items, and audit behavior. Publication performs no sponsor matching. Publication Declined is separate from editorial `review_status`, leaves the story unpublished, requires reason/notes, and allows appeal.

**Dependencies:** Phases 1, 5; Phase 0 confirmation of deployed publication, finance, panorama, and safety behavior.

**Affected specifications:** `PUBLICATION_AND_PAYOUT.md`, `CITY_ADMIN_WORKFLOW.md`, `EDITORIAL_WORKFLOW.md`, `EDITORIAL_UI_SPEC.md`, `DATA_MODEL.md`, `CEO_WORKFLOW.md`.

**Affected UI surfaces:** CITY_ADMIN publication queue, publication decision panel, effects summary, publication history, decline/appeal context.

**Affected backend areas:** Existing publication boundary, budget and sponsor calculation, production/payout records, publication decision history, city scoping, safety/panorama guards.

**Acceptance criteria:** An approved story remains non-public until CITY_ADMIN publishes; publication cannot proceed with an active safety hold or failed existing precondition; financial effects occur once and only at publication; Publication Declined does not set `review_status = rejected`, `review_status = published`, or `is_published = true`; CEO retains governance/safety authority but cannot publish.

**Risks:** Duplicate publication can duplicate costs or payouts; bypassed triggers can publish unsafe or panorama-ineligible stories; changing an existing transaction boundary can corrupt budget/sponsor/payout records.

**Rollback considerations:** Never reverse a financial publication by simply toggling a flag. Any rollback after publication must use existing audited unpublication/financial correction procedures. Publication Declined UI may be disabled without modifying the editorial decision.

### Phase 7 — Editorial Transparency Reports

**Purpose:** Provide audience-specific process and review information without changing story visibility or exposing protected data.

**Requirements:** Public report is available only for stories satisfying the complete public gate and uses the published story/source snapshot. Apply global toggles at display time. Editorial Review and Human Editor Approval remain public for eligible published reports. Contributors see their own full report; CITY_ADMIN, CEO, and PLATFORM_ADMIN see the full report; EDITORs see review findings but not the audience-specific report. Private sources show only `Private Source` publicly; competing interpretations are omitted when absent and otherwise shown as a count only.

**Dependencies:** Phases 1–6, source snapshots from Phase 3, global settings from Phase 2.

**Affected specifications:** `EDITORIAL_REVIEW_AND_PUBLICATION.md`, `EDITORIAL_UI_SPEC.md`, `CONTRIBUTOR_UI_SPEC.md`, `STORY_PAGE_MODEL.md`, `DATA_MODEL.md`, `SUPABASE_RLS_GUIDE.md`.

**Affected UI surfaces:** Contributor own-story review results, CITY_ADMIN publication review, public Story Page report, global report display controls.

**Affected backend areas:** Report assembly, source snapshot reads, audience authorization, global display setting reads, public loader/API and RLS.

**Acceptance criteria:** No public report or report detail exists for draft, submitted, approved-but-unpublished, rejected, Publication Declined, or safety-held stories; toggles affect only public presentation, not stored results or eligibility; private/internal data never enters public payloads; report snapshot is stable across source edits.

**Risks:** A report endpoint may bypass the Story Page gate or reveal contributor-only fields. Toggle changes may accidentally mutate stored evidence or hide the fact that review occurred.

**Rollback considerations:** Disable public report rendering independently while retaining authorized internal history. Do not delete report/review/snapshot history when hiding the public surface.

### Phase 8 — Media Provenance Presentation

**Purpose:** Present provenance consistently for original, enhanced, reconstructed, expanded, colorized, and panorama-converted media.

**Requirements:** Use the approved fields: Original Source, Media Subtype, required Transformation Type, Historical Fidelity, and Generated Content Present. Keep Media Provenance separate from the Editorial Transparency Report. Preserve attribution and private-source protections across Contributor entry, Editor review, and published Story Pages.

**Dependencies:** Phase 3 capture and ownership rules; Phase 7 public/report visibility gate; existing panorama and media-asset contracts.

**Affected specifications:** `EDITORIAL_REVIEW_AND_PUBLICATION.md`, `EDITORIAL_UI_SPEC.md`, `CONTRIBUTOR_UI_SPEC.md`, `STORY_PAGE_MODEL.md`, `PANORAMA_MODEL.md`, relevant media specifications.

**Affected UI surfaces:** Contributor source/media forms, Editor review panel, Story Page media presentation, panorama conversion/reconstruction disclosures.

**Affected backend areas:** Media metadata validation, original-source association, transformation/fidelity disclosure, public-safe serialization.

**Acceptance criteria:** Transformation Type is required when the provenance contract applies; generated/reconstructed content is disclosed; original attribution is retained; the public view does not reveal private source details; Media Provenance is visually and semantically distinct from the report.

**Risks:** Legacy media may lack provenance; treating a panorama as a source type can fragment source taxonomy; provenance fields may be omitted on generated derivatives.

**Rollback considerations:** Hide incomplete public provenance presentation or block new affected media submission pending correction. Preserve original media and metadata; do not erase provenance history.

### Phase 9 — Cross-System Integration

**Purpose:** Ensure every public and administrative consumer agrees on eligibility and authority after the workflow is integrated.

**Requirements:** Validate Story Pages, search index and routes, hotspots, related-story collections, public APIs, RLS, panorama requirements, moderation, safety holds, publication triggers, page-settings behavior, and financial invariants against the same source-story gate. Resolve deployed trigger and policy discrepancies identified in Phase 0.

**Dependencies:** Phases 1–8.

**Affected specifications:** `DATA_MODEL.md`, `SEARCH_MODEL.md`, `SEARCH_INDEXING_GUIDE.md`, `SEARCH_ROUTING_GUIDE.md`, `HOTSPOT_MODEL.md`, `HOTSPOT_WORKFLOW.md`, `STORY_PAGE_MODEL.md`, `SUPABASE_RLS_GUIDE.md`, `PUBLICATION_AND_PAYOUT.md`.

**Affected UI surfaces:** Public Story Page, search results, hotspot navigation, related-story surfaces, public APIs, admin search/queue views.

**Affected backend areas:** Search synchronization and reconciliation, public loaders, route resolution, RLS, trigger compatibility, collection queries, publication/visibility updates.

**Acceptance criteria:** A story is publicly accessible only when `review_status = published`, `is_published = true`, and `safety_hold = false`; no AI/review/report/appeal state bypasses the gate; search, hotspots, collections, and APIs agree; ineligible transitions remove or suppress public results; trigger failures and stale index states are surfaced and recoverable.

**Risks:** Trigger ordering or migration state can cause stale results or abort source writes. Search index `is_published` alone is not sufficient as the eligibility authority.

**Rollback considerations:** Disable affected public entry points or reindex through the approved existing operational procedure. Do not weaken the gate to restore availability. Preserve existing index history and story publication fields.

### Phase 10 — Validation and Certification

**Purpose:** Certify the end-to-end behavior and authorize any later rollout independently from implementation.

**Requirements:** Run the validation matrix in Section 11; review authorization, privacy, audit, financial, and search evidence; confirm no v1 `editorial_status`; and collect phase-owner acceptance. Treat non-blocking roadmap items and unresolved monetization as explicitly out of scope.

**Dependencies:** Phases 0–9.

**Affected specifications:** All nine documents in the certified package plus finance, search, safety, hotspot, and media specifications identified above.

**Affected UI surfaces:** Contributor, Editor, CITY_ADMIN, CEO/PLATFORM_ADMIN settings, Story Page, search, hotspot and collection entry points.

**Affected backend areas:** All affected areas from prior phases, with focus on logs, RLS, trigger consistency, and rollback readiness.

**Acceptance criteria:** Every test category passes; no severity-1 or severity-2 risk remains without approved mitigation; publication and payout invariants hold; roles and audiences match the binding decisions; an implementation owner signs the evidence package.

**Risks:** A locally passing UI can mask RLS, trigger, or production deployment discrepancies.

**Rollback considerations:** Certification does not itself authorize a production rollout. Use a separately approved release/rollout decision with a tested backout path.

## 5. Database Planning

This section orders planning and compatibility review only; it defines no schema or migration.

| Concept | Planning order | Migration sensitivity / compatibility |
|---|---|---|
| `editorial_settings` | Early foundation; required before settings-dependent review thresholds and report toggles are consumed. | Global-only; CEO/PLATFORM_ADMIN access and audit behavior must be explicit. No city-scoped editorial thresholds. |
| `story_sources` | Before AI review and Contributor source workflows. | Treat the source as an independent reusable entity and story usage as a separate relationship. Preserve `contributor_id` ownership, source reuse, verification states, private handling, and published snapshots. |
| `story_reviews` | After source and identity boundaries are established; before Contributor/Editor review UI. | AI review history and human review history must retain actor/version semantics; human reviewer attribution uses `admin_users.id`. Do not replace existing story fields or `review_status`. |
| `publication_decisions` | After editorial approval semantics; before CITY_ADMIN decision UI and report publication context. | CITY_ADMIN actor uses `admin_users.id`; Published/Publication Declined are publication outcomes, not editorial lifecycle values. Existing publication side effects remain authoritative. |
| `review_credits` | Optional and separately gated; policy decision required before enforcing balances. | Billing, deposits, refills, refunds, and exact quota are unresolved. Do not entangle credit accounting with production units, city budgets, sponsor credits, or payouts. |
| `story_assertions`, `assertion_sources` | Deferred; not in v1 dependency chain. | No v1 schema work or implementation dependency. Aggregate report counts do not authorize an assertion graph. |

Before any migration is proposed in a later authorized workstream:

- Confirm deployed schema and foreign-key identity mappings, including the documented `published_by` discrepancy.
- Preserve existing `review_status`, `is_published`, revision, publication, safety, and moderation data.
- Confirm every old reader/writer and trigger that consumes publication or review fields.
- Plan additive, reversible rollout and backfill behavior with explicit ownership and audit semantics.
- Do not add `editorial_status`, reference `profiles` for editorial actors, or remove/rename legacy fields as part of the v1 foundation.

## 6. Backend Workflow Planning

### 6.1 Canonical workflow

```text
Contributor submits
    → AI returns advisory findings/recommendation
    → EDITOR records Approved / Revision Required / Rejected
    → CITY_ADMIN records Published / Publication Declined
    → public visibility only after eligible Published state
```

`review_status` is canonical for editorial workflow; `is_published` is canonical for public visibility. AI never changes either field. Revision Required follows revise-and-resubmit and has no appeal. Rejected and Publication Declined are distinct and appealable. Appeals do not change state or visibility by themselves.

### 6.2 Workflow service and queue requirements

- Submission and AI orchestration must be idempotent and attributable to the submitted story version.
- AI failure, timeout, retry, and duplicate submission must be distinguishable from a completed review; failure cannot look like success or approval.
- Editor queue claims and decisions must respect existing `review_status` and city/story authorization.
- CITY_ADMIN publication must remain inside the existing guarded publication boundary and preserve its atomic financial and audit side effects.
- CITY_ADMIN Publication Declined must preserve the approved editorial state, keep `is_published` false, and record reason/notes in publication-decision history.
- Active safety holds and any existing legal, budget, or panorama preconditions block publication; editorial approval does not clear or bypass them.
- Audit events follow the existing canonical audit contract. Review/decision history is not a substitute for `admin_action_logs`; no new action taxonomy is assumed by this plan.

## 7. Frontend Workflow Planning

### 7.1 Implementation order

1. Shared source list/form, ownership/read-only states, verification indicator, and media provenance capture.
2. Contributor readiness and submission/results views, including revision/resubmit and story-level outcomes.
3. Editor review queue and decision workspace using shared source, findings, and provenance components.
4. CITY_ADMIN publication queue and decision panel, with financial effects summary and separate decline state.
5. Transparency report components for authorized Contributor/Admin audiences and public eligible Story Pages.
6. Global Editorial Settings controls for CEO/PLATFORM_ADMIN, integrated with settings/audit contracts.
7. Final role/visibility pass across all surfaces.

### 7.2 Reusable UI elements to plan

- Sources Table/Library and source ownership/verification indicators.
- Review Findings Panel shared between Contributor results and Editor review, with role-specific fields.
- Media Provenance Card with required Transformation Type and Generated Content Present.
- Decision Panels separated by authority: editorial decision vs publication decision.
- Transparency Report with audience-specific serialization and global public display toggles.
- Revision Notes/Resubmission panel and appeal visibility state.
- Publication Effects Summary that describes publication-time finance without implying that review or approval triggers those effects.

The component names are planning concepts, not a prescribed component architecture.

## 8. Audit and Governance Planning

| Checkpoint | Planning requirement |
|---|---|
| AI review completion | Attribute the run to its story/submission context; keep AI output advisory and distinguish failed/retried runs. |
| EDITOR claim and decision | Preserve existing operational audit contract and separately retain review findings/decision context. |
| Revision request/resubmission | Capture contributor-visible notes and distinguish each cycle/version; do not permit appeal on Revision Required. |
| Rejection and appeal | Preserve the original editorial decision; record reconsideration through authorized governance without changing state merely because an appeal is submitted. |
| CITY_ADMIN Published | Keep publication history, `published_by`/`published_at`, existing operational audit, and all financial records consistent. |
| CITY_ADMIN Publication Declined | Record the publication outcome and mandatory reason/notes separately from editorial `review_status`; preserve audit history. |
| Settings change | Restrict to CEO/PLATFORM_ADMIN; retain old/new setting context and actor/time under the existing audit model. |
| Safety action | Remain in the independent safety domain; no editorial decision may clear or bypass an active hold. |

Planning must verify that each audit checkpoint maps to the currently approved action taxonomy. If an event has no approved operational audit mapping, resolve that through the separately authorized documentation/governance process before implementation; do not silently invent an action name or replace decision history with a log entry.

## 9. Search and Public Visibility Planning

The authoritative story gate must be validated identically across:

- Public Story Page and related-story cards.
- Search index eligibility, index updates, and result routing.
- Hotspot story targets and panorama/story navigation.
- Collections and civic relationship surfaces.
- Public APIs, loaders, and anon/RLS access.
- Transparency report and source/media provenance serialization.

Validation must cover all transitions into and out of public eligibility, including publication, safety hold placement/lifting, unpublication, administrative hide/freeze, and publication decline. A report, AI result, editorial approval, source link, or appeal request must not independently expose content.

Phase 0 must determine which search trigger/migration and Story Page settings behavior are actually deployed. Search trigger failures may affect the originating story transaction; validation must include both stale-index detection and expected write failure behavior. Index rows are a read model, not the authority for story publication.

## 10. Media Provenance Planning

### Provenance requirements

- Capture Original Source, Media Subtype, required Transformation Type, Historical Fidelity, and Generated Content Present.
- Preserve original attribution when media is enhanced, colorized, expanded, reconstructed, or converted to a panorama.
- Keep provenance separate from the Editorial Transparency Report.
- Keep private source details private; public presentation may not defeat the private-source label/rules.
- Ensure contributors can provide the required information and Editors can review it without gaining source-edit authority.

### Validation and UX

- Confirm all applicable transformation paths require a Transformation Type.
- Verify Original Source attribution survives derivative creation and panorama conversion.
- Verify generated/reconstructed disclosure appears on each relevant authorized/public surface.
- Verify provenance is still subject to the same public-story visibility gate.
- Verify incomplete/legacy provenance does not create false claims; handle missing data through an explicit approved policy rather than inferred defaults.

## 11. Testing and Validation Plan

No tests are authored by this plan. Future authorized implementation work should provide evidence for these categories.

| Test category | Required validation |
|---|---|
| Contributor flows | Create/edit draft, attach/reuse/remove source link, submit, view results, revise/resubmit, view own publication outcome, and cannot publish or change lifecycle directly. |
| Source ownership and reuse | Owner and approved admins can edit; Editor can review/comment only; another Contributor cannot edit; source remains when detached; reuse across stories does not duplicate or mutate ownership. |
| Source snapshots | Publish a story, edit the reusable source later, and verify the published report/source snapshot remains unchanged; a later publication uses the approved snapshot for that story version. |
| AI review | Successful, failed, retried, and duplicate runs do not alter lifecycle/visibility; findings correspond to the correct story version; raw AI output remains restricted. |
| Editor flows | Claim, approve, request revision, reject; preserve notes/history; cannot publish, access CITY_ADMIN controls, edit source metadata, or view the audience-specific report. |
| CITY_ADMIN flows | City-scoped queue, publish approved story, decline publication with reason/notes, view financial effects; cannot publish unapproved or safety-held content. |
| Publication and finance | Publication effects occur exactly once; production unit, tier, gross-cost budget debit, payout eligibility, and `published_at`/`published_by` agree; publication does not match sponsors, and review/approval/decline do not create financial effects. |
| Appeals | Rejected and Publication Declined expose appeal; Revision Required exposes revise/resubmit and no appeal; appeal submission alone changes neither editorial state nor public visibility. |
| Transparency reports | Public sees only toggled/always-public approved fields for eligible stories; Contributor sees own full report; CITY_ADMIN/CEO/PLATFORM_ADMIN see full report; Editor sees findings but not the audience-specific report. |
| Competing interpretations | Absent field is omitted; present field shows count only; no alternative narratives are enumerated. |
| Media provenance | Required Transformation Type, original attribution, generated-content disclosure, subtype, and private-source protections survive upload, transformation, review, and public rendering. |
| Safety interactions | Active safety hold blocks publication and all public consumers; lifting a hold does not publish automatically; editorial actions cannot alter moderation state. |
| Search visibility | Eligible published story is indexed/routed; draft, approved-unpublished, declined, rejected, and safety-held stories are absent; transitions update index or produce a surfaced/recoverable error. |
| Other public visibility | Story Pages, hotspots, collections, related stories, APIs, and RLS all agree with the same gate; no cache or stale-link bypass exists. |
| Regression | Existing editorial revision cycle, City Admin unpublish, CEO administrative hide/freeze, panorama publication guard, audit behavior, and payout lifecycle continue to meet their existing contracts. |

## 12. Implementation Risks

| Risk | Severity | Likelihood | Mitigation |
|---|---|---|---|
| `review_status`, `is_published`, and a new parallel status drift | Critical | Medium | Prohibit a v1 `editorial_status`; test the existing lifecycle and visibility conjunction across all writers/consumers. |
| Existing direct story writes bypass editorial/publication controls | High | High | Characterize all writers in Phase 0; migrate guarded boundaries only in an authorized phase; retain audit and deny unsafe bypasses. |
| Publication is duplicated or its finance side effects are partial | Critical | Medium | Validate the target atomic publication contract, idempotency, gross-cost budget debit, production unit, and two payout items. |
| Source ownership or reusable-source edits expose private data or rewrite history | High | Medium | Enforce `contributor_id` ownership; distinguish entity from link; test private details and immutable published snapshots. |
| Administrative identity uses the wrong identifier | High | Medium | Bind review/publication actors to `admin_users.id`; verify deployed mappings; do not introduce `profiles` references. |
| Safety holds are bypassed by report/search/API paths | Critical | Medium | Treat safety independently; test all consumers and transitions with an active hold. |
| Search trigger/index state is unknown or stale | High | High | Confirm deployed migration/trigger state; test eligibility transitions and recovery; keep index as non-authoritative read model. |
| New editorial tables receive overly broad anon access | Critical | Medium | Classify every field/audience; test anon, Contributor, Editor, CITY_ADMIN, CEO, and PLATFORM_ADMIN access separately. |
| Public transparency toggles leak internal fields or expose unpublished stories | High | Medium | Use audience-specific report checks; enforce published-only public gate and non-public field exclusions. |
| Audit records are conflated or use unapproved action names | High | Medium | Separate operational logs from review/decision history; validate event mapping against the canonical audit contract before implementation. |
| AI retries consume credits twice or create misleading state | Medium | Medium | Define idempotent orchestration and failure semantics; keep credit policy separately gated until decided. |
| Existing panorama requirement blocks publication unexpectedly | High | Medium | Confirm deployed trigger and city configuration during Phase 0; include panorama gate in publication acceptance. |
| Story Page settings or update triggers differ from docs | Medium | Medium | Verify deployment before relying on auto-creation/revalidation; keep report access gated independently. |
| Monetization rules are assumed before approval | Medium | High | Defer paid credits, deposits, refunds, and refill policy; do not couple them to production/payout accounting. |

## 13. Implementation Authorization Boundaries

### Safe to implement first, after a separate phase authorization

- Phase 0 characterization and baseline validation.
- Phase 1 additive data/access planning, followed by separately approved non-destructive foundation work.
- Global settings and reusable source foundations only after identity, ownership, and authorization gates pass.
- Contributor and Editor review paths that leave publication fields and public visibility unchanged.

### Must wait for prior phases

- AI review must wait for source identity, source association, review version, settings, and privacy boundaries.
- Editor decisions must wait for review records, source visibility, and established `review_status` transition validation.
- CITY_ADMIN publication must wait for Editor handoff validation and confirmation of finance, safety, panorama, trigger, and audit behavior.
- Public report exposure must wait for report audience enforcement, published source snapshots, global settings, and the final public gate.
- Search/hotspot/collection changes must wait for a verified publication contract and deployed trigger inventory.
- Monetized review-credit enforcement must wait for explicit allocation, consumption, retry, refund, and refill decisions.

### Must never be implemented out of sequence

- Never add or treat `editorial_status` as a parallel v1 lifecycle or make it authoritative for visibility.
- Never let AI, EDITOR, CEO, or PLATFORM_ADMIN perform CITY_ADMIN publication.
- Never publish before existing safety, budget, sponsor, panorama, and editorial approval gates pass.
- Never create production units, payout eligibility, budget debits, or sponsor credits on AI review or editorial approval.
- Never expose unpublished stories, private source details, internal notes, raw AI output, or readiness-only metrics publicly.
- Never let editorial actions clear, override, or bypass active safety holds.
- Never change/remove legacy story fields, alter audit action taxonomy, or switch public eligibility based on a single flag without explicit authorization and consumer-wide validation.
- Never deploy public search/report/UI changes before confirming search, RLS, cache, hotspot, collection, and API behavior together.

Every implementation phase requires its own explicit workstream authorization. This plan does not authorize code, SQL, schemas, policies, triggers, RPCs, routes, or components.

## 14. Final Recommendation

**Recommended implementation sequence:** Phase 0 preflight → Phase 1 data/access foundation → Phase 2 global settings → Phase 3 sources/provenance capture → Phase 4 Contributor review → Phase 5 EDITOR workflow → Phase 6 CITY_ADMIN publication → Phase 7 Transparency Reports → Phase 8 Media Provenance presentation → Phase 9 cross-system integration → Phase 10 validation and certification.

**Recommended first workstream:** Phase 0, deployment and compatibility preflight. It is a non-implementation gate that establishes the actual trigger, RLS, identity, legacy writer, publication, and search baseline.

**Recommended first implementation workstream after that gate:** Phase 1, Editorial Data and Access Foundation. Proceed only after Phase 0 findings are accepted and the Phase 1 scope receives separate authorization.

**Validation checkpoint:** Require an explicit acceptance review after every phase. Do not advance to a dependent phase while its source data, access, audit, finance, safety, or visibility contract remains unverified.

EDITORIAL IMPLEMENTATION PLAN COMPLETE
