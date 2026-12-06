# P3.4A Story Protection Implementation Plan

## Status and authority

**Planning only. No implementation, route change, workflow change, migration,
cleanup, or data change was authorized or performed.**

This plan follows the accepted P3.2A Dirty-State Protection Contract, P3.2B
Protection Infrastructure, P3.4 Story Protection Readiness Review,
Story Relationship Authority Review, and Story Relationship Census.

The shared protection architecture is sufficient. The plan calls for
Story-specific adapters and route configuration only; it does not call for a
new shared state model, coordinator, infrastructure capability, contract
exception, permission, or governance rule. Story-owned internal relationships
use `civic_relationships`. The populated legacy `entities` values remain
outside the Story relationship baseline; their disposition is not a
precondition for protection when the adapter uses a complete canonical
snapshot.

The existing relationship helper's incomplete error reporting is an
implementation prerequisite for trustworthy adapter state, not authorization
to redesign the relationship service. Any narrowly scoped outcome-reporting
work must be separately authorized with Story Protection implementation and
must preserve current write authority and relationship semantics.

## 1. Story Scope Decision

| Surface | Decision | Protection purpose and boundary |
| --- | --- | --- |
| City Story create: `/{citySlug}/stories/create` | **In scope** | Protect the working city create flow's local Story-row draft, canonical relationship selection, upload state, and existing publish/freeze inputs. Track row creation and relationship replacement separately. Retain the created Story ID if relationship persistence is incomplete. |
| City Story edit: `/{citySlug}/stories/{storySlug}/edit` | **In scope** | Protect the editable Story-row fields, `civic_relationships` selection, media references/uploads, and publish/freeze inputs according to their existing save operations. Existing delete action remains a distinct destructive workflow; protection must not change its authority or semantics. |
| Protected admin Story create: `/admin/stories/new` | **Deferred — exclude until separately repaired and authorized** | The current route is not a functioning create flow. Protection must not repair its placeholder handlers, component contract, or update-vs-insert behavior. Reassess and plan an adapter only after a separately authorized, usable create flow exists. |
| Protected admin Story edit: `/admin/stories/{id}/edit` | **In scope** | Protect only the row fields and hero media reference the current `saveStory` form actually edits. Do not invent a relationship editor, freeze control, or additional field coverage. |
| Admin Story list: `/admin/stories` | **Out of scope as an editor** | It is a list/navigation surface. Its links leaving an in-scope editor must consult the shared navigation guard; it receives no Story data adapter. |
| CEO Story Management: `/admin/CEO/stories` | **Out of scope** | It is moderation/management, not a content editor. Its role checks, moderation API operations, audit behavior, and Theme shell integration remain unchanged. |
| City Story detail/public display and Story list | **Out of scope as editors** | No editable Story domain is mounted here. Links that leave a protected editor must use guarded navigation. Relationship display/source convergence is a separate contract change, not part of this plan. |
| City Story safety dashboard and moderation surfaces | **Out of scope** | They expose moderation/safety actions, not content authoring. No Story adapter is added. |
| Contributor/editor-facing surfaces | **Out of scope** | No dedicated contributor-facing Story editor was found in the accepted inventory. Contributor/editor authority and references are not protection domains. Reassess only if a real editor surface is separately identified and authorized. |
| Panorama/hotspot manager | **Out of scope as a Story editor** | It manages separate panorama/hotspot records and workflows. A link from an in-scope Story editor is guarded as navigation; panorama/hotspot data is not folded into the Story adapter. |

**Scope caveat:** the in-scope city create/edit and protected admin edit routes
are separate editor families. Passing the in-scope routes does not make the
incomplete protected-create route protected or complete. Full P3.2A/P4 Story
coverage must not be claimed until that route is separately dispositioned,
made usable under its own authorization, and either covered or formally
removed from the applicable editor scope through an authorized decision.

## 2. Story Domain Map

Register a distinct adapter for each in-scope route family. Within each
adapter, register only domains actually exposed and independently persisted by
that route. Use stable editor/city/record-or-create-session identity and the
existing coordinator; do not make a single uniform Story adapter assume every
route edits the same fields.

