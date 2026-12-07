# Theme Contract Parity Verification

## Result and evidence boundary

**Parity decision: INCOMPATIBLE for the observed Admin validator versus its
local catalog normalizer; current Admin/Public parity is NOT VERIFIED.**
The executable checks below demonstrate concrete differences within the
Admin workspace. They do not execute the corrected public consumer, so they
cannot establish whether it still has each difference or prove end-to-end
compatibility. Theme Contract Repair remains **BLOCKED** on that evidence.

The user identifies the Theme Token Catalog as authoritative, and the
accepted alignment and reconciliation remain inputs. The
[catalog document](docs/THEME_TOKEN_CATALOG.md) and accepted
[reconciliation](THEME_CONTRACT_RECONCILIATION.md) contain differing
descriptions, including decimal versus percent examples, stored/derived
colors, contrast and font enforcement. This verification records differences
without changing either source or silently deciding how to reconcile them.
“Valid” in the fixture names below means **candidate boundary fixture**, not
an independent certification that it satisfies every catalog design,
contrast, registry or accessibility requirement.

Evidence:

- Current Admin workspace, including
  [`validateTheme.ts`](lib/themes/validateTheme.ts),
  [`lovable-theme.ts`](src/lib/lovable-theme.ts),
  [`ThemeState.ts`](components/admin/themes/ThemeState.ts), and
  [`ThemeEditor.tsx`](components/admin/themes/ThemeEditor.tsx).
- The [public consumer review](docs/PUBLIC_THEME_CONSUMER_REVIEW.md)
  documents a public source review at `ca1de61` including its working tree.
  It reported its public catalog and a then-adjacent Admin copy were
  byte-identical at that time. The current Admin file was not compared to
  that actual public file in this review.
- The later [DTO-008 correction validation](docs/DTO_008_CORRECTION_VALIDATION.md)
  reports a source-level fallback correction and 26 passing tests. It does
  not identify a corrected public commit/hash or prove current catalog,
  normalizer, provider or deployed-runtime parity.
- The city source is not present under `/workspaces`; a read-only
  `gh repo view Electrum-Broadcasting/electrumbroadcasting-city` lookup
  could not resolve the repository with the available access. The corrected
  public source, SQL predicate/seed and deployed version were not executed.

Node `v24.21.0` was used. Git blob hashes of the checked local subjects:
catalog `606f0a877116e2deabe4c02bd9e9cc58ca88fc69`, validator
`b63d64c783a297d319326ff43bd7f60206e51662`, loader
`0c0880abbfcb3a89dc9ca7002050b3715aafb27b`. Hashes identify the local file
contents, not public or deployed versions.

## Canonical Fixture Inventory

The following **shared fixture definitions** are recorded in this single
document so the exact same inputs can be rerun against the corrected public
consumer when available. They are generated from a fresh Admin catalog
default `D()` plus one stated mutation. “Minimum” means optional fields
removed from that default, not a proven minimal valid Theme under every
authority; “lower/upper” tests selected numeric boundaries, not all possible
validity constraints.

| Category | Fixture IDs |
| --- | --- |
| Default and minimum optional shape | `default`, `minimal_optional_missing`, `nullable_optional` |
| Color and base-radius boundaries | `lower_bound`, `upper_bound`, `alpha_decimal`, `alpha_percent`, `decimal_lightness`, `color_lightness_high`, `color_chroma_high`, `color_hue_high`, `alpha_high`, `color_hex`, `radius_over`, `radius_unsafe_length` |
| Hidden, motion, typography and assets | `hidden_values`, `motion_valid`, `typography_valid`, `assets_present`, `weight_family_underscore`, `contrast_zero` |
| Unknown, deprecated, incomplete and unsafe | `unknown_root`, `legacy_nested_with_flat`, `legacy_only`, `unknown_style`, `unknown_motion`, `unknown_dark`, `missing_required`, `unsafe_css` |
| Loader behavior, not a complete write DTO | `partial_merge` |

### Executable fixture definitions

Run from the Admin repository root with its installed dependencies. The
second column produced here is **the local Admin catalog normalizer**, not a
substitute for a current public test. For a genuine shared test, feed these
same generated objects to the corrected public normalizer/resolver without
changing the fixtures, then compare normalized outputs and rendering.

