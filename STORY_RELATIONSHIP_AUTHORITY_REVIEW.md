# Story Relationship Authority Review

## Status and scope

**Review only. No implementation, migration, data cleanup, or behavior change
is authorized or performed.**

P3.4 Story Protection Readiness Review is accepted. This review resolves the
Story relationship authority question from repository source. It does not
inspect or change live database contents, modify Story routes or surfaces, or
authorize a future migration.

## Decision summary

**Authority decision:** `civic_relationships` is the authoritative store for
Story-owned, structured links to other internal civic records. Future Story
editors should read and write the Story's outgoing relationship set there.
Story-row relationship arrays are legacy compatibility/display fields, not a
second authority.

This decision does not make all Story relationships one table:

- `moment_stories` remains the authoritative Moment-owned association from a
  Moment to a Story. It is written by Moment workflows, not by Story editors.
- `cross_city_links` remains a separate legacy external-link field until its
  meaning and target contract are explicitly defined. Do not translate it
  into internal civic edges by assumption.
- `entities` is an unclassified legacy Story-row field; no active Story editor
  reader or writer was found.

The source audit found no synchronization or backfill between these stores.
Therefore source-code evidence defines the future contract, but cannot prove
that deployed legacy data is already represented in `civic_relationships`.
A read-only data census is required before retiring legacy readers or claiming
all existing relationship baselines are reconciled.

## 1. Story Relationship Inventory

| Representation | Storage and direction | Current reader(s) | Current writer(s) | Classification |
| --- | --- | --- | --- | --- |
| `civic_relationships` | Generic table with `from_type`, `from_id`, `to_type`, `to_id`; Story-owned links use `from_type = 'story'`. | City Story edit loads the outgoing set. Story detail and CEO Story list do not read this table. | City Story create and edit replace the outgoing set. The current selector offers `event`, `entity`, `artifact`, and `story` targets. | **Authoritative** for future Story-owned internal civic relationships. It is the active city-editor read/write model. |
| `civic_stories.related_place_ids` | Story-row UUID array. | City Story detail displays the IDs. The admin Story-details RPC returns the field. CEO Story list selects it. | No active Story editor, Story-specific admin writer, import, or migration writer found. | **Legacy.** It overlaps the intended normalized relationship concept; do not treat as a second source of truth. |
| `civic_stories.related_entity_ids` | Story-row UUID array. | City Story detail, admin Story-details RPC, CEO Story list. | No active Story-specific writer found. | **Legacy.** |
| `civic_stories.related_event_ids` | Story-row UUID array. | City Story detail and CEO Story list; Story-details RPC does not return this field. | No active Story-specific writer found. A similarly named field in the civic lifecycle migration applies to Artifact creation/update, not Story. | **Legacy.** |
| `civic_stories.related_moment_ids` | Story-row UUID array. | City Story detail, admin Story-details RPC, CEO Story list. | No active Story-specific writer found. | **Legacy.** Potentially overlaps the Moment-owned `moment_stories` association; no synchronization was found. |
| `civic_stories.cross_city_links` | Story-row string array. | City Story detail renders each value as text; CEO Story list selects it. | No active Story editor or Story-specific writer found. | **Legacy external-link field; semantics unresolved.** It is not automatically equivalent to an internal civic relationship. |
| `civic_stories.entities` | Story-row string array. | CEO Story list selects it; the current Story detail does not render it. | No active Story editor or Story-specific writer found. | **Unknown / legacy schema field.** Meaning and identifier format are not established by current consumers. |
| `moment_stories` | Typed join table with `moment_id` and `story_id`, oriented Moment → Story. | Moment relationship loader reads `story_id` values. | Moment relationship replacement workflow writes this table. | **Authoritative for the Moment-owned Moment → Story association.** Not a Story editor's outgoing set. |
| `neighborhood` | `civic_stories.neighborhood` scalar string, not an ID edge in the reviewed Story editor. | City Story detail/editor and protected Story editor. | Story row save. | **Story metadata, not a relationship-table representation.** |

Other Story references—such as contributor payout references, moderation
audit targets, panorama ownership, and media attachments—are foreign or
operational associations, not Story-to-civic-content relationships. They
remain owned by their respective workflows and are not candidates for
conversion into `civic_relationships` by this decision.

