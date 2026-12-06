# Story Relationship Census

## Status and scope

**Read-only census. No implementation, migration, cleanup, update, or data
change was authorized or performed.**

The accepted authority decision is applied for this assessment:

- `civic_relationships` is authoritative for Story-owned internal civic
  relationships.
- `related_place_ids`, `related_entity_ids`, `related_event_ids`,
  `related_moment_ids`, `cross_city_links`, and `entities` are legacy fields.
- `moment_stories` remains the Moment-owned Moment → Story association.

## Method and limitations

The current Supabase project was queried on **2026-12-06 UTC** using
service-authorized, GET-only PostgREST requests. Queries selected Story IDs
and relationship columns only; no titles, bodies, contributor data, or raw
relationship IDs were retained in this report. Anonymized examples use
generated labels, not database identifiers. Exact row counts were checked
again after the census.

The reads were separate HTTP requests, not one database transaction. Counts
are therefore a point-in-time census and should be rechecked before a future
cleanup. Target existence means an ID resolved in its corresponding current
table at query time; it does not establish that the relationship is editorially
meaningful. No source or live data was modified.

Repository-source context: [Story detail](<app/[citySlug]/stories/[storySlug]/page.tsx>),
[city Story editor](<app/[citySlug]/stories/[storySlug]/edit/page.tsx>),
[relationship helper](lib/joinTables.ts),
[Story-row types](lib/database.types.ts#L1541),
[Moment relationship service](lib/admin/momentRelationships.ts), and the
[accepted authority decision](STORY_RELATIONSHIP_AUTHORITY_REVIEW.md).

## 1. Story Relationship Census

### Overall inventory

| Store | Current count | Notes |
| --- | ---: | --- |
| `civic_stories` | **17 Story rows** | Census denominator. |
| `civic_relationships` where `from_type = 'story'` | **8 rows / 8 unique edges** | Two current Stories are sources; both source IDs resolve to current Story rows. No duplicate complete edges or null source/target values were found. |
| `moment_stories` | **0 rows** | No current Moment-owned Story associations exist in this table. |
| Story-row legacy fields | **17 values in `entities`; 0 values in the other five legacy fields** | Detailed counts follow. |

### Canonical relationship inventory

| `to_type` | Edge rows | Distinct target IDs | Targets found in corresponding table |
| --- | ---: | ---: | ---: |
| `entity` | 5 | 5 | 5 |
| `event` | 1 | 1 | 1 |
| `artifact` | 1 | 1 | 1 |
| `story` | 1 | 1 | 1 |
| **Total** | **8** | **8** | **8** |

There are no current Story-source canonical edges of type `place`, `moment`,
`neighborhood`, or `era`. Fifteen of 17 Stories have no outgoing
`civic_relationships` rows; the other two have four rows each. Mean density is
**0.47 edges per Story** (8/17).

## 2. Legacy Relationship Inventory

`Non-null` counts include empty arrays. `Populated` means at least one array
entry. Null and empty arrays are reported separately because they are
different stored states.

| Story-row field | Non-null rows | Null rows | Populated rows | Array entries | Distinct values across Stories |
| --- | ---: | ---: | ---: | ---: | ---: |
| `related_place_ids` | 0 | 17 | 0 | 0 | 0 |
| `related_entity_ids` | 0 | 17 | 0 | 0 | 0 |
| `related_event_ids` | 0 | 17 | 0 | 0 | 0 |
| `related_moment_ids` | 0 | 17 | 0 | 0 | 0 |
| `cross_city_links` | 11 | 6 | 0 | 0 | 0 |
| `entities` | 11 | 6 | 11 | 17 | 15 |

`cross_city_links` has 11 empty arrays and six nulls. There are no values to
classify as URL, ID, slug, name, or other.

All 17 `entities` entries are UUID-formatted. Of the 15 unique UUIDs, **13**
resolve to current `civic_entities` rows and **2** do not resolve in
`civic_entities`. No duplicates occur within a single Story array; the
difference between 17 entries and 15 unique values represents repeated values
across different Story rows.

## 3. Divergence Analysis

**The canonical and legacy stores differ in the current data.**

| Comparison | Census result |
| --- | --- |
| `related_place_ids` vs. canonical Story → place edges | Both empty for all Stories. |
| `related_entity_ids` vs. canonical Story → entity edges | The legacy field is null for all Stories. Canonical entity edges exist on two Stories (five edges total); both are canonical-only. |
| `related_event_ids` vs. canonical Story → event edges | The legacy field is null for all Stories. One canonical event edge exists and is canonical-only. |
| `related_moment_ids` vs. canonical Story → moment edges | Both empty for all Stories. |
| Canonical artifact/Story edges vs. legacy arrays | One artifact edge and one Story edge exist; there are no corresponding legacy array fields. |
| `entities` vs. canonical Story → entity edges | The ID sets have no per-Story overlap. Eleven Stories have `entities` values but no canonical entity edge; two other Stories have canonical entity edges but no `entities` values. Because `entities` semantics are not defined by current application readers/writers, this is a data mismatch, not proof that the two fields are semantically equivalent. |

### Anonymized examples

These are count-only profiles; labels are generated for this report.

| Example | Canonical edges | Legacy relation values | Observation |
| --- | --- | --- | --- |
| Story A | None | 3 UUIDs in `entities`; other relationship arrays null; `cross_city_links` empty | Legacy-only field data. |
| Story B | None | 2 UUIDs in `entities`; other relationship arrays null; `cross_city_links` empty | Legacy-only field data. |
| Story C | 4 `entity` edges | No values in `entities` or `related_entity_ids` | Canonical-only entity links. |
| Story D | 1 each of `artifact`, `entity`, `event`, and `story` | No values in the legacy relationship arrays | Canonical links are not reflected in the legacy display fields. |

The comparison shows that current Story detail's legacy arrays do not mirror
the current normalized Story edges. It also shows populated `entities` values
that are not represented in the canonical set. Whether those older values
were intended as Story relationships must not be inferred solely from their
UUID format.

## 4. Cross-City Link Assessment

- **Population:** 0 values across 17 Stories; 11 empty arrays and six nulls.
- **Format:** Not classifiable because no values are stored.
- **Application use:** The Story detail renders values from the field, and the
  CEO Story query selects the field. No active Story editor writer was found.
- **Assessment:** Dormant/unpopulated as data, though a legacy display read
  path remains. There is no current cross-city link data to migrate or clean.

## 5. Entities Field Assessment

- **Population:** 11 populated Story rows; 17 entries; 15 distinct UUIDs.
- **Target resolution:** 13 distinct IDs currently resolve to
  `civic_entities`; two do not resolve there.
- **Readers/writers:** The CEO Story query selects `entities`, but its panel
  does not render these values. No active Story-editor reader or Story-row
  writer was found. Current Story edit/create uses `civic_relationships`
  instead.
- **Assessment:** The field is populated and its UUIDs often identify current
  civic entities, but its intended semantics remain unknown. It is not
  authoritative under the accepted decision, and it is not safe to silently
  backfill or delete based on the field name alone.

## 6. Moment Relationship Assessment

- `moment_stories` has **0 rows** across the current database.
- `related_moment_ids` is null for all 17 Stories and contains **0 values**.
- Story-source `civic_relationships` has **0 `moment` target edges**.
- Therefore, there are no current Moment-to-Story links for cleanup to remove
  or alter. Current cleanup would not affect Moment-owned Story links.
- Continue to treat `moment_stories` as Moment-owned. This census does not
  authorize a future Story cleanup to modify that table.

## 7. Risk Assessment

| Activity | Risk | Evidence and rationale |
| --- | --- | --- |
| Cleanup of `related_*_ids` | **Low data-loss risk** | All four fields are null on all 17 Stories. Their readers are legacy contract consumers, but there are no stored values in this census. |
| Cleanup of `cross_city_links` | **Low data-loss risk** | No values exist; only empty arrays and nulls. A legacy display read remains. |
| Retirement/cleanup of `entities` | **Medium** | It is not authoritative or actively edited, but contains 17 UUID entries on 11 Stories; 13 unique IDs match existing entities and two do not resolve in `civic_entities`. Removing it could discard meaningful-looking associations even though current product use is dormant. Confirm semantics before disposition. |
| Backfill from `entities` | **Medium** | The field's meaning is unknown, it has no per-Story overlap with canonical entity edges, and two unique IDs do not resolve. Do not backfill without an explicit mapping decision. |
| Story Protection baseline from `civic_relationships` | **Medium / conditional** | Current canonical data is small, duplicate-free, and all endpoints resolve. However, the current `loadUnifiedRelationships` helper ignores read errors and can return an empty fallback; protection must only baseline a complete, error-checked read. |
| Change/removal of legacy detail reads | **Medium contract risk** | Existing Story detail reads legacy arrays, which are empty, and therefore does not display the eight current canonical edges. Switching sources is a separately authorized contract/surface change, not part of this census. |

## 8. Protection Impact Review

**Can Story Protection safely use `civic_relationships` as its authoritative
baseline today? Conditional.**

The live census establishes a usable canonical snapshot: eight unique edges
across two current Stories, all source IDs and target IDs resolve, and no
duplicate edge rows were found. The legacy `related_*_ids` and
`cross_city_links` stores have no values. Protection can therefore use
`civic_relationships` without backfilling those empty fields.

Conditions:

1. The adapter must obtain a complete, error-checked `civic_relationships`
   snapshot. It must not treat a failed query as an empty/clean baseline; the
   current [load helper](lib/joinTables.ts) does not surface query errors.
2. `entities` must remain outside the protection baseline unless its meaning
   is explicitly redefined. Its values are legacy and are not written by the
   current Story editor.
3. Keep the Story relationship operation as its own save domain. The current
   delete-then-insert helper does not surface delete errors, so it cannot
   always provide trustworthy confirmation for a clean/saved transition.
4. Do not infer that Story detail displays canonical edges: its current
   reader still uses empty legacy arrays. Any reader/source convergence needs
   separate authorization.

No protection architecture change is indicated. These conditions concern
complete read baselines, operation outcomes, and existing surface scope.

## 9. Cleanup Readiness Assessment

**Classification: DATA CLEANUP RECOMMENDED, not required to establish a
Story Protection baseline from `civic_relationships`.**

- No backfill is required for the four empty `related_*_ids` fields or empty
  `cross_city_links`.
- Before retiring or clearing `entities`, decide whether its 17 UUID values
  were intended Story → Entity links. Thirteen resolve to existing entity
  records; two do not resolve in `civic_entities`. The field is not authoritative, but its non-empty data
  makes blind removal or backfill inappropriate.
- Contract cleanup is still required before Story detail or other consumers
  can be described as using the accepted authority. That work is outside this
  read-only census.
- A read-only mapping decision can establish whether to preserve, discard, or
  explicitly map the `entities` values. No updates, migration, deletion, or
  cleanup were performed.

## 10. Story Protection Readiness Decision

**Classification: CONDITIONALLY READY.**

### Resolved by this census

- Canonical store has 8 unique Story-source edges; all sources and target
  records resolve.
- Four `related_*_ids` arrays and `cross_city_links` contain no values.
- No Moment-owned or Story-to-Moment links currently exist.
- The `entities` field contains 17 UUID values, with 13 existing entity
  targets and two IDs unresolved in `civic_entities`; it remains semantically unknown and
  non-authoritative.
- Current stores differ: the normalized edges are absent from legacy
  display fields, and the `entities` values are disjoint from canonical
  entity edges on the same Story.

### Remaining blockers

1. Story Protection must use complete, error-checked canonical reads and
   receive reliable relationship-write outcomes.
2. `entities` needs a separately authorized disposition before any data
   cleanup or field retirement.
3. Current Story detail still reads legacy arrays and does not display the
   eight canonical edges.
4. The P3.4 Story adapters, incomplete protected Story-create route, and
   Story-specific navigation validation remain as previously documented.

### Recommended next step

Decide the fate of the populated `entities` field using the evidence above.
If cleanup is authorized, define whether its 13 resolvable IDs are to be
discarded or mapped and how the two unresolved IDs are handled. Separately
authorize any reader/contract cleanup. Story Protection can then proceed with
`civic_relationships` as its baseline once its read and write outcomes meet
the protection contract. No such decision or change was performed here.

## Required Final Answers

1. **How many Story relationships exist in `civic_relationships`?** Eight
   unique edges across two current Stories; all eight target records resolve.
2. **How many legacy relationship values exist?** Seventeen values in
   `entities`; zero in `related_place_ids`, `related_entity_ids`,
   `related_event_ids`, `related_moment_ids`, and `cross_city_links`.
3. **Do the stores diverge?** Yes. Canonical entity/event edges are not
   reflected in the corresponding legacy arrays. `entities` has UUID values
   but no per-Story overlap with canonical entity edges; its semantics remain
   unknown.
4. **Is `cross_city_links` active?** It has no populated data; a legacy detail
   renderer and CEO query still reference the field.
5. **Is `entities` active?** Data is populated, but no active Story editor
   writer or user-facing relationship consumer was found. The CEO query
   selects it without rendering it.
6. **Would Story cleanup affect Moments?** No current Moment links exist in
   `moment_stories`, `related_moment_ids`, or Story-source Moment edges.
   Preserve Moment ownership in any future cleanup.
7. **Can Story Protection safely use `civic_relationships` today?**
   Conditionally: its current rows are internally resolvable and duplicate
   free, but the adapter needs an error-checked complete read and reliable
   write outcomes.
8. **Is cleanup required?** Data cleanup is not required for a protection
   baseline using the accepted canonical store.
9. **Is cleanup merely recommended?** Yes. Data cleanup is recommended to
   decide the fate of the populated `entities` field; contract cleanup is
   separately needed for reader/source convergence.
10. **What is the recommended next step?** Authorize a disposition decision
    for `entities`, then separately authorize any contract/data cleanup and
    Story Protection implementation prerequisites.

## Required Final Statement

No implementation was performed.

This review inventories and evaluates current Story relationship data.

No Story behavior, Story workflow behavior, publication behavior, governance
behavior, authorization behavior, authentication behavior, protection
behavior, Theme behavior, or City Context behavior was changed.
