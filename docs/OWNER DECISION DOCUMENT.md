OWNER DECISION DOCUMENT

THEME CATALOG CLARIFICATION

Status: Superseded

Authority transferred to:

ELECTRUM_CATALOG_SPEC_COMPLETION.md

except where explicitly referenced.

Purpose:

Resolve the remaining catalog ambiguities identified by:

CATALOG_CONFORMANCE_DECISION.md

This document defines design-system decisions.

It does not authorize implementation.

It does not authorize migration.

It does not authorize Theme Contract Repair.

Objective

Provide the final authoritative decisions required to make:

ELECTRUM_THEME_TOKEN_CATALOG

an executable contract.

The purpose is to eliminate remaining ambiguity.

Success Criteria

At completion:

- Stored vs Derived classification is final.
- Typography registry is final.
- Weight registry is final.
- Alpha rules are final.
- Contrast rules are final.
- Motion ownership is final.
- Asset rules are final.

The resulting decisions become inputs to Theme Contract Repair.

----------------------------------------

TCC-001

Stored vs Derived Classification

Decision Required

For every token classify:

Stored

Derived

Runtime

Examples:

foreground

primary_foreground

secondary_foreground

accent_foreground

card

card_foreground

sidebar_foreground

motion values

radius values

Decision: 

Core brand tokens:
Stored

Generated presentation tokens:
Derived

Platform constants:
Runtime

_____________________________________

Rationale:

_____________________________________

----------------------------------------

TCC-002

Typography Registry

Decision Required

Authoritative font families.

Provide:

Display

Body

Serif

Additional families

Examples:

Cinzel

Inter

Spectral

Other

Decision: 

Here is the list of all font families used across the application, categorized by role, along with two curated alternatives for each:

1. Display
Active Family: Syne (sans-serif fallback)
Weights loaded: 500, 700, 800
Token & Usage: --font-display; applied to civic hero titles, section headings, the "Oakland / 1852" brand mark, timeline milestone labels, and game tile letters.
Alternative 1: Clash Display (contemporary, geometric, high-contrast display sans)
Alternative 2: Cinzel (sculpted, classical, monumental proportions)
2. Body
Active Family: Manrope (sans-serif fallback)
Weights loaded: 300, 400, 600
Token & Usage: --font-sans (set as the default on body); applied to editorial narrative text, navigation bars, search inputs, buttons, badges, and score tables.
Alternative 1: Inter (neutral, highly legible, workhorse grotesque sans)
Alternative 2: Plus Jakarta Sans (clean, modern geometric sans with warmth)
3. Serif
Active Family: Cormorant Garamond (Georgia, serif fallback)
Weights loaded: 500, 600, 500 italic
Token & Usage: --font-serif; applied to the Explore lander tagline ("Explore Oakland’s civic memory"), museum portal headers, and Civic Library Shelf titles.
Alternative 1: Spectral (crisp, editorial-grade serif designed for screen reading)
Alternative 2: EB Garamond (classical humanist serif with historical gravitas)
4. Additional Families
Monospace (font-mono):

Active Stack: Tailwind default monospace (ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace)
Usage: Data chart tabular numbers and coordinate readouts.
Alternative 1: JetBrains Mono (clear tabular figures and distinct glyph disambiguation)
Alternative 2: Space Mono (geometric, retro-futuristic mechanical monospace)
System Fallback Stack:

Active Stack: system-ui, -apple-system, sans-serif
Usage: Standalone server error and recovery fallback pages (src/lib/error-page.ts).
Alternative 1: Segoe UI / SF Pro (native platform system fonts)
Alternative 2: Roboto (universal neutral system fallback)

_____________________________________

Rationale:

_____________________________________

----------------------------------------

TCC-003

Typography Weight Registry

Decision Required

For each family:

Allowed weights.

Example:

Inter:

400

500

600

700

Cinzel:

400

600

700

etc.

Decision:

Here are the allowed weights for each font family in the active system, as well as the recommended weight budget for each proposed alternative:

1. Display
Syne (Active System Family)
500 (Medium): Compact labels, subtle accent caps, and secondary display tags.
700 (Bold): Section headers (H2/H3), brand identity mark ("Oakland / 1852"), timeline year counters, and button labels.
800 (ExtraBold): Full-bleed hero titles ([clamp(4rem,13vw,12rem)]), large object titles, and magazine drop-caps.
Clash Display (Alternative 1)
500 (Medium): Sub-headings, pill tags, and secondary display labels.
600 (Semibold): Navigation marks and card section headers.
700 (Bold): Primary hero headlines and large numeric callouts.
Cinzel (Alternative 2)
500 (Medium): Architectural headers, small-caps badges, and navigation logos.
700 (Bold): Standard civic headers (H2/H3).
800 (ExtraBold): Monumental hero headings and lead page titles.
2. Body
Manrope (Active System Family)
300 (Light): Editorial dek paragraphs, intro leads, and relaxed caption text.
400 (Regular): Default body copy, search inputs, dialog descriptions, and metadata.
600 (SemiBold): Action buttons, interactive pills, table headers, and emphasized UI labels.
Inter (Alternative 1)
300 (Light): Sub-hero deck copy and archival metadata captions.
400 (Regular): Standard reading body prose, form fields, and tooltips.
500 (Medium): Tab labels, dropdown menus, and breadcrumbs.
600 (SemiBold): Primary buttons, score row highlights, and active navigation.
Plus Jakarta Sans (Alternative 2)
300 (Light): Editorial leads and descriptive callouts.
400 (Regular): Core body typography and UI prose.
500 (Medium): List row items and filter buttons.
600 (SemiBold): Buttons, search action triggers, and badges.
3. Serif
Cormorant Garamond (Active System Family)
500 Italic (Medium Italic): The signature Explore lander tagline ("Explore Oakland’s civic memory").
500 (Medium): Museum collection annotations, shelf subheadings, and era timeline descriptions.
600 (SemiBold): Museum portal headers, Civic Library Shelf book titles, and section dividers.
Spectral (Alternative 1)
400 (Regular): Long-form editorial article reading text and block quotes.
400 Italic (Regular Italic): Civic taglines and historical pull-quotes.
600 (SemiBold): Museum shelf headers and portal card titles.
EB Garamond (Alternative 2)
400 (Regular): Archival transcriptions and historical citations.
400 Italic (Regular Italic): Hero italic subtitles and quote attributions.
600 (SemiBold): Historical collection headings and library catalog titles.
4. Additional Families
Monospace Stack (Tabular numbers & telemetry)
Default Stack: 400 (Regular), 500 (Medium) — for tabular metrics, chart labels, and coordinate displays.
JetBrains Mono (Alternative 1): 400 (Regular), 500 (Medium)
Space Mono (Alternative 2): 400 (Regular), 700 (Bold)
System Fallback Stack (Error pages & unstyled shell)
Active Stack (system-ui): 400 (Regular), 600 (SemiBold)
SF Pro / Segoe UI (Alternative 1): 400 (Regular), 600 (SemiBold)
Roboto (Alternative 2): 400 (Regular), 500 (Medium), 700 (Bold)

_____________________________________

Rationale:

_____________________________________

----------------------------------------

TCC-004

Alpha Rule

Decision Required

Define:

Allowed alpha range.

Examples:

0.0 – 1.0

or

Specific subset

Define:

Canonical storage syntax.

Example:

oklch(.82 .13 85 / .5)

Decision:

Defined alpha values and storage syntax
1. Allowed Alpha Range
Authoritative Numerical Range
Continuous Range: 0.0 – 1.0 (inclusive).
Format Standard: Decimal fraction normalized to $[0.00, 1.00]$ (up to 3 decimal places for delicate atmospheric tints).
Boundary Rules:
1.0 represents fully opaque (default when alpha is omitted).
0.0 represents fully transparent.
Standardized Semantic Alpha Subsets (System Tiers)
In UI rendering and theme tokens, alpha values are constrained to standard elevation and translucency steps:

Tier	Alpha Value	Usage / Semantic Role
Solid	1.0	Base surfaces, body text, primary accent, solid badges (--background, --gold, --foreground).
Frosted Glass	0.96	High-opacity scrolling header backdrop (--header-solid), modal overlays.
Deep Scrim	0.85	Drop shadows, vignette edges, modal backdrop dimming (--museum-shadow).
Translucent Glass	0.70	Secondary glass pill containers, Codex navigation backdrop, floating control trays.
Glow / Focus	0.30 – 0.35	Hotspot pulse rings, search focus rings (search-pulse), active button glows.
Subtle Scrim / Card Tint	0.15 – 0.16	Museum ambient gradients (--museum-warm), input background fills.
Border / Divider	0.10 – 0.12	Default component borders (--border), card outlines, timeline tracks.
Micro-Texture	0.025 – 0.07	Subtle background grid lines (--search-grid), scanline overlays.
2. Canonical Storage Syntax
Specification Grammar
All stored color tokens must strictly adhere to CSS Color Module Level 4 oklch() syntax using modern space-separated values (no commas):

