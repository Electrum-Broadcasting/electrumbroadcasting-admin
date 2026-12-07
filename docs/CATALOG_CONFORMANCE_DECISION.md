# Catalog Conformance Decision

## Decision

**The implementation must move toward the authoritative
`ELECTRUM_THEME_TOKEN_CATALOG`; the catalog must not be weakened to match
current runtime behavior.**

There is no final hybrid contract. A temporary, explicitly bounded
read-compatibility path may be needed for existing values, but the canonical
write and render contract remains catalog-led. Legacy values must not be
silently reinterpreted, overwritten, or projected away.

**Theme Contract Repair remains BLOCKED.** The direction of authority is
settled, but the catalog contains internal contradictions and omits concrete
registry/configuration artifacts required for a faithful implementation.
Those are catalog-owner decisions, not permission to guess or to follow the
runtime.

This is a decision document only. It authorizes no implementation, catalog
edit, migration, Theme data change, or repair work.

## Scope and evidence

This decision uses the user's authority statement, the accepted
[Theme Contract Alignment](docs/THEME_CONTRACT_ALIGNMENT.md), and the completed
[Theme Contract Parity Verification](THEME_CONTRACT_PARITY_VERIFICATION.md).
The parity review compared the current Admin and Public worktrees and found
the validator copies match each other but diverge from catalog requirements.

The relevant source-of-truth documents are the
[Theme Token Catalog](docs/THEME_TOKEN_CATALOG.md) and the
[Theme Schema](docs/THEME_SCHEMA.md). The Admin worktree is adjacent to this
workspace; its files are linked in the parity report. Findings remain
source/worktree observations, not a deployed-version or live-data
certification.

## 1. Color Conformance Decision

| Rule | Decision | Rationale / unresolved detail |
| --- | --- | --- |
| Color space and canonical storage | **Catalog authoritative.** Canonical writes use OKLCH; hex/RGB/HSL are not canonical. | The catalog explicitly rejects hex/RGB/HSL and deprecates them as stored forms. |
| L/C/H bounds | **Catalog authoritative.** Enforce `L ∈ [0,1]`, `C ∈ [0,0.4]`, `H ∈ [0,360]`. | The current regex only checks syntax and accepts out-of-range values. |
| Decimal versus percent channels | **Catalog decimal form authoritative for canonical writes.** | The catalog's defaults and validation table use decimal channels, while the implementation and schema examples use percentages. Percent-form legacy values may only be read through an explicit compatibility boundary; do not rewrite stored data without separately authorized conversion. |
| Alpha | **Deferred: catalog owner must set an explicit allowed range and canonical notation.** | Alpha appears in catalog examples, but the validation table does not give a numeric alpha bound. Do not invent one from current parser behavior. |
| Contrast | **Catalog contrast goals authoritative; validation algorithm deferred.** | Catalog Section 2.3 specifies body `4.5:1` and large-heading `3:1`; Section 11 adds a `ΔL ≥ 0.70` condition, a general `4.5:1` minimum, and an automatic foreground clamp to `0.96`. These instructions do not define one unambiguous pairwise algorithm or fallback order. |
| Gamut | **Catalog intent authoritative; algorithm deferred.** | The catalog requires calibrated gamut clamping in Admin but does not identify the target gamut, conversion method, or whether clamping changes the persisted candidate. |
| Focus colors and forced colors | **Catalog authoritative.** | Ring/focus color and forced-colors behavior are catalog invariants; implementation must not infer compliance merely from accepting a `ring` token. |

**Required implementation direction:** validate canonical channel ranges,
reject noncanonical color formats on canonical writes, and implement the
catalog's approved contrast/gamut method once the owner resolves the
algorithm details. Existing percentage values remain untouched until a
separately approved compatibility/conversion plan exists.

## 2. Typography Conformance Decision

| Rule | Decision |
| --- | --- |
| Family membership | **Catalog authoritative:** Theme family values must resolve through an approved font registry; arbitrary external font URLs are not accepted as family values. |
| Weight membership | **Catalog authoritative:** styles and loaded weights must use weights available in the approved font manifest. |
| Runtime font loading | **Catalog behavior authoritative:** Admin preview and Public presentation must resolve the same approved family/weight mapping. A value that previews only because Admin constructs an arbitrary Google Fonts URL is not sufficient. |
| Style values | Catalog's named hierarchy and permitted styles are authoritative, subject to the token/schema reconciliation below. Unbounded arbitrary CSS is not made canonical by current acceptance. |
| Informational data | The catalog's family purpose, role, and emotional descriptions are guidance. They do not substitute for machine-readable family IDs, weight lists, or validation rules. |

