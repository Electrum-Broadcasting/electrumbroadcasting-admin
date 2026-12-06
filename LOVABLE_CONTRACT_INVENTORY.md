# LOVABLE CONTRACT INVENTORY

## Scope, evidence and status

**Inventory only; no new contract or precedence decision is made here.**
The accepted [`THEME_CONTRACT_ALIGNMENT.md`](THEME_CONTRACT_ALIGNMENT.md) and
[`THEME_CONTRACT_REPAIR_PACKAGE.md`](THEME_CONTRACT_REPAIR_PACKAGE.md) select
the current documented Lovable Theme model and identify implementation
gates. Their acceptance does not prove that the catalog, prototype or public
consumer has been collected or validated.

Scope inspected on 2026-12-06: the current workspace, including tracked and
untracked Markdown in `docs/` and the repository root; tracked
Theme/prototype artifact names and relevant Git history; the current session
artifact directory; and accessible organization repository names. The
user-tagged [`INTERACTION_TIMING_AND_SPATIAL_MOTION.md`](docs/INTERACTION_TIMING_AND_SPATIAL_MOTION.md)
is present as an **untracked user-provided file**. There are 58 Markdown files
in `docs/`: 57 tracked and this one untracked. No separate uploaded
attachment collection or prototype export was available to inspect. This is
a bounded inventory of known accessible material, not proof that no other
files exist elsewhere.

Authority labels below describe **document claims or previously accepted
decisions**, not independent proof of implementation, completeness, legal
authority, or a new hierarchy. Relevance means relevance to Theme repair:
**D** direct token/visual/Theme contract, **I** indirect dependency or
consumer, **N** no material Theme dependency identified in this inventory.
Some documents contain broader specifications; N does not mean they are
unimportant to their own domain.

## Specification Inventory and Theme Relevance Matrix

All 58 current `docs/` Markdown files appear below. The purpose column
summarizes the main scope; not every document is asserted to be
Lovable-generated. **Spec** means a document describes a domain model,
workflow, guide or desired behavior; its status is subject to verification.
**Claimed authority** is the document's stated scope, not an adopted global
precedence. **Evidence** means a report, matrix or runbook rather than a
design-token authority.

