# Editorial Migration Impact Assessment

**Scope:** Compatibility review of the design-only `EDITORIAL_REVIEW_AND_PUBLICATION.md` against this repository.
**Disposition:** Analysis only. No schema, code, permissions, migrations, or existing specifications were changed.

## Review Basis and Limitations

This is a repository-level review of the checked-in specifications, TypeScript database types, application code, SQL RPCs, and migration files. It is not a live database inspection. In particular, the deployment status of migration drafts and the live definitions of triggers and RLS policies must be confirmed before treating repository documentation as production truth.

The proposed editorial tables and statuses are not present in the checked-in database types or migrations. Existing workflow specifications also describe intended behavior that the application does not consistently enforce; those requirements are identified as specifications rather than assumed implementation.

## 1. Executive Summary

### Overall compatibility

The evidence-first principles, human accountability, source attribution, and public explanation of decisions are compatible with Electrum's civic-memory purpose. The workflow is **not directly compatible as currently drafted** with the existing story lifecycle and publication contract.

The platform already specifies a two-stage human workflow: an Editor reviews and approves, then a CITY_ADMIN publishes an approved story. Public eligibility depends on the conjunction of `review_status = 'published'`, `safety_hold = false`, and `is_published = true`. The new specification adds a separate `editorial_status`, introduces states that do not map one-to-one to `review_status`, proposes a CITY_ADMIN human editorial decision, and adds a public transparency layer. Without an explicit status/authority mapping, records can have contradictory publication states and existing consumers can disagree about whether a story is public.

### Estimated complexity

**High / cross-cutting.** This is not a contained schema addition. The future work would touch contributor editing and submission, editorial queues, CITY_ADMIN publication, CEO/platform governance, identity and authorization, audit history, public story rendering, page settings, hotspot eligibility, search indexing, collections, RLS, and existing financial publication behavior.

### Major risks

- Two lifecycle fields (`review_status` and `editorial_status`) plus `is_published` can drift and produce inconsistent visibility.
- The new draft uses `stories` where Electrum's table is `civic_stories`, and its proposed actor foreign keys use `profiles` where existing reviewer/publisher references use `admin_users`.
- The existing workflow separates editorial approval from CITY_ADMIN publication; the new spec does not unambiguously preserve that role boundary.
- Search, public story routes, and hotspot eligibility currently rely on existing story fields. A new status alone will not update these consumers.
- Public transparency and AI review records need carefully scoped RLS and privacy rules; existing audit logs are not a substitute for public-facing review data.
- Existing compensation and publication contracts create production and payout records at publication, while review credits add a separate usage/cost concept with no defined financial boundary.

### Recommended order

First resolve the lifecycle, authority, identity, decline/appeal, and public-visibility decisions. Then characterize the deployed schema and policies, define compatibility across all public consumers and financial/audit invariants, and only then plan backend, interface, and staged rollout work. The high-level future sequence is in Section 14.

**CONFLICTS IDENTIFIED.** The state names, publication authority handoff, table/identity references, and public visibility gates do not currently form a consistent contract.

## 2. Story Schema Review

The current column inventory below is based on `DATA_MODEL.md` §3.9 and generated database types. `published_by` is present in generated types and has a foreign key to `admin_users`, but is omitted from the `civic_stories` DDL block in `DATA_MODEL.md`; reconcile that documentation drift before schema decisions.