| Domain | City create | City edit | Protected admin edit | Confirmation boundary |
| --- | --- | --- | --- | --- |
| Story row: content, metadata, neighborhood, sponsor fields and route-exposed scalar values | One insert request | One update request | Existing `saveStory` update and its actual field set | Confirm only the fields/record operation the existing route submitted and the response can verify. A row confirmation does not confirm relationships or uploads. |
| Relationships | Outgoing `civic_relationships` set after row creation | Outgoing `civic_relationships` set | Not edited by this route; no relationship domain | Independent domain, complete baseline read and independently confirmed replacement. Canonical tuple set is `(to_type, to_id)` for the Story `from_type/from_id`; normalize deterministically without changing ordering semantics in storage. |
| Media upload | Track each in-flight/completed Story image or 360 upload offered by the form | Same | Track the hero-image upload if initiated by the form | Upload completion confirms storage upload only. It does not confirm a Story-row URL reference. Do not auto-delete uploaded objects on navigation or row failure. |
| Media references | Hero/360 URL values included in Story-row write | Hero/360 URL values included in Story-row write | Hero URL included in `saveStory` | Reference is clean only when the corresponding row operation is confirmed. Upload and reference outcomes remain distinct. |
| Publish input | `is_published` within the row operation | `is_published` within the row operation | `is_published` within the existing row operation | Dirty local intent until the existing row operation confirms it. Preserve the current published-panorama database requirement and surface rejection. |
| Freeze input | `is_frozen` within the row operation | `is_frozen` within the row operation | Not exposed by current form | On city routes, it is part of that row domain's submitted snapshot. Do not add a protected-admin freeze control. |
| Separate moderation/lifecycle | None in authoring form | None in authoring form | None in this form | CEO/city moderation operations remain outside these adapters and retain their existing server authorization, audit, and response paths. If a separate authorized operation is later integrated into an editor, track its in-flight/result state independently; it cannot clean other domains. |

The Story row may be one persistence request but contains multiple UI fields;
for this plan, those fields form one row-write domain unless the existing route
already persists them independently. Do not claim a row-domain success if
confirmation is absent. Relationships and uploaded objects/references are
independent. There is no cross-domain transaction or rollback.

## 3. Relationship Protection Plan

### Authority and baseline

1. Read the complete outgoing Story relationship set from
   `civic_relationships`, filtered by `from_type = 'story'` and the current
   Story ID. On create, there is no persisted relationship baseline until the
   new Story ID is confirmed.
2. Establish `clean` only after a complete, error-checked read. A failed,
   incomplete, or malformed read is a load failure; never substitute an empty
   set or baseline legacy fields.
3. Compare the selected/current canonical set with the loaded/submitted
   baseline using a stable normalized set of `(to_type, to_id)` pairs. Additions
   and removals are both dirty. Preserve the editor's current approved
   selectable target types; do not expand them or silently drop unsupported
   existing edges.
4. The accepted census found 8 canonical edges across 2 Stories, all endpoints
   resolving at census time. These counts are evidence, not a permanent
   assumption; load each record's current complete set at runtime.

### Write and outcome handling

- Keep the Story row and relationship replacement as separate save domains.
  Never advance the relationship baseline because the Story row succeeded.
- The current replacement is delete-then-insert, not transactional, and its
  helper does not reliably surface the delete result. Before adapters can
  claim a relationship save, separately authorized, narrowly scoped work must
  ensure the caller can distinguish complete confirmation, definitive
  rejection, and unknown/partial result. Preserve the existing direct Story
  write path and permission boundary; do not broaden the generic governed RPC
  allowlist to include Story.
- On a definite replacement failure, retain the user's selection and report
  failure/partial save according to confirmed effects. On timeout, lost
  response, or otherwise ambiguous result, mark the domain `unconfirmed`.
  Reconcile by a fresh complete read before another replacement; do not
  automatically replay the non-idempotent delete/insert.