| Document | Purpose / claimed status | Theme |
| --- | --- | :---: |
| [THEME_SCHEMA.md](docs/THEME_SCHEMA.md) | Lovable token shape, storage, hidden and derived fields; documented canonical Theme schema. | D |
| [BRANDING_SCHEMA.md](docs/BRANDING_SCHEMA.md) | Claimed canonical, Lovable-aligned public city branding shape and content/assets. | D |
| [DATA_MODEL.md](docs/DATA_MODEL.md) | Relational models, Theme and brand storage; schema reference with conflicting city-row descriptions. | D |
| [IMMERSIVE_EXPERIENCE_VISION.md](docs/IMMERSIVE_EXPERIENCE_VISION.md) | Self-described authoritative prototype-derived visual/experience vision, including fonts and motion. | D |
| [INTERACTION_TIMING_AND_SPATIAL_MOTION.md](docs/INTERACTION_TIMING_AND_SPATIAL_MOTION.md) | Uploaded prototype-derived interaction, motion, focus, colors and geometry specification; not yet reconciled with its duplicate. | D |
| [PROTOTYPE_BEHAVIOR_ADDENDUM.md](docs/PROTOTYPE_BEHAVIOR_ADDENDUM.md) | Prototype behavior, focus, timing, layout, plus north calibration and camera/drag details. | D |
| [MEDIA_PHILOSOPHY_AND_HIERARCHY.md](docs/MEDIA_PHILOSOPHY_AND_HIERARCHY.md) | Claims media-foundation authority; visual hierarchy, spatial interaction, legibility. | D |
| [IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md](docs/IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md) | Image ratios, sizes, formats, brand marks and public assets; spec/reference, not Theme DTO. | I |
| [HOTSPOT_FOUNDATION.md](docs/HOTSPOT_FOUNDATION.md) | Self-described authoritative hotspot foundation; visual states, focus and reduced motion. | I |
| [HOTSPOT_MODEL.md](docs/HOTSPOT_MODEL.md) | Hotspot data, target, icon and behavior model; spec. | I |
| [HOTSPOT_WORKFLOW.md](docs/HOTSPOT_WORKFLOW.md) | Hotspot management workflow; states a domain-specific specification hierarchy. | I |
| [PANORAMA_FOUNDATION.md](docs/PANORAMA_FOUNDATION.md) | Self-described authoritative panorama format, viewer and accessibility foundation. | I |
| [PANORAMA_MODEL.md](docs/PANORAMA_MODEL.md) | Panorama schema, initial view, lifecycle and viewer model; spec. | I |
| [MEDIA_FOUNDATION.md](docs/MEDIA_FOUNDATION.md) | Self-described canonical media/asset architecture. | I |
| [OBJECT_PAGE_MODEL.md](docs/OBJECT_PAGE_MODEL.md) | Public civic-object page and display model; contains legacy Theme references. | I |
| [STORY_PAGE_MODEL.md](docs/STORY_PAGE_MODEL.md) | Public story and editorial page presentation; contains legacy Theme references. | I |
| [SEARCH_RESULT_CARD_SPEC.md](docs/SEARCH_RESULT_CARD_SPEC.md) | Public search-card styling, dimensions, focus and contrast; references mixed Theme shapes. | D |
| [SEARCH_BAR_INTERACTION_SPEC.md](docs/SEARCH_BAR_INTERACTION_SPEC.md) | Search interaction, visual and focus states; future autocomplete distinction. | D |
| [AUTOCOMPLETE_UI_SPEC.md](docs/AUTOCOMPLETE_UI_SPEC.md) | Future autocomplete UI, timing and styling; explicitly not implemented in v1. | I |
| [FRONTEND_SEARCH_INTEGRATION_SPEC.md](docs/FRONTEND_SEARCH_INTEGRATION_SPEC.md) | Public search integration and component behavior; spec. | I |
| [SEARCH_MODEL.md](docs/SEARCH_MODEL.md) | Search data/retrieval model and presentation references; spec. | I |
| [SEARCH_WORKFLOW.md](docs/SEARCH_WORKFLOW.md) | Search lifecycle and UI/API flow; spec. | I |
| [SEARCH_ROUTING_GUIDE.md](docs/SEARCH_ROUTING_GUIDE.md) | Search result routing; guide. | N |
| [SEARCH_INDEXING_GUIDE.md](docs/SEARCH_INDEXING_GUIDE.md) | Search index construction and maintenance; guide. | N |
| [CITY_CONTEXT_DECISION_BRIEF.md](docs/CITY_CONTEXT_DECISION_BRIEF.md) | Proposed administrative City Context behavioral decision; separate authority boundary, no Theme-token source. | I |
| [CEO_WORKFLOW.md](docs/CEO_WORKFLOW.md) | CEO responsibilities, global governance and Theme publication; workflow. | I |
| [CITY_ADMIN_WORKFLOW.md](docs/CITY_ADMIN_WORKFLOW.md) | City administration and draft/publish workflows; includes legacy row assumptions. | I |
| [ARCHITECTURE.md](docs/ARCHITECTURE.md) | Platform boundaries, public/admin and data flow; architecture reference. | I |
| [AGENTS.md](docs/AGENTS.md) | Repository architecture/contributor operating guidance. | I |
| [CONTRIBUTING.md](docs/CONTRIBUTING.md) | Contributor and architecture guidance. | I |
| [SUPABASE_RLS_GUIDE.md](docs/SUPABASE_RLS_GUIDE.md) | Access/RLS guidance, including global brand visibility; verify live policies. | I |
| [EDITORIAL_WORKFLOW.md](docs/EDITORIAL_WORKFLOW.md) | Story editorial lifecycle and governance; workflow. | N |
| [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md) | Story publication, production and payout workflow; not Theme publication. | N |
| [RATE_CARD.md](docs/RATE_CARD.md) | Content tier and payout rate authority within its domain. | N |
| [AI_INGESTION.md](docs/AI_INGESTION.md) | Broader ingestion architecture and implemented OSM Place MVP. | N |
| [PHASE_5D_4B_ACCEPTANCE_REPORT.md](docs/PHASE_5D_4B_ACCEPTANCE_REPORT.md) | Place-import acceptance evidence template, explicitly not run. | N |
| [PHASE_5D_4B_OPERATOR_RUNBOOK.md](docs/PHASE_5D_4B_OPERATOR_RUNBOOK.md) | OSM boundary and ingestion operator runbook. | N |
| [PROTECTION_BROWSER_VALIDATION_MATRIX.md](docs/PROTECTION_BROWSER_VALIDATION_MATRIX.md) | Protection browser validation evidence; not proof of Theme coverage. | I |
| [PROTECTION_LIVE_ROLE_MATRIX.md](docs/PROTECTION_LIVE_ROLE_MATRIX.md) | Protection role-parity evidence for its tested scope. | I |
| [GAMES_MODEL.md](docs/GAMES_MODEL.md) | City games model and data specification. | N |
| [GAMES_WORKFLOW.md](docs/GAMES_WORKFLOW.md) | Game lifecycle workflow. | N |
| [GAMES_ADMIN_DASHBOARD_MODEL.md](docs/GAMES_ADMIN_DASHBOARD_MODEL.md) | Games governance dashboard specification. | N |
| [GAME_SESSION_FLOW_SPEC.md](docs/GAME_SESSION_FLOW_SPEC.md) | Game-session lifecycle specification. | N |
| [GAME_USER_CREATION_FLOW.md](docs/GAME_USER_CREATION_FLOW.md) | Game-user identity flow specification. | N |
| [BADGE_LOGIC_SPEC.md](docs/BADGE_LOGIC_SPEC.md) | Game-achievement logic; asset dimension dependency is separate. | N |
| [LEADERBOARD_RANKING_SPEC.md](docs/LEADERBOARD_RANKING_SPEC.md) | Game leaderboard ranking specification. | N |
| [SPONSORSHIP_MASTER_SPEC.md](docs/SPONSORSHIP_MASTER_SPEC.md) | Claimed unified sponsorship specification, including public placement rules. | I |
| [SPONSORSHIP_MODEL.md](docs/SPONSORSHIP_MODEL.md) | Sponsorship data and governance model. | N |
| [SPONSORSHIP_PLACEMENT_MODEL.md](docs/SPONSORSHIP_PLACEMENT_MODEL.md) | Lovable-facing sponsorship placement/rendering model. | I |
| [HOMEPAGE_SPONSORSHIP_PLACEMENT_MODEL.md](docs/HOMEPAGE_SPONSORSHIP_PLACEMENT_MODEL.md) | Homepage sponsor placement and public visual boundaries. | I |
| [SPONSORSHIP_RENDERING_GUIDE.md](docs/SPONSORSHIP_RENDERING_GUIDE.md) | Explicitly Lovable-ready public sponsor rendering specification. | I |
| [SPONSORSHIP_CREATIVE_ASSETS_MODEL.md](docs/SPONSORSHIP_CREATIVE_ASSETS_MODEL.md) | Sponsor media dimensions, formats and accessibility. | I |
| [SPONSORSHIP_ADMIN_DASHBOARD_MODEL.md](docs/SPONSORSHIP_ADMIN_DASHBOARD_MODEL.md) | Sponsor administration and governance dashboard. | N |
| [SPONSORSHIP_BILLING_WORKFLOW.md](docs/SPONSORSHIP_BILLING_WORKFLOW.md) | Sponsor billing/payment workflow. | N |
| [SPONSORSHIP_ELIGIBILITY_MODEL.md](docs/SPONSORSHIP_ELIGIBILITY_MODEL.md) | Sponsor eligibility and governance gates. | N |
| [SPONSORSHIP_INVOICE_MODEL.md](docs/SPONSORSHIP_INVOICE_MODEL.md) | Sponsor pricing and invoice calculation. | N |
| [SPONSORSHIP_POLICY.md](docs/SPONSORSHIP_POLICY.md) | Sponsorship policy and brand-safety governance. | N |
| [SPONSORSHIP_WORKFLOW.md](docs/SPONSORSHIP_WORKFLOW.md) | Sponsorship campaign lifecycle. | N |