| Field | Disposition | Current purpose and usage | Relationship to proposal | Migration concern |
|---|---|---|---|---|
| `review_status` | **KEEP** | Existing editorial lifecycle field. The established contract includes `submitted`, `in_review`, `revision_requested`, `approved`, `rejected`, `unpublishable`, and `published`. Story page, search, hotspot, and admin workflows consume it. | Overlaps the proposed `editorial_status`; states and transition meanings do not align one-to-one. | Do not remove or stop writing it until every consumer and legacy record has an agreed mapping. |
| `review_notes` | **KEEP** | Stores editorial commentary/final review notes in the existing workflow contract. | Related to review findings and decision notes, but not a replacement for versioned AI review data or mandatory publication reason. | Define whether it remains the latest human review note, is copied to a decision, or is superseded by a per-review/comment history. |
| `editor_id` | **KEEP** | Identifies the Editor assigned to/reviewing a story; current documentation maps it to `admin_users.id`. | Supports human accountability, but a review record may need its own reviewer identity per run. | Avoid repurposing it as the sole author of all AI and human review history; proposed `profiles` references need identity mapping. |
| `reviewed_at` | **KEEP** | Timestamp for existing editorial review/terminal action and publication queue ordering. | Similar in name to `story_reviews.reviewed_at`, but current value and an AI run timestamp are different events. | Preserve the existing queue meaning; define separate timestamp semantics and history for each review run/decision. |
| `revision_requested` | **DEPRECATE** (candidate) | Boolean companion to `review_status = 'revision_requested'`; contributor resubmission clears it under the current spec. | Duplicates proposed `editorial_status = 'revision_required'`. | Deprecation is only safe after status mapping, backend writers, forms, and all old rows are handled. |
| `revision_notes` | **KEEP** | Holds the actionable revision instructions visible to the contributor. | The proposed model does not provide a clearly equivalent contributor-visible revision note field; `review_data_json` is not a specified substitute. | Define whether revision feedback is versioned per review or remains a current-story field. |
| `revision_submitted_at` | **KEEP** | Marks a contributor's resubmission after requested revision. | The new state list does not specify how resubmission cycles and timestamps are represented. | Preserve cycle history or explicitly map it to a versioned submission/review record before changing use. |
| `published_at` | **KEEP** | Existing story publication timestamp used by story presentation and admin dashboards. | The proposed ALTER list includes `published_at`, which already exists; the human decision timestamp is an additional event. | Avoid treating publication time and decision time as interchangeable. |
| `published_by` | **KEEP** | Present in generated types with an `admin_users` foreign key; represents the publisher. | The draft adds `publication_decision_by` but does not define whether it replaces or differs from publisher attribution. | Reconcile `published_by` documentation omission and distinguish decision-maker from publisher if they may differ. |
| `is_published` | **KEEP; authoritative for visibility** | Existing public visibility flag, used with other gates in public eligibility, search, and hotspot logic. | Proposed `editorial_status = 'published'` could duplicate or conflict with it. | Must remain authoritative unless a deliberate, complete consumer migration and atomic synchronization contract is approved. |
| `flag_reason` | **UNKNOWN** | Present in the table/types and shown as an internal field in `STORY_PAGE_MODEL.md`; current safety-report/flag flows also use separate `flag_events` and other content structures. | Not equivalent to decision reason categories or AI review findings. | Determine which legacy flag writer/readers still depend on it. Do not merge community flags, editorial declines, and safety actions. |
| `safety_hold` | **KEEP** | Safety control that blocks visibility/publication independently of editorial review. Used by moderation, search, hotspot, and documented publication gates. | Must remain separate from editorial readiness or decline. | New states must not clear, bypass, or implicitly set a hold. |
| `safety_hold_notes` | **KEEP** | Explanation for a safety hold, managed through moderation controls. | Not a substitute for a publication decision reason or AI evidence. | Keep authorization, confidentiality, and safety audit semantics distinct. |
| `is_frozen` | **KEEP** | Administrative protection/visibility control used by CEO/safety flows and admin views. | No direct equivalent in the proposed editorial lifecycle. | Do not map frozen/hidden state to `archived` or `declined` without a separately approved policy. |
| `updated_at` | **KEEP** | Maintained by the documented story update trigger and used for recency/indexing. | Editorial status/review updates can affect the timestamp even if story content is unchanged. | Clarify whether AI/review state changes should affect search recency and public modification dates. |
| `contributor_id` | **KEEP** | Associates the story with its Contributor and informs contributor-facing workflow/compensation. | Review credits and source ownership need an unambiguous contributor identity. | Align contributor account/profile identity with `profiles`, `contributors`, and any `admin_users` references. |

### Field disposition summary

- **Safe to retain:** Existing review fields, publication fields, visibility controls, safety controls, contributor identity, and timestamps while their current consumers remain.
- **Likely replacement candidate:** `revision_requested` may become redundant with a canonical revision state, but only after its consumers and historical values are accounted for.
- **Further investigation required:** `flag_reason`; the exact deployed status vocabulary; whether `published_by` exists in the deployed schema; and the mappings among `contributors`, `profiles`, `admin_users`, and Auth identities.

## 3. Publication Model Review

