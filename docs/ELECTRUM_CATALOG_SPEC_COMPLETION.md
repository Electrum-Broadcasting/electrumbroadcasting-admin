ELECTRUM_CATALOG_SPEC_COMPLETION.md

Status: Authoritative Specification  
Domain: Electrum Design System & Theme Contract  
Purpose: Resolve all remaining catalog ambiguities to unblock Theme Contract Repair without code, schema migrations, or visual redesign.

---

1. Theme Token Classification

Every design system token is classified into exactly one of three lifecycle strata:

| Stratum | Definition | Storage & Governance |
| :--- | :--- | :--- |
| Stored | Explicit tenant brand preferences authored by city administrators. | Persisted in `published_theme` JSON within the database. |
| Derived | Deterministically synthesized at build/publish time from stored tokens to satisfy accessibility, contrast, and scale invariants. | Computed programmatically; never authored or stored independently. |
| Runtime | Immutable platform constants, interaction bounds, and physical constraints of the Electrum engine. | Hardcoded in client engine and CSS definitions; immutable across all tenants. |

Explicit Token Matrix

| Token Name | Category | Classification | Derivation / Ownership Rule |
| :--- | :--- | :--- | :--- |
| `background` | Color | Stored | Base nocturnal canvas; authored as OKLCH. |
| `foreground` | Color | Stored | Primary high-contrast text color; authored as OKLCH. |
| `primary` | Color | Stored | Core brand accent (canonical: gold `oklch(0.82 0.13 85)`). |
| `secondary` | Color | Stored | Secondary surface/accent color (`oklch(0.22 0.02 240)`). |
| `accent` | Color | Stored | Interactive highlight; mirrors or complements `primary`. |
| `destructive` | Color | Stored | Alert/destructive color (`oklch(0.60 0.20 27)`). |
| `radius` (`radius_base`)| Geometry | Stored | Base corner radius (`0.0rem` to `0.5rem`, max 8px). |
| `primary_foreground` | Color | Derived | Evaluated via WCAG 2.1 against `primary`; snaps to `ink` on light primary or `foreground` on dark. |
| `secondary_foreground` | Color | Derived | Evaluated via WCAG 2.1 against `secondary`; defaults to `foreground`. |
| `accent_foreground` | Color | Derived | Evaluated via WCAG 2.1 against `accent`; snaps to `ink` on light accent. |
| `destructive_foreground`| Color | Derived | Evaluated against `destructive`; defaults to `oklch(0.98 0 0)`. |
| `card` | Color | Derived | Synthesized from `background` with +4% OKLCH lightness offset (`oklch(0.17 0.02 240)`). |
| `card_foreground` | Color | Derived | Inherits `foreground`. |
| `popover` | Color | Derived | Equivalent to `card`. |
| `popover_foreground` | Color | Derived | Inherits `foreground`. |
| `muted` | Color | Derived | Synthesized from `background` with +9% lightness offset (`oklch(0.22 0.02 240)`). |
| `muted_foreground` | Color | Derived | Synthesized from `muted` stepped up to `oklch(0.72 0.02 240)` to ensure ≥ 4.5:1 contrast. |
| `border` | Color | Derived | White with 12% alpha (`oklch(1 0 0 / 0.12)`). |
| `input` | Color | Derived | White with 15% alpha (`oklch(1 0 0 / 0.15)`). |
| `ring` | Color | Derived | Inherits `primary`. |
| `gold_glow` | Color | Derived | Lightness +8%, chroma -0.03 relative to `primary`. |
| `header_solid` | Color | Derived | Darker tint derived from `background` with 0.96 alpha + backdrop blur. |
| `museum_warm` | Color | Derived | Warm gold wash at 16% alpha (`oklch(0.78 0.11 70 / 0.16)`). |
| `sidebar_*` | Color | Derived | Synced to `card`, `card_foreground`, `primary`, and `border`. |
| `radius_sm` / `md` / `lg`| Geometry | Derived | Computed offsets relative to stored `radius`. |
| `search_*` | Scoped | Derived | Inherits from `background`, `foreground`, and `accent`. |
| Motion constants | Motion | Runtime | Pointer drag, pitch limits, nudge steps, and transition easings. |
| Viewport baselines | Layout | Runtime | Desktop 45% / mobile 30% horizon offsets; +80px culling buffer. |

---

2. Typography DTO Mapping

Tenants do not persist arbitrary CSS font sizes or line heights. The DTO stores high-level family registry IDs; the design system maps these to semantic typographic styles at runtime.