```js
const fs = require("node:fs");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");
const { isDeepStrictEqual } = require("node:util");

function load(file, mocks = {}) {
  const name = path.resolve(file), mod = new Module(name, module);
  mod.filename = name;
  mod.paths = Module._nodeModulePaths(path.dirname(name));
  const original = mod.require.bind(mod);
  mod.require = id => Object.hasOwn(mocks, id) ? mocks[id] : original(id);
  mod._compile(ts.transpileModule(fs.readFileSync(name, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
  }).outputText, name);
  return mod.exports;
}

const cat = load("src/lib/lovable-theme.ts");
const admin = load("lib/themes/validateTheme.ts", { "@/src/lib/lovable-theme": cat });
const loader = load("lib/themes/loadTheme.ts", { "@/src/lib/lovable-theme": cat });
const D = () => cat.createDefaultLovableTheme();
const fixtures = [
  ["default", t => {}],
  ["minimal_optional_missing", t => {
    for (const k of ["shadow_museum_tile", "shadow_search_input", "iconography",
      "crest_asset_url", "favicon_asset_url", "dark"]) delete t[k];
  }],
  ["lower_bound", t => { t.background = "oklch(0% 0 0 / 0)"; t.radius_base = "0px"; }],
  ["upper_bound", t => { t.background = "oklch(100% .4 360 / 100%)"; t.radius_base = "0.5rem"; }],
  ["alpha_decimal", t => { t.border = "oklch(100% 0 0 / .5)"; }],
  ["alpha_percent", t => { t.border = "oklch(100% 0 0 / 50%)"; }],
  ["hidden_values", t => { t.dark = { primary: "oklch(60% .1 80)" }; t.radius_round = "9999px"; t.shadow_search_input = "none"; }],
  ["motion_valid", t => { t.motion.panorama_pitch_limit_deg = 14; t.motion.header_background = "background-color 0.4s"; }],
  ["typography_valid", t => { t.typography.body.size = "18px"; t.typography.loaded_weights.Manrope = [400, 600]; }],
  ["assets_present", t => { t.crest_asset_url = "https://example.test/crest.png"; t.favicon_asset_url = "https://example.test/favicon.ico"; t.iconography = "lucide"; }],
  ["decimal_lightness", t => { t.background = "oklch(0.13 0.02 240)"; }],
  ["color_lightness_high", t => { t.background = "oklch(101% .02 240)"; }],
  ["color_chroma_high", t => { t.background = "oklch(50% .41 240)"; }],
  ["color_hue_high", t => { t.background = "oklch(50% .02 361)"; }],
  ["alpha_high", t => { t.border = "oklch(100% 0 0 / 1.1)"; }],
  ["color_hex", t => { t.background = "#123456"; }],
  ["radius_over", t => { t.radius_base = "9px"; }],
  ["radius_unsafe_length", t => { t.radius_base = "banana"; }],
  ["unknown_root", t => { t.extra = "x"; }],
  ["legacy_nested_with_flat", t => { t.colors = { primary: "oklch(82% .13 85)" }; }],
  ["legacy_only", t => { delete t.primary; t.colors = { primary: "oklch(82% .13 85)" }; }],
  ["unknown_style", t => { t.typography.body.extra = "x"; }],
  ["unknown_motion", t => { t.motion.extra = "x"; }],
  ["unknown_dark", t => { t.dark.extra = "x"; }],
  ["missing_required", t => { delete t.typography.body; }],
  ["unsafe_css", t => { t.typography.body.size = "1px; color:red"; }],
  ["weight_family_underscore", t => { t.typography.loaded_weights.my_font = [400]; }],
  ["nullable_optional", t => { t.shadow_search_input = null; t.dark = null; t.typography.body.letter_spacing = null; }],
  ["contrast_zero", t => { t.foreground = t.background; }],
];

for (const [name, mutate] of fixtures) {
  const t = D();
  mutate(t);
  const error = admin.validateTheme(t), normalized = cat.normalizeLovableTheme(t);
  console.log(JSON.stringify({
    name,
    admin: error ? "reject" : "accept",
    localNormalizer: normalized ? "accept" : "reject",
    preserved: normalized ? isDeepStrictEqual(t, normalized) : null,
    error
  }));
}
const raw = { primary: "oklch(70% .1 80)" };
console.log(JSON.stringify({
  name: "partial_merge",
  adminRaw: admin.validateTheme(raw),
  localNormalizerRaw: !!cat.normalizeLovableTheme(raw),
  adminMerged: admin.validateTheme(loader.loadMergedTheme(raw))
}));
```