| Aspect | Current platform contract | Proposed editorial contract | Compatibility |
|---|---|---|---|
| Editorial review | Editor claims, reviews, requests revision, approves/rejects/marks unpublishable. | AI review produces readiness/revision recommendations, followed by human decision. | Compatible in principle; AI must not replace the human Editor's role unless governance explicitly changes. |
| Publication authority | CITY_ADMIN publishes only after Editor approval; CEO does not publish editorially. | Human editorial decisions are made by an authorized editor; initial publication authority is CITY_ADMIN. | Ambiguous: CITY_ADMIN may be added as a second editorial decision-maker or may replace the existing Editor approval gate. Decide before adoption. |
| Visibility | Public story requires `review_status = 'published'`, no safety hold, and `is_published = true`. | Adds `editorial_status = 'published'` and publishes a transparency report. | Conflicting unless a single source of truth and atomic transitions are explicitly defined. |
| Publication effects | Current target contract couples publication to `published_at`/`published_by`, production unit, tier, budget/sponsor accounting, payout candidates, audit, and page settings. | Decision records publish/decline and the report, but does not specify how those existing effects fit into the decision transaction. | Existing compensation, audit, and page-settings behavior must not be bypassed or duplicated. |
| Unpublish/republication | City Admin editorial unpublish returns `review_status` to `approved`; CEO administrative unpublish changes visibility without changing editorial publication fields. | Decision log is immutable; reconsideration/appeal and permanent rejection are added. | Immutable history is compatible, but decision versioning and the distinction between editorial unpublish and safety unpublish need definition. |
| Decline outcomes | Existing workflow differentiates `rejected` and `unpublishable`; revision request can be resubmitted. | `declined`, `resubmission_allowed`, and `permanently_rejected` are separate outcomes, with appeal eligibility. | No one-to-one mapping. In particular, existing `rejected`/`unpublishable` cannot be collapsed without changing contributor rights and CEO oversight. |

**`is_published` should remain authoritative for public visibility in any compatible design.** Editorial state expresses workflow; it does not by itself govern public eligibility across existing consumers. If the authority is intentionally changed later, all public routes, RLS/view behavior, search/indexing, hotspot eligibility, collections, and mutation paths must move together. Merely adding `editorial_status` risks either hidden approved content or exposed declined/draft content.

## 4. Trigger Review

Repository evidence is mixed: some trigger definitions are in checked-in migrations; others appear only in specifications. Deployment status cannot be established from this review.

| Trigger | Repository status / current effect | Affected? | Concern | Compatibility risk |
|---|---|---|---|---|
| `trg_civic_stories_require_published_panorama` | Created by `20261113190400_city_panorama_requirement.sql`; BEFORE inserts/updates that set `is_published = true`, it may require a published story panorama when the city toggle is enabled. | Yes | **High** | A workflow that marks only `editorial_status` published may bypass this guard. Synchronizing `is_published` can instead make previously-valid editorial decisions fail where the panorama toggle applies. |
| `trg_sync_search_civic_stories` | Defined in `20261116230000_search_index_repair.sql`. `SEARCH_INDEXING_GUIDE.md` calls that migration a draft and says deployment must be verified. It reindexes on insert/update/delete. | Yes | **High** | The search eligibility function recognizes `review_status`, `safety_hold`, and `is_published`, not `editorial_status`. State drift can leave stale or missing public search rows; trigger errors can abort story writes. |
| `trg_story_page_settings_on_publish` | Described in `STORY_PAGE_MODEL.md` §5.1, but no matching checked-in migration was found. Intended condition checks `review_status = 'published'` and `is_published = true`. | Yes, if deployed | **Medium** | A new status-only publication would not satisfy the documented predicate; a dual-write could create settings inconsistently. Confirm whether this trigger exists live. |
| `set_updated_at_stories` | Described in `DATA_MODEL.md` §3.9; no matching checked-in migration definition was found. | Possibly | **Low–Medium** | Broad story-row changes, including workflow-only changes, may update `updated_at` and search recency. Confirm deployed behavior and intended meaning of the timestamp. |
| Legacy `trg_search_index_story` | Described in `DATA_MODEL.md`; the later search repair migration drops this trigger and installs the `trg_sync_search_*` family. | Yes, if still deployed | **Medium** | There are conflicting generations of the documented search trigger. Applying or relying on the wrong one could duplicate indexing or leave an old eligibility predicate active. |

No trigger should be modified as part of this design review.

## 5. Contributor Impact Review

### Current experience

The repository has story creation/edit pages, content and metadata forms, relationship selection, panorama/media controls, and a publication toggle. The code writes story rows directly through the browser Supabase client and exposes an `is_published` field in the editor. It does not show a contributor source-management tab, AI readiness dashboard, review-credit display, submission queue, appeals surface, or a complete contributor notification workflow.

`EDITORIAL_WORKFLOW.md` specifies submission, review, revision, and resubmission behavior, but the inspected application flow does not implement that state machine end-to-end. Therefore the written current-state workflow is ahead of the actual UI in places.

### Proposed experience and affected capabilities

- Add source creation/edit/removal and source completeness checks.
- Add assertion/review readiness and a clearly separated AI recommendation view.
- Add explicit submit and resubmit actions, review-credit balance/usage, and eligibility feedback.
- Show versioned AI findings, human decisions, revision notes, and permitted reconsideration actions.
- Add contributor notifications and a story list that reflects draft, submitted, revision-required, editorial-ready, published, declined, and appeal states.
- Keep evidence metadata and internal review data distinct from the public transparency report.

