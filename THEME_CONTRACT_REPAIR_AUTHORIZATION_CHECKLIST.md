# THEME CONTRACT REPAIR AUTHORIZATION CHECKLIST

## Decision

**BLOCKED — Theme Contract Repair is not ready for implementation
authorization.**

The accepted contract reconciliation assigns target authority and the public
consumer has now been reviewed at source level. However, the reconciliation
still identifies unresolved catalog/runtime parity and contract details; the
public review finds known loader/fallback and rendering gaps; and the
Theme-specific Protection record says browser and live-role validation have
not been run. These are not merely unchosen architecture preferences: the
checklist's acceptance criteria for one executable DTO and verified public
compatibility are unmet.

The policy inputs in this checklist are recorded as decisions where they
were explicitly supplied or already accepted. They do not authorize any
code, data, migration, API or public behavior change. “Draft themes are
disposable” is recorded as a data-policy decision, not an instruction to
delete or overwrite rows during this review.

## Section 1 — Canonical Contract

| Checklist item | Status | Evidence / decision |
| --- | --- | --- |
| Canonical Theme shape selected | **Partial** | Accepted alignment and reconciliation choose flat root color tokens with structured `typography`, `motion` and other non-color groups. The exact executable DTO and full validator fixture are not finalized. |
| Canonical field names selected | **Partial** | Schema paths are selected as target; however catalog and schema differ on typography names/paths, some token inventory, assets and stored/derived classifications. |
| Color structure finalized | **Partial** | Flat root color fields are selected. Persisted percent-notation OKLCH is the reconciliation decision, but the shared catalog/runtime must be reconciled and tested against that syntax and alpha rules. |
| Typography structure finalized | **Partial** | Structured Schema `typography.families`, weights and style blocks are the target. Catalog style labels and exact mappings/fields remain unresolved. |
| Motion structure finalized | **Partial** | Schema motion object is the target shape; interaction mechanics are platform behavior. Same-event catalog/addendum values remain unresolved. |
| Radius structure finalized | **Partial** | Three stored Schema radius fields and a derived CSS scale are selected. The executable scale, constraints and negative-boundary behavior still require confirmation against the shared catalog. |
| Asset structure finalized | **Partial** | Branding owns city asset paths; global logo association remains separate. Theme URL-field disposition is identified as reserved/legacy, but catalog/runtime parity and any retirement treatment are not implemented or data-approved. |
| One canonical Theme DTO exists | **No — acceptance unmet** | A proposed target contract exists in `THEME_CONTRACT_RECONCILIATION.md`, but the accepted Schema, Markdown catalog, executable catalogs, CSS defaults and SQL validation are not yet one reconciled executable source of truth. |
| Authoritative catalog/schema identified | **Partial** | Theme Schema is authority for target field paths; shared `lovable-theme.ts` is current executable behavior; the Markdown catalog supplies design intent. The code/seed/SQL/defaults have not been made consistent with that authority assignment. |
| Conflicts reconciled | **No** | Public review and reconciliation list unresolved schema/runtime differences, fallback behavior, motion/focus values, style mappings, and asset/runtime behavior. |

### Canonical-contract gate

**Not passed.** The target direction is documented; a single validated DTO,
with exact field members, defaults, requiredness, types, allowed unknowns,
serialization and shared fixtures, is not yet demonstrated.

## Section 2 — Public Consumer