### Root-level decisions, reports and related records

These are not Lovable exports. They are inventoried separately so their
accepted decisions and validation limits are not mistaken for prototype
token catalogs:

| Group | Documents / status | Theme |
| --- | --- | :---: |
| Accepted Theme contract and repair planning | [THEME_CONTRACT_ALIGNMENT.md](THEME_CONTRACT_ALIGNMENT.md), [THEME_CONTRACT_REPAIR_PACKAGE.md](THEME_CONTRACT_REPAIR_PACKAGE.md): accepted by user; target shape and repair gates, not a complete catalog. | D |
| Accepted Theme diagnosis | [THEME-PERSIST-001_ROOT_CAUSE_ANALYSIS.md](THEME-PERSIST-001_ROOT_CAUSE_ANALYSIS.md): accepted analysis; snapshot evidence and unresolved 409 cause. | D |
| Theme Protection | [P3_3_THEME_PROTECTION_READINESS_REVIEW.md](P3_3_THEME_PROTECTION_READINESS_REVIEW.md), [P3_3A_THEME_PROTECTION_IMPLEMENTATION_PLAN.md](P3_3A_THEME_PROTECTION_IMPLEMENTATION_PLAN.md), [P3_3B_THEME_PROTECTION_ROLLBACK.md](P3_3B_THEME_PROTECTION_ROLLBACK.md): authoritative as specified by user; the rollback record has an existing user modification and states acceptance is blocked. | I |
| Shared Protection | [P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md), [P3_2B_PROTECTION_IMPLEMENTATION_PLAN.md](P3_2B_PROTECTION_IMPLEMENTATION_PLAN.md), [P3_2_SHARED_PROTECTION_VALIDATION.md](P3_2_SHARED_PROTECTION_VALIDATION.md): protection contract/plan/evidence. | I |
| Identity and shell | [P3_1A_IDENTITY_DELIVERY_ASSESSMENT.md](P3_1A_IDENTITY_DELIVERY_ASSESSMENT.md), [P3_1B_IDENTITY_CONTRACT_DECISION.md](P3_1B_IDENTITY_CONTRACT_DECISION.md), [P3_CIVIC_SHELL_IMPLEMENTATION_PLAN.md](P3_CIVIC_SHELL_IMPLEMENTATION_PLAN.md), [UNIFIED_ADMIN_SHELL_IMPLEMENTATION_PLAN.md](UNIFIED_ADMIN_SHELL_IMPLEMENTATION_PLAN.md): administrative shell/identity plans and decisions. | I |
| P1/P2 shell records | [P1_SHELL_OWNERSHIP_MATRIX.md](P1_SHELL_OWNERSHIP_MATRIX.md), [P1_SHELL_ROLLBACK.md](P1_SHELL_ROLLBACK.md), [P1_SHELL_VALIDATION_SUMMARY.md](P1_SHELL_VALIDATION_SUMMARY.md), [P2_NAVIGATION_INVENTORY.md](P2_NAVIGATION_INVENTORY.md), [P2_NAVIGATION_RECONCILIATION.md](P2_NAVIGATION_RECONCILIATION.md), [P2_NAVIGATION_ROLLBACK.md](P2_NAVIGATION_ROLLBACK.md), [P2_NAVIGATION_VALIDATION_SUMMARY.md](P2_NAVIGATION_VALIDATION_SUMMARY.md): historical shell/navigation evidence. | I |
| Other P3 protection records | [P3_1_PLACES_BASELINE.md](P3_1_PLACES_BASELINE.md), [P3_1_PLACES_ROLLBACK.md](P3_1_PLACES_ROLLBACK.md), [P3_1_PLACES_VALIDATION_SUMMARY.md](P3_1_PLACES_VALIDATION_SUMMARY.md), [P3_2B_1_PROTECTION_ROLLBACK.md](P3_2B_1_PROTECTION_ROLLBACK.md), and the P3.2B Places, Neighborhoods, Eras, Events, Artifacts, Entities and Moments rollback/validation records: civic-surface evidence, not Theme token specifications. [P3_2B_8_MOMENTS_READINESS_REVIEW.md](P3_2B_8_MOMENTS_READINESS_REVIEW.md) and [P3_2B_8A_MOMENTS_INTEGRATION_DECISION.md](P3_2B_8A_MOMENTS_INTEGRATION_DECISION.md) cover Moments specifically. | I |
| Authentication / operations | Root `ADMIN_AUTH_SCOPE_REPORT`, `AUTH_*`, `DEPLOYED_ROUTE_ASSESSMENT`, `RESET_PASSWORD_STATUS_REVIEW`, and `ROUTE_COVERAGE_BASELINE`: security, deployment, route and historical evidence, not Lovable token authority. [README.md](README.md) is project overview. | I |