Backend authorization must define ownership for stories and sources, who may trigger paid AI reviews, how credits are consumed atomically, which review outputs contributors may see, and how resubmission/appeal interacts with immutable decisions. New review tables must not inherit broad public read access by default.

### Existing contributor specifications requiring attention

`EDITORIAL_WORKFLOW.md` and `STORY_PAGE_MODEL.md` cover contributor/editor story behavior but do not account for AI review, source objects, review credits, transparency reports, or new decision outcomes. No separate current contributor-facing editorial specification was identified; `CONTRIBUTING.md` primarily documents software/repository contribution practices rather than civic-story submissions.

## 6. CITY_ADMIN Impact Review

### Current authority

The established workflow gives the Editor content-quality approval authority and the CITY_ADMIN final publication authority. CITY_ADMIN publication is specified to require safety clearance and budget/tier checks and to create production/payout records. CEO administrative visibility actions are separate from editorial publishing.

The checked-in UI and legacy code are not fully aligned with this target: story forms can write `is_published` directly, and the moderation RPC provides hide/hold/unpublish operations rather than the full editorial publication transaction.

### Proposed impact

CITY_ADMIN becomes an editorial decision-maker in addition to the current publication role, unless the specification means CITY_ADMIN's decision is the existing publication decision. The proposed console needs an editorial queue, source and report review, AI recommendations, publish/decline outcomes, mandatory reason/comment, history, resubmission/appeal context, and daily counts.

The specification should distinguish:

- editorial review readiness from publication approval;
- a human editorial decision from the publication transaction that creates financial records;
- a revision request from an appealable decline;
- administrative/safety hide from editorial decline/unpublish.

Audit records need decision type, reason, notes, actor, timestamp, and immutable history, while publication actions continue to record budget and compensation effects. CITY_ADMIN's city scope and publication rights must remain enforceable in backend operations, not only in dashboard filtering.

### Governance concern

The new spec gives `CITY_ADMIN` publication authority but also describes an authorized editor making the human editorial decision. It does not state whether CITY_ADMIN may both decide and publish, whether the separate Editor approval remains mandatory, or how a future `PUBLICATION_EDITOR` relates to city-level publication and finance. This is a material separation-of-duties decision.

## 7. Role Model Review

| Existing role / actor | Existing position | Proposed impact |
|---|---|---|
| `CONTRIBUTOR` | Contributor is a content actor, not a value in the current `AdminRole` TypeScript union. Contributor ownership is represented separately from admin roles. | Needs explicit source/story ownership, review-credit, AI review request, appeal, and public/private visibility rights. Do not treat it as an admin role by implication. |
| `EDITOR` | Existing admin role with editorial workflow responsibilities in specifications; scoped to cities in admin context. | Needs defined ability to inspect source records, AI reports, and make any new decision. Its authority relative to CITY_ADMIN must be resolved. |
| `CITY_ADMIN` | Existing city-scoped role; final publication authority in current specifications, with separate moderation controls. | New proposal makes it the initial publication decision authority as well; establish whether that supplements or replaces Editor approval. |
| `CEO` | Platform-wide oversight, disputes/escalations, safety and governance; no editorial publish authority under the current contract. | Spec grants editorial settings access and mentions future appeal review. This does not imply publish authority; define CEO appeal/override boundaries. |
| `PLATFORM_ADMIN` | Existing platform admin role; privileged administrative access and settings responsibilities. | Proposed access to Azure configuration/editorial settings increases secret and policy access; separate app configuration from review-data visibility. |
| `MANAGING_EDITOR` | Not an existing role. | Roadmap candidate only; no rights should be inferred before an explicit role and city/platform scope are defined. |
| `PUBLICATION_EDITOR` | Not an existing role. | Roadmap candidate that may overlap with `EDITOR` and `CITY_ADMIN`; requires explicit publication/financial authority boundaries. |

The current `AdminRole` type contains `CEO`, `PLATFORM_ADMIN`, `CITY_ADMIN`, and `EDITOR`; it does not include contributor or the future editorial roles. New role grants, RLS policies, RPC checks, UI guards, audit actor mapping, and role assignment flows would all need consistent treatment. Existing authorization uses `admin_users` and Auth identity mappings; proposal references to `profiles` need an explicit, verified mapping.

## 8. Moderation and Safety Review

Existing safety controls are distinct from editorial quality review:

- `flag_reason` is a legacy story field; community/operational flags also use `flag_events` and fraud signals in existing code/specs.
- `safety_hold` and `safety_hold_notes` block or explain safety restrictions.
- `admin_moderate_story` supports hide/unpublish, hold placement/lifting, escalation, and escalation resolution with actor and audit checks.
- Search and hotspot eligibility exclude safety-held stories.