| Checklist item | Status | Evidence / decision |
| --- | --- | --- |
| Public consumer inspected | **Yes, source-level** | `PUBLIC_THEME_CONSUMER_REVIEW.md` inspected city revision `ca1de61`, including loader, normalizer/catalog, CSS generation/provider, styles and consumer paths. This is not a deployed/browser certification. |
| Theme readers inventoried | **Yes, source-level** | City loader, normalizer, provider, CSS generation, root styles and component consumers are documented. |
| Theme writers inventoried | **Yes, for reviewed public application** | No public Theme writer was found. Admin and generic city writers remain coordination dependencies; the review did not prove every deployed/external writer. |
| Theme loaders inventoried | **Yes, source-level** | Public city loader and global fallback query behavior are documented. |
| Fallback behavior documented | **Yes, actual source behavior** | City published Theme is used as a whole; if absent/invalid, global rows are queried without status filter/order; more than one visible row throws; no visible valid row returns null/root CSS. |
| Canonical DTO compatibility verified | **Partial / fail** | A complete flat DTO is supported broadly, but validator limits differ from the catalog contract; deployed catalog parity and invalid/partial behavior are unverified. |
| Theme loading compatibility verified | **No** | Current source does not deterministically select published global status; partial and legacy objects are rejected rather than merged/converted. Deployed behavior and role visibility are unknown. |
| Theme rendering compatibility verified | **No** | CSS generation exists, but style-block variables, loaded fonts, motion tokens, Theme assets and dark activation are not established as operative rendering paths; no browser parity test. |
| Fallback compatibility verified | **No** | Published-global selection does not conform to the accepted storage assumption when both rows are visible; default-object and role/RLS/deployed behavior are unresolved. |
| Repair path known | **Partial** | Relevant public boundaries and known defects are identified. A rollout that preserves public output and handles stored data has not been validated. |

### Public-compatibility gate

**Not passed.** Source inspection is complete enough to expose known behavior,
but actual compatibility is not verified. Published-global selection,
fallback/null/invalid semantics, deployment/RLS, render parity and cache/SSR
behavior remain release gates. The public review recommends no repair or data
transition until these are resolved under separate authorization.

## Section 3 — Theme Protection

| Checklist item | Status | Evidence / decision |
| --- | --- | --- |
| Theme Protection implemented | **Yes, for rich city/global editors** | P3.3B records adapter/editor integration and focused adapter/infrastructure tests. Generic City Themes CRUD remains outside that implementation. |
| Browser validation completed | **No** | P3.3B explicitly says browser automation and reload/tab-close/Back/Forward behavior were not run; Back/Forward are unsupported. |
| Role validation completed | **No** | CEO, PLATFORM_ADMIN and CITY_ADMIN live-role parity was not run; no live-role claim is established. |
| Theme validation artifacts created | **Partial** | P3.3B rollback/validation record and focused unit tests exist; required browser and role validation artifacts are not complete. |
| Protection operational | **No, not accepted** | P3.3B says full acceptance remains blocked by THEME BLOCKER 001 and browser/live-role validation. |
| THEME BLOCKER 001 documented | **Yes** | Ambiguous write settlement after abandonment/re-entry is documented. |
| THEME BLOCKER 001 accepted/tracked separately | **Yes as a separate architectural limitation** | The repair package treats the 409/write-settlement issue as a separate workstream and Protection blocker. It is not a reason to redesign Theme Protection as part of contract repair. |
| Repair does not depend on solving THEME BLOCKER 001 | **Conditionally accepted** | The package treats it as an independent limitation, while requiring preservation and regression validation of Protection. That does not waive browser/role validation or authorize endpoint/receipt changes. |

The supplied
[`STORY PROTECTION VALIDATION MATRIX.md`](docs/STORY%20PROTECTION%20VALIDATION%20MATRIX.md)
validates Story Protection only. It explicitly does not evaluate Theme
Protection, so its accepted Story status does not satisfy this section.

**Protection gate:** architecture need not be redesigned solely to resolve
THEME BLOCKER 001, but Theme Protection is not sufficiently validated for
the checklist's operational acceptance. Browser and live-role evidence
remain missing.

## Section 4 — Draft Data Policy

| Checklist item | Status | Decision |
| --- | --- | --- |
| Draft-theme policy recorded | **Yes** | This checklist states: **draft themes are disposable**. |
| Draft migration required | **No** | Under that policy, existing draft Theme JSON need not be migrated to canonical shape. The global draft status row itself remains part of the existing API/editor structure and is not authorized for deletion. |
| Data operation authorized | **No** | The policy does not authorize deleting, clearing, or overwriting draft JSON now. Any such action requires a separately approved data plan, scope, backup and execution authorization. |