The other P3.2B records in the group above are explicitly
[P3_2B_2_PLACES_PROTECTION_ROLLBACK.md](P3_2B_2_PLACES_PROTECTION_ROLLBACK.md),
[P3_2B_2_PLACES_PROTECTION_VALIDATION.md](P3_2B_2_PLACES_PROTECTION_VALIDATION.md),
[P3_2B_3_NEIGHBORHOODS_PROTECTION_ROLLBACK.md](P3_2B_3_NEIGHBORHOODS_PROTECTION_ROLLBACK.md),
[P3_2B_3_NEIGHBORHOODS_PROTECTION_VALIDATION.md](P3_2B_3_NEIGHBORHOODS_PROTECTION_VALIDATION.md),
[P3_2B_4_ERAS_PROTECTION_ROLLBACK.md](P3_2B_4_ERAS_PROTECTION_ROLLBACK.md),
[P3_2B_4_ERAS_PROTECTION_VALIDATION.md](P3_2B_4_ERAS_PROTECTION_VALIDATION.md),
[P3_2B_5_EVENTS_PROTECTION_ROLLBACK.md](P3_2B_5_EVENTS_PROTECTION_ROLLBACK.md),
[P3_2B_5_EVENTS_PROTECTION_VALIDATION.md](P3_2B_5_EVENTS_PROTECTION_VALIDATION.md),
[P3_2B_6_ARTIFACTS_PROTECTION_ROLLBACK.md](P3_2B_6_ARTIFACTS_PROTECTION_ROLLBACK.md),
[P3_2B_6_ARTIFACTS_PROTECTION_VALIDATION.md](P3_2B_6_ARTIFACTS_PROTECTION_VALIDATION.md),
[P3_2B_7_ENTITIES_PROTECTION_ROLLBACK.md](P3_2B_7_ENTITIES_PROTECTION_ROLLBACK.md),
[P3_2B_7_ENTITIES_PROTECTION_VALIDATION.md](P3_2B_7_ENTITIES_PROTECTION_VALIDATION.md),
[P3_2B_9_MOMENTS_PROTECTION_ROLLBACK.md](P3_2B_9_MOMENTS_PROTECTION_ROLLBACK.md),
and [P3_2B_9_MOMENTS_PROTECTION_VALIDATION.md](P3_2B_9_MOMENTS_PROTECTION_VALIDATION.md).

