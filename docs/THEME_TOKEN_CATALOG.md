ELECTRUM_THEME_TOKEN_CATALOG.md

Platform: Electrum Civic Atlas  
Architecture: Lovable Canonical Design-Token Architecture  
Role: Authoritative Design Token Catalog & Theme Contract Specification  
Downstream Systems: `electrumbroadcasting-city` (Public UI), `electrumbroadcasting-admin` (Admin CMS/Studio), Theme Validator, Theme Migrator, and Database Storage Layer.

---

SECTION 1: Core Design Philosophy

1.1 Why the System Exists
Electrum Civic Atlas is not a municipal portal, government directory, or commercial directory. It is a cinematic spatial memory atlas designed to preserve, dignify, and render accessible the layered civic history of human settlements. 

Traditional content management systems flatten civic heritage into administrative forms, white data tables, and cluttered promotional widgets. Electrum exists to re-establish spatial presence, archival reverence, and historical continuity through an immersive, nocturnal museum aesthetic. Every color value, typographical ratio, motion easing curve, and surface elevation is calibrated to convey permanence, solemnity, and institutional dignity.

The design token system provides an immutable contractual boundary between editorial intent and platform rendering. It guarantees that whether a city instance is being experienced by a student, curated by an archivist, or extended by software engineers, the sensory experience remains unified, dignified, and accessible.

1.2 Visual Principles
* Nocturnal Immersion: The interface lives in deep, oceanic twilight (`oklch(13% 0.02 240)`). The canvas recedes into the background, allowing 360° equirectangular photography, archival tintypes, and illuminated historic cartography to emerge as radiant windows into the past.
* Warm Archival Illumination: Accents, interactive markers, and highlights do not use modern digital neons. They are formulated from warm, radiant civic gold (`oklch(82% 0.13 85)`) reminiscent of historic brass plaques, gilded library leather, and maritime navigational instruments.
* Bifocal Dual-Register Harmony: The UI establishes two distinct experiential registers:
  1. The Spatial Stage: High-contrast translucent glass overlays (`glass`), minimal geometric HUD markers, and unobtrusive compass azimuths that never distract from 360° spherical immersion.
  2. The Curatorial Record: Serene, museum-grade editorial surfaces (`card`, `museum-tile`) with high-legibility typographic hierarchies and deliberate spatial rhythm.
* Material Restraint: Shadows are deep and atmospheric; borders are gossamer scrims (`12%` white opacity); radii are restrained and architectural rather than bubbly or toy-like.

1.3 Emotional Goals
* Reverence: Visitors should feel the weight of historical memory—as if stepping into a dimly lit, atmospheric municipal archive or an evening museum gallery after hours.
* Orientation and Grounding: The spatial interface must never induce vertigo or disorientation. Horizontal auto-rotation is slow and dignified ($3^\circ/\text{s}$), pitch is bounded ($\pm 14^\circ$), and cardinal azimuths are constant.
* Authority and Trust: Typographic pairings and clean tabular metrics instill civic trust. The aesthetic rejects ephemeral consumer web trends in favor of institutional timelessness.

1.4 Spatial and Civic Character
* Spatial Character: The interface operates as an atmospheric heads-up display (HUD) floating across time and geography. Interface elements hover over spherical media with calibrated scrims and vignettes, establishing clear visual separation between the viewport and the physical environment.
* Civic Character: Electrum embodies civic memory. It refuses commercial ad clutter, aggressive attention-hijacking banners, or garish popups. Sponsor modules are strictly isolated, editorialized, and visually bound to the civic design language.

---

SECTION 2: Color System

All Electrum color tokens are authoritatively specified and persisted in the OKLCH (Oklab Lightness Chroma Hue) color space. OKLCH guarantees uniform perceptual lightness across hues, eliminates clipping and dirty gradients, and provides predictable contrast ratios for automated accessibility verification.

2.1 Canonical Color Tokens