## Section 5 — Published Themes and THEME-PERSIST-001

| Checklist item | Status | Decision / evidence |
| --- | --- | --- |
| Published-theme preservation decision recorded | **Yes, as a required invariant** | Accepted repair planning requires published output preservation, exact snapshots, explicit value decisions, public render verification and reversible transition. |
| Published transition strategy recorded | **Partial** | A governed compatibility-first transition is planned, but the exact published-row conversion sequence and validated public fallback are not complete. Do not treat planning language as data authorization. |
| THEME-PERSIST-001 root cause analysis complete | **No, not for the underlying 409 cause** | The analysis identifies the server boundary: status-filtered UPDATE returns no row(s). It disproves missing physical rows in the workspace-configured snapshot, but the affected actor/environment and UPDATE visibility/query result were not captured; exact cause remains unestablished. |
| THEME-PERSIST-001 scope understood | **Yes** | Global brand UPDATE/result interpretation is distinct from the flat-vs-nested normalization defect and separate system-settings GET issue. The shape mismatch does not explain the reported 409 branch. |
| THEME-PERSIST-001 disposition | **Separate workstream** | Existing repair package explicitly separates 409 diagnosis from Theme contract normalization. Do not claim contract repair resolves the 409. Any work changing the failing API/write boundary must wait for that separate diagnosis and authorization. |

Published values should not be silently discarded or replaced. Conflicting
published fields need explicit per-record decisions before any conversion.
Public preservation is an outcome requirement, but no approved record-level
conflict decisions or conversion execution plan is complete.

## Section 6 — Legacy Structures

| Legacy structure | Classification / selected treatment | Complete? |
| --- | --- | :---: |
| Nested `colors.*` | Deprecated, noncanonical input. Candidate mapping is same-name root color only after verified format conversion. If flat and nested disagree, preserve both and require explicit per-record/path decision; never auto-prefer one. | **Policy yes; record dispositions pending** |
| Legacy typography (`typography.heading`, string `typography.body`, other ad-hoc strings) | Deprecated, not canonical writes. Candidate family mappings require confirmation; a string body does not replace the structured `typography.body` style block. Preserve and review; no silent defaults or overwrite. | **Partial** |
| Legacy Theme asset fields | Theme `crest_asset_url`/`favicon_asset_url` are reserved/legacy and not public branding authority. City identity assets use Branding object paths; platform logo association stays separate. Preserve during transition; no new competing source. | **Policy substantially defined; runtime/data treatment pending** |
| Unknown fields/sections | Not canonical unless catalog explicitly defines them. Preserve/classify or quarantine for review; do not strip silently. | **Policy yes; inventory pending** |

**Legacy gate:** treatment principles are documented, but record-level mapping
and decisions remain outstanding for conflicting/unknown values, especially
published themes. This is a blocker to data transition, not permission to
make automatic choices.

## Section 7 — Data Transition

### Selected model

**Published-only transition** is the recommended model under the explicit
“draft themes are disposable” policy:

1. Do not migrate existing draft Theme JSON; its values are disposable under
   the stated policy. Preserve the global draft row/status infrastructure.
2. Preserve each current published Theme's public intent and lifecycle
   state. Convert a published Theme only after its current source values,
   conflicts, unknown fields and actual consumer dependencies have an
   approved record-level decision.
3. Use a compatibility-first code rollout and verified public reader
   behavior before any published-data write. This is a planned sequence,
   not authorization to implement or migrate.
4. No silent flat/nested winner: divergent fields remain blocked until an
   authorized owner resolves them. Preserve exact pre-transition snapshots.

