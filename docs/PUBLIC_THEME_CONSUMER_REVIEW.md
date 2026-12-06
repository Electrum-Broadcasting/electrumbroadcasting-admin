# Public Theme Consumer Review

## Scope and decision

**Decision: BLOCKED.** The checked-in public consumer supports the basic
Lovable DTO, but public compatibility is not yet established for a safe Theme
Contract Repair rollout. In particular, global fallback does not select the
published status row, existing legacy and partial themes are not converted or
merged, and the synchronized catalog and actual rendering/validation differ.
Source-level verification is complete for this review; deployed behavior,
database state and cross-consumer rollout compatibility are not verified.

Reviewed city workspace revision `ca1de61`, including the working tree, on
2026-12-06. The accepted [alignment decision](docs/THEME_CONTRACT_ALIGNMENT.md#L1)
and [Theme schema](docs/THEME_SCHEMA.md#L1) define flat root color tokens
with structured non-color members, not nested `colors`. The synchronized
[token catalog specification](docs/THEME_TOKEN_CATALOG.md#L1) adds expectations
that in places conflict with that schema; these differences need an authority
decision, not an assumed implementation choice. The user identifies the
accepted Repair planning package and Readiness Review as authoritative; their
full text was not present in the inspected workspaces, so this review does not
supersede their other gates.

Evidence is source inspection and the existing focused tests, not a live
database, deployed-version, authenticated-role, SSR/first-paint or browser
rendering audit. The database observations in the alignment document are a
historical snapshot, not current-state evidence.

## Theme Consumer Inventory

| File | Responsibility | Input | Output |
| --- | --- | --- | --- |
| [city-context.ts](src/lib/city-context.ts#L43) | Resolve hostname to city identity; not a Theme store. | Request host, public Supabase client. | City ID and identity or error. |
| [layout.tsx](app/layout.tsx#L10) | Dynamic server entry: resolve city and load presentation for metadata and page layout. | City identity; public database rows. | Metadata from branding; Theme and branding passed to provider. |
| [theme.ts](src/lib/theme.ts#L9) | Theme wrapper and city/global loader. | Unknown JSON from published city column or global `theme_json`. | Validated `LovableTheme` or null, plus normalized branding; query/ambiguity errors throw. |
| [lovable-theme.ts](src/lib/lovable-theme.ts#L1) | Catalog, defaults, types, validation/normalization and CSS generation. | Unknown JSON for normalization; normalized Theme for CSS. | Known-key Theme or null; CSS variable map and scoped CSS. |
| [city-providers.tsx](app/components/city-providers.tsx#L15) | Context provider and style injection. | City identity, branding, `LovableTheme` or null. | Context plus `.city-theme-scope` and, for a Theme, a scoped `<style>`. `useCityContext` exposes the context and throws outside the provider. |
| [globals.css](app/globals.css#L5) and [tailwind.config.js](tailwind.config.js#L8) | Root fallback values and component/utility styling. | CSS custom properties from root or scoped Theme. | Rendered colors, font families, radii and other styles. |
| [site-header.tsx](app/components/site-header.tsx#L53), [home-experience.tsx](app/components/home-experience.tsx#L31), [city-page-heading.tsx](app/components/city-page-heading.tsx#L5), [explore-experience.tsx](app/components/explore-experience.tsx#L87), [search-experience.tsx](app/components/search-experience.tsx#L24) | Context consumers of city identity/branding; their styling uses the CSS scope. | Context, not individual Theme fields. | Public UI. No direct `context.theme` field consumer was found. |
| [chart.tsx](src/components/ui/chart.tsx#L7) | Separate component-local chart light/dark color configuration. | Chart config. | Chart CSS; not the city Theme loader or catalog. |

No separate city Theme store, Theme-specific hook, or public Theme writer was
found in the application source. Context is not evidence that every declared
token is used by a visible component.

## Theme Shape Assessment

**Flat colors with nested structured groups**: root `primary`, `background`,
`primary_foreground`, chart/sidebar colors and other catalog colors; root
`radius_base`, `radius_round`, `radius_search_input`, optional shadows and
asset fields; nested `typography.families`, `loaded_weights` and style blocks;
nested `motion`; and a partial root `dark` object containing flat color keys.
See [type definitions](src/lib/lovable-theme.ts#L78) and
[normalizer](src/lib/lovable-theme.ts#L307). This is not a nested-colors
contract; structured typography and motion do not make colors hybrid.

The normalizer requires all catalog root colors in OKLCH-like syntax, all
three radii, all declared typography families and style blocks, and all
declared motion keys. Shadows, dark and asset/iconography strings may be
absent/null as implemented. It rebuilds a known-key object, defaults missing
dark to `{}` and missing asset fields to null, and strips unknown keys; it
does **not** convert hex or nested legacy values, reconcile conflicting forms,
or merge partial city/global values. A complete valid flat object with an
extra nested `colors` object is accepted but the nested object is discarded
in memory; nested-only legacy data is rejected. Source data is not written.

## Catalog Inventory

| Item | Finding |
| --- | --- |
| Public catalog | **Present:** [lovable-theme.ts](src/lib/lovable-theme.ts#L6) contains color groups, radius/shadow defaults, typography/motion definitions, Theme types, validation and CSS generation. |
| Defaults | **Present:** `createDefaultLovableTheme` builds a complete default; [globals.css](app/globals.css#L5) independently supplies root CSS fallbacks. The loader does **not** call the default Theme factory. |
| Duplicate copies | The adjacent admin workspace's `lib/lovable-theme.ts` was byte-identical to the city catalog at review time (`cmp`); that admin file was untracked in a dirty working tree. This does not establish parity of committed, deployed or future versions. Root CSS and the SQL seed separately duplicate defaults. |
| Validation | Public JS validates before generating CSS. The checked-in [SQL predicate](supabase/migrations/20261019190000_lovable_theme_tokens.sql#L8) only checks root key presence and typography/motion object types, not full JS validation. Whether that SQL or its constraints are deployed is unknown. |
| Specification conflicts | [Schema](docs/THEME_SCHEMA.md#L17) stores foreground/accent colors and specifies radius offsets `-4/-2/0`; the [catalog document](docs/THEME_TOKEN_CATALOG.md#L147) calls some colors derived and specifies `-2/0/+4` for small/medium/large. It also names search colors, font registry IDs and motion/asset entries not in the implemented DTO. Its validation, editability and per-token fallback rules differ from the schema/runtime. Resolve authority before enforcing either interpretation. |
| Missing from runtime | No per-token inheritance or shipped-default Theme fallback, no contrast/font-registry/range validation, no legacy conversion, and no Theme asset rendering were found. Some catalog-specified rendering expectations are not wired. |

The checked-in [migration](supabase/migrations/20261019190000_lovable_theme_tokens.sql#L38)
is **not** evidence of deployment. It replaces every global theme and every
non-null city draft/published Theme with a seed and drops columns; it is not a
conflict-preserving conversion. It must not be run as part of this review or
treated as an approved repair.

## Theme Loading Assessment

[Loader](src/lib/theme.ts#L13): after hostname resolution, the server fetches
published city branding and the city's `published_theme` in parallel. It
throws on query errors or multiple city rows. A valid city Theme wins as a
whole; no global Theme is read or merged in that case. If the city Theme is
absent or invalid, it queries up to two global rows, without a status filter
or ordering, and normalizes the one visible row. It throws if more than one
global row is visible. `generateMetadata` and the layout each call the loader,
so even metadata loading can encounter Theme loading errors.

| Situation | Actual source behavior |
| --- | --- |
| Valid city Theme | Applied as a complete Theme; draft is not selected. |
| Missing/null city Theme or missing city row | Try global. Missing is not distinguished from invalid in the result. |
| Invalid, incomplete, nested-only legacy or hex city Theme | Reject the entire object and try global; no conversion, per-field fallback, or diagnostic identifying the invalid Theme. A complete flat Theme with extra legacy keys instead has those extras ignored. |
| Exactly one visible global row | Normalize it; **its status is not checked**. If it is draft, the code can use draft. |
| Two or more visible global rows | Throw ambiguity error instead of selecting published. The accepted [storage contract](docs/THEME_CONTRACT_ALIGNMENT.md#L171) describes separate draft and published rows. The checked-in [anonymous policy](supabase/migrations/20261019190000_lovable_theme_tokens.sql#L107) permits all rows, conditional on actual deployed grants/policies; other roles and deployment may differ. |
| No visible global row, null or invalid global Theme | Return null; provider emits no Theme style and root CSS values are used. This is not the catalog default object, and missing/invalid is not reported distinctly. |
| Database error | Throw; no CSS fallback on that error. |

The public client uses the anonymous key with request cookies
([server.ts](src/lib/supabase/server.ts#L12)); actual row visibility must be
verified per role. No Theme-specific cache or invalidation was found in the
loader; layout declares `force-dynamic` ([layout.tsx](app/layout.tsx#L8)).
This alone does not establish the behavior of deployed CDN, framework or
database caches.

## Theme Rendering Assessment

* **Input/output:** valid Theme enters `themeToCss`; root colors become
  kebab-case variables and `--color-*` aliases, `radius_base` produces
  `--radius` and derived radii, optional shadows become variables, families
  become `--font-*`, style fields become `--type-*`, and motion becomes
  `--motion-*` ([generator](src/lib/lovable-theme.ts#L383)). The provider
  injects scoped CSS, not `:root` CSS.
* **What actually drives UI:** [globals.css](app/globals.css#L63) and
  [Tailwind](tailwind.config.js#L8) use color/radius/font variables; many
  dimensions, typography values, transitions and some colors remain literal.
  Root/body styles outside the scope keep root defaults. Not all emitted
  variables have public consumers.
* **Typography:** family variables are used; searches found no uses of
  generated `--type-*` properties in application styles/components. Style
  block size, weight, line height, etc. therefore do not generally drive
  rendering. `loaded_weights` is validated but does not load fonts in this
  path; actual font availability is unverified.
* **Motion:** `--motion-*` values are emitted but no application usage was
  found. There is no Theme-driven panorama motion or reduced-motion handling
  in the inspected application paths.
* **Assets:** Theme `crest_asset_url`, `favicon_asset_url` and `iconography`
  are normalized but not used to render. Header logo/crest come from
  separate city branding with a text fallback
  ([site-header.tsx](app/components/site-header.tsx#L60)); metadata icons
  come from branding asset paths ([layout.tsx](app/layout.tsx#L16)).
* **Dark:** color overrides are emitted only for `.city-theme-scope.dark` or
  `.dark .city-theme-scope`; no activation mechanism was found. Root
  `color-scheme: dark` is not a Theme dark-override switch. CSS injection is
  performed through a client component in the server layout; first-paint,
  hydration and portal behavior were not browser-verified.

## Compatibility Analysis

Labels describe checked-in source behavior, not production certification.

| Area | Assessment | Evidence and limitation |
| --- | --- | --- |
| Colors | **Partially compatible** | Canonical flat OKLCH-like keys generate scoped colors; all are required, legacy is not converted, and unknown catalog search tokens are stripped. Some rendering uses literals. |
| Typography | **Partially compatible** | Structured schema accepted and families used; generated style variables and loaded weights are not wired to rendering/font loading. Catalog's font registry and names differ. |
| Motion | **Partially compatible** | Schema's motion object is required and variables emitted, but no matching UI consumers found; catalog describes additional fixed motion behavior. |
| Radius | **Partially compatible** | Schema's base and derived variables are generated and used; accepted inputs are not constrained to valid length/range. Catalog's derived offsets conflict with schema and implementation. |
| Assets | **Partially compatible** | Schema's nullable fields are accepted, but Theme asset values do not drive header/favicon; separate branding paths do. Asset URL ownership is not validated by Theme normalizer. |
| Dark mode | **Partially compatible** | Optional flat color overrides produce scoped selectors; no switch found, default is empty, and operational activation is unverified. |
| Validation | **Incompatible** with full catalog validation expectations | JS checks known keys, OKLCH regex and CSS-safe characters, not numeric bounds, contrast, approved fonts, radius units/ranges, fixed motion or asset ownership. For example, `oklch(999% 9 999)` and radius `banana` are accepted in an otherwise valid default Theme. SQL predicate is weaker. Invalid objects trigger whole-object fallback, not catalog per-token correction. |

Overall: **partially compatible with the alignment's canonical DTO direction;
not verified compatible with the complete synchronized rendering/validation
specification or the published-global fallback contract.** The catalog
document itself conflicts with the schema, so its additional rules cannot be
silently treated as settled changes to the accepted DTO.

## Repair Impact Review

| System | Impact to plan and verify, not authorization to change |
| --- | --- |
| Public reader/loader | Canonical full payloads must pass the public validator; published global row selection, role visibility, ambiguity and null/invalid handling are release gates. |
| Normalization/catalog | Conversion must be explicit and preserve original/conflicting data; public currently drops unknown keys in memory and rejects partial/legacy objects. Reconcile catalog copies, specification conflicts, validators and defaults before enforcement. |
| Rendering/provider | Token changes affect scoped CSS, supported colors, font families and radii; assess actual output, unconsumed typography/motion/assets, root vs scope and dark selectors. |
| Writers/storage | Public app has no Theme writer. Admin writers and stored city/global draft/published records are downstream coordination dependencies, not verified here. A canonical write cannot assume old readers or partial objects work. |
| Fallback/caching | Global status/RLS, invalid-data behavior, CSS fallback and deployed cache/version invalidation require coordinated verification. No local Theme-specific cache was found. |
| Protection/governance | No public Theme Protection adapter identified; alignment retains its separate write-settlement, role and browser gates. No conclusion that those gates are cleared. |
| Unaffected by shape alone | City hostname resolution, branding content/assets, auth/authorization and unrelated public content are separate paths; changing the DTO does not inherently require changing them. Integration regressions still require testing. |

## Compatibility Risk Assessment

| Area | Risk | Reason |
| --- | --- | --- |
| Canonical DTO adoption | **High** | Full valid DTO is supported, but published-global selection is wrong for a two-row model, rendering is only partly token-driven, and deployed catalog/role behavior is unknown. |
| Legacy removal | **High** | Nested-only and hex data fail public validation; unknown keys can carry unclassified intent and are dropped in memory. Historical conflicting values need explicit decisions. |
| Data conversion | **High** | Historical snapshot includes differing nested/flat values and legacy typography; lossless intent, color mapping, rollback and current inventory are not established. Existing seed migration overwrites data. |
| Catalog enforcement | **High** | Schema, expanded catalog, JS and SQL validators differ; tightened enforcement may reject data currently accepted or require unresolved derived/stored decisions. |

## Public Readiness Decision

1. **Shape:** root flat snake_case colors and radii with structured
   typography, motion and optional dark/assets.
2. **Flat or nested:** flat color tokens; nested `colors` is not the accepted
   input shape. Typography, motion and dark remain nested groups.
3. **Own catalog:** yes, [lovable-theme.ts](src/lib/lovable-theme.ts); a
   matching but untracked admin workspace copy was observed.
4. **Normalization:** yes, validates and projects known fields with limited
   optional defaults; no legacy conversion or partial inheritance.
5. **Compatibility:** partial for the canonical shape and generated CSS;
   published global fallback and full rendering/validation expectations are
   not aligned or verified.
6. **Repair impact:** public loading/fallback, validation/catalog, CSS
   generation and rendering, deployment/cache coordination and shared
   admin/storage boundaries; no public writer was found.
7. **Public compatibility still a blocker:** **yes**, for implementation and
   rollout readiness; source inspection alone does not establish deployed
   compatibility.
8. **Can Repair proceed safely?** **No**, not as implementation or data
   transition on the present evidence. This review authorizes neither.
9. **Gaps:** published-global row/role selection; current deployed versions,
   grants and Theme data shapes; legacy conflicts and conversion decisions;
   partial/fallback policy; schema/catalog authority conflicts; complete
   validation and actual rendering of typography, motion, assets and dark;
   cross-consumer/browser/SSR/role tests and cache behavior. Separate
   authoritative readiness and Theme Protection gates also remain in force.
10. **Next step:** conduct a separately authorized read-only deployment,
    role/RLS and data inventory plus cross-consumer contract/render testing;
    reconcile the specification conflicts and obtain explicit fallback and
    conversion decisions. Then reassess the authoritative readiness review
    before proposing any separately authorized repair.

## Verification

`npm run test:theme` passed all 9 existing tests. They cover default
round-trip, selected rejection cases, generated CSS, dark selectors and
checked-in seed parity; they do not exercise the loader against status rows,
RLS, a browser or deployed infrastructure. A read-only local normalizer probe
also confirmed the out-of-range color/non-length radius and mixed-key behavior
described above. No database or migration was executed.

## Required Final Statement

No implementation was performed.

This review verifies the public Theme consumer against the accepted Theme Contract.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, or City Context behavior was changed.