## Contract Dependency Map

“Primary” below means the existing source most directly describing the
domain, not a newly imposed decision over conflicting specifications.
Detailed token authority remains gated on obtaining the catalog.

| Dependency | Existing primary source / claim | Secondary references | Conflict / gap |
| --- | --- | --- | --- |
| Theme tokens and storage | [THEME_SCHEMA.md](docs/THEME_SCHEMA.md); accepted [alignment](THEME_CONTRACT_ALIGNMENT.md). | [DATA_MODEL.md](docs/DATA_MODEL.md), [BRANDING_SCHEMA.md](docs/BRANDING_SCHEMA.md), repair package. | Detailed catalog is named as single source but not present here; older consumer docs still use nested fields. |
| Typography | Theme schema names families, weights and structured style blocks. | [Immersive Vision](docs/IMMERSIVE_EXPERIENCE_VISION.md) names Syne, Cormorant Garamond, Manrope; [Object Page](docs/OBJECT_PAGE_MODEL.md), [Story Page](docs/STORY_PAGE_MODEL.md), [Search Card](docs/SEARCH_RESULT_CARD_SPEC.md). | Font values, weights, style-block members and prototype-to-token mapping are not fully specified in accessible catalog; legacy string fields remain in some documents and code. |
| Motion | Theme schema enumerates `motion` fields; [Interaction Timing](docs/INTERACTION_TIMING_AND_SPATIAL_MOTION.md) and [Prototype Addendum](docs/PROTOTYPE_BEHAVIOR_ADDENDUM.md) give concrete interaction timings/easing. | [Panorama Foundation](docs/PANORAMA_FOUNDATION.md), [Media Philosophy](docs/MEDIA_PHILOSOPHY_AND_HIERARCHY.md), [Immersive Vision](docs/IMMERSIVE_EXPERIENCE_VISION.md). | Fixed prototype behaviors vs per-theme motion tokens are not mapped; duplicate documents differ in additional spatial details. |
| Radius / shadows | Theme schema defines `radius_base`, derived radii, hidden radius and optional shadow names. | Both interaction specs give component radii/glows; [Search Card](docs/SEARCH_RESULT_CARD_SPEC.md), [Asset Dimensions](docs/IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md). | Token-to-component mapping, units and exact default definitions need catalog; `rounded-sm` is described as both 2px and 4px in the interaction specs for different components. |
| Assets | [Asset Dimensions](docs/IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md); [Media Foundation](docs/MEDIA_FOUNDATION.md) and [Panorama Foundation](docs/PANORAMA_FOUNDATION.md) claim domain authority. | [Branding Schema](docs/BRANDING_SCHEMA.md), [Theme Schema](docs/THEME_SCHEMA.md), [Sponsorship Creative Assets](docs/SPONSORSHIP_CREATIVE_ASSETS_MODEL.md). | Theme URL fields vs city branding asset paths/IDs are distinct documented concepts; exact ownership/resolution and runtime implementations need verification. |
| Iconography | Theme schema lists `iconography` and optional asset fields. | [Hotspot Foundation](docs/HOTSPOT_FOUNDATION.md), [Asset Dimensions](docs/IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md), interaction specs. | Full iconography DTO and whether custom hotspot icons are Theme tokens are not established. |
| Dark mode | Theme schema defines hidden, empty-by-default `dark` overrides and derived aliases. | [Immersive Vision](docs/IMMERSIVE_EXPERIENCE_VISION.md), interaction focus rules. | Actual dark override schema, UI mode and contrast behavior require catalog/public verification; nocturnal prototype is not automatically a dark-mode implementation. |
| Brand identity | [BRANDING_SCHEMA.md](docs/BRANDING_SCHEMA.md): city content/branding; Theme schema: tokens/global fallback and separate logo. | [Asset Dimensions](docs/IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md), [DATA_MODEL.md](docs/DATA_MODEL.md), Immersive Vision. | Separate content, asset associations and Theme token ownership must not be collapsed. |
| Interaction styling / focus | [Interaction Timing](docs/INTERACTION_TIMING_AND_SPATIAL_MOTION.md), [Prototype Addendum](docs/PROTOTYPE_BEHAVIOR_ADDENDUM.md): `:focus-visible`, geometry and high-contrast behavior. | [Search Card](docs/SEARCH_RESULT_CARD_SPEC.md), [Search Bar](docs/SEARCH_BAR_INTERACTION_SPEC.md), hotspot/panorama foundations. | `gold` vs `accent` focus mapping and component overrides need reconciliation; contrast requirements persist regardless of token choice. |

