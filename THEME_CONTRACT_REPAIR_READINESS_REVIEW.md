# THEME CONTRACT REPAIR READINESS REVIEW

## Decision

**BLOCKED — do not proceed to Theme Contract Repair implementation yet.**

The newly available [`THEME_TOKEN_CATALOG.md`](docs/THEME_TOKEN_CATALOG.md)
closes the gap that no detailed written token catalog was available. It
provides substantial design intent, defaults and operational requirements.
It does **not** close the implementable contract gate: it conflicts with the
accepted [`THEME_SCHEMA.md`](docs/THEME_SCHEMA.md) and
[`THEME_CONTRACT_ALIGNMENT.md`](THEME_CONTRACT_ALIGNMENT.md) on stored
fields, typography, color representation, editability and migration
behavior. Several catalog categories also lack a complete, unambiguous
machine-checkable definition.

The actual public consumer and its deployed revision remain unverified. The
accepted [`THEME_CONTRACT_REPAIR_PACKAGE.md`](THEME_CONTRACT_REPAIR_PACKAGE.md)
sets public compatibility verification as a precondition for changing
readers, writers or stored/published data. The catalog's statements about
public behavior are requirements, not evidence that the city application
implements them.

This is a review only. The catalog, accepted alignment, repair package,
inventory and Theme Protection records have not been edited.

## Catalog Completeness Assessment

“Complete” means sufficiently coherent and exact to implement and validate
the category against the accepted shared Theme DTO, not merely that the
document contains examples or design intent.

| Category | Assessment | Evidence and remaining gap |
| --- | --- | --- |
| Colors | **Partial** | Sections 2 and 11 provide semantic/domain colors, sample OKLCH values and contrast intentions. It does not enumerate all Theme Schema color keys (including chart and sidebar groups), and Section 9's stored-token subset differs from Section 2. Decimal-lightness examples such as `oklch(0.13 0.02 240)` conflict with Theme Schema's verbatim percent notation such as `oklch(13% .02 240)`. Requiredness, canonical serialization and the contrast algorithm therefore remain ambiguous. |
| Typography | **Partial** | Section 3 names Syne, Manrope and Cormorant Garamond and specifies many style values. The field shape and names conflict with Theme Schema: root `font_display`/`font_body`/`font_serif` and registry IDs versus `typography.families`; examples such as `home_hero_h1`, `section_h2`, `search_input_lg` versus `home_hero_h1_1280`, `home_h2`, `search_input_large`. There is no complete approved font registry/schema tying these together. |
| Motion | **Partial** | Section 4 provides useful timings, easing and camera constraints, but it contains names not represented by Theme Schema's listed `motion` fields, and it does not define the exact stored object schema. Catalog says all `motion_*` are hidden in Section 10, while Theme Schema exposes motion tokens as editable and only hides unused motion fields. Some values disagree with the interaction documents (see Conflict Review). |
| Radius | **Partial** | Section 5 gives base, small, medium, large and round values/derivations, but omits an explicit catalog definition for `radius_search_input`, which Theme Schema calls stored and hidden. Section 11's general `<= 0.5rem` radius limit is not reconciled with `radius_round = 9999px`; requiredness and exact validation semantics are unclear. |
| Shadows | **Partial** | Section 6 specifies four named shadow values, but Theme Schema lists only two optional stored shadow fields. It is unclear whether `shadow_popover` and `shadow_gold_glow` are runtime-only, additional persisted tokens, or component constants. |
| Assets | **Partial** | Section 8 provides asset types, dimensions, ownership, and null fallbacks. Field names and ownership overlap are unresolved: Theme fields such as `crest_asset_url` and `favicon_asset_url` differ from `BRANDING_SCHEMA.md` path fields and the separately stored logo association. Section 11 says asset URLs must be HTTPS, while Section 8 describes storage paths. No full type/host/URL-resolution contract resolves this. |
| Iconography | **Partial** | Section 7 defines Lucide, stroke, sizes and hotspot styling. It does not provide a complete schema for the Theme `iconography` field, allowed values, or how the catalog's icon rules map to the Theme Schema field described as null by default and only editable “when supported.” |
| Dark mode | **Partial** | Section 9 establishes nocturnal-first design, and Sections 9–10 refer to dark overrides as hidden. No complete `dark` object shape, allowed override set, or validation behavior is supplied; Section 11 has no dark-mode validation row. |
| Validation rules | **Insufficient** | Section 11 is a useful policy outline, but syntax/units, exact required fields, known token subsets, unknown-field handling, fallback and contrast rules conflict or are underspecified. Example: the catalog uses percent OKLCH in its tables and decimal OKLCH in Theme Schema's opposite convention; it requires `L` in `[0,1]`, then says auto-clamp foreground to `0.96`, without defining how this interacts with stored percent notation, user intent or required contrast. It cannot yet serve as an executable validator specification. |
| Editable vs hidden | **Partial** | Section 10 classifies selected fields, but conflicts with Theme Schema's editable/hidden lists. For example, it marks all motion hidden and `accent` derived, while Theme Schema lists motion tokens and accent among editable fields; catalog says `foreground` and `secondary` hidden, while Theme Schema's editable categories include semantic and neutral colors. It also classifies `card`/`border` as hidden, while Theme Schema exposes neutral/utility color groups as editable. An approved field-by-field matrix is needed. |

