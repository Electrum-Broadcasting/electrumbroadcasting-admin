# THEME-CONTRACT-ALIGNMENT

## Decision and scope

**Electrum's canonical persisted and interchange Theme is the Lovable
design-token model in [`docs/THEME_SCHEMA.md`](docs/THEME_SCHEMA.md):
flat, snake_case color tokens at the root, with structured `typography`,
`motion`, and other documented non-color members.** It is not the legacy
`colors`-nested model and not a hybrid of both. "Flat" applies to color
tokens, not to the entire JSON object.

This is the target architecture decision, not a claim that the current
implementation already meets it. The current schema supersedes the older
nested public contract found in historical commit `9ca48a1`; those historical
instructions are not the chosen contract. The decision follows the current
Lovable-specific schema, its storage mapping, and
[`DATA_MODEL.md`](docs/DATA_MODEL.md) sections 3.3–3.4. The prototype-aligned
[`PROTOTYPE_BEHAVIOR_ADDENDUM.md`](docs/PROTOTYPE_BEHAVIOR_ADDENDUM.md)
also illustrates OKLCH tokens, although it does not itself specify the
complete persistence DTO.

The schema names `lovable-theme.ts` as the detailed catalog shared by admin
and city, but no such file is present in this workspace. The separate city
repository and the actual prototype/catalog were not accessible: the
repository lookup did not resolve with the available access. Exact current
public behavior, complete token defaults, field types, requiredness, numeric
ranges, and validator behavior therefore remain **unverified**. This decision
adopts the documented field families and semantics, not invented catalog
details. The catalog and public consumer must be reconciled before a repair
is implemented. This review does not decide which conflicting stored value
to discard.

The accepted
[`THEME-PERSIST-001_ROOT_CAUSE_ANALYSIS.md`](THEME-PERSIST-001_ROOT_CAUSE_ANALYSIS.md)
is the source for the read-only database snapshot described below. That
analysis did not establish the underlying cause of the reported global
write 409s; this contract decision does not resolve those errors.

## Theme Shape Inventory

| Representation | Observed shape and purpose | Consumer / status |
| --- | --- | --- |
| Current documented Lovable schema | Root color tokens such as `primary`, `background`, `accent_foreground`; OKLCH strings; root radii, nested structured `typography` and `motion`, documented dark overrides and optional fields. | Intended public/admin/storage contract; selected authority. |
| Historical schema at `9ca48a1` | Stored nested `colors`, string `typography.heading` / `body`; a separate projected public DTO. | Historical public contract; superseded by current schema, useful only for compatibility analysis. |
| Shipped [`default.json`](themes/default.json) | Five nested `colors` with hex strings; `typography.heading` and `typography.body` are strings. | Current admin fallback; legacy, not the authoritative default catalog. |
| Observed global records | Both status rows contain the same five color names both nested and flat, with differing values across the two forms; `radius` and `radius_base` both present; typography has string-era keys. | Mixed legacy/canonical persisted data in the inspected project snapshot, not an acceptable target hybrid. |
| Observed city records | Among 24 design rows, all 22 non-null draft objects and all seven non-null published objects contained nested `colors` and no root `primary`; the remainder were null. | Legacy persisted objects; nulls are legitimate lifecycle states, not proof of missing records. |
| Rich editor and state | Recursive, permissive mixed object editor. Nested colors suppress same-name flat controls; `ThemeState` deep-merges shipped defaults, global defaults and city values. | Current CEO city and platform global editors; not canonical enforcement. |
| [`ThemePreview.tsx`](components/admin/themes/ThemePreview.tsx) | Prefers nested `colors`, legacy string typography before canonical family names; merges shipped nested defaults. | Current illustrative admin preview; not proof of public rendering. |
| Theme and Brand APIs | City accepts `draft_theme`/`published_theme`; global uses status rows and `theme_json`. Both accept generic safe JSON objects rather than a Lovable field schema. | Current transport and validation; success does not establish canonical or public-consumer compatibility. |
| Other legacy sections | Editor supports `spacing`, `radius`, `shadows`, `layout`, `cards`, `sections`, `hero`, `gallery`, `panorama`, `hotspots`, `timeline`, `objects`, plus unrecognized fields. | Present in editor configuration, not all proven present in storage or legitimate Lovable tokens. Classify individually; do not silently delete them. |

