# Editorial Reconciliation Addendum

**Status:** Authoritative reconciliation guidance
**Scope:** Bridge between Electrum's existing editorial/publication architecture and `EDITORIAL_REVIEW_AND_PUBLICATION.md`.

## 1. Purpose

This addendum exists to reconcile the evidence-first editorial vision with Electrum's established story lifecycle, roles, publication effects, safety controls, audit model, and public visibility rules.

`EDITORIAL_REVIEW_AND_PUBLICATION.md` remains the source for the proposed editorial vision and feature concepts, except where its assumptions conflict with decisions recorded in `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md`. The decisions document is authoritative for those conflicts; this addendum incorporates its resolutions into a platform-wide compatibility contract.

`EDITORIAL_MIGRATION_IMPACT_ASSESSMENT.md` records the repository-level impact findings and risks. It is an assessment, not an authority that overrides the decisions document.

Existing Electrum specifications—including `EDITORIAL_WORKFLOW.md`, `CITY_ADMIN_WORKFLOW.md`, `CEO_WORKFLOW.md`, `PUBLICATION_AND_PAYOUT.md`, `DATA_MODEL.md`, and the public visibility/search specifications—continue to define their domains and existing contracts. Future updates must align them with this addendum.

**This document does not replace existing specifications. It reconciles them.**

## 2. Canonical Lifecycle Authority

- `review_status` remains the canonical editorial workflow state.
- `is_published` remains the canonical public visibility state.
- **No `editorial_status` field is introduced in v1.**
- The editorial system must integrate with existing `review_status` workflows rather than introducing a parallel lifecycle state machine.

AI review results and editorial decisions must be represented in relation to this existing workflow. They do not create an alternate source of lifecycle truth. Existing consumers must continue to interpret `review_status` and `is_published` according to the established contracts.

The new draft's proposed status list does not itself authorize new `review_status` values or state transitions. In particular, editorial rejection and CITY_ADMIN's decision not to publish are distinct decisions; neither should be silently conflated with the other or used to create an unapproved parallel state.

Canonical display meanings are:

| Display term | Canonical meaning |
|---|---|
| Draft | Contributor-authored work before submission; not a new `review_status` value. |
| Submitted / Under Review | Existing `review_status` values `submitted` / `in_review`. |
| Revision Required | Existing `review_status = revision_requested`; the contributor may revise and resubmit, not appeal. |
| Editorial Ready | AI recommendation only; it is not an Editor decision or `review_status` value. |
| Approved | EDITOR decision represented by `review_status = approved`; it enters the CITY_ADMIN publication queue. |
| Rejected | EDITOR decision represented by `review_status = rejected`; an appeal is allowed. |
| Published | CITY_ADMIN publication represented by `review_status = published` and `is_published = true`, subject to safety and public eligibility gates. |
| Publication Declined | CITY_ADMIN decision recorded separately from editorial `review_status`; an appeal is allowed and the decision does not itself publish or alter editorial review. |

## 3. Role Authority Reconciliation

The separation of duties is:

```text
AI = Recommendation
EDITOR = Editorial Decision
CITY_ADMIN = Publication Decision

Contributor
    ↓
AI Review
    ↓
EDITOR (approve / revision / reject)
    ↓
CITY_ADMIN (publish / decline publication)
    ↓
Published
```

AI can assist by reporting evidence, attribution, citation, plagiarism, and readiness findings. It does not determine truth, approve a story, reject a story, or publish it.

The EDITOR makes the editorial decision under the existing editorial workflow: approve, request revision, or reject. Editorial approval means the story has passed the editorial review gate; it does not make the story public.

The CITY_ADMIN makes the separate publication decision. The existing separation of duties is retained: CITY_ADMIN publication follows editorial approval and remains subject to publication and safety requirements.

An appeal is a request to reconsider a recorded decision, not a new lifecycle status. Appeals of EDITOR Rejected outcomes return to editorial decision authority; appeals of CITY_ADMIN Publication Declined outcomes return to publication decision authority. Escalations remain within existing CEO dispute/governance authority and do not give the CEO publication authority. Revision Required is handled by revise-and-resubmit and is not appealable.