oklch
(
L
C
H
[
  
/
  
A
  
]
)
oklch(LCH[/A])

Storage Rules
Function Identifier: Strictly lowercase oklch(...).
Value Separation: Exactly one single space between Lightness ($L$), Chroma ($C$), and Hue ($H$).
Alpha Separation: A single forward slash flanked by single spaces (/) preceding the Alpha channel ($A$).
Number Formatting:
Leading Zeroes: Mandatory leading zero on decimal fractions (0.82, never .82).
Lightness ($L$): Normalized decimal from 0.0 to 1.0 (maximum 3 decimal places).
Chroma ($C$): Decimal from 0.0 upward (typically 0.0 to 0.4, maximum 3 decimal places).
Hue ($H$): Angle in degrees from 0 to 360 (unitless integer or decimal up to 2 decimal places).
Alpha ($A$): Normalized decimal from 0.0 to 1.0 (maximum 3 decimal places, e.g. 0.5, 0.12, 0.025). Omit the / A clause entirely if alpha is 1.0.
Canonical Examples
Opaque (Alpha = 1.0):

oklch(0.82 0.13 85)
oklch(0.13 0.02 240)
oklch(0.96 0.01 90)
Translucent (Alpha < 1.0):

oklch(0.82 0.13 85 / 0.5)
oklch(1 0 0 / 0.12)
oklch(0.09 0.005 250 / 0.96)
oklch(0.78 0.11 70 / 0.16)
Invalid / Disallowed Storage Syntaxes (Rejected by Theme Validator):

oklch(.82, .13, 85, .5) (No commas permitted)
oklch(82% 0.13 85 / 50%) (Percentage notation disallowed in canonical storage; normalized to decimals)
oklch(.82 .13 85 / .5) (Leading zeros required)
#d4af37 or rgba(...) (Non-OKLCH representations rejected)

_____________________________________

Rationale:

_____________________________________

----------------------------------------

TCC-005

Contrast Rule

Decision Required

The catalog currently references:

4.5:1

3:1

ΔL

Automatic foreground adjustments

Specify:

Authoritative rule.

Questions:

Which contrast algorithm?

What pairings?

What minimums?

What happens when violated?

Decision:

Authoritative Contrast Rule

The Electrum Design System designates WCAG 2.1 Relative Luminance (AA Level) as the single normative standard for all public and administrative interfaces. 

OKLCH perceptual lightness difference (\(\Delta L\)) serves strictly as a real-time editor heuristic, while the WCAG 2.1 contrast ratio is the authoritative compliance gate.

---

1. Which Contrast Algorithm?

* Normative Standard: WCAG 2.1 Relative Luminance (\(\frac{L_1 + 0.05}{L_2 + 0.05}\)).
  * Colors defined in `oklch(L C H)` are converted to standard linear sRGB (\(R_{\text{lin}}, G_{\text{lin}}, B_{\text{lin}}\)) to compute relative luminance:
    \[
    Y = 0.2126 \, R_{\text{lin}} + 0.7152 \, G_{\text{lin}} + 0.0722 \, B_{\text{lin}}
    \]
  * Required for public civic compliance (ADA, Section 508, European Accessibility Act).
* Role of \(\Delta L\) (OKLCH Lightness Difference):
  * Evaluated as \(\Delta L = |L_{\text{fg}} - L_{\text{bg}}|\).
  * Used exclusively as a fast, non-blocking calculation during color picker slider drag in the Admin UI.
  * \(\Delta L \ge 0.65\) provides a near-guaranteed pass, but the final verdict always defers to the WCAG 2.1 relative luminance calculation.
* APCA (Advanced Perceptual Contrast Algorithm):
  * Not authoritative. Kept under observation for future WCAG 3.0 adoption, but currently non-normative.

---