## Public Consumer Dependency Review

**Confirmed from repository text, not from deployed public code:** the
Theme schema documents `global_brand_settings.theme_json` as fallback and
`city_design_system.published_theme` as public Theme, with a named
`normalizeTheme`, `loadCityPresentation`, `themeToCss` and `CityProviders`
pipeline. Branding, object, story and search specs explicitly refer to public
presentation and Theme. The interaction specs specify visual focus, animation,
component geometry and reduced-motion behavior. These are confirmed
**documented dependencies**, not confirmed runtime behavior.

**Probable dependencies requiring validation:** actual public token catalog
and derived CSS, font loading, default and partial-override merge, panorama
and hotspot styles, search focus and card appearance, asset URLs/paths,
dark/reduced-motion behavior, global fallback, and cached published output.
The sponsorship rendering/placement docs also influence public layout and
must not be treated as Theme tokens solely because they mention Lovable.

**Unknown:** the exact public-city repository/deployed revision, source and
provenance of the prototype export, public handling of legacy/mixed/invalid
themes, catalog version, actual UI tokens and deployed component styles.
The accessible organization repository listing exposed only the admin
repository; a prior direct city-repository lookup did not resolve with the
available access. That does not prove the public repository does not exist.

## Conflict Inventory

This section identifies conflicts and **recommends sources to consult**, not
new contract decisions or automatic changes.

| Finding | Evidence | Recommended authority / investigation |
| --- | --- | --- |
| Current flat vs legacy nested Theme | [THEME_SCHEMA.md](docs/THEME_SCHEMA.md) selects flat root colors; [Search Model](docs/SEARCH_MODEL.md) uses `colors.foreground/background/accent`; [Object Page](docs/OBJECT_PAGE_MODEL.md) and [Story Page](docs/STORY_PAGE_MODEL.md) cite `colors.foreground` and `typography.heading`. Current admin default/editor and stored data also use nested forms, as documented in [THEME-PERSIST-001](THEME-PERSIST-001_ROOT_CAUSE_ANALYSIS.md). | Accepted alignment governs target Theme shape; treat older paths as legacy references. Verify actual public consumers before rollout; no conversion winner is chosen. |
| Search-card token vocabulary | [SEARCH_RESULT_CARD_SPEC.md](docs/SEARCH_RESULT_CARD_SPEC.md) uses `theme.primary_color`, `background_color`, `text_on_primary`, nested colors and flat `theme.accent` in one spec, while Theme schema describes flat Lovable keys. | Consult accepted Theme contract and missing catalog for token identity; reconcile component roles without inventing equivalent mappings. |
| Typography | Theme schema uses `typography.families` and structured `body` block; search/object/story docs use `typography.heading` and string-like `body`; Immersive Vision describes three font families without a complete token mapping. | Consult accepted schema, prototype/catalog and public consumer; do not assume legacy strings map without review. |
| Duplicate interaction sources | [Interaction Timing](docs/INTERACTION_TIMING_AND_SPATIAL_MOTION.md) and [Prototype Addendum](docs/PROTOTYPE_BEHAVIOR_ADDENDUM.md) have substantially identical timing/focus content. The addendum additionally contains `north_offset_degrees`, virtual camera density and fixed pointer sensitivity; these are absent from the uploaded file. | Keep both in inventory. No evidence declares either superseded; obtain owner provenance and reconcile additions before selecting a reference. |
| Focus token | Interaction specs use `--gold` for search result focus; [Search Card](docs/SEARCH_RESULT_CARD_SPEC.md) uses `theme.accent`, and [Search Bar](docs/SEARCH_BAR_INTERACTION_SPEC.md) uses `theme.accent`. These may differ for a city theme. | Preserve explicit accessibility/contrast requirements; resolve whether gold and accent are intended to coincide with design owner and actual catalog. |
| `rounded-sm` | Interaction specs describe `rounded-sm` as 2px for the panorama control and 4px for search thumbnails. Both may be component-specific literal intent or an inconsistent shared utility token. | Verify actual prototype CSS, breakpoints and derived radius catalog; do not assume one value globally. |
| Search debounce | Interaction specs state 200ms for client-side `SEARCH_INDEX` matching; [Search Bar](docs/SEARCH_BAR_INTERACTION_SPEC.md) and [Autocomplete](docs/AUTOCOMPLETE_UI_SPEC.md) specify 300ms for future autocomplete API, while main search is explicitly submit-triggered in Search Bar. | Potentially distinct flows rather than proven direct contradiction. Verify prototype and actual public search path before applying either timing. |
| City draft/publish representation | [DATA_MODEL.md](docs/DATA_MODEL.md) sections 3.3 and 11 and [CITY_ADMIN_WORKFLOW.md](docs/CITY_ADMIN_WORKFLOW.md) disagree about single design row/two JSON columns versus two status rows. Current rich editor and generated types use the former. | Existing implementation evidence and accepted alignment describe current rich flow; confirm live schema and governance decision rather than altering publication semantics. |
| Anonymous global brand visibility | [SUPABASE_RLS_GUIDE.md](docs/SUPABASE_RLS_GUIDE.md) describes published-only anonymous reads; the accepted diagnosis observed anonymous draft SELECT in its configured project. | Treat as documented/live access discrepancy needing separately authorized investigation; neither the probe nor this inventory defines policy. |
| Historical schema | Commit `9ca48a1` contained a nested public Theme schema; the current Theme schema is different. | Accepted alignment explicitly supersedes the older nested target; retain historical source as compatibility evidence, not a second canonical contract. |