### Overall catalog conclusion

The catalog is **substantive but incomplete as an implementation contract**.
It is a valuable source for design intent and a candidate authority, but it
does not unambiguously define one DTO and validator compatible with the
previously accepted contract. Calling itself “authoritative” does not
silently replace the user-accepted alignment; a reviewed reconciliation is
needed before implementation.

## Alignment Verification

| Contract area | Result | Assessment |
| --- | --- | --- |
| Canonical shape | **Incomplete / conflicting** | Both documents favor flat root color tokens and reject nested `colors`. However, catalog Sections 9–10 introduce root `font_display`, `font_body`, `font_serif`, while Theme Schema and accepted alignment put families and style blocks under `typography`. Catalog Section 14's flat semantic map does not settle those non-color fields. |
| Legacy classification | **Partly compatible; incomplete** | Catalog Section 14 explicitly deprecates nested colors, hex/RGB, and ad-hoc typography. This supports the accepted direction. It does not provide complete mappings for the known `typography.heading` / string `typography.body`, root `radius`, mixed records or unknown legacy sections, nor a safe rule for conflicts. |
| Public contract | **Incomplete** | Catalog Section 12 states SSR injection, semantic CSS binding, fallbacks and rendering invariants. No public source or deployed build was reviewed to establish those behaviors or compatibility with this catalog. Assets and token names also conflict with other documents. |
| Admin contract | **Conflicting** | Catalog Section 13 describes curated OKLCH controls and live preview. Field editability in Section 10 conflicts with `THEME_SCHEMA.md`; the actual editor is not generated from this Markdown catalog and currently contains legacy behavior. |
| Storage contract | **Partly compatible; conflicting details** | Catalog and Theme Schema agree on global `theme_json`, city draft/published JSON, and flat colors as the direction. Their exact fields, stored/derived boundary, typography shape and asset ownership are not aligned. |
| Normalization strategy | **Incomplete / potentially conflicting** | Catalog Section 14 says to convert hex/RGB and flatten legacy records. It does not provide conflict review, compare-before-write, unknown-field treatment, fallback semantics or rollback. The accepted repair package requires explicit conflict decisions and reversible, governed conversion, not automatic choice or silent loss. |
| Migration strategy | **Partial; approval still required** | Catalog calls for a migration script over stored city records (Section 14). The accepted package anticipates a data transition for existing legacy records but does not establish a database schema migration as necessary. The catalog does not specify affected global records, drafts versus published values, conflicting values, rollback or concurrency. No migration or data conversion is authorized. |