Contributor remains the story/source contributor, not a publication authority. CEO and PLATFORM_ADMIN retain their existing governance, configuration, and safety roles; this reconciliation does not grant them story publication authority.

## 4. Publication Authority Reconciliation

Publication remains a CITY_ADMIN responsibility. It is:

- distinct from AI review;
- distinct from EDITOR approval; and
- the final human action before public visibility.

`is_published` records the public visibility state. `published_at` records the publication event time, and `published_by` records the publishing administrator. These publication fields describe actual CITY_ADMIN publication, not an AI recommendation or an editorial approval.

An editorially approved story is not public merely because it is approved. A CITY_ADMIN publication decision must still satisfy existing publication preconditions, including applicable safety and financial requirements. A CITY_ADMIN decision to decline publication is not an EDITOR rejection and does not authorize an AI outcome to change publication fields.

## 5. Visibility Reconciliation

`is_published` remains authoritative for public visibility. It is the canonical visibility state, but it does not remove other existing eligibility requirements. Existing consumers must continue to apply their applicable review and safety gates.

No transparency feature may bypass existing visibility requirements. No AI review outcome may expose content publicly. Editorial approval does not automatically cause publication.

Compatibility expectations:

- **Search:** Keep stories out of public search unless they meet the established published-story eligibility contract, including `is_published`, the applicable published `review_status`, and absence of an active safety hold. Search indexing and reindexing must use the same contract.
- **Hotspots:** A story remains an eligible public hotspot target only under the existing story publication, visibility, city-scope, and safety requirements.
- **Story Pages:** A Story Page and its transparency report are public only when that story satisfies existing public eligibility. Internal review output and unpublished story content are not made public by the existence of a report.
- **Collections and relationships:** Related-story and other collection surfaces must not make an otherwise ineligible story visible. Evidence/source relationships do not replace existing civic/story collection relationships.
- **Public APIs:** Public API, loader, and RLS behavior must preserve the same eligibility boundary. A new review or report record must not become a path around it.

The visibility rule must remain consistent across all consumers. `is_published` is not a license to ignore `review_status` or safety holds where those are existing parts of the public eligibility check.

The public report includes only approved public fields. Global display toggles apply to the public view at display time; they do not alter report data or the visibility of the story. Contributors see their own full report and authorized staff see the full report independently of public toggles. Internal editorial notes, raw AI output, readiness-only metrics, source details for private sources, and author scores/rankings are not public. A private source is represented publicly by the `Private Source` label; it counts toward Citations Submitted but not Sources Verified.

The report's named audiences are Public, the story's Contributor, and authorized Admin staff (CITY_ADMIN, CEO, PLATFORM_ADMIN). EDITOR review access is to story content, sources, provenance, AI findings, and editorial feedback; the Editorial UI does not grant Editors the public transparency report or its audience-specific fields.

## 6. Identity Reconciliation

The following identity references are authoritative:

| Editorial record | Canonical identity reference |
|---|---|
| `story_reviews` | `admin_users.id` |
| `publication_decisions` | `admin_users.id` |
| `story_sources` ownership | `contributor_id` |

No new editorial table may reference `profiles` unless explicitly approved.

Editorial records must preserve a consistent relationship between the actor recorded on the review or publication decision and the existing Electrum administrator identity. Reusable source ownership must remain attributable to its source creator/owner through `contributor_id`; it is independent of which stories use the source and must not be represented as an administrator identity.

Future specification updates must use these identity rules consistently in data references, API/RPC actor attribution, authorization descriptions, and audit descriptions. This reconciliation does not authorize substituting Auth user IDs, `profiles.id`, or another identifier for these canonical references.

### Source Entity and Ownership

A source is an independent, first-class entity, not a story-owned metadata row. A source may exist in a Contributor's library before it is attached to a story, and the same source may support multiple stories. Stories use sources through an association; removing a source from a story removes that association, not the reusable source record.

