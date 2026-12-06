# THEME CONTRACT RECONCILIATION

## Status and scope

**Contract reconciliation only. No implementation, data conversion, migration,
or behavior change is authorized or performed.**

This document assigns one target Theme contract using the accepted
[`THEME_CONTRACT_ALIGNMENT.md`](THEME_CONTRACT_ALIGNMENT.md), the written
[`THEME_SCHEMA.md`](docs/THEME_SCHEMA.md), the catalog
[`THEME_TOKEN_CATALOG.md`](docs/THEME_TOKEN_CATALOG.md), and the source-level
[`PUBLIC_THEME_CONSUMER_REVIEW.md`](docs/PUBLIC_THEME_CONSUMER_REVIEW.md).
The public review examined city revision `ca1de61` and found a corresponding
admin `lovable-theme.ts` copy byte-identical at review time. It did **not**
establish deployed revision, live data, role visibility, browser/SSR output,
or production cache behavior. That review's blocked rollout finding remains
binding.

The decisions below reconcile specification authority. They do not claim the
current runtime already implements the target, choose winners for conflicting
stored values, or replace any separately accepted Theme Protection,
governance, authorization, or City Context decision.

## Authority Assignment Matrix

| Subject | Authoritative source for target | Supporting source / boundary | Reconciled rule |
| --- | --- | --- | --- |
| Persisted Theme DTO, names and storage locations | Accepted alignment, grounded in [`THEME_SCHEMA.md`](docs/THEME_SCHEMA.md) | Shared public/admin `lovable-theme.ts` defines the current executable compatibility boundary; its reviewed shape broadly matches flat colors plus structured groups. | Keep the accepted flat-color, structured-noncolor DTO below. The shared executable catalog must ultimately match this contract; a runtime discrepancy is a compatibility defect to address, not silent authority to redefine the accepted DTO. |
| Current public behavior and rollout compatibility | [`PUBLIC_THEME_CONSUMER_REVIEW.md`](docs/PUBLIC_THEME_CONSUMER_REVIEW.md) and its inspected city source revision | The review is source-level evidence only, not a deployed certification. | Actual behavior is authoritative evidence of what a rollout must accommodate or correct. It does not override the target's published-only fallback contract. |
| Visual intent and token values where field mapping is direct | [`THEME_TOKEN_CATALOG.md`](docs/THEME_TOKEN_CATALOG.md) | [`IMMERSIVE_EXPERIENCE_VISION.md`](docs/IMMERSIVE_EXPERIENCE_VISION.md) | Use the catalog for semantic intent/default candidates only when names, units and representation map to the accepted DTO. Conflicting or unmapped values are not automatically imported. |
| Interaction-level motion and focus behavior | [`INTERACTION_TIMING_AND_SPATIAL_MOTION.md`](docs/INTERACTION_TIMING_AND_SPATIAL_MOTION.md), with the [`PROTOTYPE_BEHAVIOR_ADDENDUM.md`](docs/PROTOTYPE_BEHAVIOR_ADDENDUM.md) as the nearly duplicate source | Theme catalog supplies theme-level semantics; public review establishes current runtime usage. | Component/prototype behavior is not a Theme DTO merely because it has a duration or color. Exact same-event conflicts remain explicit decision items below. |
| Branding content and city asset identity | [`BRANDING_SCHEMA.md`](docs/BRANDING_SCHEMA.md) | [`IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md`](docs/IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md) | City brand content, object paths, and public asset resolution belong to branding. Theme colors/typography do not own those fields. |
| Theme protection and write confirmation | Accepted P3.3/P3.3A/P3.3B records | [`THEME_CONTRACT_REPAIR_PACKAGE.md`](THEME_CONTRACT_REPAIR_PACKAGE.md) | Preserve established domains, save/publish semantics, uncertain-write rules and outstanding acceptance gates; this reconciliation grants no changes. |

### Authority hierarchy

1. The accepted Theme alignment and Theme Schema define the target JSON
   boundary and field paths.
