# Theme Accessibility Mapping

## Status

**PARTIAL.** This mapping records only TCC-005 requirements. It does not encode the Theme Catalog's separate forced-colors rules because the artifact request limits this file to mappings explicitly present in TCC-005.

## Contrast Standard

| Text/UI category | Token pairing | Minimum |
| --- | --- | ---: |
| Normal text | `foreground` : `background` | 4.5:1 |
| Large/display text | `foreground` : `background` | 3.0:1 |
| Card text | `card_foreground` : `card` | 4.5:1 |
| Popover text | `popover_foreground` : `popover` | 4.5:1 |
| Metadata | `muted_foreground` : `background` | 4.5:1; 3.0:1 when large text |
| Primary action text | `primary_foreground` : `primary` | 4.5:1 |
| Secondary control text | `secondary_foreground` : `secondary` | 4.5:1 |
| Accent control text | `accent_foreground` : `accent` | 4.5:1 |
| Destructive control text | `destructive_foreground` : `destructive` | 4.5:1 |
| Non-text UI | `border`, `input`, `ring` : `background` | 3.0:1 |
| Panorama HUD | HUD text : composited baseline surface | 4.5:1 against the effective 0.70/0.96 backplate |

## Calculation and Editor Behavior

- Normative calculation: WCAG 2.1 relative luminance, with OKLCH converted to linear sRGB.
- `Delta L = abs(L_foreground - L_background)` is a non-blocking slider-drag heuristic; `Delta L >= 0.65` does not replace the WCAG verdict.
- The Admin publish action is disabled when a required pairing fails. The specified adjustment target is 4.6:1, with foreground lightness shifted at fixed hue/chroma, then chroma reduced if needed after reaching a lightness limit.
- For a translucent backplate, composite it over the baseline surface (`background` or the specified black deep scrim) before calculating contrast.

## Public Fallback

TCC-005 specifies a general fallback when a rendered pair is below 4.5:1:

- If background L is below 0.50, use `oklch(0.96 0.01 90)`.
- If background L is at least 0.50, use `oklch(0.13 0.02 240)`.
- Emit the specified non-fatal contrast-violation warning.

**BLOCKED: MISSING OWNER DECISION.** TCC-005 also defines 3.0:1 thresholds for large text and non-text UI, but does not state whether the public fallback trigger should use the applicable 3.0:1 threshold or the general 4.5:1 threshold. Do not select one here.

## Explicitly Not Encoded

TCC-005 does not specify the Catalog's forced-colors mappings (CanvasText, Highlight, texture suppression); those remain outside this artifact's allowed source scope. No additional pairings or computed ratios are introduced.

Source: `docs/OWNER DECISION DOCUMENT.md` TCC-005.