The proposed reason taxonomy spans ordinary editorial suitability (word count, clarity, sourcing) and potentially legal/policy enforcement (defamation, copyright, hate speech, harassment, fabricated evidence). These cannot safely share one state or one authority:

- Incomplete evidence or readability should normally map to revision/decline, not a safety hold.
- A safety hold should continue to block visibility independently of editorial readiness and should not be cleared by a later editorial decision.
- Community flags are reports, not verified editorial findings or publication decisions.
- Permanent rejection, platform-policy violations, legal escalation, and CEO-only appeals require separate governance and audit semantics.
- AI plagiarism/source checks are findings requiring human review, not proof of misconduct or an automatic moderation action.

The new specification should explicitly keep editorial decision logs, operational safety holds, and community flag events separate while defining how an active safety hold affects queues and appeals.

## 9. Specification Impact Review

### Specifications requiring revision or explicit compatibility addenda

| Specification | Affected sections | Reason |
|---|---|---|
| [EDITORIAL_WORKFLOW.md](./EDITORIAL_WORKFLOW.md) | §§1–9, 11–13 | Existing Editor-owned lifecycle and state names conflict with the new AI + CITY_ADMIN/human decision states, decline outcomes, review history, and appeal process. |
| [DATA_MODEL.md](./DATA_MODEL.md) | §§3.9, 7.5.e, 10, 14, search sections | Must resolve table naming, story-state ownership, existing field reuse, `published_by` documentation drift, new entity identity references, RLS, audit semantics, and search eligibility. |
| [CITY_ADMIN_WORKFLOW.md](./CITY_ADMIN_WORKFLOW.md) | §§4, 8, 11, audit sections | Publication Queue currently consumes Editor-approved stories and performs a financially consequential publish; new CITY_ADMIN decision UI and declined/appeal paths change this contract. |
| [CEO_WORKFLOW.md](./CEO_WORKFLOW.md) | §§5, 10.5, audit and role sections | New editorial-settings access and appeal/CEO review must fit current CEO oversight and no-publish restriction. |
| [PUBLICATION_AND_PAYOUT.md](./PUBLICATION_AND_PAYOUT.md) | §§2–3, 9, 11–12 | Human decisions must remain distinct from atomic CITY_ADMIN publication, production-unit creation, budget debit, sponsor credit, and payout eligibility. |
| [RATE_CARD.md](./RATE_CARD.md) | §§2–3, 6–7 | Source/word-count readiness thresholds intersect with tier descriptions and contributor/editor compensation assumptions; review credits must not ambiguously alter payouts. |
| [STORY_PAGE_MODEL.md](./STORY_PAGE_MODEL.md) | §§2–5, 10–11 | Public gate, contributor/editor field visibility, page-settings publication condition, and report presentation need to match the chosen lifecycle and privacy model. |
| [SUPABASE_RLS_GUIDE.md](./SUPABASE_RLS_GUIDE.md) | §§3–7 | New source, review, decision, assertion, credit, and settings records need separate public/admin/contributor policies; broad public table access is not suitable for all of them. |
| [ARCHITECTURE.md](./ARCHITECTURE.md) | Supabase clients, admin operations, public APIs | Defines trusted service-role versus caller-identity RPC use. New AI and decision operations need to preserve actor identity and avoid exposing credentials or internal reports. |
| [SEARCH_MODEL.md](./SEARCH_MODEL.md) | §§1, 3, 4, 6, 9 | Existing story indexing uses three current-field gates; a second status and future evidence facets must not produce visibility drift or silently change search output. |
| [SEARCH_INDEXING_GUIDE.md](./SEARCH_INDEXING_GUIDE.md) | §§1, 3–6 | Trigger/reindex eligibility and explicit migration-status caveat need to include the final status mapping and transparency/search-facet policy. |
| [SEARCH_ROUTING_GUIDE.md](./SEARCH_ROUTING_GUIDE.md) | §§5–6 | Route eligibility and stale-result behavior must agree with the canonical publication gate and decision outcomes. |
| [HOTSPOT_WORKFLOW.md](./HOTSPOT_WORKFLOW.md) | target eligibility sections | Story hotspots require `is_published`, `review_status = published`, and no safety hold; the new status must not bypass that gate. |
| [HOTSPOT_MODEL.md](./HOTSPOT_MODEL.md) | civic story target/public eligibility | Story target validation and public hotspot exposure depend on existing publication fields. |
| [PROTECTION_LIVE_ROLE_MATRIX.md](./PROTECTION_LIVE_ROLE_MATRIX.md) and [STORY PROTECTION VALIDATION MATRIX.md](./STORY%20PROTECTION%20VALIDATION%20MATRIX.md) | Story role coverage and validation cases | Existing protection evidence already notes incomplete Editor workflow characterization; new review/decision mutations need explicit actor, city-scope, and retry/dirty-state coverage. |