### Specific contract discrepancies

* **Color syntax:** `THEME_SCHEMA.md` specifies percent notation stored
  verbatim; catalog color examples use decimal lightness. The catalog's
  validation table does not say whether both forms are allowed or how a
  single canonical representation is serialized.
* **Color token inventory:** the Theme Schema lists utility, chart and
  sidebar groups not fully present in the catalog's canonical color tables.
  The catalog's Section 9 stored list is not the same complete list as its
  Section 2 token tables.
* **Typography shape and names:** structured `typography.families` and named
  schema style blocks differ from root `font_*` fields, family registry IDs,
  and catalog style-token names.
* **Stored versus derived:** catalog calls `accent` runtime-derived and says
  `card`/`secondary` are computed, but also gives them canonical values in
  the color tables. The accepted schema lists these as root stored token
  names.
* **Editability:** catalog and Theme Schema disagree about foreground,
  secondary, card, border, accent and motion controls.
* **Assets:** Theme URL token names and catalog storage paths differ from
  branding's object-path fields. Whether they describe separate asset
  layers or equivalent resources is not established.
* **Migration authority:** catalog guidance to run a migration script is
  not permission to change data and does not resolve the accepted
  requirement for explicit per-value conflict decisions.

## Repair Package Impact Assessment

### Assumptions now resolved or substantially narrowed

* A detailed written token/design catalog is now available at
  [`docs/THEME_TOKEN_CATALOG.md`](docs/THEME_TOKEN_CATALOG.md); the prior
  inventory's “catalog not found” finding is superseded.
* The catalog supplies concrete color examples, font-family intent, a
  typography hierarchy, motion examples, radius/shadow values, asset
  dimensions, icon rules, visibility claims, validation aspirations, and
  public/admin behavior requirements.
* It corroborates flat color keys, OKLCH intent, nested-color deprecation,
  and the broad direction toward catalog-driven admin controls.
* The previously missing
  [`FINAL_LOVABLE_SPEC_STABILITY_AUDIT.md`](docs/FINAL_LOVABLE_SPEC_STABILITY_AUDIT.md)
  is also now available. It addresses media/panorama/hotspot specification
  stability and states implementation may begin in those domains with
  listed follow-ups. It does not certify the Theme DTO, resolve this
  catalog's conflicts, or validate the public Theme consumer.

### Assumptions that remain unresolved

* Exact canonical DTO fields, requiredness, types, defaults and color syntax.
* Field-by-field persisted/derived/editable/hidden/runtime classification.
* Catalog authority/version parity with the referenced `lovable-theme.ts`
  module in admin and city repositories.
* Public runtime behavior, actual fallback/partial/null handling, published
  output, deployment revision and compatibility.
* Legacy mapping and per-record flat/nested conflict choices; catalog does
  not replace the required conflict-resolution process.
* Asset ownership and the boundary between Theme URL fields, branding paths
  and logo association.
* The separate THEME-PERSIST-001 global write 409 cause. A token catalog
  does not explain or fix an API/database result.
* Protection integration/settlement acceptance and generic city Theme CRUD
  coverage.

### Repair-package sections requiring update after a separate contract decision

No accepted document is changed by this review. Once an authorized owner
resolves the conflicts, update the repair inputs for:

1. **Canonical DTO / validation:** enumerate the agreed exact field schema
   and validator fixtures, including token visibility and derived values.
2. **Legacy mapping / conflict process:** incorporate confirmed conversion
   and color-equivalence rules, while retaining per-record review for
   divergent values.
3. **Admin, preview and loader:** map actual approved controls and defaults
   to the final field paths; verify public parity and actual fallback.
4. **Data transition / migration:** state whether conversion is needed,
   distinguish data migration from schema migration, and define snapshots,
   conflict resolution and rollback.
