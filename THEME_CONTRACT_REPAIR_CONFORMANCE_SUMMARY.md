# Theme Contract Repair Conformance Summary

## Scope

Admin-side implementation work only. The controlling contract is [ELECTRUM_CATALOG_SPEC_COMPLETION](docs/ELECTRUM_CATALOG_SPEC_COMPLETION.md); the Owner Decision Document is historical traceability. No Public application source was available in `/workspaces`, and the read-only repository lookup failed, so Public behavior was not changed or asserted as conformant.

## Implementation Results

| Contract area | Admin result | Evidence / limit |
| --- | --- | --- |
| Stored / derived / runtime | Implemented for explicitly enumerated stored colors and derived color/radius/CSS outputs. | Stored DTO contains `background`, `foreground`, `primary`, `secondary`, `accent`, `destructive`, `radius_base`, typography family IDs, motion preferences, and nested assets. Derived colors are resolved in `resolveTheme`; derived values are not stored or exposed as editor fields. The completion spec leaves exact `search_*` inventory/mappings implicit; no search-token names were invented. |
| Decimal OKLCH | Implemented for Admin parse, default literals, validator, preview/runtime serialization, and write paths. | Canonical decimal form is required. Ingestion clamps chroma to sRGB at constant L/H and returns color-key advisories. Out-of-range L is rejected before normalization with HTTP 422. |
| Typography DTO | Implemented. | Stored DTO uses `display_family_id`, `body_family_id`, and `serif_family_id`. Runtime style table encodes the completion crosswalk, responsive sizes, weights, line heights, tracking and transforms. Registry IDs are role-checked. |
| Font weights | Implemented in the registry/resolver. | Registry records approved family weights; unsupported requested numeric weights resolve to the nearest listed numeric weight. Italic style is used only when the family registry lists the italic weight. `font-synthesis:none` is emitted. No font files or local font-loading declarations are present, so actual face loading is not verified. |
| Radius hierarchy | Implemented in resolver/CSS output. | `radius_none`, `sm`, `md`, `lg`, `xl` capped at 8px, and `round` are emitted; `2xl`–`4xl` are removed. `radius_base` remains the only stored/editable radius and validates to 0–8px/0–0.5rem. |
| Motion DTO / runtime constants | Implemented in the Admin DTO/resolver. | Stored fields are `motion.auto_rotate_speed_dps` and `motion.motion_reduced_default`; derived reduced-motion outputs and the completion’s stated sensitivities, limits, nudge values, transitions, dwell values, frame clamp and viewport constants are exposed in runtime output/CSS variables. Runtime consumption by the absent Public engine is not verified. |
| Asset DTO | Partially implemented. | Nested asset fields and preview fallbacks are implemented; global editor hides city Theme asset controls; validator requires HTTPS. The completion spec/repository do not define a concrete city URL host/bucket allowlist or a city-ownership lookup contract; those checks are not inferred. |
| Contrast/accessibility | Implemented for the enumerated Admin pairings. | WCAG 2.1 relative-luminance calculation, 3:1 hard floor, 4.5:1 core publish gate, 3:1 decorative gate, editor advisory, and API 422 publish rejection are implemented. The completion text gives the destructive foreground default as white while requiring core text ≥4.5:1; resolver chooses a contrasting dark foreground when white fails. This derived choice is explicit in code but the completion text does not state the exact alternate-selection algorithm. Public fallback/telemetry cannot be changed here. |
| Gamut | Implemented for Admin ingestion. | Chroma binary search preserves L/H and clamps to sRGB. API persists the normalized candidate and returns an advisory. Runtime fallback for unvalidated Public values is outside the available Admin source. |
| Validation / unknown keys | Implemented for the new canonical DTO. | Unknown root, typography, motion and asset keys reject. Required fields/types and role-specific family IDs are checked. The completion spec does not enumerate a complete `search_*` derived namespace or give exact asset allowlist rules. |
| Defaults | Implemented for explicitly named stored values and DTO defaults. | Default factory emits six stored color fields, radius, family IDs, motion values and null assets. Derived colors/radii are resolved at runtime. No chart/sidebar stored defaults are fabricated because those tokens are not stored under the completion matrix. |
| Theme Protection | Compatibility preserved in Admin code. | No Protection adapter/state machine implementation was changed. Save/publish still use existing adapter operations; gamut normalization is reconciled as the submitted/confirmed payload. Focused protection tests pass. No post-change manual browser session was run. |

## Validation

- `node --test tests/theme-contract.test.cjs tests/theme-protection.test.cjs tests/protection-infrastructure.test.cjs tests/theme-writer-alignment.test.cjs`: **32 passed, 0 failed**.
- `npx tsc --noEmit`: passed.
- `npm run lint -- --no-cache`: completed with repository warnings, including an `<img>` optimization warning in `ThemePreview.tsx`; no lint error was reported.
- `npm run build`: compiled successfully and completed route generation; existing lint warnings remain.
- `node --test tests/*.test.cjs`: **208 passed, 1 failed**. The failing `tests/p2-navigation.test.cjs` route-guard test cannot resolve the pre-existing `ThemeProtection` import in its mock; this is outside the Theme implementation files.
- No database writes, Theme data changes, migrations, Public source edits, or DTO-008 edits were performed.

## Remaining Conformance Limits

1. Current Public normalizer, resolver, provider and font/runtime source were not available; end-to-end Admin→DTO→Public equivalence is not verified.
2. The authoritative spec names `search_*` as derived but does not enumerate the token set and exact source mapping. No names or mappings were inferred.
3. City asset host/bucket allowlisting and ownership verification cannot be implemented from the available contract and `media_assets` schema; only HTTPS shape validation is enforced.
4. Font registry IDs and weight rules are encoded, but actual font files/loading are absent from this Admin workspace.
5. The completion spec’s white destructive foreground default computes below the specified core-text 4.5:1 threshold for its destructive color. The runtime derives a contrasting foreground to satisfy the gate; the exact preferred alternate is not specified.
6. Public SSR/root-token injection, semantic component remapping, runtime gamut/contrast fallbacks, and spatial rendering cannot be verified or changed without the Public implementation.

Accordingly, the Admin contract transition is implemented for explicit rules, but this summary does not claim complete Admin/Public catalog conformance where the authoritative text or available source leaves behavior unspecified/unverifiable.