2. What Pairings?

The following canonical pairings must be evaluated against the contrast gate:

| Token Pair (Foreground : Background) | Target Surface / Element | Minimum Standard |
| :--- | :--- | :--- |
| `foreground` : `background` | Primary page reading copy, narrative body | 4.5:1 |
| `foreground` : `background` (Large / Display) | Hero titles, section headings (\(\ge 24\text{px}\) or \(\ge 18.66\text{px}\) bold) | 3.0:1 |
| `card_foreground` : `card` | Museum bento tiles, story cards, index listings | 4.5:1 |
| `popover_foreground` : `popover` | Codex radial menu, dropdown dialogs, tooltips | 4.5:1 |
| `muted_foreground` : `background` | Meta captions, dates, tabular coordinates | 4.5:1 (or 3.0:1 for \(\ge 18.66\text{px}\)) |
| `primary_foreground` : `primary` (or `buttonText`) | Solid action buttons, primary badges | 4.5:1 |
| `secondary_foreground` : `secondary` | Secondary buttons, filter chips | 4.5:1 |
| `accent_foreground` : `accent` | Highlighted pill badges, gold tag markers | 4.5:1 |
| `destructive_foreground` : `destructive` | Danger actions, delete confirmations | 4.5:1 |
| `border` / `input` / `ring` : `background` | Form boundaries, focus rings, interactive toggles | 3.0:1 (Non-text UI) |
| HUD Overlay Text : Composite Scrim | Translucent HUD indicators over 360° panoramas | 4.5:1 against effective composite (0.70/0.96 frosted backplate) |

For translucent backdrops (\(A < 1.0\)), the background color is composited over the baseline surface (`background` or `#000000` deep scrim) prior to calculation.

---

3. What Minimums?

| Content Class | Criteria | Minimum WCAG Ratio |
| :--- | :--- | :--- |
| Normal Text | Body copy, search inputs, tooltips (\(< 24\text{px}\), or \(< 18.66\text{px}\) bold) | 4.5:1 |
| Large Text | Syne display titles, H1/H2 headings (\(\ge 24\text{px}\), or \(\ge 18.66\text{px}\) bold) | 3.0:1 |
| UI Components | Focus rings, text field borders, active tab outlines, interactive glyphs | 3.0:1 |
| Incidental / Disabled | Inactive pagination chevrons, disabled buttons | Exempt (advisory 2.5:1) |

---

4. What Happens When Violated?

Electrum uses a two-tier enforcement policy: hard prevention in the Admin tool, and deterministic self-healing in the Public client.

A. In the Admin Theme Editor (`electrumbroadcasting-admin`)
1. Hard Publish Gate: The "Publish Theme" action is disabled if any required pairing fails WCAG AA thresholds.
2. Real-time Diagnostic: The token field flags the exact pairing in red with the calculated ratio (e.g., `Failed: 2.8:1 (Required: 4.5:1)`).
3. One-Click Auto-Adjustment ("Fix Contrast"):
   * The editor offers an automatic remediation action.
   * Adjustment Rule: Keeps the chosen Hue (\(H\)) and Chroma (\(C\)), and shifts Lightness (\(L\)) of the foreground token away from the background until the ratio achieves 4.6:1 (target \(+ 0.1\) buffer).
   * If shifting \(L\) reaches the gamut ceiling (\(1.0\)) or floor (\(0.0\)) without meeting 4.5:1, it reduces Chroma (\(C \to 0\)) to maximize luminance contrast.

B. In the Public UI Client (`electrumbroadcasting-city`)
1. No Broken Renders: The public site must never render illegible content due to invalid, imported, or legacy theme JSON.
2. Runtime Fallback Clamping:
   * If a rendered pair evaluates to \(< 4.5:1\) at runtime:
     * When \(L_{\text{bg}} < 0.50\) (dark surfaces): The foreground is clamped to the canonical light safe token: `oklch(0.96 0.01 90)`.
     * When \(L_{\text{bg}} \ge 0.50\) (light surfaces): The foreground is clamped to the canonical dark safe token: `oklch(0.13 0.02 240)`.
3. Telemetry Warning: A non-fatal warning is logged to client observability:
   `[Electrum Theme Engine] Contrast violation on <token_pair> (Ratio: X.X:1). Applied deterministic fallback.`
_____________________________________

