# P3.4 Story Protection Readiness Review

## Status and scope

**Assessment only. No implementation, data conversion, migration, or behavior
change is authorized or performed.**

The accepted Protection Acceptance Program, P3.2A Dirty-State Protection
Contract, and P3.2B Protection Infrastructure remain authoritative. This
review evaluates Story integration against those contracts and the current
workspace source. It does not change Story governance, editorial workflow,
publication authority, contributor authority, permissions, City Context,
Theme, or protection infrastructure.

## Executive assessment

**Readiness: CONDITIONALLY READY.**

Story fits the existing protection model through Story-specific adapters and
the current shared coordinator; no protection architecture or infrastructure
change, contract exception, governance change, or publication/editorial
workflow change is indicated. The current Story routes are not protected,
however, and have materially different write paths. Before implementation is
authorized, the relationship source of truth and route scope must be settled,
and adapters must be able to distinguish confirmed writes from partial or
unknown outcomes without claiming to repair incomplete existing editors.

The shared contract already requires separate coverage for the city-slug and
protected `/admin` Story flows, and expressly excludes silently repairing
incomplete or broken Story flows. See the [P3.2A Story contract](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md#L237)
and [shared protection model](lib/protection/types.ts).

## 1. Story Editor Inventory

| Surface | Owner and role access | Guard and persistence path | Protection status |
| --- | --- | --- | --- |
| City-slug Story create: `/{citySlug}/stories/create` | City-slug editor. The page has no route-level identity or role guard. It uses the browser Supabase client; actual write access is therefore subject to database policy, whose role matrix is outside this source review. | Inserts one `civic_stories` row, then replaces `civic_relationships`; uploads use separate API routes. On success it routes to the Story edit page. | No Story protection boundary or adapter. |
| City-slug Story edit: `/{citySlug}/stories/{storySlug}/edit` | City-slug editor. No route-level identity or role guard is present; writes use the browser Supabase client and database policy. | Updates the Story row, replaces relationships, and can delete the Story. Save and Cancel use direct router pushes. | No Story protection boundary or adapter. |
| City Story detail/list | The [Story detail page](<app/[citySlug]/stories/[storySlug]/page.tsx>) links to Edit and displays contributor/editor IDs and workflow fields. The [city Story list](<app/[citySlug]/stories/page.tsx>) links to Create, View, and Edit. | Read surfaces; they do not themselves save Story fields. The detail page is not a protected editor. | No protection integration. |
| Protected admin Story list: `/admin/stories` | Admin table. The admin layout requires an admin context; create/edit controls are gated by the existing `canCreate`/`canEdit` role helpers. The table links to the custom Story routes below. | List/read path through the generic admin table. | Not an editor by itself. |
| Protected admin Story create: `/admin/stories/new` | Admin route under the protected admin layout. | A page exists, but its form setters are placeholder functions that throw; its `StoryEventsForm` props do not match that component's interface, and `saveStory` performs an update rather than an insert. This is not a usable create flow in the current source. | No adapter. Do not treat protection as a repair for this incomplete page. |
| Protected admin Story edit: `/admin/stories/{id}/edit` | Admin route; the protected layout requires an admin context. The page renders `AdminStoryToolbar` and the edit form. | Loads a Story server-side; client form calls `saveStory` to update the Story row. It does not manage unified relationships or freeze state. | No Story protection adapter. |
| CEO Story Management: `/admin/CEO/stories` | [CEO layout](<app/admin/CEO/layout.tsx>) requires platform-admin access. | Story table/drawer, moderation controls, and audit history. This is management/moderation, not a content editor. Moderation is sent through the admin moderation API. | Theme protection wraps the CEO shell, but there is no Story editor adapter on this surface. |
| City Story safety dashboard | City-admin route is scoped by the city-admin layout; the safety endpoint resolves the requested city before reading Stories. | Lists Story publication/freeze/review/safety fields and exposes the role-filtered moderation controls. It does not edit Story content. | Not a Story editor. No Story adapter. |
| Contributor/editor-facing surfaces | Story rows contain `contributor_id` and `editor_id`; contributor management can display related Stories. No dedicated contributor-facing Story editor or editor-specific Story authoring route was found in the repository source inventory. | These references are not edited by the Story forms examined here. | No additional editor adapter identified. |

Primary route evidence: [city create](<app/[citySlug]/stories/create/page.tsx>),
[city edit](<app/[citySlug]/stories/[storySlug]/edit/page.tsx>),
[protected create](<app/admin/(protected)/stories/new/page.tsx>),
[protected edit page](<app/admin/(protected)/stories/[id]/edit/page.tsx>),
[protected edit client](<app/admin/(protected)/stories/[id]/edit/EditStoryClientWrapper.tsx>),
[admin layout](<app/admin/(protected)/layout.tsx>), and
[CEO Story page](<app/admin/CEO/stories/page.tsx>).

## 2. Story Persistence Domain Assessment

| Persistence domain | Current persistence boundary | Assessment |
| --- | --- | --- |
| Story row: content, metadata, sponsor fields, and media references | One `civic_stories` row. Fields include title, slug, summary, body, category, tags, year, date range, neighborhood, sponsor fields, hero/360 URLs, and publication/freeze values. | City create/edit write these fields together in one row operation. Protected edit uses a different field set through `saveStory`; it does not persist all fields exposed by the city editor. A confirmed row write confirms only this row operation. |
| Relationships | `civic_relationships` rows keyed by `from_type`/`from_id`; the city editor loads and replaces the Story's relationship set separately from the Story row. | Replacement is a delete followed by an insert, not one transaction. The helper does not check the delete result; its read helper also does not surface read errors. A Story row can therefore be saved while relationship state is unresolved or partially changed. |
| Legacy/denormalized references | The Story row also has fields such as `related_place_ids`, `related_entity_ids`, `related_event_ids`, `related_moment_ids`, `cross_city_links`, and `entities`. The detail page displays several of these, while the city editor uses the unified relationship selector. | There are multiple representations of related records in the current schema/surfaces. Which representation is authoritative for each relationship and whether they are synchronized must be confirmed before a Story adapter claims a clean baseline. |
| Media uploads and attachments | Story images/360 images are uploaded through separate routes to storage buckets; the returned URL is then held in editor state and later written to the Story row. Panorama/hotspot management uses its own routes and records. | Upload success is independent of the later Story-row save. A stored object can remain even if the user leaves or the row save fails. Track upload and row-reference confirmation separately; do not infer attachment from upload completion. |
| Publication and freeze | `is_published` and `is_frozen` are Story-row fields. City create/edit include both in their row writes; protected edit exposes `is_published` but not `is_frozen`. Separate moderation endpoints/RPC definitions also exist. | The UI paths do not share one lifecycle boundary. Protection must track the actual route's submitted fields and must not infer that a moderation or freeze action saved other editor domains. |
| Workflow, attribution, and safety fields | The Story row includes review/revision fields, safety-hold fields, author/contributor/editor references, and publication metadata. Moderation operations use separate server/API and audit paths. | The content forms do not edit contributor/editor authority or the review metadata. Do not fold these fields into a Story draft or change their authority as part of protection. |

Evidence: [generated Story row type](lib/database.types.ts#L1541),
[relationship helper](lib/joinTables.ts), [city create](<app/[citySlug]/stories/create/page.tsx>),
[city edit](<app/[citySlug]/stories/[storySlug]/edit/page.tsx>),
[admin save helper](lib/stories/saveStory.ts), [Story image upload](<app/api/upload/story-image/route.ts>),
[Story 360 upload](<app/api/upload/story-360/route.ts>), and
[panorama management helper](lib/admin/panoramas.ts).

### Partial-save boundaries

- City create: Story-row insert, relationship replacement, and any prior media
  upload are separate operations. A relationship failure does not roll back an
  inserted Story.
- City edit: Story-row update, relationship replacement, and media uploads are
  separate. The editor can redirect only after the relationship helper returns;
  that does not make the earlier row write transactional with it.
- Protected edit: `saveStory` updates the Story row and redirects; it does not
  save relationships. Its update does not request a returned row/record
  confirmation.
- Protected create: current source does not establish a successful create
  persistence path.

## 3. Workflow Compatibility Assessment

| Workflow | Current interaction | Protection boundary |
| --- | --- | --- |
| Create | City create inserts a Story and then replaces relationships. Protected admin create is incomplete as described above. | Track row creation and relationship persistence independently; do not report the whole operation saved after only the insert. No automatic replay of a create after an unknown result. |
| Save | City edit saves Story-row fields and then relationships. Protected edit saves a different Story-row field set. | Track only the operations actually used by that route. Keep field inputs and unresolved relationship state on failure or uncertainty. |
| Publish | City and protected forms expose `is_published` as a local checkbox included in their Story-row save. Separate moderation operations also exist. A database trigger requires a qualifying published panorama. | A local publish choice is dirty until the existing row operation confirms it. Moderation remains its own server-authorized workflow. A rejected publish (including the panorama constraint) must remain failed/dirty; protection does not grant publication authority or change the constraint. |
| Freeze | City create/edit expose `is_frozen` in their row operation; protected edit does not expose it. Freeze/unfreeze RPC definitions write the flag and audit log, but the reviewed application code does not invoke those RPCs. A migration revokes their client-role execution. | Track the city form's freeze choice as part of the row save. If a separate authorized freeze operation is used, track it independently; it must not clear other dirty domains. Do not create a replacement freeze workflow. |
| Submit, approval, rejection | Story records contain review/revision fields. The reviewed authoring forms do not expose a submit/approve/reject workflow. CEO/city management controls cover moderation operations such as unpublish, hide, safety hold, and escalation; these are not Story-authoring controls. | No inferred submit/approval/rejection state. If additional workflow surfaces exist outside the reviewed source, they require separate evidence and must retain their current authority. |

**Governance-neutrality answer: Yes.** Protection can remain a client-side
loss-prevention mechanism: observe local changes and write outcomes, block or
warn on navigation, and preserve local state. It must not authorize saves,
grant publication/freeze permissions, change editorial decisions, or convert
moderation into an editor save.

Evidence: [Story publish form](components/stories/StoryPublishForm.tsx),
[city freeze/publish fields](<app/[citySlug]/stories/[storySlug]/edit/page.tsx>),
[moderation controls](components/admin/StoryModerationControls.tsx),
[Story moderation operations](lib/admin/storyModerationTypes.ts),
[freeze RPC](supabase/rpc/admin_freeze_story.sql),
[freeze RPC grants migration](supabase/migrations/20261106220000_revoke_legacy_story_mutation_rpcs.sql),
and [published-panorama requirement](supabase/migrations/20261113190400_city_panorama_requirement.sql#L100).

## 4. Dirty-State Compatibility Assessment

Story can use the P3.2A states without a new state model, but must report state
per actual persistence domain and route family.

| Protection state | Story mapping |
| --- | --- |
| Clean | Loaded baseline is established for every domain the editor can change; no pending operation or unresolved upload/relationship result remains. Do not infer clean from an empty relationship list when its load failed. |
| Dirty | Any content, metadata, sponsor, media-reference, relationship, publish, or freeze input differs from its loaded baseline. An upload in progress or stored upload not yet confirmed referenced by the Story remains unresolved. |
| Saving | A Story-row write, relationship mutation, upload, or separate moderation/freeze operation is in flight. Prevent duplicate submission and ordinary in-app exit while it resolves, following the existing contract. |
| Saved | Only the domain with a valid confirmation advances its baseline. Current row update paths do not consistently return the affected Story for confirmation; relationship delete confirmation is not surfaced by the helper. These gaps prevent claiming a stronger confirmation than the current response provides. |
| Partially Saved | For example, Story-row write confirmed but relationship replacement or media-reference save is not confirmed; or upload completed while its Story reference remains unsaved. |
| Failed | A definitive response establishes that the current operation did not succeed. Preserve its input. An ambiguous network/server outcome is not a definitive failure. |
| Unconfirmed | A dispatched write/upload may have committed but has no trustworthy confirmation. Reconcile from persisted state before another relationship write or create attempt. |
| Retry Pending | No general Story idempotent retry protocol is present in the reviewed flows. Do not create a retry key or replay automatically. Keep an ambiguous operation unconfirmed and reconcile; use retry-pending only if a future operation already has an authorized, same-key/same-payload protocol. |
| Abandoned | User explicitly confirms leaving. Abandon only local/unconfirmed tracking as specified by the contract; already committed Story, relationship, or upload data is not rolled back. |

This mapping follows the [P3.2A state definitions](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md#L32)
and its [partial-save rules](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md#L149)
and [retry rules](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md#L176).

## 5. Story Relationship Assessment

- The city editor reads and writes unified relationships in
  `civic_relationships`, with `from_type = story`; its selector currently offers
  event, entity, artifact, and Story targets.
- The relationship helper replaces the full set with a delete followed by an
  insert. The two operations are not transactional, and the delete response is
  ignored. Relationship load errors are also not returned to the caller.
- The editor's available targets do not exactly match the legacy/denormalized
  reference fields exposed on `civic_stories` and displayed by the detail
  page. Neighborhood is also stored as a Story-row string, not represented by
  the shown selector as a relationship.
- Protected admin edit does not load or save the city editor's unified
  relationship set; its Story events component is rendered with an empty list.
- Contributor/editor IDs are Story-row references, not relationship selections
  changed by either reviewed editor.
- Panorama/media records are separately managed, not part of this relationship
  replacement.

**Relationship readiness condition:** before implementation, confirm the
authoritative representation and expected read/write coverage for each Story
relationship. Protection itself must not migrate, synchronize, or rewrite
relationships. Its adapter must preserve independent outcomes and must not
mark the domain clean when the current persistence result is unknown.

Evidence: [relationship selector](components/relationships/RelationshipSelector.tsx),
[relationship persistence](lib/joinTables.ts),
[city Story detail](<app/[citySlug]/stories/[storySlug]/page.tsx>),
[protected Story editor](<app/admin/(protected)/stories/[id]/edit/EditStoryClientWrapper.tsx>),
and [Story row fields](lib/database.types.ts#L1541).

## 6. Freeze and Publish Assessment

### Publish

- In the city and protected editor forms, the publish checkbox is local input;
  the existing Story-row save includes its value. It is dirty until that
  operation is confirmed.
- The city/CEO moderation control path is a separate server-authorized
  operation with its own response and audit result. It must not clean content,
  relationship, or media domains.
- A database rule requires a qualifying panorama when a Story is published.
  Protection must preserve the existing rejection and surface it as a failed
  or unresolved operation; it must not bypass or alter the rule.
- Publish confirmation may confirm only the fields included in that
  operation. No automatic publication or save is initiated by navigation
  protection.

### Freeze

- The city editor exposes `is_frozen` in the same Story-row save as its other
  fields; the protected admin editor does not expose it.
- The standalone freeze/unfreeze RPC definitions update the Story flag and
  create an override-log record, but are not invoked by the reviewed current
  UI code and are not executable by `anon`/`authenticated` after the recorded
  grant-revocation migration. They are not a basis for inventing a new editor
  control.
- Freeze does not clear unrelated local edits, relationships, uploads, or
  uncertain operations. Where it is an inline city-form value, it is confirmed
  only with that Story-row save; where a separate authorized operation is
  used in an existing workflow, it is an independent domain.

**Required interaction:** protection observes the existing operation and its
actual result. It changes neither publication nor freeze authority, workflow,
or persistence behavior.

## 7. Story Navigation Risk Assessment

| Navigation path | Current Story risk / required protection |
| --- | --- |
| Cancel | City edit/create use direct `router.push`; current behavior can discard unsaved fields and selected relationships. Route through the same Stay/Leave decision; Cancel is not implicit discard. |
| Save redirect | City save redirects after row and relationship operations; admin `saveStory` redirects after its row update. Guard only after every relevant domain is confirmed; preserve the editor if another domain remains dirty/unknown. |
| Detail/list/shell links | Story list/detail links and admin shell navigation are not connected to a Story protection adapter. Guard app-managed same-tab navigation without changing destinations or permissions. |
| Reload/tab close/external navigation | No Story `beforeunload` registration exists. Native browser warnings are best-effort and must be tested; they cannot guarantee protection from browser/OS termination. |
| Back/forward | No Story integration exists. The shared protection plan requires supported-browser evidence and does not promise custom App Router history interception without proof. |
| Future shell navigation/City Context | No Story adapter is currently registered to participate in a shared navigation decision. Any future context change must use the same coordinator before changing context; no City Context implementation is authorized here. |
| Leave after partial/unknown work | Committed Story/relationship/upload changes remain committed; leaving does not roll them back or resolve an unknown outcome. Warn accurately and reconcile on re-entry. |

The shared policy and adapters provide a pattern, but these Story routes do
not currently use it. See [protection policy](lib/protection/policy.ts),
[CivicShell navigation interface](components/admin/CivicShell.tsx), and the
[current Story route navigation calls](<app/[citySlug]/stories/[storySlug]/edit/page.tsx>).
Browser back/forward and unload claims remain subject to the
[P3.2B browser validation gate](P3_2B_PROTECTION_IMPLEMENTATION_PLAN.md#L29).

## 8. Protection Sufficiency Assessment

| Classification | Assessment |
| --- | --- |
| Current shared protection states/coordinator | **Supported.** The current state model includes dirty, saving, saved, failed, unconfirmed, retry-pending, abandoned, and partially-saved aggregation. |
| Story integration | **Requires Configuration.** Add Story-specific adapters and mount the existing shared provider/navigation boundary on each in-scope Story editor route family; track the row, relationship, upload, and separate workflow boundaries actually present. |
| Contract exception | **No.** Existing dirty-state and lifecycle rules cover the observed Story behavior. Retry-pending is not used without an actual Story retry protocol. |
| Infrastructure changes | **No known changes required.** Use the existing coordinator, registration model, state transitions, and navigation policy. Story's missing adapter/boundary is per-object configuration, not a shared infrastructure gap. |
| Architecture changes | **No.** Keep persistence, role decisions, workflow operations, and domain semantics in their existing Story-owned paths. |
| Governance/workflow/publication/contributor-model changes | **No.** Protection must remain observational and navigation-focused. |

This is a compatibility finding, not a claim that Story is already protected or
that every browser path has passed validation. Evidence for the reusable
mechanism includes [protection state](lib/protection/state.ts),
[coordinator](lib/protection/coordinator.ts),
[provider](components/admin/protection/ProtectionProvider.tsx), and existing
[Places integration pattern](components/admin/protection/PlacesProtection.tsx).

## 9. Story Implementation Readiness Assessment

**Classification: CONDITIONALLY READY.**

The architecture fit is positive, but the existing Story surface is not ready
to be called protected or implementation-complete.

### Conditions/blockers

1. **No Story adapter or route boundary exists.** Both city-slug editors and
   protected admin edit are currently outside Story-specific protection.
   Navigation, partial writes, media, and workflow state are untracked.
2. **Relationship semantics and outcomes need confirmation.** The city flow
   uses `civic_relationships`; legacy reference fields also exist. The current
   helper does not surface delete or load errors, so it cannot reliably
   establish a clean relationship baseline or a fully confirmed replacement.
   Settle source-of-truth/coverage and the allowed treatment of ambiguous
   outcomes before claiming validation.
3. **Protected Story create is incomplete.** Its placeholder handlers throw,
   component props are mismatched, and its save helper updates rather than
   creates. Decide whether this route is excluded from protected editing scope
   until separately authorized to repair it. Protection work must not silently
   repair this workflow.
4. **Route-family field/persistence differences must remain explicit.**
   Protected edit omits relationships and freeze; city edit includes
   relationships and freeze; their media fields and save confirmations differ.
   One shared, assumed-uniform Story adapter would misreport state.
5. **Navigation evidence is absent for Story.** Add coverage for Cancel,
   save redirects, page/shell links, back/forward, reload, tab close, and
   partial/unconfirmed states on the supported browser matrix before claiming
   the corresponding paths protected.

These are route/domain integration and validation prerequisites. They do not
require a protection architecture change or permission/workflow redesign. Any
repair to the incomplete Story create surface or changes needed to expose
write outcomes must be separately authorized; this review does not perform
them.

## 10. Story Adapter Scope Recommendation

For any separately authorized future implementation:

- **Protected domains:** one Story-row domain for fields persisted by the
  route's existing row operation; a separate relationship domain where the
  route edits relationships; separate upload/media-reference state; and a
  separate in-flight/confirmed state for any existing standalone moderation
  or freeze operation. Do not invent domains for fields a route does not
  expose.
- **Workflow boundaries:** preserve the existing city/admin role paths and
  database/server authorization. Protection must not decide whether a Story
  can be created, edited, submitted, published, frozen, moderated, or deleted.
- **Publication boundaries:** track local publish intent against the row
  baseline; treat standalone moderation as its own operation. It must not
  clean unrelated domains or bypass the published-panorama requirement.
- **Freeze boundaries:** treat the city editor's `is_frozen` form value as part
  of that route's row save. If a separate existing authorized freeze workflow
  is later included, track it independently; never clear other dirty domains.
- **Relationship boundaries:** track the complete selected set and removals
  independently from the Story row. Reconcile uncertain replacements; do not
  replay delete/insert automatically or map legacy fields without an approved
  source-of-truth rule.
- **Media boundaries:** a completed storage upload is not proof that its URL
  was saved to the Story row or attached to a panorama. Preserve the staged URL
  and report upload/reference outcomes independently.
- **Rollback boundaries:** rollback may disable only the new Story protection
  adapters/boundaries. It must not reverse Story saves, relationship writes,
  uploads, publication, freeze, moderation, roles, or existing navigation.

## Required Final Answers

1. **What Story editor surfaces currently exist?** City-slug Story create and
   edit; protected admin Story create/edit routes (create is incomplete); the
   admin Story table links into those routes. CEO Story management and the city
   safety dashboard are moderation/management, not content editors. No
   contributor-facing Story editor was found.
2. **What Story persistence domains currently exist?** `civic_stories` row
   fields; separate `civic_relationships`; separate uploaded media objects and
   media/panorama records; and distinct moderation/audit operations. Legacy
   related-record fields coexist with unified relationships.
3. **Can Story fit the current protection architecture?** Yes, through
   Story-specific adapters and route configuration using the existing shared
   coordinator.
4. **Can protection remain governance-neutral?** Yes, if it only tracks local
   changes/outcomes and protects navigation; all existing authorization and
   editorial authority remain unchanged.
5. **How should protection interact with publication?** Track the local
   publish choice until its existing save is confirmed; treat standalone
   moderation separately; preserve publication constraints and never
   auto-publish.
6. **How should protection interact with freeze state?** Track the city
   form's freeze choice as part of its current row save; track any existing
   separate freeze action independently. Freeze never cleans unrelated work.
7. **Are any contract exceptions required?** No.
8. **Are any infrastructure changes required?** No known shared
   infrastructure changes; Story-specific adapter and route wiring are
   required.
9. **Are any architecture changes required?** No.
10. **Is Story Protection ready for implementation?** Conditionally ready,
    not ready to claim as protected until the conditions below are resolved.
11. **If not, what blockers remain?** Missing Story adapters/guards; unclear
    relationship source of truth and incomplete outcome reporting; incomplete
    protected create route scope; route-family differences; and missing
    Story-specific browser/navigation validation.
12. **What is the recommended next step?** Resolve relationship source-of-truth
    and protected-create scope, then separately authorize an adapter
    implementation plan for the supported Story edit/create surfaces, with
    route-specific persistence boundaries and a navigation test matrix. Do not
    authorize it as a workflow, permission, or governance change.

## Required Final Statement

No implementation was performed.

This review evaluates whether Story can be integrated into the existing
Protection Architecture.

No Story behavior, Story workflow behavior, publication behavior, governance
behavior, authorization behavior, authentication behavior, protection
behavior, Theme behavior, or City Context behavior was changed.