## Admin Validation Profile

- The validator requires an object, limits its serialized JSON string to
  100,000 JavaScript string code units, rejects unknown root and selected
  nested keys, validates every catalog root color and dark override, and
  calls `normalizeLovableTheme` as the final shape/safety check. It requires
  percent-lightness OKLCH with lightness 0–100, chroma 0–0.4, hue 0–360 and
  alpha 0–1 or 0–100%; `radius_base` must be `px` or `rem`, 0–8px or
  0–0.5rem. Other radii receive a safe-string check, not that base bound.
- Typography requires catalog families, style blocks and weight metadata;
  style fields and motion keys are restricted. It does not implement a
  contrast calculation, a font registry, fixed-motion enforcement, or
  approved asset-host verification. Asset/iconography values are nullable
  strings of limited length, not validated as approved HTTPS assets.
- The editor exposes catalog colors, typography families/style blocks and
  base radius; other known fields are retained in its merged state rather
  than generally exposed for editing. [Theme state](components/admin/themes/ThemeState.ts)
  validates the complete submitted draft before save/publish. The
  [city API](app/api/admin/themes/%5BcityId%5D/route.ts) and
  [global API](app/api/admin/settings/brand/route.ts) also validate non-null
  submitted Theme objects; city lifecycle nulls are handled separately.
- [Admin loading](lib/themes/loadTheme.ts) deep-merges catalog defaults,
  then global, then selected draft/published city object. Non-object inputs
  are ignored at this merge boundary; extra keys in objects remain and can
  cause later validation failure. Partial values can become a complete
  merged draft. Global Restore Defaults uses catalog defaults; city Restore
  Defaults merges the published global Theme over catalog defaults. These
  are editing behaviors, not public fallback selection.
- [Admin preview](components/admin/themes/ThemePreview.tsx) renders selected
  colors, radius, families and typography style blocks directly; it is not
  proof of public rendered equivalence.

## Public Validation Profile

**Current corrected source not independently available.** The historical
[public review](docs/PUBLIC_THEME_CONSUMER_REVIEW.md) reports a complete
flat DTO normalizer that requires root colors, three radii, typography and
motion, rejects malformed/unsafe or incomplete inputs, accepts a broader
OKLCH-like pattern without numeric bounds or radius grammar/range checks,
and projects known keys, dropping extras in memory. It does not merge
partial/legacy data. That is historical source evidence, not a fresh public
fixture execution.

The later [DTO-008 report](docs/DTO_008_CORRECTION_VALIDATION.md) reports
that the corrected loader/resolver uses valid published city, otherwise valid
published global, otherwise a fresh catalog default; it rejects duplicates
and query errors explicitly and never selects a draft. It reports shared
request caching for metadata/layout. Live RLS and deployment remain
unverified. The historical provider injected scoped CSS via `themeToCss`;
the earlier review found families/colors/radii used but not general public
consumption of generated style-block or motion variables, no proven dark
activation, and Branding rather than Theme URLs owning public identity
assets. No corrected provider/runtime was inspected here.

The historically reviewed public SQL predicate was weaker than the JS
normalizer according to the public review. The SQL source and whether its
constraint applies to the actual target database are unavailable; SQL
compatibility and deployment cannot be certified.

## Fixture Compatibility Matrix

**A** = Admin `validateTheme`; **N** = local Admin catalog
`normalizeLovableTheme`; **P** = corrected public normalizer. `PASS` means
A and N agree on accept/reject only, not public or visual equivalence.
`MISMATCH` means A and N differ. `P = not run` for **every** row. `Changed`
means the local accepted normalizer output differs structurally from input;
it does not assert a rendered difference.