**Deferred catalog details:** publish the approved font manifest, stable
registry IDs, family-to-CSS mapping, permitted weights per family, and
whether/how external providers may be used. Reconcile catalog style names
(`home_hero_h1`, `section_h2`, `story_body`, etc.) with schema/runtime names
such as `home_hero_h1_1280`, `home_h2`, and `search_input_large`. Until then,
no implementation may guess a mapping or claim registry conformance.

## 3. Radius Conformance Decision

- The catalog's `radius_base` default (`0.25rem`) and constrained range
  (`0px` through `8px`) are authoritative. Only supported `px`/`rem` lengths
  within that range qualify; values such as `999px` or `banana` are not
  canonical.
- Catalog-named derived values take precedence over runtime values:
  `radius_sm = base - 2px`, `radius_md = base`, and `radius_lg = base + 4px`.
- Catalog-reserved `radius_search_input` (`2px`) and `radius_round`
  (`9999px`) remain distinct special tokens, not exceptions that widen the
  `radius_base` range.
- The runtime's current `sm/md/lg` offsets (`-4px/-2px/0`) do not win.
- The catalog does not settle whether runtime-only `xl` through `4xl` radii
  remain part of the canonical derived set. **Defer those extra names and
  offsets pending catalog-owner confirmation.**

For invalid values, the catalog states a `.25rem` fallback. A future repair
must distinguish rejecting an invalid write from using an explicitly
diagnosed runtime fallback; it must not silently save a substituted value.

## 4. Motion Conformance Decision

- Catalog-defined motion behavior and constants are authoritative, including
  `3°/s` panorama auto-rotation, the `±14°` pitch limit, pointer/keyboard
  bounds, reduced-motion behavior, and the listed transition/animation
  timings.
- Motion is platform-fixed/hidden, not a curator-controlled override. The
  current Admin text and number inputs do not establish authority; they
  conflict with the catalog's fixed-motion rule.
- Current values that differ from a catalog constant are not canonical.
  Motion limits and reduced-motion behavior must be enforced by the runtime,
  not merely emitted as unused CSS custom properties.
- The catalog's list of behavioral constants is broader than the DTO's
  `motion` keys and mixes strings describing behavior with numeric values.
  **Defer the persisted-versus-derived representation and complete key map**
  until the catalog owner confirms the canonical DTO mapping. Do not add
  guessed tokens or silently discard existing ones.

## 5. Asset Conformance Decision

- Catalog asset ownership, file formats, dimensions, and fallback behavior
  are authoritative for Theme asset fields.
- Theme asset URLs must be HTTPS and resolve to an approved city-owned
  storage location. Arbitrary external URLs are not canonical.
- A missing or invalid crest must use the catalog's typographic fallback;
  invalid/missing assets must not create broken images or empty layout space.
- Theme assets do not take ownership of the separate global logo association
  or other branding fields already outside the Theme DTO.
- The current string-length check is insufficient; Public non-rendering of
  Theme asset fields is not a contrary authority.

**Deferred catalog details:** identify the exact approved hostname/bucket
allowlist, URL-to-city ownership check, metadata verification method, and
how favicon size variants are represented. The catalog's
`universal-media/cities/{cityId}/...` notation does not by itself specify a
complete URL/host contract. No URL may be treated as approved merely because
it passes current normalization.

## 6. Unknown-Key Decision

| Input class | Decision |
| --- | --- |
| Unknown keys on a new canonical write | **Reject.** Do not silently drop them or persist them as canonical. |
| Unknown keys already present in stored source | **Preserve the original source and quarantine for classification.** Do not normalize-and-save a projection that destroys them. |
| Explicitly deprecated legacy keys/shapes | **Quarantine and preserve source evidence.** Reject them in canonical writes. A temporary read-only adapter is allowed only with an approved, deterministic mapping and conflict reporting. |
| Known hidden/optional canonical fields | **Preserve and validate according to the catalog.** Hidden does not mean disposable or unknown. |
| Unknown fields inside known extensible maps | **Not extensible by default.** Each extensible namespace must be explicitly enumerated by the catalog before arbitrary entries are accepted. |