Persisted in Theme DTO (`published_theme.typography`)
* `display_family_id`: Selected registry ID (e.g., `"syne"`).
* `body_family_id`: Selected registry ID (e.g., `"manrope"`).
* `serif_family_id`: Selected registry ID (e.g., `"cormorant-garamond"`).

System Typographic Style Crosswalk (Runtime)

| Style ID | Owning DTO Family | Weight | Size (Desktop / Mobile) | Line Height | Letter Spacing | Transform |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `home_hero_h1` | `display_family_id` | 800 | `166.4px` / `64px` | 0.85 | -0.025em | Normal |
| `home_h2` | `display_family_id` | 700 | `60px` / `32px` | 1.25 | -0.01em | Normal |
| `explore_h1` | `display_family_id` | 700 | `72px` / `40px` | 1.00 | +0.12em | Uppercase |
| `explore_tagline` | `serif_family_id` | 500 italic | `30px` / `22px` | 1.20 | Normal | Italic |
| `story_h1` | `display_family_id` | 700 | `56px` / `32px` | 1.15 | -0.015em | Normal |
| `story_body` | `body_family_id` | 400 | `18px` / `16px` | 1.75 | Normal | Normal |
| `body` | `body_family_id` | 400 | `16px` / `15px` | 1.50 | Normal | Normal |
| `body_small` | `body_family_id` | 400 | `14px` / `13px` | 1.40 | Normal | Normal |
| `header_brand` | `display_family_id` | 700 | `14px` / `13px` | 1.40 | +0.30em | Uppercase |
| `header_nav` | `body_family_id` | 400 | `14px` / `13px` | 1.40 | Normal | Normal |
| `header_global_nav` | `body_family_id` | 400 | `12px` / `11px` | 1.33 | +0.20em | Uppercase |
| `search_input_large`| `body_family_id` | 400 | `18px` / `16px` | 1.55 | Normal | Normal |
| `hud_meta_caps` | `body_family_id` | 600 | `12px` / `11px` | 1.20 | +0.20em | Uppercase |
| `museum_shelf_title`| `serif_family_id` | 600 | `24px` / `20px` | 1.30 | Normal | Normal |

---

3. Font Registry

Alternates are Approved Selectable Choices within a closed platform catalog, not open-ended recommendations or arbitrary external font loaders.

```text
Electrum Font Registry (Closed Selection)
├── Display (Headings, Monumental Numbers, Brand Lockup)
│   ├── syne                 [Canonical Default]
│   ├── clash-display        [Approved Alternate 1]
│   └── cinzel               [Approved Alternate 2]
│
├── Body (Editorial Copy, Navigation, Search, Tables)
│   ├── manrope              [Canonical Default]
│   ├── inter                [Approved Alternate 1]
│   └── plus-jakarta-sans    [Approved Alternate 2]
│
├── Serif (Curatorial Shelf, Explore Tagline, Annotations)
│   ├── cormorant-garamond   [Canonical Default]
│   ├── spectral             [Approved Alternate 1]
│   └── eb-garamond          [Approved Alternate 2]
│
└── Monospace (HUD Coordinates, Tabular Numbers)
    └── system-mono          [Runtime Constant]
```

---

4. Font Weight Registry

Faux bold and faux italic are rejected via `font-synthesis: none`. Any weight requested outside the allowed set clamps to the nearest loaded weight.

| Family | Loaded Weights | Allowed Weights | Displayed Usage |
| :--- | :--- | :--- | :--- |
| Syne | `500`, `700`, `800` | `500`, `700`, `800` | `500`: accent badges, meta tags.<br>`700`: H2, H3, brand lockup.<br>`800`: hero H1. |
| Clash Display | `500`, `600`, `700` | `500`, `600`, `700` | `500`: secondary labels.<br>`600`: H2, H3.<br>`700`: hero H1. |
| Cinzel | `500`, `700`, `800` | `500`, `700`, `800` | `500`: brand lockup.<br>`700`: H2, H3.<br>`800`: hero H1. |
| Manrope | `300`, `400`, `600` | `300`, `400`, `600` | `300`: editorial leads, deks.<br>`400`: body copy, nav, inputs.<br>`600`: action pills, table headers. |
| Inter | `300`, `400`, `600` | `300`, `400`, `600` | `300`: captions.<br>`400`: body, inputs.<br>`600`: actions, bold emphasis. |
| Plus Jakarta Sans| `300`, `400`, `600` | `300`, `400`, `600` | `300`: captions.<br>`400`: body.<br>`600`: actions, headers. |
| Cormorant Garamond| `500`, `600`, `500 italic` | `500`, `600`, `500 italic` | `500 italic`: Explore tagline.<br>`500`: annotations, sub-blurbs.<br>`600`: museum portal headers. |
| Spectral | `400`, `600`, `400 italic` | `400`, `600`, `400 italic` | `400 italic`: tagline.<br>`400`: annotations.<br>`600`: shelf headers. |
| EB Garamond | `400`, `600`, `400 italic` | `400`, `600`, `400 italic` | `400 italic`: tagline.<br>`400`: annotations.<br>`600`: shelf headers. |