2. The actual shared `lovable-theme.ts` implementation is evidence of
   current public acceptance/rendering. Any mismatch to the target is a
   required compatibility/reconciliation item; do not silently change the
   target based only on what the current consumer happens to accept.
3. The Markdown token catalog supplies design intent and candidate values,
   but its contradictory classifications and unimplemented requirements do
   not replace the accepted DTO.
4. Domain specs govern component behavior only within their scope. Branding
   asset paths and public identity remain separate from Theme tokens.

## Color Contract Decision

**Canonical representation: root-level snake_case semantic color keys,
stored and transported as OKLCH strings using the Theme Schema's Lovable
percent-lightness notation.** Example: `oklch(13% .02 240)`. No nested
`colors` object, hex/RGB/HSL storage, or CSS custom-property aliases are
canonical persisted fields.

| Boundary | Contract decision |
| --- | --- |
| Stored JSON | Percent-lightness OKLCH strings, verbatim for canonical values; alpha syntax is allowed only where the verified field schema permits it. Do not store decimal-lightness notation or a parallel hex value. |
| Validation | Validate the canonical serialized form and numeric bounds against the shared catalog. A decimal-lightness catalog example is design-source notation, not an accepted alternate persisted encoding. Equivalent conversion must be explicit, deterministic and precision-defined before it is used. |
| API transport | Carry the same Theme JSON representation; transport does not convert values or create a second color shape. |
| Admin display/edit | Display semantic colors from the canonical root keys. A visual picker may use an internal numeric representation, but must round-trip to the canonical string without lossy change merely from load/display. |
| Runtime output | Generate CSS variables/aliases from validated stored values. CSS `--color-*` values are not an alternate stored or API contract. |

**Authority choice:** the Schema's percentage notation wins over the
catalog's decimal examples because the accepted alignment and Schema
explicitly define the persisted JSON notation, and the public review reports
the public normalizer accepts an OKLCH-like canonical flat DTO. The
catalog's decimal examples can be retained as human-readable design intent;
any conversion requires a verified parser, equivalence and rounding rule.
Public parser acceptance of every percent/alpha variant must still be
confirmed in cross-consumer tests before write enforcement or rollout.

The canonical color key inventory is the Schema's semantic, neutral,
utility, chart and sidebar groups. `foreground`, `secondary`, `card`,
`accent`, `ring` and the other listed keys are stored semantic tokens even
when their current defaults equal another color. The catalog's statements
that some are derived describe intended relationships/defaults, not
permission to remove these accepted stored keys. No automatic contrast
clamp or foreground rewrite is authorized; the exact validation algorithm
must preserve user-approved values and provide an actionable rejection or
review result rather than silently mutate them.

## Typography Contract Decision

**Canonical typography is the structured `typography` object in
`THEME_SCHEMA.md`, not root `font_*` fields or ad-hoc CSS strings.**

| Canonical path | Contract |
| --- | --- |
| `typography.families.display` | Display family identifier. |
| `typography.families.body` | Body family identifier. |
| `typography.families.serif` | Serif family identifier. |
| `typography.loaded_weights` | Structured weight metadata as defined by the shared catalog; hidden values are preserved. |
| `typography.body`, `home_hero_h1_1280`, `home_h2`, `explore_h1`, `explore_tagline`, `header_brand`, `header_nav`, `header_global_nav`, `search_input_large` | Structured style blocks, not strings. Exact members and responsive encoding must match the shared executable catalog before validation is implemented. |

The catalog's Syne, Manrope and Cormorant Garamond are approved design
intent/family candidates, not an unrestricted external URL mechanism.
Family values must be identifiers accepted by a verified registry/manifest;
font loading itself is an implementation/public-consumer requirement and
is not proven by a stored token.

Catalog style labels are **not alternate persisted paths**. Exact
same-name labels (`explore_h1`, `explore_tagline`, `header_brand`) may
describe their corresponding Schema block. Similar but non-identical labels
(`home_hero_h1` vs `home_hero_h1_1280`, `section_h2` vs `home_h2`,
`nav_link` vs `header_nav`, `search_input_lg` vs `search_input_large`,
`story_body` vs `body`) are not silently equated. They remain descriptive
component/style requirements until an explicit field mapping is verified.
Legacy `typography.heading` and string `typography.body` are deprecated
inputs, not canonical write fields; preserve source and resolve conflicts
before any conversion.