- A confirmed replacement advances only the relationship baseline. It does
  not clean the Story row, media upload/reference, publication, or freeze
  domain.
- For create, if the Story row insert is confirmed and the relationship
  replacement fails or is unknown, retain the created ID and show a
  partially-saved Story. Never retry the create as a way to retry links.

### Dirty-state mapping

| Protection state | Relationship interpretation |
| --- | --- |
| Clean | Full authoritative set loaded successfully; current set equals it; no relationship operation is pending or uncertain. |
| Dirty | Any selected target or removal differs from that baseline. |
| Saving | Relationship replacement is in flight; prevent duplicate replacement and ordinary in-app exit while practical. |
| Saved | The specific replacement has valid confirmation; update only this domain's baseline. |
| Partially Saved | Another Story domain is confirmed while relationship persistence is not, or a create row is confirmed but its relationships are not. |
| Failed | A definitive response establishes a failed operation; keep the selection dirty and visible. |
| Unconfirmed | A dispatched operation may have changed the set, but confirmation is absent/ambiguous. Reconcile before another write. |
| Retry Pending | Not used unless a future separately approved relationship operation provides a real idempotency contract and exact payload/key. No generic retry is introduced. |
| Abandoned | User explicitly leaves; do not imply canonical edges were rolled back or clean. Re-read on re-entry. |

## 4. Legacy Field Disposition Plan

| Field/store | Plan | Protection boundary |
| --- | --- | --- |
| `civic_stories.related_place_ids` | **Ignore for protection; preserve existing stored values and existing reads until separately authorized contract work.** Census: 0 values. | Never use as an alternate baseline or write it alongside `civic_relationships`. |
| `civic_stories.related_entity_ids` | **Ignore for protection; preserve.** Census: 0 values. | Never use as an alternate baseline or mirror canonical entity edges into it. |
| `civic_stories.related_event_ids` | **Ignore for protection; preserve.** Census: 0 values. | Never use as an alternate baseline or mirror canonical event edges into it. |
| `civic_stories.related_moment_ids` | **Ignore for protection; preserve.** Census: 0 values. | Never use as an alternate baseline. `moment_stories` remains Moment-owned and must not be changed by Story save/protection. |
| `civic_stories.cross_city_links` | **Preserve existing behavior; display-only/legacy, not an internal relationship domain.** Census: 0 populated values; current detail read remains. | Do not convert to internal civic edges or include in the canonical dirty snapshot. External-link meaning requires separate contract authorization. |
| `civic_stories.entities` | **Preserve values; ignore for protection; cleanup candidate for separate decision.** Census: 17 UUID entries on 11 Stories, 13 resolve in `civic_entities`, 2 do not. Semantics remain uncertain. | Do not display as authoritative, backfill, clear, retire, or include in the Story relationship baseline under this plan. A separate disposition is needed only before cleanup/retirement, not before a canonical `civic_relationships` protection baseline. |
| `moment_stories` | **Preserve as Moment-owned authoritative association.** Census: 0 current rows. | Story adapters do not read/write/replace it as Story outgoing relationships. |

No schema deletion, synchronization, backfill, display-source convergence, or
data cleanup is in this plan. The census recommends deciding the fate of
`entities`; this is a separate data/contract workstream, not a prerequisite to
protecting the accepted canonical relationship domain.

## 5. Publish and Freeze Plan

- Treat local `is_published` input as dirty within the Story-row domain until
  the route's existing Story-row save confirms the submitted value.
- Do not auto-publish on navigation, convert moderation actions into form
  saves, or change which roles can publish. CEO/city moderation API actions
  remain separate operations with their existing server authorization and
  audit behavior.
- Preserve the database's qualifying-panorama requirement for publication.
  A rejected publish remains failed/dirty; protection must surface the current
  validation/response, not bypass the constraint or mark publish intent clean.
- On city create/edit, `is_frozen` is an existing row-form field. Track it in
  the Story-row save snapshot and confirm it only with that save. Protected
  admin edit does not currently expose freeze; do not add it.