| Token Name | Semantic Purpose & Usage | Canonical Default Value | Format | Accessibility & Contrast Invariants |
| :--- | :--- | :--- | :--- | :--- |
| `background` | Primary canvas & nocturnal viewport background | `oklch(0.13 0.02 240)` | OKLCH | Deep twilight blue-black; base surface for all spatial overlays. |
| `foreground` | Primary text, reading copy, high-contrast headings | `oklch(0.96 0.01 90)` | OKLCH | Warm off-white; achieves $\ge 12.8:1$ contrast against `background` (exceeds WCAG AAA). |
| `primary` | Primary civic action, active filters, brand highlight | `oklch(0.82 0.13 85)` | OKLCH | Electrum Gold; achieves $\ge 8.2:1$ contrast against `background` (exceeds WCAG AAA). |
| `primary_foreground` | Text/icons rendered inside solid primary elements | `oklch(0.15 0.02 240)` | OKLCH | Deep navy-black; achieves $\ge 7.1:1$ contrast against `primary` (exceeds WCAG AAA). |
| `secondary` | Secondary surface fills, badge backgrounds, pill bars | `oklch(0.22 0.02 240)` | OKLCH | Elevated dark slate; provides clear tactile depth above `background`. |
| `secondary_foreground` | Text/icons rendered on secondary surfaces | `oklch(0.96 0.01 90)` | OKLCH | Off-white; achieves $\ge 8.9:1$ contrast against `secondary`. |
| `accent` | Interactive hover states, hotspot halos, focus rings | `oklch(0.82 0.13 85)` | OKLCH | Identical to Electrum Gold; signals interactivity across all surfaces. |
| `accent_foreground` | Text/icons rendered on accent surfaces | `oklch(0.15 0.02 240)` | OKLCH | Deep navy-black; high contrast against gold accent buttons. |
| `destructive` | Destructive actions, error badges, critical notices | `oklch(0.60 0.20 27)` | OKLCH | Deep archival crimson; achieves $\ge 4.6:1$ contrast against `background` (WCAG AA). |
| `destructive_foreground`| Text/icons rendered on destructive elements | `oklch(0.98 0.00 0)` | OKLCH | Pure white; achieves $\ge 4.5:1$ contrast against `destructive`. |
| `card` | Background for curatorial cards, bento tiles, drawers | `oklch(0.17 0.02 240)` | OKLCH | Slightly elevated twilight blue; provides surface separation from canvas. |
| `card_foreground` | Body text, labels, and titles on card surfaces | `oklch(0.96 0.01 90)` | OKLCH | Off-white; achieves $\ge 10.9:1$ contrast against `card`. |
| `popover` | Flyout menus, Codex radial tray, modal tooltips | `oklch(0.17 0.02 240)` | OKLCH | Elevated glass-backed twilight blue with backdrop-blur. |
| `popover_foreground` | Text and icons inside popovers and menus | `oklch(0.96 0.01 90)` | OKLCH | Off-white; achieves $\ge 10.9:1$ contrast against `popover`. |
| `muted` | Inactive tabs, disabled tracks, subtle card fills | `oklch(0.22 0.02 240)` | OKLCH | Low-luminance slate; recedes behind active content. |
| `muted_foreground` | Metadata labels, dates, secondary captions, bylines | `oklch(0.72 0.02 240)` | OKLCH | Muted silver-grey; achieves $\ge 4.9:1$ contrast against `background` (WCAG AA). |
| `border` | Subtle structural dividers, card frames, HUD rules | `oklch(1.00 0.00 0 / 0.12)` | OKLCH (Alpha) | Gossamer white rule; defines structure without cutting visual immersion. |
| `input` | Input field borders, inactive search edges | `oklch(1.00 0.00 0 / 0.15)` | OKLCH (Alpha) | Tactile boundary for user input elements. |
| `ring` | Focus outlines for keyboard navigation & accessibility | `oklch(0.82 0.13 85)` | OKLCH | Focused elements project an authoritative 2px gold halo with 2px offset. |

2.2 Domain-Specific Architectural Color Tokens