### Specifications to cross-check, not automatically rewrite

- [AI_INGESTION.md](./AI_INGESTION.md): distinguish editorial AI review from ingestion enrichment/suggestions and define whether Azure review shares any provider/configuration boundary.
- [SEARCH_RESULT_CARD_SPEC.md](./SEARCH_RESULT_CARD_SPEC.md) and [FRONTEND_SEARCH_INTEGRATION_SPEC.md](./FRONTEND_SEARCH_INTEGRATION_SPEC.md): update only if transparency, evidence facets, or editorial signals are proposed for search results.
- [CONTRIBUTING.md](./CONTRIBUTING.md): it is a repository engineering guide, not a civic contributor workflow specification; avoid treating it as the source for contributor submission policy.

## 10. Database Impact Review

None of the proposed entities below is present in the checked-in generated database types or repository migrations. This is a source inventory, not confirmation of the live database.

| Proposed entity | Compatibility / overlap | Conflicts and downstream impacts |
|---|---|---|
| `story_sources` | Adds structured evidence distinct from story text and civic relationships. Existing stories have tags, body, media attachments, and generic ingestion provenance, but no equivalent structured source-management table was found. | Spec names the parent table `stories`; current table is `civic_stories`. Must define ownership, versioning, source privacy/licensing, verification semantics, and contributor/editor permissions. |
| `story_reviews` | Adds per-run review history and structured AI results. Existing `review_status`, `review_notes`, `reviewed_at`, and audit logs capture only limited current state/operations, not versioned AI assessments. | Avoid confusing an AI review result with human approval. Define story version association, repeat runs, result retention, access, and which report fields are public. |
| `publication_decisions` | Adds a domain-specific immutable decision record. Existing `admin_action_logs` is the operational audit mechanism; it is not automatically equivalent to a decision ledger. | Avoid dual authoritative history. Define how edits to story content, appeals, republication, and reversals create later decisions while preserving prior records. Draft decision outcomes differ from current `approved`/`rejected`/`unpublishable` states. |
| `review_credits` | No current review-credit table or documented subscription/deposit model was found. | Clarify whether credits belong to `profiles`, `contributors`, or Auth users; monthly reset/timezone and concurrent consumption; refunds/retries; cost accounting; and separation from publication payouts. |
| `editorial_settings` | Overlaps generic/global settings and existing platform/city settings concepts. The draft specifies CEO/PLATFORM_ADMIN global access. | Decide global vs city policy, configuration history/audit, defaults, and whether settings can make AI recommendations a hard gate. Existing city-specific word minimums in the editorial spec may conflict with a global-only row. |
| `story_assertions` | Adds extracted factual/interpretive claims; no equivalent story assertion model was found. Civic relationship tables model story-to-object relations, not claim-to-evidence analysis. | Assertions are review-derived and potentially change with story versions; define provenance, human correction, replacement/deletion, and whether readers see raw AI extraction. |
| `assertion_sources` | Adds many-to-many evidence links between proposed assertions and sources. | Depends on both proposed entities and stable assertion/source versions. Define treatment of unsupported, disputed, interpretive, and changed/deleted sources; do not conflate evidence links with civic collection relationships. |

### Cross-schema naming and identity findings

- The proposal alternates among `stories`, `civic_stories`, `profiles`, and existing admin actors. Current story FK evidence associates `published_by` and documented `editor_id` with `admin_users`; the draft references `profiles` for decisions/credits and `stories` for parent references.
- `published_at` already exists; adding it again is not additive value. `current_review_id` is new and has no current consumer.
- Existing generated types do not contain the new entities or `editorial_status`; an application adopting them would also need synchronized types and all relevant views/RPC contracts.

## 11. RPC / API Impact Review