## Stored vs Derived Matrix

“Hidden” and “editable” are independent of whether a value is stored.
Optional means the field may be absent according to the agreed catalog; it
does not authorize an editor to drop a present value.

| Field/group | Storage class | Runtime class | Decision |
| --- | --- | --- | --- |
| All Schema root color tokens: semantic, neutral, utility, charts, sidebar | **Stored** | CSS colors and aliases are generated | Persist canonical OKLCH values. Do not derive away `foreground`, `secondary`, `card`, `accent`, `ring`, etc. from equal defaults. |
| `radius_base`, `radius_round`, `radius_search_input` | **Stored** | CSS radius variables generated | Keep root fields; no `radius` object. `radius_base` is canonical source for generated scale. `radius_round` is persisted platform geometry; `radius_search_input` stays hidden. |
| `shadow_museum_tile`, `shadow_search_input` | **Optional stored** | CSS shadow variables when present | These two Schema fields only. Other catalog shadow names are not persisted Theme fields absent a future approved schema revision. |
| `typography.families`, `loaded_weights`, listed style blocks | **Stored structured object** | `--font-*` and `--type-*` outputs generated | Keep Schema paths and preserve hidden weights. Public review found style variables/weights are not fully consumed/loaded today. |
| Schema `motion` object | **Stored structured object** | `--motion-*` outputs generated | Keep only the Schema motion keys. Fixed platform behavior must not be made curator-editable merely because it is represented in storage. |
| `iconography` | **Optional stored** | Runtime interpretation depends on support | Preserve valid known values. Null/unsupported does not imply a custom icon API. |
| `crest_asset_url`, `favicon_asset_url` | **Optional/legacy-reserved Theme fields pending ownership resolution** | Not currently rendered by public Theme path | Do not use as authoritative city brand assets; see Asset Contract Decision. Preserve existing source during transition; do not create new competing asset ownership. |
| `dark` | **Optional stored partial override** | Scoped CSS only when activated | Empty by default, hidden and currently not operationally activated per public review. Retain valid source values; no promise of active public dark-mode switching. |
| `--color-*`, `--color-ring-offset-background` | Not stored | **Derived CSS aliases** | Compute from stored tokens. |
| `--radius`, `--radius-sm` through `--radius-4xl` | Not stored | **Derived CSS values** | Compute from `radius_base` using the accepted offsets below. |
| `--font-*`, `--type-*`, `--motion-*`, dark aliases | Not stored | **Derived runtime CSS** | Generated from the canonical stored DTO; never accepted as persisted fields. |
| `search_surface`, `search_text`, `search_muted`, `search_edge`, `search_grid`, `search_focus` | Not canonical Theme fields in Schema | Component constants or existing semantic-token composition | Do not add as persisted fields by implication. Map component styling to approved semantic tokens during a separately authorized UI alignment. |
| `shadow_popover`, `shadow_gold_glow` | Not Schema fields | Component-level constants unless separately approved | Not stored in canonical Theme JSON. |
| `font_display`, `font_body`, `font_serif` root keys | Not canonical fields | None | Do not persist; family values remain under `typography.families`. |

### Radius derivation selected

The Schema's generated scale wins over the catalog's abbreviated derivation:
from `radius_base`, generated offsets are `-4, -2, 0, +4, +8, +12, +16px` for
the documented `--radius` through `--radius-4xl` sequence. Catalog names
`radius_sm`, `radius_md`, `radius_lg` are design labels, not extra persisted
fields. This choice follows accepted storage contract and the actual
consumer review's confirmation that the implementation generates radius
variables from `radius_base`; exact computed CSS output must be tested
against the shared module before release.

## Editability Matrix

This is the reconciled target policy. The Schema's explicit field categories
win over conflicting catalog Section 10 claims. A future UI must use
field-level shared-catalog metadata and must preserve every hidden stored
value.