- If an existing, separately authorized freeze operation is later surfaced in
  an editor, track only its own in-flight/result state. Its success cannot
  clear content, relationships, media, or other workflow dirtiness.
- Freeze, publish, moderation, submit/approval/rejection, and safety actions
  do not become protection authority. No new submit/approval workflow is
  inferred or added.

## 6. Media Protection Plan

| Concern | Planned treatment |
| --- | --- |
| Hero image / 360 image URL fields | Treat the URL/reference as part of the Story-row draft and row confirmation. Track only fields exposed by the route. |
| Story image and 360 uploads | Track upload-in-progress and upload outcome independently from row-reference state. An uploaded object with no confirmed Story reference is partial/unresolved work. |
| Upload failure or uncertain result | Preserve the selected local input/state and show the actual result. An ambiguous upload is unconfirmed; do not silently assume it failed, clear the reference, or automatically upload again. |
| Upload success, later row failure | Keep upload success separate from Story-row failure. Do not delete the object automatically; no cleanup/rollback behavior is authorized. |
| Panorama records and hotspot references | Exclude their persistence domains from Story adapters. The Story editor's Manage Panoramas link is guarded navigation; the panorama/hotspot manager keeps its own existing owner, authorization, and save semantics. |
| Leaving while upload/reference is unresolved | Show whether the upload, Story reference, or both are confirmed. Leaving does not roll back stored objects or attach them to a Story. Reconcile on re-entry as applicable. |

No upload route, storage bucket, panorama workflow, hotspot behavior, or
published-panorama requirement is changed by the plan.

## 7. Story Navigation Protection Plan

All in-scope editor domains use the existing shared coordinator and the same
Stay/Leave policy. No auto-save is introduced. **Supported** below means the
path should be routed through existing shared guarded primitives and must
pass validation before release; it is not a claim that current Story routes
already do so.

| Navigation path | Target | Planned status |
| --- | --- | --- |
| Cancel buttons | City list/detail as currently intended | **Supported after guard integration.** Cancel is not implicit discard; Stay retains all inputs. |
| Story list/detail/admin-list links | Route away from current editor | **Supported after guard integration** for app-managed same-tab links. Preserve destination and authorization. |
| Shell links | Existing admin shell destinations | **Supported after shared coordinator integration.** Keep provider independent from conditional shell chrome/identity rendering. |
| Programmatic navigation | Cancel, successful-save redirect, create redirect, any current editor push/replace | **Supported after wrapping every exit.** Redirect only when the relevant route domains are confirmed; partial/unknown work stays protected. |
| Panorama manager link | Existing panorama route | **Supported as guarded navigation.** Its editing and save domains remain outside the Story adapter. |
| Back/forward | Browser history route changes | **Conditional on supported-browser/Next.js validation.** Preserve history semantics; no unsupported history monkey-patching or push-loop workaround. |
| Reload/tab close | Browser exit | **Best effort.** Register native `beforeunload` only while unsafe state exists. Browser wording/suppression and OS termination cannot be controlled or guaranteed. |
| Same-tab external navigation | Cross-origin or unmanaged link | **Best effort** via native unload warning where applicable; validate supported browsers and document limitations. |
| Future shell navigation / City Context | Not part of current Story implementation scope | **Deferred.** No City Context or shell behavior change. Before P4, apply the accepted P3.2A/P3.2B gate: no context switch may activate where a supported dirty-editor path cannot reliably warn. |
| Leave after partial/unknown operation | Any guarded exit | **Supported after validation.** Explain known committed versus unsaved/unknown domains. Leave does not rollback data or resolve uncertainty. |

Stay must preserve the editor state without writes. Leave must be explicit and
must not claim that any unsaved or unknown domain was saved. While a write is
in flight, prevent duplicate submissions and ordinary in-app exit where
practical. On re-entry, establish a fresh persisted baseline; do not treat
unmount or navigation as confirmation.

## 8. Protected Create Disposition

**Decision: EXCLUDE FROM INITIAL IMPLEMENTATION SCOPE; repair first only under
separate authorization.**