The source creator/owner is identified by `contributor_id`. Only the source creator, CITY_ADMIN, CEO, or PLATFORM_ADMIN may modify source metadata. EDITORs may review and comment on source metadata but do not edit it. A private source is not public evidence and is not counted as verified.

The v1 source-verification states are `pending`, `verified`, `private`, `unverifiable`, and `rejected`. `private` denotes source privacy and never implies verification. A private source counts toward Citations Submitted and is labeled `Private Source` in the public report, but is excluded from Sources Verified.

### Published Source Snapshots

The published story's source snapshot is the basis for its public transparency report. Subsequent edits to a reusable source do not change a published story's report or source snapshot. Pre-publication source changes may be reflected in the story's eventual published snapshot; the published snapshot remains stable thereafter.

### Media Provenance

Media Provenance is separate from the Editorial Transparency Report. For historical source media that is enhanced, colorized, expanded, reconstructed, or converted into a panorama, attribution to the original source is retained and generated/reconstructed content is disclosed.

The provenance fields are Original Source, Media Subtype, Transformation Type, Historical Fidelity, and Generated Content Present. Transformation Type is required. Its values are Enhanced, Colorized, Expanded, and Reconstructed. Media Subtype uses the fixed values in the decisions document: photo, panorama, drone, scan, screenshot, map, illustration, reconstruction.

Editorial source types remain those listed in `EDITORIAL_REVIEW_AND_PUBLICATION.md`; panoramas are a media subtype of Photograph, not a source type.

## 7. Safety Reconciliation

The safety workflow remains independent from the editorial workflow. Editorial review does not replace moderation, safety holds, or community reports. No editorial action may remove, override, or bypass an active safety hold.

- `flag_reason` remains flag/moderation context; it is not an AI finding or a publication decision reason.
- `safety_hold` remains an independent safety control that blocks public visibility/publication while active.
- `safety_hold_notes` remains the explanation associated with that safety control and retains its existing access and handling boundaries.
- `publication_decisions` records publication outcomes; it does not itself place or lift a safety hold.
- Editorial review may consider safety-relevant information, but an editorial approval cannot clear a hold or make held content public.

Community reports, editorial revision/rejection, and safety enforcement are separate kinds of events. A flag is not a verified editorial finding; an editorial outcome is not a moderation action. Existing moderation authority, city scope, and escalation behavior continue to apply.

## 8. Financial Reconciliation

Editorial approval is not publication. **Original publication creates one production unit, creates Contributor and Editor payout eligibility and items, and debits city budget by `gross_cost`.** Publication does not match sponsors or apply sponsor credits.

Compatibility requirements:

- `PUBLICATION_AND_PAYOUT.md` continues to govern publication-time production, budget, sponsor, and payout effects.
- `RATE_CARD.md` continues to govern production tiers and compensation calculations.
- A review result or EDITOR approval must not create production units, debit a city budget, or create payout eligibility.
- The publication process must continue to preserve existing financial preconditions and effects; editorial states must not bypass or duplicate them.
- Review-credit or AI-usage concepts remain distinct from `production_units`, `city_budget`, sponsor allocations, and payout systems. They do not alter contributor/editor compensation or publication accounting unless separately approved.

This addendum does not define new financial behavior or change the authority of existing finance specifications.

## 9. Editorial Settings Scope

Editorial Settings are platform-wide in v1. There are no city-specific editorial thresholds or city-level overrides in v1. CEO and PLATFORM_ADMIN control global Editorial Settings. Public transparency toggles are also global, apply at display time to every published story, and do not mutate stored report data.

## 10. Audit Reconciliation

The existing audit architecture and the editorial records serve different conceptual purposes:

| Record | Conceptual purpose |
|---|---|
| `admin_action_logs` | Operational audit history: who performed an administrative or workflow action, what action occurred, and its operational context. |
| `story_reviews` | Editorial review history: AI review output and review-related information associated with a story version. |
| `publication_decisions` | CITY_ADMIN publication decision history: Published or Publication Declined, including decision context. |

Operational audit history is not the same as editorial decision history. An audit event does not replace the structured review or decision record; a review or decision record does not replace the operational audit trail. The records may refer to the same event from different perspectives, but they must not be treated as interchangeable sources of truth.