| Theme field/group | Target editability | Notes |
| --- | --- | --- |
| Semantic color tokens, including `foreground`, `secondary`, `accent`, and their foregrounds | **Editable with validation** | The catalog's hidden/derived classifications do not remove these accepted stored fields. Validate canonical OKLCH and contrast; never silently clamp/rewrite. |
| Neutral and utility colors, including `card`, `border`, `input`, `ring` | **Editable with validation** | Retain accepted root fields; equal defaults are still separate stored tokens. |
| `chart_1`–`chart_5`, sidebar color tokens | **Editable with validation** | Schema explicitly includes these editable groups; token-by-token defaults and consumer usage need shared-catalog verification. |
| `radius_base` | **Editable with constraints** | Schema says editable. Validation must be numeric/length-safe and use an approved range compatible with derived values. Catalog's general bound must not be applied to `radius_round`. |
| `radius_round` | **Hidden/persisted** | No accepted source explicitly grants control. Keep as platform geometry until field metadata is ratified; preserve stored values. |
| `radius_search_input` | **Hidden/persisted** | Explicit Schema classification. |
| Typography families and style blocks | **Editable with registry/schema validation** | Exact structured fields; no arbitrary external font URLs. |
| `typography.loaded_weights` / unused weight entries | **Hidden/persisted** | Preserve; not a free-form editor field. |
| Schema motion fields | **Hidden/persisted platform settings** | Catalog asserts fixed motion/physics and public review found no Theme-driven UI consumers. Keep shape/values where required by DTO, but no per-city curation until a separate decision establishes a safe user-visible use. |
| `shadow_museum_tile`, `shadow_search_input` | **Hidden/persisted optional** | Preserve when present. |
| `iconography` | **Editable only for explicitly supported catalog entries; otherwise hidden/persisted** | No arbitrary SVG/HTML or unbounded values. |
| `crest_asset_url`, `favicon_asset_url` | **Not editable in Theme editor; preserve legacy values during transition** | Branding owns public city asset paths; avoid duplicate source of truth. |
| `dark` | **Hidden/persisted** | Not an Admin toggle; no active public switch established. |
| CSS aliases, derived radii, font/type/motion variables | **Runtime-derived; never editable/stored** | Not exposed as Theme fields. |
| Legacy nested `colors`, string heading/body, root `radius`, derived aliases, unknown keys | **Not canonical editable fields** | Preserve and classify for compatibility/conflict review. No silent discard or automatic winner. |

## Motion Contract Decision

Separate persisted Theme schema from interaction mechanics:

1. Keep the `motion` object and exact key set already named by
   `THEME_SCHEMA.md`: `header_background`, `nav_link_hover`, `hotspot_ping`,
   `search_pulse`, `story_image_hover`, `reduced_motion`,
   `panorama_auto_rotate_deg_per_sec`, and `panorama_pitch_limit_deg`.
   These remain stored for DTO compatibility, hidden from city curation,
   and validated against shared catalog values/limits. Theme Schema's field
   list is authoritative for shape; catalog/interaction docs provide
   candidate intent.
2. Treat low-level pointer drag coefficients, keyboard nudges, view-reset
   transitions, portal-peek timings, dwell thresholds, focus-ring geometry,
   and component-specific hover behaviors as **platform/component
   constants**, not per-city Theme fields. The interaction specification
   remains the relevant behavior source; add no Theme keys for them.
3. Where exact values conflict for the same event, use the existing
   interaction specification as the component behavior reference, but keep
   the discrepancy explicit until confirmed against the original prototype:
   - Catalog hotspot ping: 2.4s, scale 1.0→2.6, ease-out; addendum:
     2.5s, scale 0.8→2.2, specified cubic curve.
   - Catalog view reset: 600ms; addendum: 500ms.
   - Catalog focus/search offset: 3px in one description; addendum uses
     per-component 0px, -4px, 2px or 3px offsets.
   These are unresolved prototype/design decisions; they must not be
   represented as per-city settings or silently merged.
4. Reduced-motion preference is an accessibility/runtime behavior, not a
   city-controlled switch. Persisted `reduced_motion` metadata, if required
   by the current DTO, is hidden and cannot override user/system preference.