5. **Public compatibility:** replace unknowns with verified source/version
   and an old/new reader-writer compatibility plan.
6. **Protection validation:** keep existing Protection boundaries and add
   focused tests for any final DTO/path changes.

## Public Consumer Readiness Assessment

**`electrumbroadcasting-city` remains a blocking dependency for the proposed
repair.** The catalog describes intended public behavior, including SSR
injection and fallback, but no city source, catalog module copy, deployed
revision, test fixture or rendered output was made available for this
review. A specification claim cannot prove current implementation behavior.

Direct consumer verification is required **before implementation that
changes public compatibility, fallback/partial handling, canonical write
enforcement or stored/published data**. This follows the accepted repair
package's explicit gate. Without it, a Theme record may be accepted by the
admin and stored while being interpreted differently by the public client;
publishing or converting a stored Theme can change public appearance even
without changing UI code.

The required verification is bounded to:

* Obtain city source and deployed revision; identify catalog copy,
  `normalizeTheme`, `loadCityPresentation`, `themeToCss`, and all Theme
  readers/writers.
* Verify city/global/default precedence for null, missing, partial,
  malformed, legacy, canonical and mixed values, plus caching and first
  paint.
* Compare actual published rendering against approved canonical fixtures,
  including typography, focus, reduced motion, assets and color output.
* Confirm all writers and rollout order, including generic city Theme CRUD,
  so older writers cannot reintroduce incompatible data.

The direct public check is not a request to modify the public application;
it is a prerequisite to approving a compatible repair plan. Any public
consumer changes would need their own scope and authorization.

## Missing Source Material Update

| Material | Classification | Status / next requirement |
| --- | --- | --- |
| Written Theme token catalog | **Retrieved; reconciliation required** | `docs/THEME_TOKEN_CATALOG.md` is present. It closes the missing-document gap but not the exact executable/shared-contract gap because of internal and cross-document mismatches. |
| Actual `lovable-theme.ts` catalog module(s) | **Required before repair** | `THEME_SCHEMA.md` names module copies in admin and city as the single source of truth. This review received a Markdown catalog, not those machine-readable module copies or proof they match. Obtain them or have the owner explicitly confirm the Markdown is the implementation source and resolve its discrepancies. |
| Public city source and deployed revision | **Required before repair** | Not available in this workspace. Needed for compatibility, public fallback, rendering and reader/writer verification. |
| Final Specification Stability Audit | **Retrieved; helpful, not a Theme gate by itself** | `docs/FINAL_LOVABLE_SPEC_STABILITY_AUDIT.md` is now present. Its stated scope is media/panorama/hotspot; it does not approve Theme contract alignment. |
| Prototype source/export and design files | **Helpful, conditional** | Catalog supplies extensive values, but the original versioned prototype source would help resolve disagreements with the interaction/addendum documents. Required only where a disputed value or provenance cannot otherwise be decided. |
| `CITY_ADMIN_DASHBOARD.md` | **Helpful / disposition needed** | Still not found in the inspected workspace; referenced by related specifications. Confirm whether it is a required source for the Theme editor/admin contract or outside this repair scope. |
| Complete source-set index or owner attestation | **Helpful; required to claim inventory completeness** | Other Lovable exports outside this workspace cannot be ruled out. Obtain an authoritative source list or owner disposition before declaring the inventory complete; this does not alone block code once contract and consumer gates are met. |
| Approved conflict decisions and record inventory | **Required before data transition** | No automated choice between differing flat/nested values, defaults or published values. Requires authorized review after current data is inventoried. |
| THEME-PERSIST-001 authenticated 409 evidence | **Required before persistence repair touching the failing boundary** | This is separate from the catalog. Resolve actual environment, actor, query result and policies before claiming the reported persistence failure is addressed. |

## Theme Contract Conflict Review

