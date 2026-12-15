# Theme Data Disposition Review

## Scope and decision basis

**Review only.** The preferred future disposition is **REPLACE WITH DEFAULTS**,
conditional on explicit approval of the affected published values, a verified
backup, and the release gates below. It is not approval to perform any update,
publish, migration, reset, deletion, or other implementation.

This recommendation applies the owner's current guidance: drafts are
disposable; existing Theme data is not historically sacred; launch readiness
outweighs preserving prototype-era records. It does **not** establish that
every published customization has no business value or that affected city
owners have consented. The [prior persistence diagnosis](THEME_PERSIST_001_SAFE_DIAGNOSIS.md)
recommended a compatibility adapter when preservation was the priority; this
review recommends a different path because the owner has now clarified the
relative value of prototype data. The diagnosis's measured facts and its
unresolved database-write findings remain applicable.

Evidence is the earlier read-only, nontransactional census of the configured
project on 2026-12-07 around 19:54–19:56 UTC, current Admin source, and the
existing reports. No new live database or deployed browser investigation was
performed for this review. Counts are a historical snapshot, not an execution
target without a fresh census. DTO-008 is accepted as corrected; its
[correction validation](docs/DTO_008_CORRECTION_VALIDATION.md) is source/test
evidence, not verification of the deployed Public revision.

### Data ownership assumptions and limits

- The owner can direct the *proposed disposition* of these prototype Theme
  values. This review does not itself grant authority to overwrite them,
  authorize a public presentation change, or identify who can approve that
  change for each city.
- Draft disposability is explicit owner guidance. Published and global values
  may be replaced as a planning assumption, but their operational owners,
  contractual commitments, and current public use have not been verified.
  Treat their value and replacement approval as **unknown**, not disposable
  by inference.
- Theme JSON is distinct from global `logo_asset_id`, city Branding, content,
  asset files, and city identity. Replacing Theme JSON must not be interpreted
  as authorization to change these other domains. Canonical default
  `assets` fields are null; loss of any Theme-resident asset reference or
  legacy field is nevertheless a real effect requiring review.
- The accepted [alignment](THEME_CONTRACT_ALIGNMENT.md) and
  [reconciliation](THEME_CONTRACT_RECONCILIATION.md) require legacy
  conflicts/hidden values to be preserved or explicitly resolved during
  transition. Replacement would intentionally discard them from active Theme
  values. Current guidance informs this recommendation but does not silently
  override those safeguards: specific approval for that loss, exceptions and
  public impact is required before proceeding. The authoritative implemented
  completion DTO is described in the
  [conformance summary](THEME_CONTRACT_REPAIR_CONFORMANCE_SUMMARY.md).

## Theme Data Value Assessment