## Lovable Asset Inventory

| Artifact / reference | Status | Evidence and limitation |
| --- | --- | --- |
| Current Theme specification | **Retrieved** | [THEME_SCHEMA.md](docs/THEME_SCHEMA.md) documents a Lovable model, but references an absent detailed catalog. |
| Lovable-aligned branding spec | **Retrieved** | [BRANDING_SCHEMA.md](docs/BRANDING_SCHEMA.md). |
| Uploaded interaction/timing specification | **Retrieved** | [INTERACTION_TIMING_AND_SPATIAL_MOTION.md](docs/INTERACTION_TIMING_AND_SPATIAL_MOTION.md), currently untracked; provenance is user-supplied and not independently verified. |
| Prototype behavior addendum | **Retrieved** | [PROTOTYPE_BEHAVIOR_ADDENDUM.md](docs/PROTOTYPE_BEHAVIOR_ADDENDUM.md); nearly duplicates the uploaded document but has additional content. |
| Immersive prototype vision | **Retrieved** | [IMMERSIVE_EXPERIENCE_VISION.md](docs/IMMERSIVE_EXPERIENCE_VISION.md) claims prototype derivation and calls parts “current implementation”; no independent prototype verification performed. |
| Media philosophy/foundations | **Retrieved** | [MEDIA_PHILOSOPHY_AND_HIERARCHY.md](docs/MEDIA_PHILOSOPHY_AND_HIERARCHY.md), [PANORAMA_FOUNDATION.md](docs/PANORAMA_FOUNDATION.md), [HOTSPOT_FOUNDATION.md](docs/HOTSPOT_FOUNDATION.md), [MEDIA_FOUNDATION.md](docs/MEDIA_FOUNDATION.md). They contain design/architecture references, not the complete token catalog. |
| Asset dimensions | **Retrieved** | [IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md](docs/IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md). |
| Lovable-ready sponsorship and UI specs | **Retrieved** | [SPONSORSHIP_RENDERING_GUIDE.md](docs/SPONSORSHIP_RENDERING_GUIDE.md), [SPONSORSHIP_PLACEMENT_MODEL.md](docs/SPONSORSHIP_PLACEMENT_MODEL.md), and search/object/story UI specs. Explicit Lovable-ready wording does not prove these files were generated by Lovable. |
| `lovable-theme.ts` catalog, admin copy | **Missing from current tracked workspace** | Named by Theme schema; no matching tracked catalog file or catalog history was found in the accessible repository. A copy elsewhere is unknown. |
| `lovable-theme.ts` catalog, city copy | **Unavailable / unknown** | Public-city repository is not available in this workspace; its existence and version cannot be verified. |
| Lovable prototype export, token stylesheet, design files and exact typography catalog | **Unavailable / unknown** | No matching tracked export was identified in the inspected repository; source/prototype may exist elsewhere. |
| Final Specification Stability Audit | **Not found in inspected workspace/session** | User reports a recent upload, but no matching document was found in the workspace or current session artifact directory; request its path or upload. Do not infer its contents or nonexistence elsewhere. |
| `CITY_ADMIN_DASHBOARD.md` | **Not found in inspected workspace** | Referenced as a target by the interaction and dimension documents; it may exist outside the workspace. Its relevance/authority is unverified. |
| Admin Theme implementation | **Retrieved, not canonical catalog** | [default.json](themes/default.json), [loadTheme.ts](lib/themes/loadTheme.ts), [ThemeEditor.tsx](components/admin/themes/ThemeEditor.tsx), [ThemePreview.tsx](components/admin/themes/ThemePreview.tsx), [validateTheme.ts](lib/themes/validateTheme.ts). These are implementation evidence, not proof of Lovable intent. |
| Public Theme implementation, CSS and deployed build | **Unavailable** | Separate city repository and actual deployment not inspected. |

## Missing Source Material Report

### Known missing from the inspected source set

1. The admin `lovable-theme.ts` catalog named by the current Theme schema,
   including token defaults, field types, requiredness, hidden/editable
   flags, limits and validators.