| Transition requirement | Status |
| --- | --- |
| Transition model selected | **Yes, recommended: published-only** |
| Flat-vs-nested conflict rule | **Yes: no automatic winner; explicit per-record/path decision** |
| Unknown-field rule | **Yes: preserve/quarantine/classify; no silent stripping** |
| Missing-field rule | **Partial** — canonical full DTO requiredness is not executable-final; public currently rejects incomplete objects, and null/published fallback semantics need a verified decision. |
| Actual data inventory and conflict decisions | **No** — prior counts are a historical snapshot; current records and affected deployment are not inventoried. |
| Migration/data-change authorization | **No** |

The transition model is a readiness recommendation based on the user's
explicit draft policy and the accepted preservation constraints. It does not
approve destructive draft cleanup or published writes.

## Section 8 — Repair Scope

### Included in a future separately authorized repair

- Loader alignment and explicit fallback behavior.
- Theme editor/state alignment for canonical read/edit/write paths.
- Preview alignment to verified public semantics.
- Shared catalog/validation alignment at all authorized write boundaries.
- Storage-shape alignment for published Theme values, after conflict
  resolution and a separately authorized transition.
- Cross-consumer tests, Theme Protection regression coverage, and code/data
  rollback planning.

**Status:** scope is documented in the accepted repair package; public/API
and storage changes remain gated by the evidence above.

### Explicitly excluded / invariant

- Governance, authorization, authentication and role semantics.
- Story workflows and City Context behavior.
- Theme Protection architecture redesign; preserve current domains and
  write semantics. Protection validation is still required.
- Solving THEME BLOCKER 001 as part of Theme contract repair.
- System-settings behavior unless separately scoped; its GET failure is a
  separate issue.
- Data conversion or migration without separate authorization.

## Section 9 — Validation Strategy

The repair package defines the intended validation categories, but actual
acceptance evidence is not complete.

| Required validation | Strategy exists | Evidence complete |
| --- | :---: | :---: |
| Theme load | Yes: city/global/default, null/missing/invalid/partial/legacy and status cases | **No** — public review found status/fallback gaps; integration tests not run |
| Theme save | Yes: exact request, canonical validation, reload and outcome semantics | **No** — 409 cause separate; cross-consumer/write tests not run |
| Theme publish | Yes: city clear-on-publish, global two-row semantics, logo/audit and partial outcomes | **No** — live backend/role/browser tests not established |
| Theme defaults / Restore Defaults | Yes: verified canonical defaults and draft-only persistence | **No** — current admin default is legacy; shared catalog parity unresolved |
| Public rendering | Yes: approved fixtures, token/render parity, SSR/fallback/cache checks | **No** — consumer source reviewed, but rendering/deployed behavior not browser-verified |
| Theme Protection compatibility | Yes: adapter, raw inputs, baselines, partial/unknown writes and no automatic retry | **No** — P3.3B lists browser and role validation outstanding; blocker 001 remains |

Required validation commands and tests must be selected for implementation
later. Existing P3.3B focused tests/build results are historical code-level
evidence, not a substitute for missing browser, role, live backend or public
render validation.

## Section 10 — Rollback

| Rollback domain | Strategy recorded | Remaining gap |
| --- | --- | --- |
| Code | Yes: revert compatibility-only code before canonical writes; otherwise gate writes and prove old readers can consume current data. Prefer forward repair if rollback would be unsafe. | Must be tied to the final deployed versions and cross-version test matrix. |
| Data | Yes: exact snapshots, per-record compare-before-restore, no overwrite of later edits, preserve row IDs/status and unrelated fields. | No current inventory, snapshot, decision ledger or approved operator procedure exists. |
| Catalog | **Partial** | Repair package requires catalog/version coordination and compatible releases, but does not define a distinct authoritative catalog pin/rollback protocol or prove admin/city/SQL/CSS/seed copies can be rolled back together. |
| Compatibility | Yes, conceptually | Compatibility-first sequence and staged retirement are planned; actual reader/writer matrix and rollback window are not validated. |