| Token Name | Semantic Purpose & Usage | Canonical Default Value | Format | Accessibility & Contrast Invariants |
| :--- | :--- | :--- | :--- | :--- |
| `ink` | Deepest foundation shadow, vignette core, pure body ink | `oklch(0.13 0.02 240)` | OKLCH | Root black-point reference for color mixing and backdrop scrims. |
| `gold` | Authoritative raw Gold constant for non-shadcn utilities | `oklch(0.82 0.13 85)` | OKLCH | Primary civic gold for hotspot pins, timeline tracks, and icons. |
| `gold_glow` | Radiant apex of gold gradients and pulsing hotspot rings | `oklch(0.90 0.10 90)` | OKLCH | Luminous pale gold for top-stop gradient highlights and glowing halos. |
| `museum_warm` | Radial exhibition lighting for bento discovery tiles | `oklch(0.78 0.11 70 / 0.16)`| OKLCH (Alpha) | Warm amber gallery spotlight overlay mimicking physical incandescent curation. |
| `header_solid` | Scrolled state background for the floating SiteHeader | `oklch(0.09 0.005 250 / 0.96)`| OKLCH (Alpha) | Near-opaque black-slate backing with 10px backdrop-blur. |
| `search_surface` | Background fill for search input fields | `oklch(0.18 0.01 220)` | OKLCH | Slate-teal tinted dark surface ensuring distinct field identity. |
| `search_text` | Text entered into search fields | `oklch(0.96 0.01 90)` | OKLCH | Crisp high-legibility off-white ($\ge 10.4:1$ contrast). |
| `search_muted` | Placeholder copy and inactive clear icons | `oklch(0.76 0.015 220)` | OKLCH | Legible cool-grey placeholder ($\ge 5.8:1$ contrast against field surface). |
| `search_edge` | Border stroke on un-focused search inputs | `oklch(0.65 0.065 195)` | OKLCH | Deep maritime teal rule providing distinctive search affordance. |
| `search_grid` | Architectural drafting grid texture inside search bar | `oklch(0.65 0.065 195 / 0.07)`| OKLCH (Alpha) | Subtle 24px cartographic coordinate grid visible inside the field. |
| `search_focus` | Active focus ring and pulse color for search input | `oklch(0.82 0.13 85)` | OKLCH | Electrum Gold focus ring (2px solid, 3px offset). |

2.3 Accessibility Constraints & Invariants
* All text rendering on `background`, `card`, `secondary`, or `popover` MUST maintain a minimum contrast ratio of $4.5:1$ for body text and $3.0:1$ for large headings ($>24\text{px}$).
* The primary brand color (`gold` / `oklch(0.82 0.13 85)`) achieves $\ge 8.2:1$ against `background`, making it fully compliant for fine typographic accents, iconography, and navigational indicators.
* High Contrast Mode (`forced-colors: active`) mapping is required: borders revert to `CanvasText`, focus rings revert to `Highlight`, and background textures automatically suppress to maintain systemic clarity.

---

SECTION 3: Typography System

Electrum’s typography is built upon three distinct font families, each fulfilling a deliberate curatorial role.

3.1 Font Families & Emotional Purpose
1. Display Family — `Syne` (`sans-serif`):
    Role:* Architectural monumentality, civic identity, place naming, and spatial headings.
    Emotional Purpose:* Evokes permanence, stone inscription, modern archival geometry, and timeless municipal pride.
2. Body Family — `Manrope` (`sans-serif`):
    Role:* Reading body, forensic metadata, navigational controls, HUD telemetry, and data tables.
    Emotional Purpose:* Uncompromising geometric legibility, clean contemporary municipal communication, and fatigue-free long-form reading.
3. Serif Family — `Cormorant Garamond` (`Georgia, serif`):
    Role:* Curatorial taglines, literary chapter leads, historic epigraphs, and editorial narrative voice.
    Emotional Purpose:* Archival intimacy, humanistic scholarship, and the dignity of historic literary documentation.

3.2 Authoritative Typographical Hierarchy Table