**Project away is not an allowed default.** It loses evidence and conflicts
with the accepted alignment's instruction not to silently delete or
reinterpret unknown/conflicted data. Any one-time legacy disposition or
storage conversion requires its own authorization; none is approved here.

## 7. Authority Matrix

| Mismatch | Authority | Classification and direction |
| --- | --- | --- |
| Color syntax/ranges | Catalog | **Catalog wins.** Change validators/defaults toward canonical decimal OKLCH and channel bounds. Alpha bound remains deferred. |
| Contrast/gamut | Catalog policy, incomplete mechanism | **Catalog wins in principle; implementation blocked on catalog clarification** of algorithm, pairs, and target gamut. |
| Approved fonts and weights | Catalog | **Catalog wins.** Add a machine-readable registry and align both consumers; registry contents/mapping remain a catalog-owner decision. |
| Typography token names/shape | Catalog is authoritative but internally incomplete relative to schema | **Deferred mapping.** Catalog owner must reconcile family IDs and style names; do not declare the runtime copy canonical. |
| Radius range and named derivations | Catalog | **Catalog wins** for base limits and `sm/md/lg`; extra runtime-derived values are deferred. |
| Motion constants/editability | Catalog | **Catalog wins.** Make behavior fixed and consistent; resolve DTO key/representation mapping before implementation. |
| Asset ownership/fallback | Catalog | **Catalog wins.** Exact host and verification mechanism remain deferred. |
| Unknown/deprecated-key loss | Accepted alignment plus catalog deprecation rules | **Preserve/quarantine existing evidence; reject unknown/deprecated keys on canonical writes. Never silently project away.** |
| Stored, derived, and runtime token classes | Catalog, internally contradictory | **Deferred.** Sections 2, 9, 10 and 14 classify some tokens differently; owner must publish one stored/derived/runtime inventory. |
| Defaults and omitted catalog tokens | Catalog | **Catalog wins.** Defaults and token materialization must conform to the resolved catalog, not current factory values. |
| Public SSR/scope/render requirements | Catalog | **Catalog wins.** The catalog requires SSR-established root tokens, semantic remapping, asset fallbacks, and specified rendering. Current scoped/client injection and partial token use are not an alternate authority. |
| City published-row selection | Accepted storage/alignment contract | **Published-only contract wins.** Public selection must not consume draft values or treat a visible draft-plus-published pair as an arbitrary ambiguous Theme; verify deployed visibility separately. |
| Safe CSS character restrictions | Existing implementation security boundary | **Retain as an additive safety invariant** so long as it does not weaken catalog acceptance or silently alter values. |

No current runtime rule wins solely because Admin and Public implement it
consistently. Runtime observations establish what exists, not what the
canonical contract should be.

## 8. Repair Impact Assessment

### Required changes when separately authorized

- Bring Admin and Public validation and canonical defaults into conformance
  with resolved catalog syntax, channel/radius bounds, font registry,
  motion policy, asset ownership, and unknown-key rules.
- Align Admin authoring controls and preview with the approved registry,
  visibility rules, fixed motion behavior, and the same interpretation used
  by Public.
- Align Public token resolution/rendering with published-only storage,
  catalog defaults, specified SSR/semantic-token behavior, asset fallbacks,
  typography loading, radius derivations, and motion/reduced-motion rules.
- Add shared fixtures for catalog-valid, catalog-invalid, hidden, deprecated,
  and legacy cases after the catalog-owner decisions are complete.
- Keep original legacy evidence intact and make compatibility/conversion
  outcomes observable. No write-on-read or silent fallback substitution.

### Decisions or artifacts required before implementation

1. One resolved stored/derived/runtime token inventory and canonical DTO map.
2. Exact alpha, contrast, and gamut rules, including how automatic fallback
   or clamping interacts with rejected writes.
3. Approved font registry, IDs, mappings, and weight manifest.
4. Complete radius-derived token list and offsets.
5. Motion DTO-to-constant mapping and treatment of persisted legacy values.
6. Asset host/bucket allowlist and ownership/metadata verification.
7. Confirmation that unknown-key reject/quarantine behavior is reflected in
   the canonical write/read contract.

These are specification clarifications, not invitations to edit the catalog
or implementation in this phase.

### Optional or separately scoped work