The [census](THEME_PERSIST_001_SAFE_DIAGNOSIS.md#theme-row-census) found
115 cities, 24 city design-system rows and two global status rows. The 33
non-null Theme values comprise 24 city drafts, seven city published values,
one global draft and one global published value. All 33 failed the current
Admin validator: 27 Mixed and six Legacy. Null city columns are lifecycle
states, not bad Theme values. There were 91 cities without a city Theme row.
The first errors were unsupported `ink`, `colors`, or `card`; legacy
typography and incompatible color notation also occur.

Labels below assess **retention value of the old JSON**, not importance of
the product or of a valid Theme. A replacement can be important even when the
old value is not.

| Data | Operational value | Historical value | Launch value | Development value | Overall |
| --- | --- | --- | --- | --- | --- |
| City drafts (24) | Potential work in progress; unusable as canonical drafts without transition. | Prototype evidence, not assumed sacred. | Current shapes obstruct Admin validation. | Useful as sanitized regression fixtures if separately approved. | **Disposable** by owner guidance; confirm no pending work will be lost. |
| Global draft (1) | Potential work in progress; current shape invalid. | Prototype evidence. | Current shape obstructs the global editor. | Useful for regression and rollback investigation. | **Disposable** by owner guidance; logo association is separate. |
| City published (7) | Potentially active presentation and city identity; actual deployed effect is unverified. | Unknown beyond prototype origin. | Their intent may be useful; current shapes fail Admin validation. | Useful for fallbacks and compatibility tests. | **Unknown** until affected owners and Public use are reviewed. |
| Global published (1) | Affects inherited Admin drafts and may be the Public fallback; actual deployed effect unverified. | Unknown beyond prototype origin. | High importance of a *valid fallback*, not proof that this particular old JSON is critical. | Useful for fallback regression. | **Unknown** for preservation; high operational reach. |
| Null or missing city values | Meaningful absence and fallback state. | Not a stored Theme. | Useful to exercise defaults and lifecycle. | Useful fallback coverage. | **Useful** state; preserve nulls and missing rows. |

No evidence establishes any old JSON value as Critical. Nor does its
invalidity prove that existing public presentation has no value.

## Preserve Strategy Assessment

**Preserve all current rows and JSON unchanged.** To use these legacy values
as editable canonical Themes, a compatibility path would need explicit
legacy-to-canonical mapping and conflict handling; merely retaining rows or
relaxing the validator does not make them conformant. If invalid values are
instead rejected and defaults used, no conversion is required for fallback,
but that is not preservation of their presentation.

- **Advantages:** no immediate destructive data change; existing selections
  remain available for investigation, recovery and potential future use.
- **Disadvantages:** maintains 33 invalid values, unknown fields, mixed
  representations and compatibility obligations. Different flat and nested
  values cannot safely be reconciled by guessing.
- **Operational risk:** operators may see invalid drafts or misleading
  default previews; support and future upgrades must account for both formats.
- **Technical risk:** a compatibility implementation needs owned mappings,
  conflict/unknown-field policy, strict write validation and Public parity;
  it may accidentally drop preferences on a later save.
- **Launch risk:** leaving the data untouched does not by itself clear Admin
  validation blockers. Corrected DTO-008 fallback may show defaults for
  rejected published values, but deployed compatibility remains unverified.

## Convert Strategy Assessment

**Convert each non-null value to a canonical DTO** while attempting to preserve
its intended appearance. This could preserve useful city differentiation, but
the current evidence does not justify its complexity for disposable drafts or
prove that a faithful conversion is possible.

- **Required mapping:** explicit authority for competing nested/flat colors,
  safe OKLCH syntax and color-space conversion, typography strings to approved
  role-specific font IDs, radius mapping, missing motion/assets policy, and
  disposition of derived and unknown fields. Neither a leading-zero edit nor
  stripping `colors` alone resolves the entire contract.
- **Required review:** inspect each affected value and its conflicts, confirm
  owner intent and asset ownership, identify losses and exceptions, and decide
  whether public appearance may change. Do not silently drop hidden fields.
- **Required validation:** exact current Admin DTO validation, publish
  contrast and normalization, source-to-result visual review, current Public
  reader and fallback parity, accessibility, and post-write reread.
- **Advantages:** potentially retains meaningful customizations where mappings
  are unambiguous and approved.
- **Disadvantages/risks:** conversion can be lossy, inconsistent or subjective;
  review cost is high and rollout/rollback must handle both versions and
  concurrent edits. It requires Theme data writes, but does not necessarily
  require a database *schema* migration or an API change. No such work is
  authorized here.

## Replace-With-Defaults Assessment

**Proposed future scope:** replace each of the 33 *currently observed non-null*
Theme JSON values with a fresh canonical default from
[`createDefaultLovableTheme`](src/lib/lovable-theme.ts), subject to an
approved, freshly revalidated target set. This includes both global
`theme_json` values, all 24 city drafts and all seven non-null city published
values. Preserve the 17 null city published columns, existing row identities,
city associations and global statuses; do not create or delete rows, populate
nulls, alter logo associations, or change other columns except explicitly
approved audit metadata. The 91 cities without rows remain without rows.
Counts may have changed since the census; stop on drift instead of silently
expanding scope.

- **Advantages:** removes observed legacy/unknown fields from the selected
  active JSON and yields a uniform, validator-approved baseline without
  designing a legacy compatibility layer or choosing conflicting old values.
  Existing focused tests verify that the Admin default passes both draft and
  publish validation.
- **Disadvantages:** discards active custom colors, typography, legacy fields
  and any Theme-resident asset references, not just invalid syntax. It may
  homogenize city branding; draft work must be recreated.
- **Published impact:** replacing `published_theme` or the published global
  `theme_json` directly changes published data even if its status is
  unchanged and no Publish button is pressed. It may change live appearance
  immediately, on cache refresh, or after deployment; do not describe it as a
  draft-only reset. Explicit publication/data authority and coordinated
  release, visual review and cache verification are necessary.
- **Operational implications:** a full in-scope backup, approved target list,
  per-value before/after comparison, concurrency protection and verified
  recovery procedure are prerequisites. Do not use the normal Publish flow
  as a proxy for this scope: city publish clears the draft and global publish
  writes both statuses and may change the logo association.
- **Rollback:** restoring the exact saved values can restore the old invalid
  state and its preview/save problems; it can also overwrite later work unless
  compare-before-restore and a controlled write pause/reconciliation are used.
  Restoring published values has its own public and authorization impact.

The selected JSON values would pass the current Admin validator *if the exact
tested default is written successfully and reread unchanged*. This does not
prove database write permissions, deployed Public acceptance, or a successful
end-to-end save. The partial historical
[`theme-defaults.json`](docs/theme-defaults.json) is not the replacement DTO.

## Hybrid Strategy Assessment

**Keep selected records and replace others**, for example reset disposable
drafts while keeping selected published Themes, or preserve global published
and replace city values.

- **Advantages:** can protect specifically approved city identity while
  eliminating low-value draft complexity; can stage public exposure.
- **Disadvantages:** each retained invalid value still needs conversion,
  compatibility handling or deliberate fallback; retaining the observed
  invalid global published value also contaminates merged Admin drafts,
  including cities with no city row. Exceptions need named owners and closure
  dates.
- **Complexity/risk:** more cohorts, mappings, tests and rollback paths than
  a uniform replacement. Keeping an invalid record is not equivalent to
  preserving its visual output. This remains a viable alternative if owners
  identify published customizations that must be retained, but no such
  exception is established in the current evidence.

## Persistence Impact Assessment

| Option | Current validation boundary | Data / write impact | THEME-PERSIST-001 outcome |
| --- | --- | --- | --- |
| Preserve | Existing invalid values remain; compatibility logic is required to edit them as canonical candidates, unless falling back instead. | No immediate data writes; later saves still need authorized canonical writes. | May address the shape mismatch with added code; does not by itself resolve the reported 409/500. |
| Convert | Valid converted candidates can pass strict validation, subject to all mappings and checks. | Requires persisted Theme updates; schema or API changes are not established as necessary. | Addresses measured stored-data incompatibility only after successful verified writes. |
| Replace | Exact tested defaults pass current Admin draft/publish validators. | Requires authorized writes to the selected non-null Theme values. | Removes the measured validation failures in successfully replaced values; does not prove or repair database write failures. |
| Hybrid | Replaced values can pass; retained invalid values still require a separately defined handling path. | Limited authorized updates; remaining legacy debt. | Partial until all affected paths are handled. |

The reported `Draft brand settings row not found` 409 and `Failed to update
theme` 500 remain request-specific unresolved failures. SELECT visibility
and passing validation do not prove authenticated UPDATE/UPSERT rights,
constraints, status matching, or successful persistence. Do not retry a write
as part of this review.

## Theme Repair Impact Assessment

| Area | Preserve / convert | Replace / hybrid | Remaining gate |
| --- | --- | --- | --- |
| Theme Contract Repair | Preserve needs compatibility; convert needs reviewed mappings and verified canonical output. | Replacement simplifies stored shape; hybrid retains debt for exceptions. | Current Admin conformance is not evidence of full deployed Admin/Public parity. |
| Theme Protection | Compatibility or conversion must preserve actual saved baselines, dirty/uncertain state and explicit confirmations. | Replacement may invalidate open editors' baselines; coordinate a write pause and reload/reconciliation. | No bypass or change of Protection is authorized. Revalidate existing behavior after any later transition. |
| DTO-008 | Accepted correction is published city → published global → canonical default; drafts excluded. | Replacement of published values may change which valid value wins, without changing the fallback algorithm. | Correction report is source-level; validate the actual deployed reader and visibility. Do not modify DTO-008 in this review. |
| Theme validation | Strict current validator rejects the measured values; conversion requires each candidate to pass. | Exact default is tested to pass; hybrid leaves retained invalid values. | Confirm all affected reread values pass both relevant validators, plus normal ingestion/contrast behavior. |
| Public compatibility | Old values may be rejected or handled differently by different readers; conversion needs visual parity. | Uniform Admin defaults are not proof that the deployed Public consumer understands the same DTO. | Pin revisions and verify DTO/normalizer, SSR and browser rendering, published-only fallback and no-draft behavior. |

In the Admin, an initially empty published Theme can preview defaults even
when the local draft inherits an invalid global value; a successful initial
preview alone is not proof of readiness. Public fallback is a separate path.
Disposition can remove a known data blocker but does not on its own establish
overall Theme Contract Repair or launch readiness.

## Rollback Comparison

| Option | Complexity | Data recovery | Operational recovery |
| --- | --- | --- | --- |
| Preserve | Low initially; higher if compatibility code and later saves are added. | Original data remains until a later write; back up before any such write. | Roll back compatibility code separately; reconcile subsequent saves. |
| Convert | High. | Verified pre-conversion snapshots for every affected field and row, plus post-conversion versions. | Pause writes, compare current state, restore only approved unchanged targets, reconcile later edits and validate public output. |
| Replace | High despite simpler forward mapping. | Exact verified originals, including nulls, identities, status and any separate associations needed to verify unchanged state. | Coordinate published recovery and cache effects; restore only after authorization and conflict checks. Old invalidity will recur. |
| Hybrid | High to very high. | Per-cohort snapshots and exception inventory. | Different recovery and compatibility paths; reconcile edits and verify each cohort. |

Backups must be access-controlled, retained under an approved policy and
restore-tested in a non-production environment. No backup or restore was
performed here. A snapshot is not a substitute for an approved restore plan.

## Theme Data Disposition Decision

**Recommendation: REPLACE WITH DEFAULTS**, with the exact non-null scope and
gates above. Current owner guidance makes draft retention unnecessary, and
uniform canonical defaults avoid speculative mapping and permanent legacy
compatibility code. This best supports a simple launch baseline once authorized
and verified. Published and global values have unknown business/public value,
so any owner-identified exception must be reviewed before approval; an
exception may change the eventual decision to Hybrid.

For **lowest immediate data-loss risk**, Preserve wins because it makes no
data changes. For **lowest transition complexity and ongoing contract risk
under the stated launch priority**, replacement is preferable; it is not the
lowest public-change or rollback risk. Conversion is worthwhile only where
review identifies customization worth its mapping, validation and operational
cost. Replacement is a proposed data disposition, not a demonstrated
resolution of the independent persistence errors.

## Disposition Authorization Requirements

Before any execution, obtain separate, explicit authorization for:

1. **Target and loss:** confirm the exact environment and freshly enumerated
   row IDs/columns, null preservation, affected city/global owners, deletion
   of legacy content *within JSON*, exceptions, and replacement with the
   exact current canonical defaults. This is data replacement/update, not
   row deletion; neither row deletion nor row creation is requested.
2. **Published effects:** approve modification of city and global published
   JSON and the resulting public presentation impact, independently of
   draft reset approval. Status need not change for the effect to be public.
3. **Data transition mechanism:** approve the specific execution method,
   authorization context, audit approach, batching and rollback; separately
   authorize any script, code change, data migration, backfill, or schema
   migration if actually needed. None is presumed necessary or approved.
4. **Recovery and concurrency:** approve secure backup, restore rehearsal,
   retention, cutover/write freeze, conflict detection and conditional
   recovery, including separate authorization for a production restore.
5. **Release readiness:** verify the actual Public revision and canonical DTO
   parity, affected branding/assets, published fallback, accessibility,
   deployed policy/constraints, and the independent 409/500 causes. Obtain
   any additional change or deployment approvals required by those findings.
   Do not infer them from this review.

No cleanup, row deletion, insert, reset, data update, migration, publish or
contract/protection/governance change is authorized by this document.

## Required Final Answers

1. **Meaningful launch value?** A valid global and city presentation matters;
   the launch value of the existing published JSON itself is unknown. Drafts
   are disposable under owner guidance.
2. **Justify preservation?** Not as a blanket requirement; retain recovery
   snapshots and review published exceptions before an authorized replacement.
3. **Conversion benefits?** It may retain valuable city-specific intent, but
   mapping conflicts and cost exceed demonstrated benefit for prototype data.
4. **Replacement remove validation failures?** Yes for each successfully
   replaced value using the tested exact Admin default; not a guarantee of
   successful database writes or Public compatibility.
5. **Lowest risk?** Preserve for immediate data loss/public change;
   replacement for simplest canonical transition under the stated priorities,
   provided published-impact and recovery gates pass.
6. **Best for launch readiness?** Replacement with defaults, conditional on
   explicit approvals, successful data transition and remaining release gates.
7. **Recommended disposition?** REPLACE WITH DEFAULTS for the approved
   non-null scope; preserve nulls, rows, status and separate assets.
8. **Future authorization?** Separate approval for targeted data replacement,
   published effects, execution mechanism, backup/recovery and release; any
   further migration, implementation or cleanup needs its own approval.
9. **Effect on Theme Contract Repair readiness?** It can remove the measured
   invalid-data blocker, but does not certify Public parity, Protection,
   deployed behavior or unresolved persistence failures.
10. **Next step?** Obtain owner approval of the exact replacement scope and
    published impact, including any exceptions and the listed safety gates,
    before proposing or executing a data transition.

No implementation was performed.

This review evaluates Theme data disposition options and recommends a future path without modifying data.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, Story behavior, Theme data, or City Context behavior was changed.