**Rollback gate:** strategy is described, but it is not operationally tested
or ready for execution. Pin catalog/revision artifacts and rehearse
cross-version rollback before any canonical writes or data transition.

## Final Authorization Assessment

**BLOCKED** under the checklist's stated criteria.

This is not “blocked because architecture has no direction.” The accepted
reconciliation sets a proposed target, the draft-disposable policy is
recorded, the 409 is assigned to a separate workstream, and legacy conflict
rules are documented. It is blocked because:

1. There is not yet one reconciled executable DTO across Schema, public/admin
   catalog modules, SQL validation, seed data and CSS/runtime defaults.
2. The public consumer's actual source behavior has known discrepancies:
   global fallback does not deterministically select published, legacy and
   partial values are rejected as whole objects, and rendering/validation
   are only partially aligned. Deployed compatibility is unverified.
3. Theme-specific Protection browser and role validation are outstanding;
   the attached Story Protection matrix is not Theme evidence.
4. Published record decisions, unknown/missing-field policy and an approved
   operational transition/rollback are not complete.
5. Same-event motion and typography mapping conflicts remain.

### Exact next actions before reassessment

1. Obtain contract-owner approval of the reconciliation's target and close
   the exact DTO/validator details; align and version the shared catalog
   copies plus SQL/seed/runtime sources.
2. Under separate authorization, verify deployed public/admin versions,
   RLS/status visibility and public load/render behavior. Define a
   published-only compatibility path that preserves public output and
   resolves the global published fallback defect.
3. Complete Theme-specific browser and live-role validation and create its
   evidence artifacts. Keep THEME BLOCKER 001 tracked separately; do not
   claim it is solved.
4. Inventory current published records and unknown fields. Resolve each
   conflicting value with an approved decision; define missing-field and
   invalid-published behavior.
5. Pin catalog/runtime artifacts and test code, data, catalog and
   compatibility rollback. Obtain separate implementation and data-change
   authorization.
6. Diagnose THEME-PERSIST-001 independently before altering or claiming to
   repair its API/write boundary.

## Required Final Answers

1. **Is the canonical Theme DTO finalized?** No. Its structural target is
   selected, but exact executable DTO and shared-source parity are not.
2. **Is the public consumer verified?** Source-level readers, loaders,
   writers and fallback are documented; deployed and behaviorally compatible
   operation is not verified.
3. **Is Theme Protection sufficiently complete?** No. Implemented for rich
   editors, but browser/live-role validation is missing and P3.3B is not
   accepted complete. THEME BLOCKER 001 is documented separately.
4. **Is draft-theme treatment resolved?** Yes as a policy: draft values are
   disposable and do not require migration. No draft data change is
   authorized; global draft row infrastructure remains.
5. **Is published-theme treatment resolved?** Preservation is required and
   the recommended transition is published-only, but per-record conflict
   decisions, consumer compatibility and execution plan remain incomplete.
6. **Is THEME-PERSIST-001 disposition resolved?** Yes: separate workstream.
   The exact underlying 409 cause remains unproven and must not be conflated
   with Theme shape repair.
7. **Are legacy structures reconciled?** Classification and safe treatment
   principles are recorded; actual mapping/conflict decisions remain for
   legacy typography, mixed published values and unknown fields. Theme asset
   fields are non-authoritative for public branding and must be preserved
   pending transition approval.
8. **Is the transition strategy defined?** Recommended model is
   published-only, compatibility-first, explicit per-record conflict
   resolution and separately authorized data transition. Missing-field and
   invalid-published behavior and current data decisions remain open.
9. **Is rollback defined?** Conceptually yes for code/data/compatibility;
   catalog pin/rollback and operational rehearsal are incomplete.
10. **Is Theme Contract Repair READY?** **No — BLOCKED.**

## Final Statement

No implementation was performed.

This checklist assesses readiness for Theme Contract Repair implementation authorization.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, or City Context behavior was changed.