| Surface | Current repository evidence | Compatibility risk |
|---|---|---|
| Story create/edit | `app/[citySlug]/stories/create/page.tsx`, edit page, and `lib/stories/saveStory.ts` write story data directly; current editor includes `is_published`. | These paths bypass any new state machine unless submission/publication mutations are guarded centrally. |
| Moderation RPC | `admin_moderate_story` in `20261106174000_admin_story_moderation.sql`; `lib/admin/storyModeration.ts` calls it through a service-role client after app-level admin/city checks. | Separate safety and visibility function, not an editorial decision or publish RPC. Must preserve actor verification and not silently gain editorial permissions. |
| Legacy story mutation RPCs | `admin_update_story_status`, `admin_hide_story`, `admin_republish_story`, `admin_freeze_story`, and `admin_unfreeze_story` exist as files/types. `20261106220000_revoke_legacy_story_mutation_rpcs.sql` revokes execute on legacy mutators. | Do not assume they are supported publication endpoints. Their permission and deployment state must be verified before migration or retirement decisions. |
| Story read RPCs | `admin_get_stories`, `admin_get_story_details`, and city/global story listing surfaces exist in SQL/types and admin UI. | Fixed return shapes may omit source/review/decision data or continue to filter/order using old fields. |
| Search RPCs | `rpc_search` is specified and typed; `search_index_entity` appears in the search repair migration. The repair migration is documented as a draft; no `/api/search` route file was found at the expected path in this repository. | Verify actual deployed functions and route topology. Search eligibility must be updated consistently if canonical status changes. |
| Review/publication RPCs | No dedicated, checked-in end-to-end AI review, contributor submission, editorial approval, or atomic publication RPC was identified. | The draft presumes a review queue and publication-decision service that do not match an implemented path in this repository. |
| Flag/moderation API | `app/api/content/[id]/flag/route.ts` uses `content_items` and `flag_events`; story moderation uses separate `admin_moderate_story`. | Community flagging, editorial outcomes, and story safety actions are separate paths and must not be merged by naming alone. |
| Public/admin reads | City story listing, CEO story dashboard, safety dashboard, and details RPCs use different field sets. | New lifecycle fields need consistent filters/DTOs; existing list/dashboard states may omit submitted, AI-review, appeal, and declined work. |

`rpc_search` and some publication behavior are specified or represented in generated types, but this repository-level review cannot establish which definitions are deployed.

## 12. Search Indexing and Collections Impact

### Search

Current story eligibility is explicitly conjunctive: `review_status = 'published'`, `safety_hold = false`, and `is_published = true`. The `search_index` is a materialized read model and the documented trigger/reindex path calculates eligibility from those fields. Adding `editorial_status` without changing the mapping leaves it informational to search; changing only the search gate can disagree with story pages and hotspots.

The new statuses introduce ambiguity around editorial-ready versus approved, declined versus rejected/unpublishable, and archived versus hidden/unpublished. Only a state that satisfies the established publication contract should be eligible. The proposed future filters for disputed assertions, primary sources, or source diversity would be a separate search-product change and would affect result data, ranking/facets, and privacy.

### Public story and hotspot visibility

`lib/hotspots/publicEligibility.ts` requires all three current story eligibility conditions. `STORY_PAGE_MODEL.md` specifies the same public gate. A transparency report published alongside a story must use the same gate; internal review findings, draft sources, and declined stories must not become public through a new table's RLS policy.

### Collections and relationships

Story-to-story and story-to-civic-object relationships are existing narrative/collection edges. They are not equivalent to assertion-to-source evidence links. Public related-story sections, story lists, hotspot targets, and search results must consistently exclude stories that fail the existing publication and safety gate. If transparency attributes later populate collection/search facets, define whether those values are public, stable, and tied to the published story version.

## 13. Implementation Risk Register

| Risk | Severity | Probability | Mitigation |
|---|---|---|---|
| `editorial_status`, `review_status`, and `is_published` diverge | **Critical** | **High** | Select one canonical workflow state, define atomic mapping for legacy fields, and test every public eligibility consumer before rollout. |
| CITY_ADMIN decision authority conflicts with Editor approval and publication responsibilities | **High** | **High** | Resolve separation of duties and specify whether the new human decision replaces or supplements existing Editor approval. |
| Public content leaks or disappears because consumers use different status gates | **Critical** | **High** | Preserve `is_published` as visibility authority unless a coordinated replacement is explicitly approved; cover story pages, search, hotspots, and collections. |
| Applying an editorial status bypasses panorama publication guard or fails its requirements | **High** | **Medium** | Ensure future publication path evaluates existing panorama and city-toggle rules in the same transaction. |
| Search index contains stale, missing, or incorrectly visible stories | **High** | **High** | Verify trigger deployment and make indexing use the final canonical publication predicate; reconcile before/after any transition. |
| Public transparency exposes private AI findings, sources, contributor data, or reviewer identity | **High** | **Medium** | Define a public allowlist/report projection and separately authorize private source/review/decision records. |
| New editorial decline/appeal states conflict with safety holds, flags, and CEO escalation | **High** | **Medium** | Keep operational safety, community reports, editorial quality, legal review, and appeal as distinct workflows and audit domains. |
| New publication decisions duplicate or contradict admin audit logs | **High** | **Medium** | Define the decision record as the authoritative decision history and specify how immutable decisions link to operational audit events. |
| Identity references bind decisions/credits to the wrong person or role | **High** | **Medium** | Reconcile `profiles`, `contributors`, `admin_users`, and Auth IDs before defining actor ownership or policy checks. |
| AI review retries consume duplicate credits or bill without a durable result | **Medium–High** | **Medium** | Define idempotency, reservation/consumption semantics, failure/refund handling, rate limits, and cost ownership before execution design. |
| Review credits are conflated with publication compensation/budget | **High** | **Medium** | Keep contributor review usage separate from production units, city budget, sponsor credits, and payout batches unless Finance explicitly approves a relationship. |
| Existing direct story writes bypass lifecycle/audit controls | **High** | **High** | Inventory and centralize all story mutation paths before relying on new invariants; distinguish repository target contracts from deployed enforcement. |
| Trigger and migration assumptions do not match production | **High** | **Medium** | Inspect deployed schema, trigger catalog, function ACLs, RLS, and migration history before any implementation planning is approved. |