| Style Token | Family | Loaded Weights | Size | Line Height | Tracking | Text Transform | Intended Usage |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `home_hero_h1` | `Syne` | 800 (ExtraBold) | 166.4px (Desktop)<br>64px (Mobile) | 141.44px (0.85)<br>68px | -4.16px (-0.025em) | Uppercase | Hero title on 360° landing view ("OAKLAND / 1852"). |
| `explore_h1` | `Syne` | 700 (Bold) | 72px (Desktop)<br>40px (Mobile) | 72px (1.0)<br>44px | +8.64px (+0.12em) | Uppercase | Explore lander monument masthead; spaced architectural inscription. |
| `section_h2` | `Syne` | 700 (Bold) | 60px (Desktop)<br>32px (Mobile) | 75px (1.25)<br>40px | -0.6px (-0.01em) | Normal | Primary section headers, major civic object titles, era demarcations. |
| `card_title_h3` | `Syne` | 700 (Bold) | 24px (Desktop)<br>20px (Mobile) | 30px (1.25)<br>26px | -0.24px (-0.01em) | Normal | Curatorial bento cards, place titles, story cards, search result titles. |
| `explore_tagline` | `Cormorant Garamond` | 400 (Regular Italic)<br>500 (Medium) | 30px (Desktop)<br>22px (Mobile) | 36px (1.2)<br>28px | 0px (Normal) | Normal | Editorial subtitles ("Explore Oakland's civic memory"). |
| `story_body` | `Manrope` | 400 (Regular) | 18px (Desktop)<br>16px (Mobile) | 30px (1.66)<br>26px | 0px (Normal) | Normal | Long-form historical narrative prose, magazine layouts. |
| `body` | `Manrope` | 400 (Regular)<br>600 (SemiBold) | 16px | 24px (1.5) | 0px (Normal) | Normal | Standard UI copy, card summaries, descriptive panels, score tables. |
| `body_small` | `Manrope` | 400 (Regular) | 14px | 20px (1.42) | 0px (Normal) | Normal | Secondary metadata, dates, photo captions, author bylines. |
| `header_brand` | `Syne` | 700 (Bold) | 14px | 20px (1.42) | +4.2px (+0.30em) | Uppercase | Fixed SiteHeader city name & establishment year mark. |
| `nav_link` | `Manrope` | 400 (Regular)<br>600 (SemiBold) | 14px | 20px (1.42) | 0px (Normal) | Normal | Site navigation links, codex ring items, button text. |
| `hud_meta_caps` | `Manrope` | 600 (SemiBold) | 12px | 16px (1.33) | +2.4px (+0.20em) | Uppercase | Compass readout, category badges, UV coordinate telemetry, VR button. |
| `search_input_lg`| `Manrope` | 400 (Regular) | 18px (Desktop)<br>16px (Mobile) | 28px (1.55)<br>24px | 0px (Normal) | Normal | High-impact hero and explore search query inputs. |

---

SECTION 4: Motion System

Motion in Electrum is informational, physical, and serene. It is never frantic, decorative, or gaming-centric.

4.1 Canonical Motion Tokens