| Source comparison | Status | Finding |
| --- | --- | --- |
| Theme Schema vs token catalog | **Unresolved — requires decision** | Agreement on flat color direction and OKLCH intent; disagreement on color notation, completeness, typography field shape/names, stored/derived categories and editability. The accepted alignment does not authorize silently replacing the accepted model with the new catalog's conflicting details. |
| Branding Schema vs token catalog | **Unresolved — requires decision** | Branding uses city asset object paths and separate identity fields; Theme catalog specifies Theme asset URL tokens and storage ownership. Determine whether these are independent representations or a mismatch; do not merge them by assumption. |
| Immersive Experience Vision vs token catalog | **Partly resolved; mapping incomplete** | Syne, Manrope and Cormorant Garamond align with catalog family intent. Exact Theme family/style-block fields, loaded weights, defaults and per-component mapping remain unsettled. |
| Interaction & Motion Specification / Prototype Addendum vs token catalog | **Unresolved** | Same-event numbers differ: hotspot pulse is 2.4s with scale 1→2.6 and ease-out in catalog Section 4, versus 2.5s and scale 0.8→2.2 with a specified cubic curve in the addendum. Reset-view is 600ms in catalog versus 500ms in addendum. Search focus geometry also differs (catalog 3px offset versus component-specific 0/-4px offsets). Determine whether differences are component-specific or direct conflicts; do not choose silently. |
| Search specifications vs token catalog | **Unresolved** | Search-card specs use legacy `primary_color`, `surface_color`, `text_on_primary`, and nested foreground references; catalog/Theme Schema use semantic flat tokens. Catalog's `search_focus` intent can inform review but does not supply an approved mapping for the old names. Search debounce timings may describe separate operations and are not treated as a proven conflict here. |
| Object / Story models vs token catalog | **Unresolved** | Models retain legacy nested `colors.foreground` and `typography.heading`; catalog deprecates nested color objects and ad-hoc typography, but does not define a safe mapping of those consumers or records. |
| Stability Audit vs Theme repair | **No direct resolution** | The audit's “ready” finding concerns its listed foundation/media implementation scope. It does not clear catalog/Theme DTO or public Theme consumer blockers. |

**Conflict conclusion:** yes, material unresolved Theme contract conflicts
remain. The catalog advances the evidence base but does not resolve them.

## Theme Protection Compatibility Assessment

The catalog does not introduce a new Theme Protection domain or expressly
require redesigning the P3.3 architecture. Existing domains and operation
boundaries documented in
[`P3_3A_THEME_PROTECTION_IMPLEMENTATION_PLAN.md`](P3_3A_THEME_PROTECTION_IMPLEMENTATION_PLAN.md)
and [`P3_3B_THEME_PROTECTION_ROLLBACK.md`](P3_3B_THEME_PROTECTION_ROLLBACK.md)
remain applicable.

It does affect Protection **validation risk** if implemented: changing paths,
hidden/editable fields, defaults, serialization or normalization may change
dirty comparisons and baselines; conversion may be mistaken for a confirmed
write; and raw JSON edits or hidden values could be lost if the editor
reconstructs only visible catalog fields. Any future implementation must
preserve original stored snapshots, submitted/confirmed effects, raw-input
state and the no-automatic-retry behavior, and must rerun adapter and browser
tests.

**No Protection contract or architecture changes are justified by this
catalog review alone.** Adapter/integration changes cannot be ruled out
until the final DTO and code paths are designed. P3.3B still records
THEME BLOCKER 001 and outstanding browser/live-role checks; catalog delivery
does not resolve those independent acceptance gates. Do not claim Theme
Protection is fully accepted.

## Implementation Readiness Decision

**BLOCKED.**

The missing written catalog and Stability Audit are now present, but
implementation prerequisites are not all satisfied:

1. Resolve the exact canonical DTO and the catalog/schema contradictions,
   including field paths, color notation, complete token set, stored vs
   derived, validation, defaults and editable/hidden classifications.