---

5. Radius Matrix

Explicit Decision on `xl`, `2xl`, `3xl`, `4xl`
* `2xl`, `3xl`, `4xl` are EXPLICITLY REJECTED. Large bubble radii contradict the architectural dignity and archival precision of Electrum.
* `xl` is capped at `8px` (`0.5rem`) and reserved exclusively for large floating modals and desktop dialog sheets.

Authoritative Radius Hierarchy

| Token | Value | Formula / Derivation | Applied Components |
| :--- | :--- | :--- | :--- |
| `radius_none` | `0px` | Runtime Constant | Architectural grid overlays, timeline tracks, image crops, panorama viewport. |
| `radius_sm` | `2px` | `calc(var(--radius) - 2px)` (min 0px) | Search inputs, HUD badges, tooltips, score pills, inner controls. |
| `radius_md` / `base`| `4px` (`0.25rem`) | Canonical Stored `radius` | Museum bento tiles, primary buttons, card shells, popovers. |
| `radius_lg` | `6px` | `calc(var(--radius) + 2px)` | Search result cards, story preview cards. |
| `radius_xl` | `8px` | `calc(var(--radius) + 4px)` (max clamp) | Modal sheets, floating dialogs. |
| `radius_round` | `9999px` | Runtime Constant | Compass housing, Codex radial trigger, circular action buttons. |

---

6. Motion DTO Crosswalk

| Motion Element | Catalog Token / Invariant | Stratum | Value / Behavior |
| :--- | :--- | :--- | :--- |
| Idle auto-rotation | `published_theme.motion.auto_rotate_speed_dps` | Stored | Float (`0.0` to `6.0` deg/s, default `3.0`). |
| Motion preference default| `published_theme.motion.motion_reduced_default` | Stored | Boolean (default `false`). |
| Effective rotation | `effective_auto_rotate_speed` | Derived | `0.0 deg/s` when reduced-motion active; otherwise stored speed. |
| Camera transition duration| `transition_duration_camera` | Derived | `0 ms` when reduced-motion active; otherwise `500 ms`. |
| Camera transition easing | `transition_easing_camera` | Derived | `linear` when reduced-motion active; otherwise `cubic-bezier(0.2, 0.7, 0.2, 1)`. |
| Hotspot ping animation | `hotspot_ping_state` | Derived | Static ring when reduced-motion active; otherwise `2.4s ease-out infinite`. |
| Header transition | `header_transition_duration` | Derived | `0 ms` when reduced-motion active; otherwise `400 ms ease`. |
| Search pulse | `search_pulse_duration` | Derived | `1 ms` when reduced-motion active; otherwise `400 ms ease-out`. |
| Pointer yaw sensitivity | `drag_yaw_sensitivity` | Runtime | `0.25 deg/px` (4px = 1° yaw). |
| Pointer pitch sensitivity| `drag_pitch_sensitivity` | Runtime | `0.15 deg/px` (~6.67px = 1° pitch). |
| Pitch limits | `pitch_limit_min` / `pitch_limit_max` | Runtime | `±14.0 deg` hard clamp. |
| Orbit pad nudge step | `orbit_nudge_yaw_step` / `pitch_step` | Runtime | Yaw `±30.0 deg`, Pitch `±5.0 deg`. |
| Keyboard nudge step | `keyboard_nudge_yaw_step` / `pitch_step`| Runtime | Yaw `±15.0 deg`, Pitch `±4.0 deg`. |
| Nav link hover | `nav_link_hover_duration` | Runtime | `150 ms cubic-bezier(0.4, 0, 0.2, 1)`. |
| Story hero zoom | `story_hero_zoom_duration` | Runtime | `700 ms ease-out` (`scale-105`). |
| Portal peek timings | `portal_peek_dwell_ms` / `fade_ms` | Runtime | Dwell `300 ms`, Cross-fade `400 ms`, Loop `4000 ms`. |
| Frame timestep clamp | `max_animation_frame_dt` | Runtime | `50 ms` (prevents camera leap on background tab wake). |