## 14. Recommended Implementation Sequence

This is a high-level future sequence only; no implementation is authorized by this assessment.

1. **Resolve specification conflicts:** decide canonical state vocabulary, Editor/CITY_ADMIN authority, outcome/appeal semantics, visibility authority, identity references, and what is public in transparency reports.
2. **Characterize the deployed baseline:** verify live story columns, constraints, views, triggers, RPCs, RLS/grants, mutation callers, and search-index migration status against this repository.
3. **Define compatibility contracts:** map legacy states and fields, preserve the financial publication transaction, separate editorial decisions from safety actions, and define audit/history invariants.
4. **Define access and data lifecycle:** specify Contributor/Editor/CITY_ADMIN/CEO/PLATFORM_ADMIN capabilities, actor identity, source confidentiality, report visibility, review versioning, and credit failure/retry behavior.
5. **Plan backend integration:** identify every writer, reader, RPC/API response, trigger, page-setting condition, and search/collection consumer that will require coordinated behavior.
6. **Plan contributor and editor workflows:** align submission, source editing, AI readiness, revision/resubmission, notifications, and decision/appeal displays with the resolved lifecycle.
7. **Plan CITY_ADMIN and governance interfaces:** align the decision console with publication, budget, compensation, audit, and CEO safety/appeal responsibilities.
8. **Plan public/search rollout and validation:** ensure public story pages, transparency reports, search, hotspots, relationships, and collections share one eligibility rule; validate legacy data and rollback behavior before broad exposure.

## Final Requirement

1. **What existing story fields appear safe to retain?**
   `review_status`, `review_notes`, `editor_id`, `reviewed_at`, `revision_notes`, `revision_submitted_at`, `published_at`, `published_by`, `is_published`, `safety_hold`, `safety_hold_notes`, `is_frozen`, `contributor_id`, and `updated_at` should be retained while their documented consumers remain. In particular, `is_published` should remain authoritative for public visibility under the current architecture.

2. **What existing story fields appear likely to be replaced?**
   `revision_requested` is the clearest deprecation candidate because it duplicates the proposed `revision_required` state. This is conditional on establishing a canonical status mapping and migrating all readers/writers; it is not safe to remove based on the draft alone.

3. **What fields require further investigation before migration decisions?**
   `flag_reason`; the deployed `review_status` values and constraints; `published_by` schema/documentation drift; the actual current use of `editor_id` and revision timestamps; and the identity mapping among `contributors`, `profiles`, `admin_users`, and Auth users.

4. **What could break if `editorial_status` is introduced without additional changes?**
   Stories may be considered published by the new field but remain hidden from existing story/search/hotspot gates, or be exposed inconsistently if a consumer switches early. Publication side effects, panorama requirements, page-settings creation, dashboard queues, audit records, safety holds, and budget/payout handling may be skipped or triggered twice. Declined, archived, and revision states may also be misrepresented by existing `review_status` consumers.

5. **Is `EDITORIAL_REVIEW_AND_PUBLICATION.md` compatible with the current platform architecture?**
   **Partially, at the principles level; not as an adoption-ready workflow contract.** Evidence-first source records, AI recommendations, transparent human decisions, and immutable decision history can fit the platform, but lifecycle states, actor identity, authority boundaries, public gates, audit responsibilities, and financial publication effects need reconciliation first.

### Final determination

**SPECIFICATION CONFLICTS MUST BE RESOLVED FIRST.**

The most important unresolved conflicts are the duplicate publication state (`editorial_status` vs. `review_status`/`is_published`), the CITY_ADMIN-versus-Editor decision boundary, inconsistent table and actor references (`stories`/`civic_stories`, `profiles`/`admin_users`), and the handling of publication effects and public visibility. The design is not ready for implementation planning until those contracts and the deployed database baseline are verified.