| Fixture | A | N | Local outcome / normalized output | P |
| --- | --- | --- | --- | --- |
| `default` | Accept | Accept | PASS; unchanged | Not run |
| `minimal_optional_missing` | Accept | Accept | PASS; changed: missing nullable fields/dark are defaulted | Not run |
| `lower_bound` | Accept | Accept | PASS; unchanged | Not run |
| `upper_bound` | Accept | Accept | PASS; unchanged | Not run |
| `alpha_decimal` | Accept | Accept | PASS; unchanged | Not run |
| `alpha_percent` | Accept | Accept | PASS; unchanged | Not run |
| `hidden_values` | Accept | Accept | PASS; unchanged | Not run |
| `motion_valid` | Accept | Accept | PASS; unchanged | Not run |
| `typography_valid` | Accept | Accept | PASS; unchanged | Not run |
| `assets_present` | Accept | Accept | PASS; unchanged | Not run |
| `decimal_lightness` | Reject | Accept | MISMATCH | Not run |
| `color_lightness_high` | Reject | Accept | MISMATCH | Not run |
| `color_chroma_high` | Reject | Accept | MISMATCH | Not run |
| `color_hue_high` | Reject | Accept | MISMATCH | Not run |
| `alpha_high` | Reject | Accept | MISMATCH | Not run |
| `color_hex` | Reject | Reject | PASS | Not run |
| `radius_over` | Reject | Accept | MISMATCH | Not run |
| `radius_unsafe_length` | Reject | Accept | MISMATCH | Not run |
| `unknown_root` | Reject | Accept | MISMATCH; extra removed | Not run |
| `legacy_nested_with_flat` | Reject | Accept | MISMATCH; nested colors removed | Not run |
| `legacy_only` | Reject | Reject | PASS | Not run |
| `unknown_style` | Reject | Accept | MISMATCH; extra removed | Not run |
| `unknown_motion` | Reject | Accept | MISMATCH; extra removed | Not run |
| `unknown_dark` | Reject | Accept | MISMATCH; extra removed | Not run |
| `missing_required` | Reject | Reject | PASS | Not run |
| `unsafe_css` | Reject | Reject | PASS | Not run |
| `weight_family_underscore` | Reject | Accept | MISMATCH | Not run |
| `nullable_optional` | Accept | Accept | PASS; changed: null shadow/style option omitted and null dark becomes `{}` | Not run |
| `contrast_zero` | Accept | Accept | PASS locally, but conflicts with the catalog's contrast requirement | Not run |
| `partial_merge` | Raw reject; merged accept | Raw reject | Different loading semantics; not an identical-input comparison | Not run |

The local checks are observations of behavior, not approved expected results.
Existing `node --test tests/theme-contract.test.cjs` also passed **6/6**
Admin tests. No public fixtures, SQL predicate, browser, deployed version,
or database was run. No fixture execution wrote Theme data.

## Color Compatibility Assessment

**Incompatible locally; current Public unverified.** Admin enforces
percent-lightness, numeric bounds, and fractional/percentage alpha limits;
the local catalog normalizer uses a broader regex without those numeric
bounds. The executed decimal-lightness and out-of-range color/alpha cases
show different acceptance. Hex is rejected by both local functions. Both
accept the sampled percent and alpha cases, but samples are not exhaustive.
The historical public review reports similarly permissive public validation,
not proof that the corrected copy still behaves that way.

The catalog's contrast requirement is not enforced by either tested local
function: `contrast_zero` is accepted. A structurally accepted fixture is
therefore not automatically catalog-compliant. Catalog decimal examples and
the accepted percent-serialization decision must not be silently treated as
an authorization to change either system.

## Typography Compatibility Assessment

**Partially compatible for sampled shape; not equivalent.** The local
default and sampled structured style/weight fixture pass both checks, while
an underscore in a loaded-weight family key is accepted by the normalizer
and rejected by Admin. The Admin preview uses style-block values directly.
The historical public review found families used, but not general UI use of
generated style-block variables or loading of `loaded_weights`. Neither the
corrected consumer nor real font loading/rendering was tested; no font
registry enforcement was observed in the local validator.

## Radius and Motion Compatibility Assessment

**Radius: incompatible locally.** Admin rejects `9px` and `banana` for
`radius_base`; the local normalizer accepts them as safe strings. The
sampled lower and upper boundaries pass both. Other hidden radii are not
subject to the base-radius bound. Local catalog CSS derives the radius scale
from base with offsets `-4`, `-2`, `0`, `+4`, `+8`, `+12`, `+16px`; actual
corrected public CSS and browser computation have not been compared.

**Motion/focus: not proven equivalent.** The sampled motion object passes
both local functions, but Admin rejects unknown motion keys while its local
normalizer projects them away. Neither local check establishes that timings
equal catalog-fixed values. The historical public review reported generated
motion variables without identified UI consumers. Focus geometry and the
catalog versus interaction-spec differences are component-level concerns;
no public behavior or focus rendering was tested here.