Inventory references:
[`ThemeEditor.tsx`](components/admin/themes/ThemeEditor.tsx),
[`ThemeState.ts`](components/admin/themes/ThemeState.ts),
[`loadTheme.ts`](lib/themes/loadTheme.ts),
[`validateTheme.ts`](lib/themes/validateTheme.ts),
[`city Theme API`](app/api/admin/themes/%5BcityId%5D/route.ts), and
[`global Brand API`](app/api/admin/settings/brand/route.ts).
Database counts and conflicts are historical snapshot observations from
THEME-PERSIST-001, not a new inspection or guarantee about another
environment.

## Canonical Theme Decision

The following token groups and names are authoritative at the granularity
documented in [`THEME_SCHEMA.md`](docs/THEME_SCHEMA.md):

| Group | Stored contract |
| --- | --- |
| Semantic | `background`, `foreground`, `primary`, `primary_foreground`, `secondary`, `secondary_foreground`, `accent`, `accent_foreground`, `destructive`, `destructive_foreground` |
| Neutral and utility | `ink`, `gold`, `gold_glow`, `card`, `card_foreground`, `popover`, `popover_foreground`, `muted`, `muted_foreground`, `header_solid`, `museum_warm`, `border`, `input`, `ring` |
| Charts | `chart_1` through `chart_5` |
| Sidebar | `sidebar`, `sidebar_foreground`, `sidebar_primary`, `sidebar_primary_foreground`, `sidebar_accent`, `sidebar_accent_foreground`, `sidebar_border`, `sidebar_ring` |
| Radius / shadows | Root `radius_base`, `radius_round`, `radius_search_input`; optional `shadow_museum_tile`, `shadow_search_input`. No root `radius` object/key. |
| Typography | `typography.families` with `display`, `body`, `serif`; `loaded_weights`; structured style blocks `body`, `home_hero_h1_1280`, `home_h2`, `explore_h1`, `explore_tagline`, `header_brand`, `header_nav`, `header_global_nav`, `search_input_large`. The `body` style block is **not** the legacy body-font string. |
| Motion and assets | Documented `motion` tokens; `iconography`, `crest_asset_url`, `favicon_asset_url` and `dark` according to the schema and verified catalog. Logo association is separate from Theme JSON. |

Color values use the documented Lovable OKLCH string representation, not
stored hex as a parallel canonical format. CSS `--color-*`, derived radii,
typography/motion variables and dark aliases are runtime outputs, not stored
fields. The examples below are **partial illustrations, not complete valid
payloads**; the catalog must determine complete default values and exact
structured subfields:

```json
{
  "background": "oklch(13% .02 240)",
  "primary": "oklch(82% .13 85)",
  "typography": {
    "families": { "display": "Example", "body": "Example", "serif": "Example" }
  }
}
```

Rationale: one representation removes nested-vs-flat shadowing, matches the
current explicit Lovable storage/public schema, and gives admin and public a
shared contract. Making the observed hybrid canonical would perpetuate two
independently editable values for the same semantic token. Choosing the older
nested model would contradict the current explicit schema. This decision is
about **which field is authoritative in the target DTO**, not authorization
to automatically prefer current flat values over conflicting legacy edits.

## Legacy Structure Classification

| Structure | Classification and target treatment |
| --- | --- |
| `colors.primary`, `.secondary`, `.accent`, `.background`, `.foreground` | **Deprecated legacy; migration/compatibility input**, not target stored fields. Map to same-named root tokens only after color conversion is verified and any conflicting values are explicitly resolved. |
| Other nested `colors` fields, including historical `buttonText` | **Legacy/unknown mapping**. Do not equate `buttonText` with a canonical foreground token without product and catalog confirmation. Preserve source evidence until disposition is approved. |
| `typography.heading` and string `typography.body` | **Deprecated legacy; potential migration input**. Candidate mapping to `families.display` and `families.body` requires approved semantics and conflict handling; it does not supply structured typography style blocks. Never treat a legacy string `body` as a canonical `body` style object. |
| Root `radius` and nested radius structures | **Legacy; mapping unknown**. `radius_base` is canonical, but no safe automatic equivalence, unit, or derivation for old values is established. Resolve against catalog and stored values. |
| `radius_base`, `radius_round`, `radius_search_input`, documented shadows, `dark`, structured `typography` and `motion` | **Canonical where valid**. Some are hidden from editing, not disposable. Preserve their values during normal editing and any conversion. |
| `spacing`, `layout`, `cards`, `sections`, `hero`, `gallery`, `panorama`, `hotspots`, `timeline`, `objects`, unrecognized keys | **Unknown / not established canonical Theme tokens**. Inventory actual uses and data, classify ownership and migrate, preserve or retire only under a separately approved plan. Do not expose them as canonical merely because the current editor recurses them; do not drop them silently. |
| CSS aliases and derived radii/variables | **Derived, not persisted**. Generate from canonical tokens at runtime according to the verified catalog. |