**Implementation constraint:** the public review found `--motion-*` variables
emitted but no inspected public UI consumers. Storing valid tokens does not
mean motion behavior is currently Theme-driven. Repair must not promise a
visual behavior change without public implementation and accessibility
validation.

## Asset Contract Decision

| Asset/data | Owner and canonical location | Reconciliation |
| --- | --- | --- |
| City crest, favicon, app/touch icons, navigation logo and other city identity assets | **Branding**, using city-scoped object paths and server-side resolution per `BRANDING_SCHEMA.md` and dimensions guide | Public consumer review confirms header/logo and metadata icons are sourced from branding, not Theme URL fields. Branding path fields remain authoritative. |
| Platform Electrum logo association | **Separate global association** `global_brand_settings.logo_asset_id` | Keep outside Theme JSON. Upload and association remain separate operations under existing Protection semantics. |
| Theme tokens and derived CSS | **Theme** | Theme owns colors, typography, radius, shadows and supported semantic/iconography configuration, not city logo identity. |
| `crest_asset_url`, `favicon_asset_url` in Theme Schema | **Reserved legacy/optional, not authoritative public branding inputs** | Public review says they normalize but are not rendered. Do not create a second city-asset source. Preserve existing values during a separately approved transition; retirement/data cleanup requires separate approval. |
| Panorama, story, object, search, sponsor and other media | Their existing domain models/asset registry | Dimensions guide owns media requirements; these are not Theme JSON fields. |
| URL/path/security | Branding stores object paths and resolves them server-side; Theme asset URLs must not bypass that boundary | Catalog's HTTPS URL rule and path-based branding rule are not interchangeable. No client-supplied path/URL is newly trusted. |

## Radius and Shadow Decision

* **Stored radii:** `radius_base`, `radius_round`, `radius_search_input`
  only, matching the accepted Schema. `radius_base` is the canonical source
  for generated scale; `radius_round` is a distinct circular instrument
  value; `radius_search_input` is a hidden fixed component value.