## Unknown-Key Compatibility Assessment

**Incompatible locally.** Admin rejects unsupported root, typography-style,
motion and dark keys. The local normalizer accepts a complete otherwise-valid
object with those keys and drops the unknown members from its returned
object. An object that supplies a legacy nested `colors` field alongside
complete flat colors shows the same mismatch; a missing required flat
`primary` is rejected by both. Admin merge retains unknown keys until
validation, while normalization is an in-memory projection, not a database
write. The historical public review reports that same kind of projection;
the current corrected public behavior remains untested.

## Default Theme Compatibility Assessment

**Local default: compatible for the sampled object; public equivalence
unknown.** Admin's catalog default passes its validator and local normalizer
unchanged. The Admin loader starts from a fresh catalog default and merges
global/city inputs; Restore Defaults differs for city and global. The DTO-008
report says public fallback uses a fresh public catalog default, but the
corrected public factory and its values were not compared. Root CSS and
SQL seed defaults are separately duplicated according to the historical
review and were not compared here. Identical factory names are not evidence
of identical values or rendered fallback.

## Parity Decision

**INCOMPATIBLE locally; Admin-to-current-Public compatibility remains
unproven.**

1. **Can every intended Admin-produced Theme be consumed by current Public?**
   Not established. Admin accepts only objects that its *local*
   `normalizeLovableTheme` also accepts, which proves that local predicate
   inclusion, not that the corrected public normalizer is identical or that
   normalized values and rendered behavior match. Optional null/missing
   fields already demonstrate local structural normalization.
2. **Can every supported public Theme be produced by the Admin editor?**
   Not established for the current public version. If the historical public
   behavior still matches the local normalizer, decimal-lightness or
   out-of-range inputs it accepts cannot pass the Admin writer; hidden
   fields are also not generally editable. This is a conditional
   counterexample, not a test of the current Public.
3. **Equivalent interpretation?** Not shown: Admin preview renders some
   typography style blocks that the historical public review did not find
   consumed. Matching acceptance alone would not demonstrate rendering or
   fallback equivalence.

## Repair Readiness Impact

**BLOCKED.** The [readiness refresh](THEME_CONTRACT_REPAIR_READINESS_REFRESH.md)
requires shared canonical fixture/constraint evidence against the corrected
public reader. The shared input definitions now exist and local behavior is
measured, but the actual corrected public run, version comparison and
relevant SQL/default constraint checks are missing. The demonstrated local
validation/normalization differences also need an explicit compatibility
disposition; no conclusion that they are fixed or acceptable follows from
this review. Deployment RLS/browser/SSR/role verification and any authorized
data transition remain separate release gates.

Next, obtain the corrected public source and relevant constraint definitions
read-only, record their revisions, run these same fixtures through its
normalizer and resolver, compare output/defaults and rendered semantics, and
review each mismatch against the accepted contract. Do not execute SQL
migrations or write Theme records for this verification.

### Required answers

1. **Same canonical DTO?** The local catalog default is accepted by both
   local checks; current Public acceptance is not independently verified.
2. **Same valid fixtures?** Unknown for current Public; candidate fixtures
   pass both local checks, subject to the catalog caveat above.
3. **Same invalid fixtures?** Not for Admin versus its local normalizer;
   current Public was not run.
4. **Color rules equivalent?** No locally; current Public unverified.
5. **Typography rules equivalent?** No locally for weight-key acceptance;
   public rendering and current validation unverified.
6. **Radius and motion rules equivalent?** Radius is not equivalent
   locally; motion unknown-key handling differs; current Public unverified.
7. **Unknown-key rules equivalent?** No locally; current Public unverified.
8. **Defaults equivalent?** Local Admin default round-trips; current
   Public/default/deployed equivalence unknown.
9. **Any mismatch remains?** Yes: measured local acceptance and projection
   mismatches, plus unverified current cross-consumer parity.
10. **Does this remove the final blocker?** No.
11. **Is Theme Contract Repair READY?** No. **BLOCKED.**

## Required Final Statement

No implementation was performed.

This review verifies Admin/Public Theme contract parity.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, Story behavior, Theme data, or City Context behavior was changed.