Legacy inputs may be supported temporarily at an explicit compatibility
boundary during a separately authorized transition. They are not coequal
canonical write shapes, and support must not silently overwrite, reinterpret,
or erase conflicts.

## Public Theme Contract

The intended public consumer for `electrumbroadcasting-city` reads the
city's **published** `city_design_system.published_theme`, using published
`global_brand_settings.theme_json` as global fallback and a verified canonical
default if needed. Public presentation must not consume draft values or
depend on legacy nested `colors`, `typography.heading` / string `body`,
`radius`, admin preview behavior, or persisted CSS aliases. Public runtime
may derive scoped CSS variables from the canonical tokens. The existing
schema describes `normalizeTheme`, `loadCityPresentation`, `themeToCss`,
and `CityProviders`, but their actual code and deployment were not inspected.

Do not assume the public consumer already converts legacy data or that it
merges partial objects in a particular order. Before rollout, verify its
actual fallback, invalid-value behavior, prototype token expectations,
catalog version and presentation output. Until then, do not declare a
transition compatible or change public behavior.

## Admin Theme Contract

After a future separately authorized alignment:

* **Read:** retain original persisted draft and published snapshots and their
  lifecycle identity; resolve canonical effective values from the verified
  canonical defaults/global/city inputs through an explicit, observable
  compatibility boundary. Invalid or ambiguous input must not become a
  misleading clean success.
* **Edit:** expose the current schema's canonical editable fields, including
  root color tokens, `radius_base`, typography families and style blocks,
  motion, and supported assets. Documented hidden tokens, including
  `radius_search_input`, dark overrides, optional shadows and hidden weights,
  remain preserved rather than accidentally discarded. Reconcile
  `radius_round` editability with the actual catalog; the schema lists it but
  does not explicitly settle its editor control.
* **Display and preview:** display the same canonical paths that will be
  submitted, and derive preview from the same semantic contract as public.
  A picker accepting only hex needs an approved non-lossy OKLCH interaction;
  it must not replace an OKLCH value with a fallback color on load or merely
  from display. Match public behavior with cross-consumer tests, not an
  assumed CSS implementation.
* **Write:** submit one canonical representation with no duplicate legacy
  color paths; preserve unedited canonical hidden fields. Unknown or
  conflicted legacy fields must be explicitly resolved or safely held under
  a separately approved compatibility plan, not silently deleted. Never
  change data during load.

This contract does not create an additional City Admin editor or change its
access. Generic City Themes CRUD is a separate surface; do not claim it is
aligned or protected without its own assessment.

## Storage Contract

The same canonical Theme DTO applies to global and city Theme values:

| Location | Target storage and workflow |
| --- | --- |
| Global | `global_brand_settings.theme_json` on separate draft and published status rows. Both rows are required by the current global editor. Each non-null Theme intended as a complete global fallback should contain the complete verified Lovable theme. Logo association remains in `logo_asset_id`. |
| City | A `city_design_system` row contains nullable `draft_theme` and `published_theme` JSON columns under the current rich-editor model. Non-null themes use the canonical DTO; a null draft or published value is a lifecycle/fallback state, not an empty or fabricated theme. |
| Defaults | Application defaults should ultimately be canonical Lovable values from the verified shared catalog, not the current nested fallback. Do not invent token values in this review. |
| Draft / publish | City Save Draft writes draft only; city Publish writes published and clears draft. Global Save Draft writes the draft row; global Publish writes both rows and the selected logo association. Restore Defaults remains a draft write under each current flow. No workflow change is decided here. |

Target **full canonical materialization** for newly saved non-null Theme
objects, consistent with the documented full global theme and current editor's
merged submissions. This is a target, not a statement that all existing city
objects are complete. Whether partial city overrides must remain supported
for an existing public consumer is a release gate; do not discard inheritance
semantics or force materialization before verifying that consumer. Snapshot
and distinguish stored values from fallback/effective values.

Do not introduce a new schema version field, change database rows or columns,
require a migration, or redefine ownership during this review. Target writes
must not persist duplicate nested colors, legacy typography strings, legacy
radius structures or derived CSS variables. Existing noncanonical records
remain untouched until a safe transition is authorized. The contradictory
two-status-row city description in [`DATA_MODEL.md`](docs/DATA_MODEL.md)
section 11 is not adopted as a change to the actual city write contract.