| Motion Token | Purpose & UI Location | Duration / Speed | Easing Curve | Upper / Lower Limits |
| :--- | :--- | :--- | :--- | :--- |
| `panorama_auto_rotate_deg_per_sec` | Ambient spatial scanning speed of 360° viewer | $3.0^\circ/\text{second}$ | Linear constant velocity | Halts instantly upon user pointer contact; manual restart only. |
| `panorama_pitch_limit_deg` | Physical gimbal pitch constraint | $\pm 14.0^\circ$ | Clamped boundary | Hard limit prevents disorienting nadir/zenith camera distortion. |
| `pointer_drag_sensitivity_yaw` | Horizontal tactile camera rotation coefficient | $0.25^\circ/\text{pixel}$ | Instantaneous ($0\text{ms}$) | 4 pixels pointer movement equals exactly $1.0^\circ$ yaw rotation. |
| `pointer_drag_sensitivity_pitch`| Vertical tactile camera pitch coefficient | $0.15^\circ/\text{pixel}$ | Instantaneous ($0\text{ms}$) | Lower coefficient to prevent over-pitching on short drag sweeps. |
| `hotspot_ping` | Continuous beacon animation on unvisited hotspots | $2.4\text{ seconds}$ | `ease-out` (`infinite`) | Scale expands $1.0 \to 2.6$; opacity fades $0.7 \to 0.0$. |
| `search_pulse` | Visual feedback on search input focus or activation | $400\text{ ms}$ | `cubic-bezier(0.16, 1, 0.3, 1)` | Single execution ($1\times$); 3px gold halo pulse. |
| `header_background` | Smooth transition as SiteHeader scrolls over content | $400\text{ ms}$ | `ease` | Fades transparent $\to$ solid slate backing after 60vh scroll. |
| `nav_link_hover` | Interaction feedback on navigation & button hover | $150\text{ ms}$ | `cubic-bezier(0.4, 0, 0.2, 1)` | Color shift from muted slate to radiant Electrum Gold. |
| `story_image_hover` | Archival photograph hover zoom in editorial tiles | $700\text{ ms}$ | `cubic-bezier(0.25, 1, 0.5, 1)` | Gentle scale expansion ($1.0 \to 1.05$); overflow clipped. |
| `keyboard_nudge_yaw` | Discrete yaw movement via arrow keys / HUD buttons | $\pm 15.0^\circ$ | $500\text{ ms}$ `cubic-bezier(0.2, 0, 0, 1)` | Clean, stepped camera translation per keypress. |
| `keyboard_nudge_pitch`| Discrete pitch movement via arrow keys / HUD buttons | $\pm 4.0^\circ$ | $500\text{ ms}$ `cubic-bezier(0.2, 0, 0, 1)` | Respects $\pm 14^\circ$ hard boundary constraint. |
| `view_reset` | Smooth camera return to default orientation | $600\text{ ms}$ | `cubic-bezier(0.16, 1, 0.3, 1)` | Resets camera heading to `pan_x_initial`, pitch to $0^\circ$. |
| `reduced_motion` | Accessibility override (`prefers-reduced-motion`) | $0\text{ ms}$ | Instantaneous | Pings disabled, auto-rotation off, transitions set to $0\text{ms}$. |

---

SECTION 5: Radius System

Electrum rejects modern exaggerated pill radii on primary structural containers. Radii are architectural, disciplined, and subtle.

5.1 Canonical Radius Tokens

| Radius Token | Canonical Value | Pixel Equivalent | Purpose & Applied Surfaces | Derivation & Rules |
| :--- | :--- | :--- | :--- | :--- |
| `radius_base` | `0.25rem` | `4px` | Canonical base radius; museum bento tiles, curatorial cards, search thumbs. | Root design token; all structural UI inherits from this unit. |
| `radius_sm` | `calc(var(--radius) - 2px)` | `2px` | Badges, tags, miniature score pills, micro-thumbnails. | Minimum perceptible corner softening. |
| `radius_md` | `var(--radius)` | `4px` | Standard buttons, dialog panels, dropdown menus. | Identical to `radius_base`. |
| `radius_lg` | `calc(var(--radius) + 4px)` | `8px` | Search result card containers, mobile drawer sheets. | Softens larger structural surfaces without losing architectural precision. |
| `radius_search_input`| `2px` | `2px` | Search input fields and search submit buttons. | Strict cartographic aesthetic; sharply defined input frame. |
| `radius_round` | `9999px` | `Full` | Hotspot markers, compass dial, circular Codex overlay, avatar pins. | Reserved strictly for radial and circular interface instruments. |

---

SECTION 6: Shadow System

Shadows in Electrum reflect deep gallery illumination. Lighting originates from an ambient high-zenith spotlight, casting deep, soft, black-tinted penumbras.

6.1 Canonical Shadow Tokens