2. The public-city source and city catalog copy, including loader,
   fallback/partial handling, `themeToCss`, font injection, preview parity,
   deployment version and actual readers/writers.
3. The specifically named **Final Specification Stability Audit** and the
   referenced `CITY_ADMIN_DASHBOARD.md` were not located. Their external
   existence or status is unknown.

### Suspected or unverified material

* Original versioned Lovable prototype export or design source, stylesheet
  and token catalog; typography style-block/weight and motion definitions;
  dark-mode, radius, shadow, iconography, asset and focus token mappings.
* Other Lovable-generated Markdown, design decisions and historical export
  revisions outside the inspected workspace. An explicit source index or
  owner attestation is needed to claim completeness.
* Approved legacy-to-canonical value mappings, color conversion precision
  and conflict decisions; actual public fixtures/render baselines and
  cross-version compatibility. These may be decisions rather than existing
  documents, and their existence is not presumed.
* Sanitized affected deployment/session evidence and authenticated database
  access-policy analysis for the separately unresolved global-brand 409s.

### Not demonstrated as required for Theme repair

The separate games badge, ranking, payout/rate-card, sponsor billing/invoice
and OSM ingestion specifications are inventoried but do not define the Theme
DTO. A new copy of each unrelated domain's source or a complete redesign of
those systems is not a demonstrated Theme-repair prerequisite. Their public
visual boundaries and media dependencies should still be respected where
affected. No claim is made that any existing contract is disposable.

## Theme Repair Readiness Assessment

**Blocked for implementation authorization.** The accepted repair package
already identifies missing catalog and public-consumer verification as hard
gates; this inventory also finds the specifically requested Stability Audit
not present and a near-duplicate interaction document with additional
spatial rules. The documented target Theme structure is selected, but the
exact implementable DTO, public compatibility and intended winners for
conflicting persisted values are not established.

Before repair can be considered ready:

1. Obtain the actual catalog(s), prototype/export and public-city code and
   deployment revision; compare catalog copies, published rendering and
   null/partial/global fallback behavior.
2. Locate the Final Specification Stability Audit and determine whether
   `CITY_ADMIN_DASHBOARD.md` or other source-index items are needed; obtain
   owner confirmation of the complete Lovable source set.
3. Produce an approved exact field/type/default/requiredness/validation
   matrix and typography, motion, radius, shadow, iconography, assets,
   dark and focus mapping, using the accepted Theme contract and verified
   sources. Reconcile the duplicate interaction documents and identified
   component-level conflicts without silently overriding accessibility.
4. Inventory all readers/writers, including generic city Theme CRUD, and
   obtain public compatibility fixtures/render baselines and explicit
   per-record decisions for conflicting values.
5. Separately diagnose THEME-PERSIST-001's authenticated 409 boundary and
   preserve Theme Protection's existing unconfirmed/partial-write rules.
   Secure explicit implementation and data-transition authorization.

No evidence in this inventory establishes that a database schema migration
is mandatory, or that a catalog-only fix resolves the 409s.

## Explicit Answers

1. **Existing specifications:** all 58 current `docs/` Markdown files and
   relevant root decisions/evidence are inventoried above, including Theme,
   brand, spatial, search, media, governance and protection materials.
2. **Theme contract:** the accepted alignment and current
   [THEME_SCHEMA.md](docs/THEME_SCHEMA.md), with storage context from
   [DATA_MODEL.md](docs/DATA_MODEL.md); the detailed named catalog is absent.
3. **Typography:** Theme schema describes the structured token families;
   Immersive Vision names prototype families; page/search specs describe
   component usage, sometimes in legacy terms. Exact catalog is missing.
4. **Motion:** Theme schema lists motion fields; both interaction documents
   define timing/easing and reduced-motion behavior, with panorama/media
   foundations as related sources. Their binding and differences are not
   fully reconciled.
5. **Branding:** [BRANDING_SCHEMA.md](docs/BRANDING_SCHEMA.md), with
   [IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md](docs/IMAGE_AND_MEDIA_ASSET_DIMENSIONS.md),
   Theme schema and data model for separate assets and Theme storage.
6. **Conflicts:** yes: legacy vs flat shapes, mixed search token names,
   typography, focus gold vs accent, duplicate interaction sources and
   radius descriptions; debounce may be separate flows, not a proven clash.
7. **Critical material missing:** yes: detailed Lovable catalog and actual
   public consumer are unavailable; the named Stability Audit was not found.
8. **Readiness:** blocked.
9. **Still required:** obtain and verify missing sources and source-set
   completeness, reconcile conflicts and exact DTO/consumer behavior, secure
   approved value decisions and independently diagnose the 409s, then obtain
   separate implementation/data authorization.

## Required Final Statement

No implementation was performed.

This inventory identifies the authoritative Lovable-derived source material required for Theme Contract Repair.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, or City Context behavior was changed.