## Normalization Strategy

**Recommendation: controlled, bidirectional transition at the boundaries,
plus a separately planned data conversion—not indefinite dual-format
storage.** "Bidirectional" here means canonicalization on **read for editing**
and canonical validation on **write**; it does **not** mean automatically
converting canonical data back to legacy or saving both representations.

1. Inventory source shapes and consumers first. Use a single shared catalog
   and versioned, deterministic conversion rules once verified; keep an
   immutable view of source values for audit and conflict review.
2. Read compatibility may map an unambiguous, valid legacy value to an
   in-memory canonical candidate without writing to the database. Indicate
   conversion, invalid values and unresolved conflicts explicitly. Never
   claim a converted projection was persisted or alter a protection baseline
   to hide unpersisted changes.
3. If both representations differ, neither existence nor current editor
   preference proves which is intended. **Block automatic resolution** and
   require an approved per-field/per-record authority decision; preserve both
   original values. If they agree semantically after verified conversion,
   a single canonical candidate may be produced, but removal of legacy data
   requires the separately approved write/conversion.
4. On an authorized write, validate the canonical DTO and supported hidden
   fields before persistence. Do not silently drop unknown data. Restrict
   legacy or mixed writes only after all writers and the public consumer are
   inventoried and a staged compatibility plan is approved.
5. One-time data conversion can remove legacy storage only after backup,
   conflict resolution, dry-run, public compatibility and rollback gates.
   Avoid implicit write-on-read, irreversible round trips, or silently
   defaulting invalid values.

This is not a recommendation to repair the unresolved 409s using
normalization. Those failures need separate environment/actor/query evidence.

## Migration Assessment

**Alignment requires code and data transition** if the goal is that existing
non-null stored objects themselves conform: the observed city objects and
mixed global rows are not canonical, and current admin defaults, merge,
controls and preview are not aligned. Existing conflicting values require
human/product resolution; an automated data-only migration is unsafe.

Whether this requires a formal database **schema migration** is **not
established**. JSON data may be converted via an approved data migration or
another governed, audited, reversible conversion process; changing columns
or adding schema constraints is not inherently required. Read-compatibility
code alone could enable a temporary transition, but would leave legacy
stored values and cannot meet the target storage invariant. Code-only
write-on-edit would leave untouched records and risks silently changing
values. No specific conversion is authorized.

Do not conflate this data work with missing-row 409s: the inspected project
already contained both global status records, and the precise rejected
UPDATE cause remains unresolved.

## Theme Protection Impact

P3.3 and P3.3A remain authoritative; P3.3B implements the existing adapter
but is not fully accepted due to the write-settlement blocker and outstanding
browser/role validation. Alignment must not bypass these constraints.

| Concern | Required future compatibility |
| --- | --- |
| Architecture and domains | No coordinator/domain redesign is inherently required by choosing the canonical DTO. Retain `draft-theme`, `publication`, `raw-json`, global `logo-upload` and `logo-association`, and existing source keys. |
| Adapter and baselines | The current adapter serializes actual values and initializes draft from the merged local object while publication tracks stored draft/published. If inputs or submitted shapes change, adapter/integration adjustments **may** be necessary; they cannot be ruled out before design and tests. Preserve separate raw persisted, canonical effective, submitted and confirmed facts, and never mark conversion alone as a confirmed save. |
| Draft / published | Keep city clear-on-publish and global two-row publish semantics, distinct logo associations, and restore-as-draft. Confirm only exact submitted effects; preserve later local edits. |
| Raw JSON and hidden values | Track observable raw text, parse errors and applied baselines independently. A conversion or path change must not erase unsaved arrays or silently reset protected input. Apply existing number-input observability exception. |
| Failure / settlement | Preserve partial global publish 409, post-write audit failures, unconfirmed writes and no automatic retry. A canonicalizer or a fresh read cannot prove a timed-out write has settled. THEME BLOCKER 001 remains open. |
| Validation | Re-run focused adapter tests and real browser/role/round-trip tests for both surfaces, in-flight edits, arrays, hidden fields, publish and restore; generic CRUD remains separately scoped. |

See [`P3_3A_THEME_PROTECTION_IMPLEMENTATION_PLAN.md`](P3_3A_THEME_PROTECTION_IMPLEMENTATION_PLAN.md)
and [`P3_3B_THEME_PROTECTION_ROLLBACK.md`](P3_3B_THEME_PROTECTION_ROLLBACK.md).