Future specifications must preserve the existing audit domains and operational audit expectations while clearly identifying which record expresses review findings and which expresses a human publication decision. This section describes the distinction; it does not prescribe an implementation.

## 11. Deferred Roadmap Items

The following remain valid roadmap features from the editorial vision, but are **not v1 implementation requirements** and are **not blockers to v1 editorial review**:

- `story_assertions`
- `assertion_sources`
- Assertion-level evidence mapping
- Competing interpretation detection
- Evidence graph architecture
- Advanced transparency analytics
- Future evidence navigation and evidence-oriented discovery filters

These roadmap concepts do not alter the v1 canonical lifecycle, publication authority, visibility rules, identity references, or safety boundaries established here.

## 12. Specification Update Roadmap

The following existing specifications were aligned during the documentation reconciliation recorded in `EDITORIAL_SPEC_RECONCILIATION_REPORT.md`. This table identifies the affected documents and the scope of that alignment; it does not replace their domain-specific requirements.

| Specification | Reconciliation impact | Future update required |
|---|---|---|
| `EDITORIAL_REVIEW_AND_PUBLICATION.md` | Editorial lifecycle, roles, publication outcomes, sources, reports, appeals, and v1 data-model terminology. | Updated in this reconciliation. |
| `EDITORIAL_WORKFLOW.md` | AI recommendation, existing Editor states, revision/rejection/appeal behavior, source review, global settings, and CITY_ADMIN handoff. | Updated in this reconciliation. |
| `DATA_MODEL.md` | Canonical story lifecycle and visibility, publication authority, review terminology, audit distinctions, search eligibility, and RLS references. | Updated in this reconciliation without schema changes. |
| `STORY_PAGE_MODEL.md` | Published-story eligibility, report audiences, immutable source snapshot, and separate media provenance presentation. | Updated in this reconciliation. |
| `SUPABASE_RLS_GUIDE.md` | Private editorial data, source ownership/visibility, review access, report exposure, and role access boundaries. | Updated in this reconciliation; no policy implementation is specified. |
| `EDITORIAL_UI_SPEC.md` | Canonical display labels, publication outcome distinction, source/provenance behavior, report audience, appeals, and global settings. | Updated in this reconciliation. |
| `CONTRIBUTOR_UI_SPEC.md` | Canonical Contributor-visible lifecycle, sources, private-source behavior, provenance, publication outcomes, appeals, and acceptance criteria. | Updated in this reconciliation. |
| `CITY_ADMIN_WORKFLOW.md` | Existing publication authority, publication-time financial effects, and safety requirements. | No change is made by this reconciliation; the existing contract remains authoritative. |
| `CEO_WORKFLOW.md` | Governance, global editorial settings, dispute escalation, and no publication authority. | No change is made by this reconciliation; the existing contract remains authoritative. |
| `PUBLICATION_AND_PAYOUT.md` | Original publication creates production units and payout eligibility and debits city budget by `gross_cost`; it does not apply sponsor credit. | Publication policy is governed by PUBLICATION_AND_PAYOUT_DECISIONS.md. |
| `RATE_CARD.md` | Existing production tiers and contributor/editor compensation. | No change is made by this reconciliation; review credits do not alter the rate card. |
| `ARCHITECTURE.md` | Caller identity and trusted service-role boundaries. | No change is made by this reconciliation; canonical identities remain binding. |
| `SEARCH_MODEL.md`, `SEARCH_INDEXING_GUIDE.md`, `SEARCH_ROUTING_GUIDE.md` | Public story search eligibility and stale-result handling. | No change is made by this reconciliation; the canonical visibility gate remains binding. |
| `HOTSPOT_MODEL.md`, `HOTSPOT_WORKFLOW.md` | Public story target eligibility for hotspots. | No change is made by this reconciliation; the canonical visibility gate remains binding. |
| `PROTECTION_LIVE_ROLE_MATRIX.md`, `STORY PROTECTION VALIDATION MATRIX.md` | Role and story mutation/protection coverage. | No change is made by this reconciliation; resolved role and active-safety-hold boundaries remain binding. |
| `ARCHITECTURE.md` | Defines caller identity and trusted service-role boundaries. | Yes. Keep future editorial operations consistent with canonical `admin_users.id` and Contributor ownership references. |
| `SEARCH_MODEL.md` | Defines story search eligibility and the search read model. | Yes. Preserve the existing published-story gate and ensure review state does not create a second visibility authority. |
| `SEARCH_INDEXING_GUIDE.md` | Defines trigger/reindex eligibility and migration-status caveats. | Yes. Align indexing with the canonical visibility and safety contract and verify deployed trigger behavior before relying on it. |
| `SEARCH_ROUTING_GUIDE.md` | Defines public result route eligibility and stale-result handling. | Yes. Ensure route exposure matches the same published-story eligibility boundary. |
| `HOTSPOT_MODEL.md` and `HOTSPOT_WORKFLOW.md` | Define public story target eligibility for hotspots. | Yes. Preserve the existing publication, visibility, city-scope, and safety checks when editorial review is added. |
| `PROTECTION_LIVE_ROLE_MATRIX.md` and `STORY PROTECTION VALIDATION MATRIX.md` | Record role and story mutation/protection coverage. | Yes. Future validation documentation should include the resolved AI, EDITOR, CITY_ADMIN, identity, and active-safety-hold boundaries. |