`/admin/stories/new` currently has placeholder setters that throw, a
`StoryEventsForm` prop mismatch, and a save path that updates rather than
inserts. An adapter cannot make that flow usable or provide truthful dirty/save
semantics. Do not partially protect it, silently fix it as part of protection,
or advertise it as covered.

Before it can be reconsidered:

1. Obtain separate authorization to repair or replace the create workflow,
   including its form contract, insert semantics, and existing role boundary.
2. Validate that the resulting route is independently usable and its fields,
   persistence domains, relationships, media, publication, and freeze behavior
   are explicitly defined without changing authority.
3. Produce a route-specific adapter plan or an approved amendment to this
   plan, then implement/test that adapter under its own authorization.
4. Do not claim full Story editor coverage until its status is resolved under
   the applicable P3.2A/P4 acceptance decision.

## 9. Story Validation Plan

Validation uses the existing test/build/lint setup when implementation is
separately authorized. Add focused tests for introduced adapter behavior and
use integration/browser tests for persistence and navigation outcomes; do not
add tooling solely for this plan.

### Unit tests

- Each route-family adapter registers stable, non-colliding Story/domain keys;
  refuses edits before baseline initialization; initializes only after a
  successful complete load; and deactivates without treating unregister as a
  save.
- Normalized Story-row and relationship snapshots detect add/remove/change,
  restore-to-baseline, nullable values, and invalid local input under P3.2A's
  native number/date exceptions.
- Relationship snapshots compare the complete canonical outgoing set
  deterministically and do not read from legacy fields or `moment_stories`.
- Domain transitions cover clean, dirty, saving, saved, failed, partially
  saved, unconfirmed, and abandoned; retry-pending is absent unless an actual
  approved idempotent retry protocol is introduced.
- Confirmation advances only the operation's domain and only the submitted
  snapshot; edits made while saving remain dirty after confirmation.

### Integration tests

- City create: confirmed insert plus confirmed relationship replacement;
  confirmed insert plus relationship rejection; and ambiguous relationship
  outcome. Verify record ID retention and no duplicate create on relationship
  retry/reconciliation.
- City edit: row success with relationship failure/unknown, relationship
  success with later route navigation, and independent baseline updates.
- Relationship load errors, incomplete/malformed results, delete errors,
  insertion errors, empty sets, and read-back reconciliation never become a
  false clean baseline or silent success.
- Protected admin edit: only its existing row/media-reference fields are
  tracked; no relationship or freeze domain is fabricated; save confirmation
  matches the actual `saveStory` response.
- Upload: pending, definite failure, success with unsaved row reference,
  row-save failure after successful upload, and unknown upload result. Assert
  no automatic deletion or replay.
- Publish: confirmed value, definite rejection including panorama constraint,
  and unknown response. No bypass or automatic publication.
- Freeze: city-form row value tracked with row save; no new protected-admin
  freeze control; any separately authorized lifecycle operation remains
  isolated from other domain baselines.

### Browser and navigation tests

On the supported browser and Next.js matrix, cover Stay/Leave for Cancel,
Story list/detail/admin links, shell links, programmatic redirects, and
panorama navigation; browser back/forward; reload; tab close; and same-tab
external navigation. Verify:

- clean editors navigate without prompts;
- dirty state prompts and Stay preserves all entered content and selections;
- Leave accurately distinguishes saved, dirty, failed, and unknown work;
- saving blocks duplicate submit and ordinary in-app exit where practical;
- partial/unknown outcomes do not disappear on navigation or get described as
  rolled back;
- no auto-save or automatic non-idempotent retry occurs;
- `beforeunload` is treated as best-effort, not a guaranteed browser/OS
  safeguard.

If a supported route/history/browser path cannot meet the contract, document
it as a release blocker; do not claim that path protected or enable dependent
future context switching.

### Role and regression tests

- Verify current route access decisions and existing API/RLS outcomes for the
  same authorized/unauthorized test actors before and after the integration.
  Do not add grants, route guards, role helpers, or permissions as part of
  protection.
