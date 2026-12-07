# DTO-004A — Stored vs Derived Verification

## Status and scope

**Read-only verification. No implementation, data change, migration, or
Theme Contract Repair authorization is performed or implied.**

This verification addresses DTO-004A's specific question: whether the
current Theme reader, writer, validator, preview, CSS generator, or catalog
derives the semantic color values `foreground`, `secondary`, `accent`,
`card`, `popover`, or their `*_foreground` values from other stored Theme
values.

Evidence is the source-level findings recorded in
[`PUBLIC_THEME_CONSUMER_REVIEW.md`](docs/PUBLIC_THEME_CONSUMER_REVIEW.md)
for city revision `ca1de61`, the catalog/schema documents, and the current
admin workspace inventory. The public source repository is not available in
this workspace and the attempted repository lookup did not resolve; therefore
this report does not claim a fresh independent source checkout, deployed
revision check, or runtime/browser test. Admin writer and preview findings
are limited to the accepted reports and documentation available here.

## Finding

> **At the reviewed public source revision, all current semantic color
> tokens are stored values and no runtime derivation exists.**

For the listed token families, color values are part of the flat Theme
input, validated as root color fields, and projected by `themeToCss` to CSS
variables. The reviewed public normalizer requires the catalog root colors;
the review describes no formula deriving one semantic color from another.
In particular, the reviewed implementation does not compute `foreground`
from `background`, `secondary` from `background`, `accent` from `primary`,
`card` from `background`, or any corresponding `*_foreground` token from
its surface token.

This conclusion describes **current behavior in the reviewed source**. It
does not validate whether each value meets contrast/accessibility policy,
whether the Markdown catalog's desired derived relationships should later
be adopted, or whether the deployed public version matches revision
`ca1de61`.

## DTO-004A field review

| Semantic color(s) | Current storage/runtime finding | Evidence classification |
| --- | --- | --- |
| `foreground` | Root color value required by the reviewed Theme normalizer; emitted as a CSS token from the supplied value. Not derived from `background`. | Stored input, CSS projection only |
| `secondary`, `secondary_foreground` | Root color values in the Theme DTO; reviewed normalizer requires root color fields and CSS generator maps supplied colors. No runtime derivation from `background` or `secondary`. | Stored input, CSS projection only |
| `accent`, `accent_foreground` | Root color values in the Theme DTO; no runtime synchronization of `accent` to `primary` or foreground derivation was found in the reviewed behavior. | Stored input, CSS projection only |
| `card`, `card_foreground` | Root color values in the Theme DTO; no runtime computation of `card` as a lightness offset or foreground from card was found. | Stored input, CSS projection only |
| `popover`, `popover_foreground` | Root color values in the Theme DTO; no runtime derivation between the surface and its foreground was found. | Stored input, CSS projection only |
| Other semantic pairs (`primary`, `destructive`, `sidebar_*`, etc.) | The reviewed public normalizer requires the catalog's root color fields and the CSS generator maps them to variables. The available review reports no semantic-token derivation pass. | Stored input, CSS projection only |

“CSS projection only” means string/key conversion to custom properties and
aliases, not computation of a new semantic color. A CSS alias such as
`--color-foreground` is a runtime representation of the supplied
`foreground` token; it is not a second stored token or a value derived from
`background`.

## Related values that are derived

The public consumer review and Theme Schema do report derived **runtime
outputs**, but these are not semantic color-token derivations:

| Derived output | Source / mechanism |
| --- | --- |
| kebab-case CSS custom properties and `--color-*` aliases | `themeToCss` projects supplied root token values into scoped CSS names. |
| `--color-ring-offset-background` | A CSS/runtime alias identified by Theme Schema; not an independently stored semantic color. |
| `--radius` and radius scale | Generated from stored `radius_base`; these are geometry values, not semantic colors. |
| `--font-*`, `--type-*`, `--motion-*` | Generated CSS representations from structured Theme values; not semantic color derivation. |
| Dark CSS aliases/selectors | Generated from supplied `dark` overrides; the review did not establish an active public dark-mode switch. |
| Default Theme values | `createDefaultLovableTheme` builds a default object from catalog constants. Providing fixed defaults is not deriving one semantic color from another. |

No separate per-token fallback, contrast-clamping or automatic
foreground-color derivation was found in the reviewed public implementation.
The public review specifically reports that numeric contrast bounds and
automatic contrast correction are absent from its JavaScript validator.
Accordingly, current storage behavior must not be conflated with the catalog
text that describes intended relationships such as accent synchronized
with primary or card computed from background.

## Catalog and contract reconciliation

The accepted DTO authority identifies root color tokens as stored fields.
The Markdown catalog contains both:

* default values for `foreground`, `secondary`, `accent`, `card`,
  `card_foreground`, `popover_foreground` and related colors; and
* statements that some values are derived/synchronized (for example
  `accent`, `card`, `muted`, `secondary` and foreground colors).

Those statements do not describe the reviewed executable behavior: the
normalizer expects the semantic fields in the Theme input, and the reviewed
CSS generator maps them to output variables. Thus, for current behavior,
DTO-004A resolves to **stored semantic values, no runtime derivation**.
Any future policy to make one or more colors derived would change the
accepted storage/validation contract and needs a separate explicit decision;
it must not be introduced implicitly during repair.

## Public fallback verification status

The public review documents the checked-in source's actual fallback behavior:

1. A valid city `published_theme` is used as a whole.
2. If city Theme is absent or invalid, the loader queries up to two global
   rows without status filter/order.
3. If exactly one global row is visible, it normalizes that row without
   checking whether it is `published`; if more than one is visible, it
   errors.
4. If no valid global Theme is available, the loader returns `null` and root
   CSS values apply; it does not call the catalog's full Theme default
   factory.

This **verifies what the reviewed source does**, but it does not verify
compatibility with DTO-008's decision that Published always wins and global
defaults load when no published Theme exists. The reviewed behavior does not
satisfy that decision when both global rows are visible. Deployed grants,
row visibility and behavior remain unverified. Therefore the public fallback
compatibility gate is **not passed**.

## Checklist update and readiness reassessment

DTO-004A is **answered at source-review level**:

* `foreground`, `secondary`, `accent`, `card`, `popover` and corresponding
  `*_foreground` values are current stored semantic values.
* No runtime derivation of those semantic colors was identified in the
  reviewed reader, validator, CSS generator, or catalog behavior.
* Runtime CSS variables/aliases are derived representations, not semantic
  color-value derivations.

Theme Contract Repair remains **BLOCKED**. Completing DTO-004A does not
clear the independent public compatibility blocker:

* DTO-008's Published-first fallback is not implemented by the reviewed
  loader behavior.
* Deployed public/admin versions, visibility and rendering compatibility
  remain unverified.
* The exact Theme Protection browser/live-role validation remains
  outstanding; the supplied Story Protection matrix is not Theme evidence.
* THEME-PERSIST-001's underlying 409 cause remains unproven and is a
  separate workstream as recorded in the checklist.
* Published-record conflict decisions and an authorized transition/rollback
  plan remain outstanding.

**Recommended next step:** record DTO-004A as complete, then separately
authorize the bounded public fallback/deployment verification and remaining
Theme Protection validation. Reassess the checklist afterward. Do not treat
this verification as authorization to change code, select conflicting
stored values, clear drafts, migrate published data, or repair the 409
boundary.

## Required final statement

No implementation was performed.

This verification answers DTO-004A and reassesses Theme Contract Repair readiness.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, or City Context behavior was changed.