| Shadow Token | Canonical Value (CSS Equivalent) | Intensity / Opacity | Purpose & Standard Usage | Accessibility Invariant |
| :--- | :--- | :--- | :--- | :--- |
| `shadow_museum_tile` | `0 24px 48px -28px oklch(0 0 0 / 0.85)` | High depth, tight focal spread (`85%` black) | Curatorial bento tiles, story cards, place cards. | Lifts archival cards off nocturnal canvas without muddy edges. |
| `shadow_search_input`| `none` | Zero (`0%`) | Search input fields. | Keeps the search field strictly flush with the cartographic drafting grid. |
| `shadow_popover` | `0 32px 64px -16px oklch(0 0 0 / 0.90)` | Deep elevation (`90%` black) | Codex radial menu, modal dialogs, full-screen trays. | Isolates interactive overlays from the underlying 360° stage. |
| `shadow_gold_glow` | `0 0 24px 0 oklch(0.82 0.13 85 / 0.40)` | Radiant luminous gold (`40%` opacity) | Active hotspot cores, focused radial menu nodes. | Replaces dark drop-shadow with an illuminated luminous halo. |

---

SECTION 7: Iconography System

7.1 Family & Style Rules
* Authoritative Family: Lucide Icons (outline/stroke format).
* Stroke Width: Strictly `2.0px`. Variable stroke widths ($1\text{px}$, $1.5\text{px}$, $2.5\text{px}$) are forbidden.
* Standard Sizes:
  * `14px`: HUD telemetry, compass indicators, score counters.
  * `16px`: Search buttons, clear triggers, inline input icons.
  * `18px`: SiteHeader navigation icons, Codex trigger, social media links.
  * `20px`–`24px`: Primary dialog triggers, modal close icons, full-screen toggles.
* Color Binding: Icons inherit `currentColor` or bind strictly to `var(--gold)` for interactive controls and `var(--muted-foreground)` for secondary metadata. Hardcoded colors are prohibited.

7.2 Hotspot Icon Rules
* Hotspot icons represent polymorphic civic targets (`place`, `neighborhood`, `entity`, `moment`, `artifact`, `story`).
* Hotspot glyphs MUST be rendered at `14px` within a `32px` circular glass capsule with a `1.5px` border of `var(--border)` and a central luminous gold pin.
* Custom third-party brand marks (e.g., Bluesky SVG) MUST be rendered as monotone vector paths inheriting `currentColor` and conform strictly to the $18\text{px} \times 18\text{px}$ boundary.

---

SECTION 8: Asset System

Brand assets represent municipal heritage and institutional identity. They are subject to strict aspect ratio and ownership constraints.

8.1 Asset Tokens & Boundaries

| Asset Token | Expected Asset Format | Dimensions / Aspect | Ownership Boundary | Fallback When Null |
| :--- | :--- | :--- | :--- | :--- |
| `crest_asset_url` | SVG or 32-bit Transparent PNG | $512 \times 512\text{px}$ ($1:1$) | City Instance Asset (`cities/{cityId}/brand/crest.png`) | Renders typographic brand text (`Oakland / 1852`) with zero broken graphic artifacts. |
| `favicon_asset_url`| ICO or 32-bit PNG | $32 \times 32$, $48 \times 48$, $180 \times 180\text{px}$ | City Instance Asset (`public/favicon.ico`) | Platform default Electrum compass favicon. |
| `logo_mark_url` | Monotone SVG | $800 \times 200\text{px}$ (Max) | City Instance Asset (`cities/{cityId}/brand/logo.svg`) | Renders architectural masthead in `Syne Bold`. |
| `codex_center_logo` | SVG or High-Res PNG | $120 \times 120\text{px}$ ($1:1$, source $\ge 256\text{px}$) | City Instance Asset | Renders dashed archival brass "Logo" placeholder. |

---

SECTION 9: Dark Mode & Variant System

9.1 Nocturnal-First Architecture
Electrum is nocturnal by default. The base `:root` stylesheet defines the canonical dark museum aesthetic. 

Unlike traditional web applications where "light mode" is the default and "dark mode" is an optional toggle, Electrum treats nocturnal spatial immersion as the foundational viewing condition.

9.2 Token Storage Classifications
1. Stored Tokens (Theme Contract Record):
   * Persisted in database storage (JSON schema).
   * Defines the foundational city palette: `background`, `foreground`, `primary`, `secondary`, `accent`, `card`, `border`, `gold`, `font_display`, `font_body`, `font_serif`, `radius_base`.