Rationale:

_____________________________________

----------------------------------------

TCC-006

Gamut Rule

Decision Required

Questions:

Clamp?

Reject?

Warn?

Which target gamut?

What happens to invalid values?

Decision:

Authoritative Gamut Rule

Electrum enforces a Chroma-Clamping Gamut Policy: Lightness (\(L\)) and Hue (\(H\)) are strictly preserved to maintain contrast invariants, while Chroma (\(C\)) is clamped down to the target gamut boundary.

---

1. Which Target Gamut?

* Authoritative Target Gamut: `sRGB`
  * While modern devices support Display P3, civic archival systems, municipal kiosks, standard desktop monitors, and budget mobile hardware mandate sRGB as the canonical compatibility boundary.
  * Stored tokens must produce valid, non-clipped sRGB channels:
    \[
    R_{\text{sRGB}}, G_{\text{sRGB}}, B_{\text{sRGB}} \in [0.0, 1.0]
    \]
  * Browsers on Display P3 screens will render within P3 automatically, but tokens are validated and governed against sRGB to prevent uncontrolled clipping, posterization, or unexpected color shifts on standard monitors.

---

2. Policy: Clamp, Reject, or Warn?

Electrum adopts a context-specific policy separating syntactically invalid input from out-of-gamut values:

| Context | Syntactically Invalid (Unparseable / NaN) | Out-of-Gamut (Valid OKLCH, but exceeds sRGB) |
| :--- | :--- | :--- |
| Admin UI Input | Reject (Field error, blocks save) | Warn & Auto-Clamp Preview (Visual notice: "Adjusted to nearest sRGB equivalent") |
| Admin Save / Publish API | Reject (`400 Bad Request`) | Clamp on Ingestion with advisory notice returned in API response |
| Public UI Client | Fallback to default token | Browser Native Gamut Mapping (CSS Color 4) or pre-clamped token |

---

3. Gamut Mapping Algorithm (How Clamping Works)

When an OKLCH color falls outside the sRGB boundary, the system applies Chroma Reduction at Constant Lightness and Hue:

1. Lightness (\(L\)) is Locked: Never altered during gamut mapping, guaranteeing that WCAG contrast ratios calculated for the token remain constant and valid.
2. Hue (\(H\)) is Locked: Preserves the intended brand color cast (e.g., warm civic gold vs. cool midnight blue).
3. Chroma (\(C\)) is Reduced: 
   * A binary search reduces \(C\) toward \(0.0\) until the converted sRGB values sit precisely on the sRGB boundary (\(\max(|R|, |G|, |B|) \le 1.000\)).
   * The resulting clamped token is stored in canonical format: `oklch(L C_clamped H)`.

---

4. What Happens to Invalid Values?

A. Out-of-Range Coordinate Values (Auto-Normalized)
* Lightness (\(L\)): Clamped to \([0.0, 1.0]\) (\(L < 0 \to 0.0\); \(L > 1 \to 1.0\)).
* Chroma (\(C\)): Clamped to \(\ge 0.0\) (\(C < 0 \to 0.0\)).
* Hue (\(H\)): Normalized modulo \(360^\circ\) (\((H \pmod{360} + 360) \pmod{360}\)).
* Alpha (\(A\)): Clamped to \([0.0, 1.0]\).

B. Syntactically Malformed Strings
(e.g., `#xyz`, missing parameters, `oklch(undefined ...)`)
* Admin Editor: Highlighted as invalid syntax. Save/Publish button remains disabled.
* Public UI Client (Self-Healing Fallback):
  * Discards the corrupted value.
  * Replaces it with the immutable token default:
    * `background` \(\to\) `oklch(0.13 0.02 240)`
    * `foreground` \(\to\) `oklch(0.96 0.01 90)`
    * `primary` / `accent` \(\to\) `oklch(0.82 0.13 85)`
    * Other tokens \(\to\) corresponding default from the catalog.
  * Emits an observability warning:
    `[Electrum Gamut Engine] Unparseable token <token_name> ("<raw_value>"). Reverted to system default.`

_____________________________________

Rationale:

_____________________________________

----------------------------------------

TCC-007

Motion DTO Mapping

Decision Required

Current position:

Motion belongs to Theme.

Define:

Stored

Derived

Runtime constants

For:

timings

easings