Evidence: [generated relationship and Story row types](lib/database.types.ts#L1514),
[Story detail](<app/[citySlug]/stories/[storySlug]/page.tsx>),
[admin Story details RPC](supabase/rpc/admin_get_story_details.sql),
[CEO Story query](<app/admin/CEO/stories/page.tsx>),
[Story relationship helper](lib/joinTables.ts), and
[Moment relationship loader/writer](lib/admin/momentRelationships.ts).

## 2. Relationship Reader Matrix

| Surface | Relationship source read | Purpose / observed behavior |
| --- | --- | --- |
| City Story create | No existing Story relationship read; it loads available target records and starts with an empty selection. | User selects outgoing relationships for initial save. |
| City Story edit | `civic_relationships`, filtered by `from_type = 'story'` and Story ID. | Initializes the selector from the current outgoing set. The helper does not surface read errors to the editor. |
| City Story detail / public display | Story-row `related_place_ids`, `related_entity_ids`, `related_moment_ids`, `related_event_ids`, and `cross_city_links`. | Displays related-record IDs and external-link strings. It does not query `civic_relationships` or resolve target names. |
| Protected admin Story edit | No Story relationship source. Its relationship component is passed an empty event list and does not load or save the unified set. | No functional relationship editor on this surface. |
| CEO Story management | Story-row arrays `related_place_ids`, `related_entity_ids`, `related_moment_ids`, `cross_city_links`, and `entities` are selected. | The CEO panel currently displays Story summary/status/action information, not these relationship values. Selection is a data fetch, not evidence that the panel uses them as relationship authority. |
| Admin Story-details RPC | Story-row `related_place_ids`, `related_entity_ids`, and `related_moment_ids`. | Returns the arrays. The CEO drawer invokes the RPC, but its result is not used to overwrite the selected Story data. |
| City safety views | No relationship rows. The story listing selects status fields; related arrays appear in a TypeScript shape and a `select('*')` helper, but are not used to edit or resolve Story relationships in the active moderation surface. | Safety and moderation status, not relationship editing. |
| Moment editor / Moment relationship API | `moment_stories` for Moment-owned links to Stories. | Loads Moment relationships and validates Story targets as records in the Moment's city. It is not the Story editor's outgoing relationship reader. |
| Generic relationship governance RPC | Reads `civic_relationships` for its supported civic source types, but its source allowlist excludes `story`. | Not a Story relationship reader/write path. Its migration explicitly leaves legacy Story/unknown-type edges untouched. |

## 3. Relationship Writer Matrix

| Route / workflow | Write behavior | Target representation and scope |
| --- | --- | --- |
| City Story create | Inserts the Story row, then calls `replaceUnifiedRelationships` with the selected set. | `civic_relationships` outgoing edges for `from_type = 'story'`; currently selectable targets are event, entity, artifact, and Story. The row insert and relationship replacement are separate operations. |
| City Story edit | Updates the Story row, then replaces its selected relationship set. | Same `civic_relationships` source set. Delete and insert are sequential, not transactional. |
| Protected admin Story edit | Saves Story-row fields through `saveStory`; it does not call the relationship helper. | No Story relationship write. |
| Protected admin Story create | Current page does not provide a functioning create/save flow. | No successful relationship write established. |
| Generic admin Story list/create/edit tooling | The list links to Story-specific routes. Story table configuration does not expose Story relationship fields; no separate generic Story relationship form was found. | No relationship writer identified. The related generic RPC also does not accept `story` as a source type. |
| Moment create/edit workflow | Reads/replaces typed Moment relationship snapshots through the Moment-specific API/RPC. | `moment_stories` stores Moment → Story associations; this writer is owned by Moment workflow, not Story workflow. |
| Story-row legacy fields | Current Story page writers do not include the `related_*_ids`, `cross_city_links`, or `entities` fields in their payloads. | No active Story-row relationship writer found in application source. |
| Imports and migrations | Repository search found no Story-specific importer or migration that copies Story-row arrays into `civic_relationships` or synchronizes them afterward. | No source-controlled backfill or ongoing synchronization identified. This does not establish whether deployed rows contain legacy values. |

The generic `admin_replace_civic_relationship_set` RPC is not a substitute
Story writer: its allowlist excludes `story` as a source type, and its
implementation states that legacy Story and unknown-type edges remain
untouched. This authority decision does not authorize broadening that RPC or
changing Story permissions.

## 4. Relationship Authority Assessment

| Representation | Authority classification | Rationale |
| --- | --- | --- |
| Story-owned outgoing internal edges in `civic_relationships` | **Authoritative (decision)** | It is the only structured relationship set currently read and written by the active city Story editor. It has typed source/target identifiers and is already the model used by the Story selector. Future Story editor baselines must use this set. |
| `related_place_ids`, `related_entity_ids`, `related_event_ids`, `related_moment_ids` | **Legacy** | These are denormalized Story-row arrays consumed by older display/report paths, with no active Story editor writer or synchronization mechanism found. They must not be used as an alternate editable baseline. |
| `cross_city_links` | **Legacy, external-link semantics unresolved** | A consumer displays it as strings. No code establishes that each value identifies an internal civic record or maps to a normalized `to_type`/`to_id`. Keep it outside the internal relationship authority decision until its separate contract is resolved. |
| `entities` | **Unknown / legacy** | Schema typing and CEO selection exist, but current Story surfaces do not establish whether entries are IDs, labels, or a duplicate of `related_entity_ids`. Do not migrate or treat as authoritative without evidence. |
| `moment_stories` | **Authoritative for Moment-owned links only** | Moment relationship APIs load and replace it as part of a Moment snapshot. A Story editor must not overwrite this association as if it were the Story's outgoing set. |
| `neighborhood` | **Not a relationship representation** | Current Story editors persist it as a scalar text value. No corresponding Story neighborhood edge is established by the reviewed form. |

### Answers to the authority questions

- **Should `civic_relationships` become authoritative?** Yes, for
  Story-owned structured links to internal civic records. This formalizes
  the model already used by the city Story editor; it does not alter current
  stored rows in this review.
- **Are Story-row relationship fields still authoritative?** No, not for
  future Story editor relationships. They are legacy compatibility/display
  fields. `cross_city_links` and `entities` retain their specific unresolved
  semantics and are not silently converted.
- **Are any representations obsolete?** The `related_*_ids` arrays are
  obsolete as future editing authority, but may still contain deployed data
  consumed by current displays. `cross_city_links` and `entities` cannot be
  deleted or migrated on this evidence alone.

## 5. Consistency Assessment

**Yes, representations can currently diverge.**

1. City Story create/edit write `civic_relationships`; Story detail reads
   Story-row arrays. No trigger, helper, or Story-specific migration was found
   to keep them synchronized.
2. The city editor's target list is event/entity/artifact/Story. Legacy arrays
   include place, event, entity, and moment references. Coverage is not
   equivalent.
3. Moment workflows write `moment_stories`, while Story detail displays
   `related_moment_ids`. No copy/synchronization between those sources was
   found.
4. The relationship helper deletes the old set and then inserts the new set.
   The delete error is ignored; an insert failure can follow a successful
   delete. The full replacement is not one transaction from the editor's
   perspective.
5. Relationship load errors are not surfaced by `loadUnifiedRelationships`;
   a caller can receive an empty fallback rather than a trustworthy complete
   baseline.
6. The governed generic relationship RPC excludes Story as a source, so its
   idempotency/audit semantics do not currently cover the Story editor's
   direct helper.
7. Repository source does not establish whether existing live Story-row
   arrays and `civic_relationships` contain duplicates, conflicting values,
   or data present in only one representation.

The current protection is not a relationship consistency mechanism. It does
not reconcile these stores or protect against existing out-of-band writers.
No consistency constraint or Story-specific synchronization was identified
in the reviewed source.

## 6. Story Detail Surface Decision

**Future internal related-content display should trust
`civic_relationships` for Story-owned outgoing civic links.** It should
resolve linked records using their target type/ID rather than render raw IDs.
This is a future contract decision only; current detail rendering is unchanged.

For relationships owned by another workflow, respect that owner's canonical
store. In particular, a Moment → Story link remains in `moment_stories`; if a
Story detail surface chooses to display related Moments from that relationship,
it should query the inverse Moment-owned association rather than assume
`related_moment_ids` is synchronized.

`cross_city_links` is not approved as an internal civic edge. Keep its current
separate semantics until an explicit external-link contract exists.
`entities` is not a reliable display source until its meaning and identifier
format are established.

## 7. Story Editor Boundary Decision

Future Story create/edit surfaces should:

1. **Read** the complete outgoing Story relationship set from
   `civic_relationships` using the Story source type and record ID.
2. **Write** that same set to `civic_relationships`; do not also write the
   `related_*_ids` arrays as a parallel authority.
3. Preserve current relationship direction and use an explicitly approved
   target-type list. Do not silently drop legacy place/Moment data or expand
   current UI target types as part of protection work.
4. Treat `moment_stories` as Moment-owned. Story editor save must not replace
   or clear it.
5. Keep `cross_city_links` and `entities` out of the unified editor model
   until their meanings and ownership are separately decided.

The Story Protection adapter should baseline and track the complete
`civic_relationships` outgoing set as an independent persistence domain.
It must not treat the legacy row arrays as a second dirty baseline, and must
not claim the domain saved when the relationship operation's outcome or
complete read is unknown.

The current generic governed replacement RPC cannot be used for Story without
a separately authorized contract decision because its source allowlist excludes
Story. This review does not authorize changing that allowlist. The existing
Story editor currently uses the direct relationship helper; its current
confirmation gaps remain relevant to future adapter feasibility.

## 8. Protection Impact Assessment

| Protection concern | Impact of authority decision |
| --- | --- |
| Story Protection architecture | No architecture change required. Existing per-domain coordinator model can track one Story relationship domain alongside Story row/media domains. |
| Configuration | Story adapters must read the authoritative `civic_relationships` snapshot and register it separately from the Story row. Route families remain distinct. |
| Dirty-state baseline | Baseline the complete normalized outgoing relationship set after a successful complete load. Do not initialize clean from the legacy arrays or a failed/empty fallback. |
| Partial-save handling | Story row and relationship replacement are independent. Confirming one does not confirm the other. Preserve partial/unknown status and reconcile before repeating an ambiguous replacement. |
| Relationship persistence | Authority is clarified, but current helper read/delete errors are not fully surfaced. A protection adapter cannot manufacture confirmation missing from the persistence result. |
| Navigation protection | Use the same coordinator decision for relationship dirtiness as other Story domains. Stay preserves the selected set; Leave does not roll back committed edges or resolve unknown writes. |
| Governance and permissions | No changes. The authority choice is a data-contract decision, not a new grant of Story relationship write authority. |

**Conclusion:** Story Protection requires Story-specific configuration and
usable relationship operation outcomes, not protection architecture changes.
The protection adapter must not implement migration, reconciliation, or
workflow changes itself.

## 9. Migration Classification

**Classification: DATA + CONTRACT CLEANUP (expected; verify with a read-only
live data census before authorizing any cleanup).**

- **Contract cleanup is required** to make readers consistently treat
  `civic_relationships` as authoritative for internal Story-owned links and
  to retire `related_*_ids` as a competing editing/display contract.
- **Data cleanup is expected** because legacy arrays remain in the schema and
  current Story detail/CEO query paths consume them, while the city editor
  writes a separate table. A read-only census must determine whether values
  exist only in those arrays, only in `civic_relationships`, or in both with
  differences.
- A future data operation must map each legacy field and target type
  explicitly, preserve unrelated or unknown edges, and account for
  Moment-owned `moment_stories`. `cross_city_links` and `entities` must not be
  copied into internal civic relationships without a separately approved
  meaning/mapping.
- No migration, backfill, cleanup, or live-data query was performed or
  authorized by this review. The classification does not itself approve such
  work.

If a read-only census proves that no legacy values need reconciliation, the
data-cleanup portion may be reduced to contract cleanup only. That evidence
does not exist in this source-only review.

## 10. Story Protection Readiness Decision

**Classification: CONDITIONALLY READY.**

### Resolved blocker

- The authority contract for future Story-owned internal relationships is now
  explicit: use `civic_relationships`; classify legacy Story-row arrays as
  non-authoritative; keep Moment-owned `moment_stories` separate.

### Remaining blockers

1. A read-only deployed-data census is needed to determine whether legacy
   Story-row arrays contain relationships missing from the authoritative
   table. Until reconciled, existing records cannot be assumed to have a
   complete authoritative relationship baseline.
2. Current Story detail still reads legacy arrays, and the CEO query still
   selects them. A separately authorized contract-cleanup scope is needed
   before those surfaces can be said to consume the authority decision.
3. The current direct helper does not surface delete or load errors, and its
   delete-then-insert replacement is non-transactional. The operation must
   provide enough evidence to classify success, failure, and uncertainty
   before the adapter can safely claim a clean relationship domain.
4. The generic governed replacement RPC excludes Story as a source. No
   authorization or governance change is included here; the future writer
   path must be separately confirmed while preserving current permissions.
5. P3.4's non-relationship blockers remain: no Story Protection adapters or
   route guards exist, the protected Story-create route is incomplete, route
   families have different persistence boundaries, and Story navigation
   paths still need validation.

### Recommended next action

Authorize a **read-only relationship data census and mapping decision** first:
compare `civic_relationships` Story edges, Story-row legacy arrays, and
Moment-owned `moment_stories`, record target-type coverage and conflicts, and
confirm `cross_city_links`/`entities` semantics. Then decide whether to
authorize contract cleanup and a data backfill. Only after that, separately
authorize Story adapter implementation against the agreed authoritative
relationship set and the existing permission/write boundaries.

## Required Final Answers

1. **What Story relationship representations currently exist?**
   `civic_relationships`; Story-row `related_place_ids`,
   `related_entity_ids`, `related_event_ids`, `related_moment_ids`,
   `cross_city_links`, and `entities`; plus Moment-owned `moment_stories`.
   `neighborhood` is a scalar Story field, not a relationship edge.
2. **Which representation is authoritative?** `civic_relationships` for
   Story-owned internal civic relationships. `moment_stories` is authoritative
   only for Moment-owned Moment → Story links.
3. **Which representations are legacy?** Story-row `related_*_ids` arrays,
   and `cross_city_links` as an external-link legacy field. `entities` is
   unknown/legacy until its semantics are established.
4. **Which Story surfaces read each representation?** City edit reads
   `civic_relationships`; city detail and CEO query read legacy Story-row
   fields; admin Story-details RPC returns legacy arrays; Moment relationship
   workflows read `moment_stories`. Protected admin edit and active safety
   views do not edit/read Story relationship sets.
5. **Which Story surfaces write each representation?** City Story create
   and edit write `civic_relationships`. Moment workflows write
   `moment_stories`. No current Story-specific writer for legacy Story-row
   relation fields was found.
6. **Can representations currently diverge?** Yes. No sync/backfill was
   found; Story detail reads legacy columns while the city editor writes
   `civic_relationships`; Moment-owned links are separately stored.
7. **What should Story editors read?** The complete Story-owned outgoing set
   from `civic_relationships`, using an explicitly agreed target-type list.
8. **What should Story editors write?** The same outgoing set to
   `civic_relationships`; do not write legacy arrays in parallel or replace
   Moment-owned `moment_stories`.
9. **Does Story Protection require architecture changes?** No. It requires
   Story-specific adapter/configuration and confirmed relationship outcomes.
10. **Is Story Protection ready after this decision?** Conditionally ready,
    not unconditionally ready to implement or claim as protected.
11. **If not, what blockers remain?** Read-only data census/reconciliation,
    reader contract cleanup, relationship operation confirmation, confirmed
    Story write path under current permissions, and the remaining P3.4
    adapter/create-route/navigation blockers.
12. **What is the recommended next step?** Authorize a read-only relationship
    census and mapping decision; then separately authorize any contract/data
    cleanup and Story Protection implementation.

## Required Final Statement

No implementation was performed.

This review establishes Story relationship authority and its impact on Story
Protection.

No Story behavior, Story workflow behavior, publication behavior, governance
behavior, authorization behavior, authentication behavior, protection
behavior, Theme behavior, or City Context behavior was changed.