2. Derived Tokens (Computed Pipeline):
   * Automatically computed from stored tokens using OKLCH transformations.
   * Examples: `primary_foreground` (computed by contrast delta), `muted` (lightness step from `background`), `card_foreground`, `radius_sm`, `radius_lg`.
3. Runtime Tokens (Contextual Invariants):
   * Invariant platform tokens derived from client device conditions or route state.
   * Examples: `header_solid` (alpha-injected based on scroll position), `search_surface`, `reduced_motion` overrides.

---

SECTION 10: Editable vs. Hidden Tokens

To ensure institutional stability while empowering city curators, the token catalog enforces strict administrative visibility boundaries.

| Token Identifier | Category | Governance Rationale |
| :--- | :--- | :--- |
| `background` | Editable | Allows city curators to tune nocturnal tone (e.g., deep charcoal for desert cities, deep navy for maritime ports). |
| `foreground` | Hidden but Persisted | Guarded to prevent unreadable contrast failures; locked to off-white range. |
| `primary` / `gold` | Editable | City brand color; can adapt from historic gold to civic bronze or copper. |
| `primary_foreground` | Runtime Derived | Automatically calculated based on luminance of `primary` to guarantee WCAG AAA contrast. |
| `secondary` | Hidden but Persisted | Scaled systematically from `background` to maintain surface layer separation. |
| `accent` | Runtime Derived | Synchronized with `primary` by default; prevents garish multi-color clashes. |
| `destructive` | Hidden but Persisted | Standardized across all cities for uniform safety and warning semantics. |
| `card` | Hidden but Persisted | Computed at $+4\%$ OKLCH lightness from `background`; guarantees card elevation. |
| `border` | Hidden but Persisted | Standardized $12\%$ white opacity scrim; prevents harsh opaque divider lines. |
| `ring` | Runtime Derived | Synchronized with `accent` to ensure standard focus indication across all city instances. |
| `font_display` | Editable (Curated) | Curators may select from an approved registry of institutional display typefaces. |
| `font_body` | Hidden but Persisted | Locked to `Manrope` to guarantee high-legibility rendering across complex tables and stories. |
| `font_serif` | Editable (Curated) | Curators may choose approved institutional serif pairings. |
| `radius_base` | Editable (Constrained)| Constrained between $0\text{px}$ and $8\text{px}$; prevents bubbly consumer UI distortion. |
| `motion_*` | Hidden but Persisted | Global camera physics ($3^\circ/\text{s}$, $\pm 14^\circ$ pitch) are immutable platform constants. |

---

SECTION 11: Validation Rules

The Theme Engine must validate all incoming theme payloads against these formal constraints before persistence or rendering.

11.1 Validation Specification Matrix

| Token Class | Requirement | Allowed Formats | Validation Rules & Bounds | Default Fallback Behavior |
| :--- | :--- | :--- | :--- | :--- |
| Colors | Required | OKLCH string: `oklch(L C H)` or `oklch(L C H / A)` | $L \in [0.0, 1.0]$, $C \in [0.0, 0.4]$, $H \in [0, 360]$. Hex/RGB/HSL rejected. | Reverts to canonical Electrum `:root` default value. |
| Contrast Guard | Automated | Computed ratio | $|L_{\text{foreground}} - L_{\text{background}}| \ge 0.70$. Minimum ratio $\ge 4.5:1$. | Auto-clamps $L_{\text{foreground}}$ to $0.96$ if contrast fails. |
| Typography | Required | String identifier from Approved Font Registry | Must exist in platform font manifest. Arbitrary external webfont URLs rejected. | Reverts to `Syne` (display), `Manrope` (body), `Cormorant Garamond` (serif). |
| Radii | Required | Rem or Px string | Rem value $\le 0.5\text{rem}$ ($8\text{px}$). Arbitrary large units rejected. | Reverts to `0.25rem` (`4px`). |
| Motion Timings| Platform Fixed | Milliseconds (`ms`) or Seconds (`s`) | Timings locked to approved motion constants table; manual overrides rejected. | Fallback to canonical timing constants. |
| Asset URLs | Optional | HTTPS URL or null | Must point to approved storage domain (`universal-media/cities/{cityId}/...`). | If null or invalid, trigger Rule of Archival Dignity (typographic fallback). |