rotation speeds

pitch limits

etc.

Decision:

Authoritative Motion DTO Mapping

To preserve architectural stability, Electrum establishes a strict boundary within the theme system between:
1. Stored Theme Tokens (mutable city brand preferences serialized in `published_theme.motion`),
2. Derived Theme Tokens (computed programmatically from stored values or accessibility context),
3. Runtime Constants (immutable engine invariants hardcoded into the platform codebase to prevent motion sickness, layout thrashing, and broken spatial physics).

---

1. Motion DTO Classification Matrix

| Motion Property | Class | Scope / Key | Value / Range | Definition & Authority Rationale |
| :--- | :--- | :--- | :--- | :--- |
| Auto-rotate speed | Stored | `motion.auto_rotate_speed_deg_per_sec` | Default: `3.0` (Permitted: `1.0` – `5.0`) | City-configurable ambient drift speed. Governs cinematic tempo. |
| Ambient motion preset | Stored | `motion.preset` | `"cinematic"` \| `"subtle"` \| `"still"` | High-level city preference (`"still"` sets auto-rotate to `0.0`). |
| Hotspot pulse scale | Stored | `motion.hotspot_pulse_intensity` | `"standard"` \| `"subtle"` (Scale: `2.2` vs `1.6`) | Visual prominence of spatial beacon pings. |
| Pitch clamp limits | Runtime Constant | `CAMERA_PITCH_LIMIT_DEG` | `[-14.0, +14.0]` | Fixed Engine Invariant. Exceeding \(\pm 14^\circ\) breaks planar horizon projection and induces motion discomfort. Never editable. |
| Camera drag sensitivity | Runtime Constant | `DRAG_YAW_FACTOR`<br>`DRAG_PITCH_FACTOR` | `0.25°/px` (yaw)<br>`0.15°/px` (pitch) | Fixed Physics Constant. Preserves 1:1 tactile drag calibration across viewports without platform disparity. |
| Keyboard nudge steps | Runtime Constant | `KEYBOARD_STEP_YAW`<br>`KEYBOARD_STEP_PITCH` | `±15°` (yaw)<br>`±4°` (pitch) | Standard accessibility discrete navigation quantum. |
| Camera transition timing | Runtime Constant | `CAMERA_NUDGE_DURATION_MS`<br>`CAMERA_RESET_DURATION_MS` | `500ms`<br>`600ms` | Spatial orientation travel times between cardinal points and resets. |
| Spatial easing curve | Runtime Constant | `EASE_SPATIAL_CAMERA` | `cubic-bezier(0.2, 0.7, 0.2, 1)` | Tailored deceleration curve simulating heavy, dampened optical rig motion. |
| Beacon ping timing | Runtime Constant | `HOTSPOT_PING_DURATION_MS` | `2400ms` | Infinite heartbeat rhythm for spatial beacon rings. |
| Beacon ping easing | Runtime Constant | `EASE_HOTSPOT_PING` | `cubic-bezier(0, 0, 0.2, 1)` | Rapid crest with long radial fade. |
| Hover dwell timing | Runtime Constant | `HOVER_DWELL_MS`<br>`PORTAL_PEEK_DWELL_MS` | `150ms` (standard)<br>`300ms` (portal peek) | Guard thresholds against accidental hover activations. |
| Search expansion timing | Runtime Constant | `SEARCH_EXPAND_MS` | `200ms ease` | UI utility timing for input focus growth. |
| Header solid fade | Runtime Constant | `HEADER_TRANSITION_MS` | `400ms ease` | Scroll threshold cross-fade over \(60\text{vh}\). |
| Active auto-rotate speed | Derived | `theme.derived.active_rotate_deg` | `0.0` or `motion.auto_rotate_speed_deg_per_sec` | Evaluated at runtime based on user pause state, pointer capture, or reduced-motion flag. |
| Effective transition durations | Derived | `theme.derived.transition_ms` | `0ms` (under reduced motion) else `Base_MS` | Automatically collapses all animated timings to `0ms` when `prefers-reduced-motion: reduce` is active. |

---

2. JSON DTO Contract (`city_design_system.published_theme`)

To prevent database bloat and protect the spatial camera, the stored DTO exposes only governed aesthetic preferences:

```json
{
  "motion": {
    "preset": "cinematic",
    "auto_rotate_speed_deg_per_sec": 3.0,
    "hotspot_pulse_intensity": "standard"
  }
}
```

All other timing, curve, pitch, and projection invariants are imported directly from the platform's core runtime engine (`@electrum/spatial-core`).

---

3. Reduced-Motion Derivation Contract

When `window.matchMedia("(prefers-reduced-motion: reduce)").matches` is `true`:
1. Auto-rotation: Derived to `0.0 deg/s` (camera remains stationary until manually nudged).
2. Camera Transitions & Resets: Interpolation duration drops from `500ms`/`600ms` to `0ms` (instant orientation cut).
3. Hotspot Ping Animation: Continuous radial expanding ping is terminated; rendered as a static high-contrast halo.
4. Portal Peek: Interactive preview micro-panning is disabled; renders an instantaneous static preview crop.

Because TCC‑007 later introduced:

Runtime Constants

All catalog color tokens are stored.

Runtime constants remain classified according to TCC‑007.

----------------------------------------

TCC-008

Asset Allowlist

Decision Required

Define:

Permitted asset locations.

Examples:

Storage buckets

CDNs

Signed URLs

City-owned URLs

Questions:

Allowed domains?

Required ownership checks?

Canonical logo handling?

Decision:

Permitted Asset Sources

Theme-managed assets must originate from:

1. Electrum-managed storage

2. Electrum-managed city assets

3. Electrum-managed branding assets


The authoritative storage location is:

media_assets


and associated storage providers controlled by Electrum.

Allowed Asset Classes
Global Logo

Global Crest

Global Favicon

City Logo

City Crest

Theme Illustrations

Approved Theme Media

Allowed Locations

Assets must resolve to:

Electrum-controlled HTTPS locations


Examples:

Supabase storage
Electrum-managed CDN
Approved future city asset buckets

Disallowed
Arbitrary third-party URLs

User-defined external CDNs

HTTP URLs

Data URLs

Blob URLs

Temporary development URLs

Ownership Verification

Before publication:

Asset must exist.

Asset must be reachable.

Asset must belong to Electrum storage.

City Logos

City logos are:

Theme-adjacent assets


and follow:

CITY_ADMIN Draft

↓

CEO / PLATFORM_ADMIN Approval

↓

Published City Theme

Missing Assets

If a required asset is unavailable:

Fallback to approved default branding asset.


No broken images.

No empty containers.

Rationale

Electrum is a curated civic platform.

Theme assets form part of civic identity and should remain under organizational control rather than external ownership.


----------------------------------------

TCC-009

Unknown Key Handling

Current direction:

Reject

Confirm:

Reject

Preserve

Quarantine

Other

Decision:

New Canonical Writes
Reject


Unknown keys may not be written into canonical Theme records.

Example:

{
  "randomField": "value"
}


↓

Validation Error

Existing Stored Records
Quarantine


Unknown and deprecated keys already present in stored records are:

Preserved

Marked

Not promoted into canonical DTO

Legacy Structures

Examples:

colors.primary

font_display

font_body

other deprecated paths


are:

Quarantined


until:

catalog-approved mapping exists
explicit migration is authorized
Silent Projection
Forbidden


The system must not:

Read unknown field

↓

Discard field

↓

Save record

↓

Lose information


without an explicit authorized migration.

Runtime Behavior

Unknown keys are:

Ignored for rendering

Preserved in source

Exposed in diagnostics when possible

Repair Behavior

Theme Contract Repair may:

Reject new unknown keys

Accept known canonical keys

Preserve legacy evidence


without destroying information.

Rationale

This provides the safety of:

Reject


for all future writes while preserving the ability to inspect and migrate historical structures later if needed.

It also aligns very closely with the direction already established in the parity and conformance reviews: no silent projection, no silent deletion, and no accidental continuation of legacy structures.


----------------------------------------

TCC-010

Theme Data Transition Policy

Existing business decisions suggest:

Draft Themes:

Disposable

Published Themes:

Replaceable

Confirm:

Draft themes require preservation?

NO

Published themes require preservation?

NO



----------------------------------------

Final Declaration

After all ten decisions are completed:

Theme Contract Repair may be reassessed for authorization.

The purpose of this document is:

Owner intent.

Not implementation.

Not migration.

Not code change.

Not governance change.

Canonical design-system direction only.