- Verify CEO/city moderation and audit behavior remains unchanged and is not
  triggered by editor dirty-state operations.
- Verify existing publish/freeze authority and the published-panorama rule
  remain unchanged.
- Verify the protected-create route is not reported as protected while
  deferred.

## 10. Story Rollout Strategy

Each numbered item is an independently reviewable implementation/deployment
unit after implementation is separately authorized. No unit expands shared
protection infrastructure or Story governance.

| Phase | Independent unit | Gate before proceeding | Rollback boundary |
| --- | --- | --- | --- |
| P3.4A.1 | Confirm implementation authorization, supported browser matrix, exact in-scope field snapshots, and observable operation confirmations. If necessary, make narrowly scoped Story relationship outcome reporting usable without changing the existing writer/authority. | Complete canonical reads fail closed; row/relationship/upload confirmations can be classified as confirmed, definitive failure, or unknown; permissions and direct Story write path remain unchanged. | Revert only Story-specific result-reporting integration. Do not reverse persisted rows, edges, or uploads. |
| P3.4A.2 | Add/test the city Story edit adapter and guarded navigation. | Unit/integration tests pass for complete baselines, independent row/relationship domains, partial/unknown outcomes, and all edit-route exits. | Remove/disable only the city edit adapter/guard wiring; leave editor and persisted data unchanged. |
| P3.4A.3 | Add/test the city Story create adapter and guarded navigation. | Confirmed insert retains its ID; relationships and uploads remain separate; no duplicate create after an ambiguous result; create redirects only after required domains are confirmed. | Remove/disable only city create protection wiring; never delete created Stories, edges, or media. |
| P3.4A.4 | Add/test the protected admin Story edit adapter and guarded navigation. | Its actual field/save contract is covered; no fabricated relationship/freeze behavior; protected-admin role behavior is unchanged. | Remove/disable only protected-edit adapter/guard wiring; retain any persisted Story updates. |
| P3.4A.5 | Cross-route browser/role/acceptance validation and any route-specific defect correction within the separately authorized scope. | Full navigation and role matrix passes; publication/freeze constraints unchanged; no unresolved false-clean or false-confirmed case. | Disable only affected Story adapter wiring and block its protection-complete claim; never reverse business data. |
| P3.4A.6 | Separately authorized protected-create repair and protection, if approved. | Independent workflow approval, usable create route, explicit field/domain contract, route-specific tests and full acceptance. | Roll back only the separately implemented create workflow/protection per its approved plan; protection rollback must not erase data or silently undo the workflow repair. |

The protected-create unit is not a prerequisite to deploy a clearly labeled
subset to working routes, but it is a blocker to claiming complete applicable
Story editor coverage until separately resolved. No feature flag or new
deployment infrastructure is proposed. If an implementation cannot be
isolated for a route without changing unrelated protection behavior, stop and
revise the implementation plan before proceeding.

## 11. Story Acceptance Gate Matrix

| Gate | Required evidence | Acceptance condition |
| --- | --- | --- |
| Scope and authority | Accepted route/domain matrix; canonical relationship authority | Each route is explicitly in scope, deferred, or out of scope. Story editors baseline/write `civic_relationships`; legacy and Moment-owned stores are not silently included. |
| Baseline integrity | Successful full-load tests and failure-path tests | No editor/domain initializes clean from missing, partial, stale, or failed data. |
| Persistence outcomes | Row, relationships, upload, and reference integration tests | Confirmed, failed, partial, and unconfirmed results remain distinct; no cross-domain false-clean status or unsafe automatic retry. |
| Workflow neutrality | Publish/freeze/moderation tests and authorization regression results | No change to publication, freeze, moderation, editorial, contributor, or role authority; database constraints remain effective. |
| Media boundaries | Upload/reference and panorama-link tests | Upload is not mistaken for attachment; panorama/hotspot data remains separate; no rollback/deletion is inferred. |
| Navigation | Supported-browser/Next matrix | All claimed supported paths pass Stay/Leave behavior; reload/close limitations are documented as best effort; unsupported paths block acceptance claims and dependent P4 context switching. |
| Route coverage | Per-route adapter tests | City create, city edit, and protected admin edit pass their own domain matrix. Protected admin create remains visibly deferred until separately resolved. |
| No-regression/roles | Existing authorization and workflow test matrix | No access expansion, permission change, workflow change, or unintended route destination change. |
| Rollback readiness | Route-isolated rollback check | Story adapter wiring can be removed without reverting persisted Story/relationship/media data or affecting other civic adapters. |
| Final program status | All above gates plus explicit protected-create disposition | Declare only the routes actually validated. Do not mark full Story Protection/P3.2A coverage complete while a relevant editor remains unresolved. |