---

SECTION 12: Public Rendering Expectations (`electrumbroadcasting-city`)

The public application runtime (`electrumbroadcasting-city`) consumes the validated design tokens according to these behavioral invariants:

1. Zero Runtime Flashes (SSR/Hydration Invariant):
   * Design tokens are injected into the HTML document stream during SSR as CSS custom properties on `:root`.
   * The client must never experience a Flash of Unstyled Content (FOUC) or Flash of Incorrect Theme (FOIT). The nocturnal palette must be established prior to first paint.
2. Dynamic Semantic Remapping:
   * Public components never reference hardcoded colors, raw hex codes, or local utility overrides. All surfaces bind exclusively to canonical semantic tokens (e.g., `var(--color-primary)`).
3. The Rule of Archival Dignity:
   * If a city theme fails to supply an asset token (`crest_asset_url`), the public engine must never render broken image icons, empty bounding boxes, or distorted layouts. The UI gracefully reprojects to the high-dignity typographic fallback mark.
4. Spatial Scrim & Vignette Synthesis:
   * The public viewer automatically blends `ink` and `background` with equirectangular panoramas using hardware-accelerated CSS color-mix and radial gradients, ensuring readable contrast for overlays without altering source image files.

---

SECTION 13: Admin Editing Expectations (`electrumbroadcasting-admin`)

The city administration studio (`electrumbroadcasting-admin`) provides theme curation controls under strict architectural boundaries:

1. Constrained Curation Controls:
   * The studio does not provide unrestricted raw CSS text areas or arbitrary color pickers.
   * Curators are provided with calibrated OKLCH controls with live gamut clamping to prevent visual degradation.
2. Real-Time High-Fidelity Preview:
   * Any change to an editable token (`primary`, `background`, `font_display`) updates an embedded live viewport rendering actual 360° panoramas, curatorial bento tiles, and typography blocks.
3. Instantaneous Contrast & Accessibility Validation:
   * The admin interface performs real-time WCAG contrast calculation. If a curator adjusts the background to a value that violates the $4.5:1$ threshold against reading typography, the studio displays a warning and automatically prevents saving until rectified.
4. Publishing & Versioning Pipeline:
   * Theme edits are stored in draft state until explicitly published. Publishing compiles and validates the token payload, commits a versioned snapshot, and deploys it to the public city edge cache.

---

SECTION 14: Authority Statement & Governance

14.1 Canonical Tokens (Current Authority)
The tokens defined in Section 2 through Section 8 of this catalog represent the sole canonical design tokens for the Electrum platform. All future component development, route construction, and administrative extensions must consume these tokens without deviation.

14.2 Derived Tokens
Tokens classified as Runtime Derived (`primary_foreground`, `accent_foreground`, `radius_sm`, `radius_lg`, `header_solid`) must never be manually stored or edited in city theme records. They are generated deterministically by the theme compiler.

14.3 Deprecated Tokens & Legacy Structures
The following legacy structures identified in previous prototype sprints are formally deprecated:
* Nested Color Objects: Legacy theme representations storing colors as nested objects (e.g., `{ colors: { brand: { primary: { light: "...", dark: "..." } } } }`) are deprecated. The canonical model is a flat semantic key-value map.
* Hexadecimal / RGB Color Storage: Hex codes (e.g., `#c29b38`, `#121820`) are deprecated for theme storage. All colors must be persisted as OKLCH strings.
* Ad-hoc Typography Objects: Typography structures storing unvalidated font-family arrays or inline CSS font strings are deprecated in favor of catalog font registry IDs.

14.4 Migration Guidance for Engineering Teams
When implementing Theme Contract Repair:
1. Run a migration script against all stored city theme records converting legacy Hex/RGB values into calibrated OKLCH equivalents.
2. Flatten legacy nested configurations into the canonical token keys defined in this document.
3. Validate that every active city record satisfies the contrast bounds of Section 11.
4. Bind all downstream React components strictly to semantic CSS custom properties registered in `src/styles.css`.