- One-time conversion of stored percent colors, legacy typography, nested
  colors, or other legacy values requires a separate data/migration
  authorization, backup, conflict review, dry run, and rollback plan.
- Full Public component remapping and Admin panorama-preview fidelity may
  require separate UI work. No Story, City Context, or unrelated UI behavior
  change is authorized by this decision.
- Deployed RLS/role visibility, cache behavior, SSR/browser behavior, and the
  publication transaction require separately authorized verification.

## 9. Final Conformance Decision

**Move the implementation toward the catalog. Do not move the catalog toward
the implementation to preserve current behavior.**

There is no final hybrid contract. An explicitly temporary compatibility
boundary may read and quarantine legacy values without writing them back;
canonical writes and rendering must converge on the catalog. Where the
catalog contradicts itself or omits an exact machine-readable rule, defer
that part rather than infer a runtime-compatible answer.

## 10. Repair Readiness Decision

**Classification: BLOCKED.**

### Resolved

- Authority direction: the catalog wins over conflicting current runtime
  behavior.
- No final dual-contract/hybrid storage model.
- Unknown and deprecated values must not be silently projected away.
- The parity evidence identifies validator, runtime, default, and
  published-row gaps; matching Admin/Public code is not sufficient proof of
  catalog conformance.

### Remaining blocker

The authoritative catalog does not yet provide one implementable contract.
Its stored/derived/runtime classifications and typography/motion/DTO names
conflict across sections and with the accepted schema. Alpha, contrast/gamut
mechanics, exact font registry/weights, extra derived radii, and the concrete
asset host/ownership checks remain unspecified or internally inconsistent.

### Next required action

The catalog owner must issue an explicit, versioned clarification resolving
the items in “Decisions or artifacts required before implementation.” Then
the readiness package must be re-reviewed against that resolved catalog and
the authorization boundary. Until that occurs, Theme Contract Repair is
**not READY**, and no implementation or migration is authorized.

## 11. Required Final Answers

1. **Which catalog rules are authoritative?** All internally consistent
   canonical token, color-range, contrast-goal, font-registry, radius,
   motion, asset ownership/fallback, deprecation, and rendering rules. The
   catalog's contradictory or incomplete details are explicitly deferred
   until clarified by its owner.
2. **Which runtime behaviors are authoritative?** None merely by virtue of
   existing or matching across Admin/Public. Runtime behavior remains
   evidence; preserve only compatible additive safety constraints and
   behaviors established by accepted storage/alignment decisions.
3. **Which mismatches require implementation changes?** Color validation
   and defaults, typography registry/loading, radius range/derivations,
   fixed motion/reduced motion, asset ownership/fallback/rendering,
   unknown-key preservation/rejection, catalog token classification,
   Public SSR/semantic rendering, and published-only Theme selection.
4. **Which mismatches require catalog changes?** Not changes to follow the
   implementation. Catalog-owner clarifications are required for its
   internal contradictions and missing machine-readable rules listed above.
5. **How should unknown keys be handled?** Reject on new canonical writes;
   preserve and quarantine existing unknown/deprecated source values; never
   silently project them away. Known hidden fields remain preserved.
6. **Does the implementation move toward the catalog?** Yes.
7. **Does the catalog move toward the implementation?** No, except an
   authorized clarification that resolves the catalog's own inconsistencies.
8. **Is a hybrid approach required?** No final hybrid. A temporary
   read-only legacy compatibility/quarantine boundary may be needed.
9. **Is Theme Contract Repair READY after this decision?** No. It is
   **BLOCKED**.
10. **If not, what exactly remains?** A catalog-owner resolution for
    stored/derived/runtime token mapping; alpha/contrast/gamut rules; font
    IDs and weights; complete radius derivations; motion DTO mapping; and
    asset host/ownership checks, followed by readiness re-review and separate
    implementation authorization.
11. **What is the recommended next step?** Obtain that versioned catalog
    clarification from the authoritative catalog owner; then update the
    repair readiness package and request authorization. Do not edit code,
    catalog, or data as part of this decision.

## Required Final Statement

No implementation was performed.

This review determines how Theme Contract Repair should resolve remaining
catalog/runtime mismatches.

No Theme behavior, Theme Protection behavior, governance behavior,
authorization behavior, authentication behavior, public UI behavior, Story
behavior, Theme data, or City Context behavior was changed.