---

7. Asset Allowlist & Ownership

```text
Asset Ownership Architecture
├── Theme Domain (city_design_system.published_theme.assets)
│   ├── city_logo_asset_url      -> Municipal horizontal mark for SiteHeader (replaces text lockup)
│   ├── city_crest_asset_url     -> 1:1 civic seal for identity modules and shield pill
│   ├── codex_logo_url           -> 1:1 asset for center slot of CodexOverlay
│   └── favicon_asset_url        -> City tab icon (replaces default platform favicon.ico)
│
├── Branding Domain (cities table metadata)
│   ├── city_name / founding_year / tagline
│   ├── custom_domain            -> Canonical root domain (e.g., oakland1852.com)
│   └── global_logo / crest      -> Master Electrum Atlas marks (cdn.electrumatlas.world/platform/*)
│
└── Content & Entity Domain (Outside Theme)
    ├── hero_imagery             -> Owned by stories, places, or explore_tiles tables
    ├── panorama_references      -> Owned strictly by panoramas entity table via foreign keys
    └── sponsorship_creatives    -> Owned strictly by sponsorship_campaigns table
```

---

8. Contrast Rule Ambiguity

Context
Tokens such as `primary`, `foreground`, and `accent` are shared across large display headings (requiring 3:1), body text (requiring 4.5:1), and UI components (requiring 3:1).

Authoritative Enforcement Standard

1. Theme Editor Validation (Admin Interface):
   * Body & Normal Text Pairings (`foreground` on `background`, `card_foreground` on `card`, `muted_foreground` on `card`): must satisfy ≥ 4.5:1.
   * Large Headings & Accent UI Pairings (`primary` on `background`, `accent` borders on `background`): must satisfy ≥ 3.0:1.
    Advisory Warning: If a body text pair falls between 3.0:1 and 4.49:1, the editor flags an amber warning: "Compliant for large display headings (≥ 3:1); fails normal body text (needs ≥ 4.5:1)."*
   * Hard Block: If any text or interactive control falls below 3.0:1, the editor displays a red blocking error and disables publishing.
2. Theme Publish Gate (Backend Validation API):
   * Core text contrast (`foreground` on `background`, `card_foreground` on `card`, `primary_foreground` on `primary`, `accent_foreground` on `accent`) strictly requires ≥ 4.5:1.
   * Decorative accents and component outlines strictly require ≥ 3.0:1.
   * Payloads violating these minimums are rejected with `422 Unprocessable Entity`.
3. Public Runtime Fallback (Client Browser):
   * If a corrupted or legacy theme reaches the client with core text contrast `< 4.5:1`:
     * When surface lightness \(L_{\text{bg}} < 0.50\) (dark canvas): text foreground deterministically snaps to `oklch(0.96 0.01 90)`.
     * When surface lightness \(L_{\text{bg}} \ge 0.50\) (light canvas): text foreground deterministically snaps to `oklch(0.13 0.02 240)`.
   * A non-fatal telemetry warning is emitted to observability; rendering never crashes.

---

9. Gamut Rule Ambiguity

Physical Boundary of OKLCH Lightness
Unlike Chroma (which can extend past standard gamuts), perceptual Lightness \(L\) in the OKLab/OKLCH color model has strict physical boundaries: `0.0` (absolute black) to `1.0` (diffuse white). Values outside `[0.0, 1.0]` do not exist.

Authoritative Ingestion & Runtime Rules

1. At Ingestion & Admin API Validation:
   * REJECT.
   * The validation schema strictly enforces `{ "type": "number", "minimum": 0.0, "maximum": 1.0 }`.
   * Any payload containing \(L < 0.0\) or \(L > 1.0\) is rejected with `422 Unprocessable Entity`: `"Lightness L must be between 0.0 and 1.0"`.
2. At Public Runtime & Edge Fallback (Defensive Parsing):
   * If an unvalidated value reaches the client engine, it must never crash or throw an uncaught exception:
     * Negative Lightness (\(L < 0.0\)): Clamped to `0.000` (absolute black).
     * Unnormalized Percentages (\(1.0 < L \le 100.0\)): Normalized by dividing by 100 (e.g., `82` or `82%` normalized to `0.820`).
     * Extreme Overflow (\(L > 100.0\)): Clamped to `1.000` (diffuse white).
   * Once Lightness is bounded and Hue is locked, standard Chroma Clamping (sRGB) executes to ensure complete display gamut compliance.

---

This completes the Electrum Design Token Contract specification so Theme Contract Repair can proceed.