## Required Final Answers

1. **Which Story surfaces will receive protection?** City Story create, city
   Story edit, and protected admin Story edit, each with a separate
   route-specific adapter.
2. **Which Story surfaces are deferred?** Protected admin Story create is
   excluded until separately repaired and authorized. CEO management,
   safety/moderation surfaces, detail/list surfaces, and panorama/hotspot
   management are out of scope as editors; navigation from a protected editor
   to them is guarded.
3. **Which Story domains will be tracked?** Per-route Story-row fields;
   canonical relationships where that route edits them; upload and media
   reference outcomes separately; and existing publish/freeze inputs only
   where exposed. Separate moderation operations are not folded into editor
   saves.
4. **How will Story relationships be protected?** Establish an error-checked,
   complete `civic_relationships` outgoing-set baseline; track additions and
   removals independently; classify partial/unknown outcomes accurately; and
   reconcile before any new replacement after an ambiguous result. Do not
   broaden the generic governed RPC or use legacy fields.
5. **What happens to legacy fields?** Preserve existing data/behavior; ignore
   legacy arrays as protection baselines or write targets. Keep
   `cross_city_links` separate from internal edges. Keep `entities` unchanged
   and outside protection pending a separately authorized disposition.
   `moment_stories` remains Moment-owned.
6. **How are publish and freeze managed?** Track existing local inputs until
   their current row operation confirms them; preserve database constraints
   and existing authority. Moderation/separate lifecycle actions remain
   separate and never clear unrelated domains. Do not add freeze to protected
   admin edit.
7. **How are media uploads managed?** Track upload progress/result separately
   from the Story-row media URL/reference. Upload success is not attachment;
   no automatic cleanup, replay, or rollback. Panorama/hotspot persistence is
   out of scope.
8. **What happens to the incomplete protected-create route?** Exclude it from
   initial implementation. Repair/replacement and its adapter require
   separate authorization; no full-coverage claim until resolved.
9. **What validation gates are required?** Adapter/unit transitions,
   integration tests for complete reads and independent partial/unknown
   outcomes, browser navigation on supported browsers, role/authorization
   regression tests, media and publish/freeze constraint tests, and an
   explicit protected-create disposition.
10. **What rollout sequence is recommended?** P3.4A.1 operation/baseline
    readiness; P3.4A.2 city edit; P3.4A.3 city create; P3.4A.4 protected
    admin edit; P3.4A.5 cross-route browser/role acceptance; P3.4A.6 separately
    authorized protected-create repair/protection if approved.
11. **What must happen before Story Protection is accepted?** All claimed
    routes need trustworthy per-domain baselines and outcomes, no false-clean
    partial states, validated supported navigation and unchanged authorization
    and workflow behavior. Full applicable Story coverage additionally
    requires the protected-create route to be resolved rather than silently
    omitted.
12. **What is the recommended next step?** Accept or amend this scope and
    authorize P3.4A.1 implementation readiness/outcome reporting as a separate
    implementation phase. No implementation authorization is implied by this
    plan.

## Required Final Statement

No implementation was performed.

This document defines the implementation strategy for Story Protection only.

No Story behavior, Story workflow behavior, publication behavior, governance
behavior, authorization behavior, authentication behavior, protection
behavior, Theme behavior, or City Context behavior was changed.