## Repair Planning Package

### Conversion and validation inputs

| Input | Future rule / decision gate |
| --- | --- |
| Five known legacy nested colors | Candidate `colors.<name>` to root `<name>`, converting hex to documented OKLCH only with verified color-space and rounding/alpha rules. Do not promise byte-identical colors from a lossy conversion. |
| Conflicting nested and flat colors | Record both original values and identity/status; require explicit authority per conflict. Flat is the **target field**, not an automatic winner for historical values. |
| Legacy typography | Investigate heading/body-to-family mapping and required style blocks. Preserve intent and source; no inferred defaults or overwriting canonical style objects without approval. |
| Legacy radius / other sections | Inventory shapes, units, actual consumers and ownership; establish mapping or safe retention before conversion. |
| Canonical validation | Verify full catalog, required/optional fields, OKLCH syntax and safety, typography/motion types, constraints, hidden fields, unknown-field policy, size/depth and default values. Current generic validator alone is insufficient. |
| Fallback | Define and test null, invalid, partial, global, city and shipped-default precedence against actual city consumer; preserve publication and city scoping. |
| API compatibility | Inventory all writers and readers, including generic city CRUD and brand routes; stage canonical enforcement without changing current role checks, audit, response confirmation or publication rules by assumption. |

### Safe sequence, risks, and rollback

1. Establish access to the actual Lovable prototype/catalog and public-city
   implementation; verify token definitions, public behavior and deployment
   versions. Record which catalog is authoritative and reconcile its copies.
2. Separately diagnose THEME-PERSIST-001's authenticated database access and
   environment. Obtain read-only inventories and baseline snapshots of all
   relevant draft/published objects, dependencies, conflicts and unknown
   fields. Do not replay potentially partial writes.
3. Obtain product decisions for conflicts, typography/radius mappings,
   unknown fields, inheritance, and color conversion. Produce dry-run diffs
   and semantic/public-render comparisons. A policy of silently choosing flat
   or nested values is not approved by this document.
4. Under separate authorization, implement and test the shared canonical
   contract and compatibility boundary, then stage any approved, reversible
   data conversion. Coordinate all admin and public readers/writers; prevent
   old writers from reintroducing conflicting representations. Validate
   permissions, audit and Theme Protection, including partial/unknown writes.
5. Back up exact pre-conversion data and row identities; plan concurrency
   controls, idempotency, audit, verification and an explicitly authorized
   rollback that does not overwrite later edits. Rollback must account for
   post-conversion writes and incompatible old readers. Monitor and verify
   each deployment before retiring compatibility.

Risk is **high** because the observed mixed values diverge and published
Themes affect public appearance. The selected shape alone does not establish
safe color equivalence, production readiness, migration necessity at the
schema level, or resolution of protection's settlement blocker.

## Explicit Answers

1. **Canonical shape:** flat snake_case Lovable color tokens with structured
   non-color objects as specified in the current Theme schema.
2. **Authoritative current shape:** the current documented Lovable schema,
   not the current nested defaults, editor preference or mixed database rows.
3. **Legacy:** nested `colors`, string `typography.heading`/`body`, `radius`,
   and historical column-based brand fields. Other editor sections are
   unknown until classified, not automatically legacy or canonical.
4. **Public:** canonical published city Theme and canonical published global
   fallback, with catalog-defined defaults and derived runtime CSS.
5. **Admin:** canonical editable fields, preserving canonical hidden fields
   and safely surfacing legacy conflicts.
6. **Database:** canonical Theme JSON in existing global status rows and city
   draft/published columns; existing null lifecycle states remain meaningful.
7. **Normalization:** yes, explicit transitional read compatibility plus
   canonical validation/writes and a governed data conversion; no silent
   bidirectional dual storage.
8. **Migration:** data transition and code changes are needed for existing
   noncanonical records to meet the target; a database schema migration is
   not yet established as necessary.
9. **Theme Protection:** no inherent architecture redesign; adapter and
   baseline integration may need changes and must be revalidated. Settlement
   blocker remains.
10. **Safest path:** verify catalog/public consumer, resolve value conflicts,
    separately diagnose 409s, stage compatible code and a reversible approved
    data transition, then validate and retire legacy support.

## Required Final Statement

No implementation was performed.

This review establishes the authoritative Theme contract for Electrum.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, or City Context behavior was changed.