2. Obtain the actual catalog module copies or explicit owner confirmation of
   the Markdown catalog's status and reconciliation; verify admin/city
   version parity.
3. Inspect and validate the actual public consumer and deployed revision,
   including fallback/partial behavior and approved render fixtures.
4. Reconcile conflicting motion/focus values and legacy Theme references
   across the listed UI specs and models.
5. For any data transition, inventory current records and explicitly resolve
   every conflict; define reversible data-conversion and rollback steps.
6. Separately diagnose THEME-PERSIST-001's authenticated 409 boundary before
   claiming the persistence failures are repaired.
7. Preserve and revalidate Theme Protection; its existing blocker and
   browser/live-role acceptance gaps remain.
8. Obtain explicit implementation and, separately, data/migration
   authorization. No authorization is granted by this review.

The Stability Audit's media-domain readiness statement does not satisfy
these Theme-specific gates. The catalog's migration instruction is not
migration authorization.

## Repair Authorization Recommendation

**Remain blocked.** Proceed to a narrow contract-reconciliation follow-up,
not Theme implementation. The follow-up should resolve the exact DTO against
the catalog, accepted alignment and actual admin/city catalog modules; then
validate the public consumer and settle only the relevant spec conflicts.
Update the accepted repair package through a separately reviewed document
change after decisions are approved. Only then consider separate
implementation authorization and any data-conversion authorization.

## Required Final Answers

1. **Does `ELECTRUM_THEME_TOKEN_CATALOG` satisfy the missing catalog
   dependency?** It satisfies the missing **written catalog artifact**
   dependency, but not the complete implementable contract gate. It conflicts
   with the accepted schema and lacks a verified matching executable module.
2. **Are Theme Contract Alignment and the catalog compatible?** Compatible
   on broad flat-color/OKLCH intent; incompatible or incomplete on exact
   fields, typography, notation, stored/derived status, editability,
   validation and migration behavior.
3. **Are Theme Contract Repair assumptions still valid?** The assumption
   that no written catalog was available is superseded. The package's
   remaining public-consumer, conflict-resolution, data, 409 and Protection
   gates remain valid; its DTO/validation sections need reconciliation after
   an approved decision.
4. **Is `electrumbroadcasting-city` still a blocking dependency?** Yes, for
   this repair's public compatibility, fallback/write and data-transition
   work. Its actual implementation and deployment were not inspected.
5. **Is critical source material missing?** Yes: public source/revision and
   proof of catalog module parity; an unambiguous field-level resolved
   contract and authorized conflict decisions. The Stability Audit is now
   present. The prototype export and `CITY_ADMIN_DASHBOARD.md` remain
   unlocated and need owner disposition; they are not automatically hard
   blockers if the relevant uncertainties are resolved elsewhere.
6. **Are unresolved contract conflicts present?** Yes, including Theme
   fields/typography/color notation/editability, assets, motion/focus values,
   and legacy search/object/story references.
7. **Does Theme Protection require modification?** No architecture or
   contract change is established by this review. Future path/normalization
   changes may require adapter updates and must be retested; existing
   settlement and acceptance blockers remain.
8. **Is Theme Contract Repair implementation-ready?** No. **BLOCKED.**
9. **What exactly remains?** Resolve and approve the exact DTO, verify
   matching catalog modules and public implementation, reconcile the
   documented conflicts, approve per-record conversion choices before any
   data transition, diagnose the separate 409, and preserve/revalidate
   Protection. Obtain explicit implementation/data authorization.
10. **Recommended next step?** Conduct the narrow contract-reconciliation
    and public-consumer verification follow-up, then revise the repair
    package for review. Do not implement or migrate yet.

## Required Final Statement

No implementation was performed.

This review determines whether Theme Contract Repair is now ready for implementation.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, or City Context behavior was changed.