`CONTRIBUTING.md` is an engineering contribution guide, not the civic-story contributor workflow specification. It should not be treated as a substitute for updates to the editorial and story workflow specifications.

## 13. Implementation Guardrails

Use this checklist when future specification updates or implementation work are authorized:

- AI recommendations are never editorial or publication decisions.
- `review_status` remains the canonical editorial workflow state.
- No `editorial_status` field is introduced in v1.
- `is_published` remains the canonical public visibility state.
- Editorial approval does not automatically cause publication.
- EDITOR makes the editorial decision; CITY_ADMIN makes the publication decision.
- Publication remains the financially significant event governed by `PUBLICATION_AND_PAYOUT.md` and `RATE_CARD.md`.
- `story_reviews` and `publication_decisions` use `admin_users.id`; `story_sources` ownership uses `contributor_id`.
- No new editorial table references `profiles` unless explicitly approved.
- Safety holds remain independent; no editorial action may bypass an active hold.
- Community reports, safety moderation, editorial review, and publication decisions remain distinct.
- Editorial transparency may not expose unpublished content or internal AI/review data through a report or another public surface.
- Story Pages, search, hotspots, collections, public APIs, and RLS must remain synchronized with the established public eligibility requirements.
- Operational audit history and editorial review/decision history are complementary, not interchangeable.
- Assertion-level evidence mapping, evidence graph capabilities, advanced analytics, and future evidence navigation remain roadmap items, not v1 blockers.

## Approved Architectural Reconciliations

The following binding decisions are established by `EDITORIAL_MIGRATION_IMPACT_DECISIONS.md` and incorporated here:

1. No `editorial_status` field is introduced during v1.
2. `review_status` remains the canonical editorial lifecycle field.
3. `is_published` remains the canonical public visibility field.
4. The editorial system integrates with existing `review_status` workflows rather than introducing a parallel lifecycle state machine.
5. AI provides recommendations; it does not make editorial or publication decisions.
6. EDITOR makes the editorial decision: approve, request revision, or reject.
7. CITY_ADMIN makes the separate publication decision: publish or decline publication.
8. The role sequence remains Contributor → AI Review → EDITOR → CITY_ADMIN → Published, preserving the existing separation of duties.
9. Editorial approval is not publication; original publication creates a production unit and payout eligibility and debits city budget by `gross_cost`, without story-level sponsor credit.
10. `story_reviews` references `admin_users.id`.
11. `publication_decisions` references `admin_users.id`.
12. `story_sources` ownership uses `contributor_id`.
13. No new editorial table may reference `profiles` unless explicitly approved.
14. Safety workflow remains independent from editorial workflow.
15. No editorial action may remove, override, or bypass an active safety hold.
16. Sources are reusable first-class entities; a story links to sources rather than owning them.
17. A source may be reused across stories; removing a story's link does not delete the source.
18. Source edits are restricted to the source creator, CITY_ADMIN, CEO, and PLATFORM_ADMIN; EDITORs may review/comment but do not edit source metadata.
19. Source verification states are `pending`, `verified`, `private`, `unverifiable`, and `rejected`; `private` is not verified.
20. Private sources count toward Citations Submitted, not Sources Verified, and appear publicly only as `Private Source`.
21. A published story's source snapshot is stable; later reusable-source edits do not change its report.
22. The Editorial Transparency Report describes the published story version and is available publicly only with an eligible published story.
23. Report audiences are Public, the story's Contributor, and authorized Admin staff (CITY_ADMIN, CEO, PLATFORM_ADMIN); public fields/toggles do not expose internal notes or raw AI output.
24. Competing Interpretations appears only when present as `Present (N identified)`; the report does not enumerate interpretations.
25. Media Provenance is distinct from the Editorial Transparency Report and retains original-source attribution.
26. Original Source, Media Subtype, required Transformation Type, Historical Fidelity, and Generated Content Present are the specified provenance fields; media subtype values remain fixed.
27. Editorial Settings and public transparency toggles are global/platform-wide in v1; city-specific editorial thresholds are out of scope.
28. Editorial Rejected and CITY_ADMIN Publication Declined are distinct outcomes; neither is collapsed into the other.
29. Rejected and Publication Declined may be appealed; Revision Required is handled by revise-and-resubmit and is not appealable.
30. Appeal requests reconsider the original decision and do not themselves alter `review_status` or public visibility.
31. Source records may be PDFs or images. Panoramas are not source types; they are a media subtype of Photograph.
32. The public report describes process/findings, not story truth or author quality; it does not expose author scores, rankings, or trust scores.
33. Public report fields are governed by global toggles for citation counts, source verification, source diversity, assertion counts, plagiarism status, and AI review date. Editorial Review and Human Editor Approval remain public for an eligible published report.
34. Contributors see their full report for their own story, and authorized Admin staff (CITY_ADMIN, CEO, PLATFORM_ADMIN) see the full report regardless of public toggles. Internal editorial notes and raw AI output remain non-public; readiness metrics are Contributor/Admin-only.
35. Grammar metrics are available during drafting. Source verification, plagiarism review, assertion review/readiness findings are post-submission review concepts; assertion-level evidence mapping remains deferred.
36. The three-full-reviews-per-month value is an example, not a finalized billing policy. Billing, deposits, and refill rules remain undecided and do not block editorial review; they only block monetization decisions.
37. Public toggle changes affect display at display time and do not alter stored report data; hiding a field does not hide that a review occurred.

Additional compatibility requirements incorporated into this addendum:

- Publication fields `published_at` and `published_by` describe actual publication, not AI review or editorial approval.
- Search, Story Pages, hotspots, collections, public APIs, and RLS retain the existing visibility and safety eligibility requirements.
- Transparency reports cannot expose unpublished content or internal review information.
- Operational audit logs, review history, and publication-decision history remain distinct records with complementary purposes.
- Production, budget, city-sponsorship, compensation, and payout contracts remain unchanged by editorial approval or AI review; publication applies no story-level sponsor credit.
- Roadmap evidence features remain deferred and do not block v1 editorial review.
- CITY_ADMIN Publication Declined is a publication decision recorded separately from editorial `review_status`; it does not itself publish or modify editorial review state.
- Appeal escalation remains within existing CEO dispute/governance authority and does not confer publication authority on the CEO.
- Contributor source access and UI must expose only authorized source details; public report output must not disclose private source details.
- `EDITOR` review screens do not expose the public transparency report audience or its audience-specific fields.
- The public transparency report is based on the published story/source snapshot and does not update when a reusable source is edited later.
- Editorial thresholds and display toggles are global in v1; no city-specific word-count threshold or override is introduced.
- Media Provenance requires Transformation Type and remains separate from the Editorial Transparency Report.