* **Derived radii:** CSS radius aliases only, generated from
  `radius_base` with offsets `-4, -2, 0, +4, +8, +12, +16px` as specified
  in Theme Schema and aligned to the reviewed implementation direction.
  The catalog's `radius_sm = base - 2`, `radius_md = base`, `radius_lg =
  base + 4` are descriptive subset labels, not replacements for the full
  accepted scale.
* **Validation:** constrain `radius_base` only using a verified length
  grammar and bounds; do not apply the base-radius maximum to `radius_round`
  or generated aliases. Preserve existing values until conflicts are
  reviewed. The exact accepted unit/precision and behavior for derived
  values below zero must be encoded/tested in the shared catalog.
* **Stored shadows:** only optional `shadow_museum_tile` and
  `shadow_search_input` are Theme fields, hidden and preserved. The
  catalog's `shadow_popover` and `shadow_gold_glow` are component-level
  design constants, not added storage fields. If the public UI needs them,
  implement them as component constants or pursue a separately versioned
  contract change.
* **Actual rendering:** public review confirms radius variables are
  generated and used, while accepted input validation does not constrain
  radii to a valid length/range. Catalog enforcement is not yet equivalent
  to runtime behavior.

## Public Compatibility Decision

**Decision: CONDITIONAL, not yet preserved for rollout.**

The source-level review found the public consumer accepts a complete flat
Theme DTO and generates scoped CSS, which supports the broad accepted
shape. It also found material incompatibilities with the desired storage and
public contract:

* Global fallback reads up to two rows without status filter/order; it may
  use a draft if one row is visible and throws if both rows are visible,
  rather than deterministically selecting published.
* Invalid/legacy/partial city JSON is rejected as a whole; no legacy
  conversion or per-field/global merge exists. Missing/invalid city Theme
  falls back to the visible global row, not a catalog-generated full
  default object.
* Public rendering only partially consumes the Theme output: style-block
  variables, loaded fonts, motion tokens, Theme asset rendering and dark
  mode activation are not established in inspected UI paths.
* The public TypeScript normalizer strips unknown keys in memory and accepts
  some values beyond the catalog's claimed validation; it does not persist
  that projection.
* Deployed catalog parity, live RLS visibility, current rows, SSR/first
  paint and cross-version/cache behavior remain unverified.

Therefore the target contract can be specified, but no one can yet claim
that Theme Contract Repair preserves current public behavior. The repair
must either coordinate a separately authorized public consumer correction
and data transition, or prove with fixtures that a compatible rollout
preserves published output. No public behavior change is authorized here.

## Theme Contract Finalization

| Topic | Reconciled target |
| --- | --- |
| Colors | Flat root Schema token set; canonical persisted/transported OKLCH percent-lightness strings. No nested `colors`, hex/RGB storage, or decimal-lightness persisted alias. Color default values from the reviewed catalog only where they map exactly to Schema fields; validation must be shared and executable. |
| Typography | Structured `typography.families`, `loaded_weights` and Schema style blocks. Catalog family intent is Syne/Manrope/Cormorant Garamond subject to approved registry. Legacy strings/root `font_*` fields are not canonical. |
| Motion | Schema `motion` object retained but hidden/fixed; per-interaction mechanics and low-level constants remain in component behavior specs, not city-editable Theme values. Same-event catalog/addendum discrepancies remain explicitly unresolved. |
| Radius | Three stored Schema fields; only `radius_base` editable; generated CSS scale derives from base using Schema offsets. No persisted `radius` object or `radius_sm/md/lg` fields. |
| Shadows | Two optional Schema shadow fields stored hidden; additional catalog shadow names are component-level constants. |
| Assets | City identity assets/paths belong to Branding; global Electrum logo association remains separate. Theme crest/favicon URL fields are reserved legacy/optional, not public branding authority. |
| Dark mode | Optional partial stored override, hidden and empty by default. Runtime activation is unverified; no promise of a public toggle or automatic transformation. |
| Validation | Shared catalog validates exact field/type shape, canonical OKLCH syntax, safe CSS output, typography registry, radius units/ranges, allowed optional/hidden fields and supported asset rules. No silent clamping, repair, unknown-key loss or data conversion. Runtime and SQL validation must be aligned before enforcement. |
| Storage | Global `theme_json` on distinct draft/published rows; city `draft_theme` and `published_theme` JSON columns; nulls preserve lifecycle meaning. Non-null target payloads use the canonical DTO. No schema/data changes authorized. |
| Public assumptions | Consume published city Theme; use published global Theme as fallback and a verified canonical default only under approved fallback rules. Never select draft for public. Current source does not yet satisfy all these assumptions. |
| Admin assumptions | Read and preserve actual persisted snapshots, edit canonical fields only, preserve hidden values, preview only verified canonical semantics, and report conflicts/invalid data rather than silently flattening or dropping. |
| Legacy data | Nested colors, hex/RGB, old typography strings, root `radius`, unknown keys are migration/compatibility inputs, not alternate canonical writes. Keep conflicting originals; resolve each record/path explicitly before data transition. |

### Explicitly not decided by this reconciliation

* Which conflicting flat/nested value wins for any existing record.
* Whether a formal database **schema** migration is required. A governed
  data transition may be required for legacy JSON, but it is not authorized.
* Exact responsive mapping between catalog style labels and Schema style
  block identifiers where names differ.
* Exact color precision/rounding and contrast calculation details beyond
  canonical notation; these require shared-catalog fixtures and accessibility
  verification.
* The live/deployed status-row, RLS and cache behavior, or THEME-PERSIST-001
  write-409 root cause.

## Repair Readiness Decision

**BLOCKED.** The specification-level authority conflicts are now assigned
and a target contract is stated, but the public consumer review identifies
known defects against that target and unresolved external rollout/data
conditions. The review's checked-in public source revision is evidence, not
deployed compatibility proof.

### Resolved blockers

* Broad canonical shape: flat root colors with structured nested
  non-color groups; nested colors are legacy.
* Authority hierarchy for Theme DTO, visual intent, runtime evidence,
  interaction behavior and branding assets.
* Color serialization target, typography storage paths, stored-vs-derived
  policy, editability/hidden policy, motion ownership, asset ownership, and
  radius/shadow field ownership.
* Public consumer source has been inspected at a named revision; its
  concrete incompatibilities are documented rather than unknown.

### Remaining blockers

1. Reconcile the shared executable public/admin `lovable-theme.ts` catalog,
   SQL predicate/seed, and root CSS with this contract; prove deployed
   copies/revisions match. The public review found validation and defaults
   differ across layers.
2. Define and test exact canonical syntax, field members, defaults,
   constraints, contrast behavior and unknown-key policy using shared
   fixtures. This reconciliation does not authorize implementation.
3. Resolve same-event prototype motion/focus discrepancies and exact
   typography block mappings where catalog labels differ from Schema fields.
4. Correct/validate public published-global selection and role/RLS behavior;
   verify null, partial, invalid, legacy and canonical fallback, SSR/first
   paint, rendering, cache behavior and deployed revision.
5. Inventory current records and resolve every divergent value before any
   authorized data conversion; preserve published output and rollback.
6. Separately diagnose THEME-PERSIST-001's authenticated 409 boundary.
7. Preserve and retest Theme Protection; THEME BLOCKER 001 and P3.3B
   browser/live-role acceptance gaps remain.
8. Obtain separate implementation and, if needed, data/migration
   authorization.

### Recommended next action

Use this reconciliation as a proposed target for explicit contract-owner
approval. Then, under separate authorization, perform a narrowly scoped
read-only parity/deployment/data verification and produce the exact
shared-catalog fixtures and public fallback test matrix. Reassess
implementation readiness only after the public published-global defect,
deployed compatibility, data conflict decisions and independent Protection
gates are addressed. Do not implement, normalize or migrate as part of this
review.

## Required Final Answers

1. **Which source is authoritative for colors?** Accepted Theme Schema for
   root keys and persisted percent-lightness OKLCH notation; the shared
   executable catalog must implement it. The Markdown token catalog supplies
   design intent/default candidates, not alternate storage syntax.
2. **Which source is authoritative for typography?** Theme Schema for the
   structured DTO and paths; the catalog and Immersive Vision provide family
   and visual intent where mappings are verified.
3. **Which source is authoritative for motion?** Theme Schema for the
   stored `motion` key set; interaction/prototype specs for component-level
   mechanics. Conflicting same-event values remain an explicit follow-up.
4. **Which fields are stored?** Schema root color tokens, three radius
   fields, optional two shadows, structured typography/motion, optional
   iconography, dark and currently reserved Theme asset fields; storage
   locations retain existing global/city draft-published semantics.
5. **Which fields are derived?** CSS color aliases, radius scale, typography
   and motion CSS variables, and dark aliases.
6. **Which fields are editable?** Color groups, `radius_base`, typography
   families/style blocks, and supported iconography; asset identity is not a
   Theme editor concern. Motion is hidden/fixed. See the editability matrix.
7. **Which fields are hidden?** `radius_round`, `radius_search_input`, dark,
   optional shadows, unused iconography/motion/weights, and reserved Theme
   asset fields; all hidden stored values must be preserved.
8. **Is public compatibility preserved?** Not established. Source supports
   the broad canonical shape but has known fallback, partial-data and
   rendering gaps against the target; deployed behavior remains unverified.
9. **Is Theme Contract Repair ready?** No. **BLOCKED.**
10. **If not, what exactly remains?** Shared catalog/runtime/SQL parity;
    exact validator fixtures; public published-row selection, role and
    fallback correction/verification; legacy record conflict decisions;
    prototype motion/style mapping; the separate 409 diagnosis; and
    Protection acceptance gates plus explicit implementation/data
    authorization.
11. **Recommended next step?** Obtain explicit approval of this reconciled
    contract, then complete separately authorized read-only deployment,
    catalog-parity, public fallback/render and data inventories before
    reconsidering repair authorization.

## Required Final Statement

No implementation was performed.

This review reconciles the Theme contract and determines readiness for Theme Contract Repair.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, or City Context behavior was changed.
