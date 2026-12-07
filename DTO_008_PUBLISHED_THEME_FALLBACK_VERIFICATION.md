# DTO-008 — Published Theme Fallback Verification

## Status and scope

**Focused, read-only verification. No implementation, public-loader change,
Theme data change, migration, or authorization is performed or implied.**

This report verifies the documented source findings in the authoritative
[`PUBLIC_THEME_CONSUMER_REVIEW.md`](docs/PUBLIC_THEME_CONSUMER_REVIEW.md)
against DTO-008. That review inspected the checked-in public consumer at
revision `ca1de61` on 2026-12-06. The public source repository is not present
in this workspace, and the repository lookup did not resolve with available
access. No deployed public request, live database row visibility, or browser
render was verified for this review. Accordingly, the source-level behavior
below is reported from that review; deployment behavior remains unverified.

DTO-008 target:

1. A valid published city Theme wins.
2. Otherwise use a valid published global Theme.
3. Otherwise use the canonical global default Theme.
4. A draft Theme is never selected publicly.

## Public Theme Loader Inventory

| Entry point / component | Source and operation | Selection and normalization | Fallback / consequence |
| --- | --- | --- | --- |
| City presentation loader | `src/lib/theme.ts` (`loadCityPresentation`); resolves city identity, then loads city branding and city `published_theme` in parallel. | Reads `city_design_system.published_theme`; no public draft column is selected. A valid value goes through `normalizeTheme`. Query errors or multiple city rows throw. | Valid city Theme is returned as a whole. Absent or invalid city Theme proceeds to global fallback. |
| Global fallback loader | Same `src/lib/theme.ts` path; queries up to two visible `global_brand_settings` rows. | The reviewed query has **no `status='published'` filter and no ordering**. It normalizes the one visible row; multiple visible rows cause an ambiguity error. Exact selected SQL projection was not reproduced in the review report; the relevant payload is `theme_json` and status is not used to select the published row. | No visible/valid row returns `null`; it does not call `createDefaultLovableTheme()`. |
| Metadata path | `app/layout.tsx` `generateMetadata` calls the city presentation loader. | Same resolution function and rules as layout. | Loader errors can fail metadata generation independently. |
| Layout path | `app/layout.tsx` layout calls the city presentation loader and passes the result to `CityProviders`. | Same resolution function and rules as metadata; it is a separate invocation, not a shared request snapshot. | Query/data changes between calls can make metadata and layout observe different results, even though each uses the same algorithm. |
| Theme normalizer / catalog | `src/lib/lovable-theme.ts` `normalizeTheme`. | Validates a complete known-key Theme; rejects nested-only legacy and invalid/incomplete values; projects known keys and strips unknown keys in memory. Missing optional fields have limited defaults, but missing required members reject the whole object. | Invalid city Theme is treated as unavailable and loader continues to global. Invalid global Theme yields `null`; no next canonical Theme-object fallback is invoked. |
| Theme provider | `app/components/city-providers.tsx` `CityProviders`. | Receives `LovableTheme` or `null`; injects generated scoped CSS when Theme is present. | With `null`, no Theme style is injected; root CSS remains in effect. |
| Root CSS fallback | `app/globals.css` plus Tailwind configuration. | Provides independent root CSS defaults; not invoked as a `LovableTheme` object. | Public review did not establish token-for-token or rendered equivalence between root CSS and `createDefaultLovableTheme()`. |

No separate public Theme writer was found in the reviewed application. The
public loader is dynamically invoked by metadata and layout; no Theme-specific
cache/invalidation was found, but deployed CDN/framework/database caching
was not verified.

## Source-Level Fallback Matrix

“Root CSS” below means that no Theme-specific scoped CSS is injected and
base stylesheet values apply. It does not claim exact visual equivalence to
the canonical default Theme object.

| State | Selected source / result | Error behavior | DTO-008 |
| --- | --- | --- | --- |
| A. Valid published city Theme exists | City `published_theme`, normalized and returned as a whole. | No error if query and normalization succeed. | **Pass**, source-level. |
| B. City Theme is null | City value is unavailable; try global query. | No error solely for null. | **Conditional** on valid published global selection; actual selector does not guarantee published. |
| C. City design row is missing | City Theme is unavailable; try global query. | Missing city Theme row is not itself the public loader error described in review. | **Conditional** on global fallback; no canonical default Theme object guaranteed. |
| D. City Theme is invalid | Normalizer rejects it; loader continues to global. | No per-token recovery; invalid Theme falls through as a whole. | **Conditional**; global fallback may select draft, error on multiple rows, or return null. |
| E. City Theme is incomplete | If required fields are missing, the whole Theme is rejected; loader continues to global. | Incomplete does not receive per-token/global merging. | **Conditional**; same global caveat. |
| F. Valid published global Theme exists | If it is the **only visible global row**, that row is normalized and returned; if both global rows are visible, loader errors instead. | Status is not checked. | **Not guaranteed**; published is not explicitly selected. |
| G. Draft and published global rows both exist and are visible | More than one row is visible; loader throws ambiguity error. | No deterministic published selection. Metadata and layout invocations may each fail. | **Fail**. |
| H. Only a draft global row is visible | The one visible row is normalized and may be returned publicly. | No status validation prevents draft use. | **Fail**. |
| I. Global `theme_json` is null | Normalization yields no valid Theme; result is `null`. | No canonical Theme-object fallback. | **Fail** for canonical-default requirement; root CSS applies instead. |
| J. Global Theme is invalid | Normalizer rejects it; loader returns `null`. | No further fallback to the canonical default Theme factory. | **Fail** for canonical-default requirement; root CSS applies instead. |
| K. Global query returns zero rows | No Theme is returned (`null`). | Not reported as a cardinality error. | **Fail** for canonical-default requirement; root CSS applies instead. |
| L. Global query returns multiple rows | Loader throws an ambiguity error instead of selecting by status/order. This covers duplicate published rows as well as a visible draft+published pair. | Metadata/layout loader call can fail. | **Fail**. |
| M. Database query fails | Loader throws; it does not silently substitute root CSS/canonical default on query error. | Metadata and/or layout path can fail. | **Fail** as a resilient fallback path; no authorization or data mutation is implied. |

## Published-Status Verification

### City Theme

The reviewed public query reads the `published_theme` JSON column from the
city design-system record. It does not select `draft_theme` for public use.
Thus, at source level, the city Theme selection is bound to the published
column, rather than a status-filtered row. This is consistent with the city
storage model in the reviewed source.

### Global Theme

The reviewed global fallback query has no explicit `status = 'published'`
predicate and does not order rows. It relies on the number of rows visible
to the public Supabase client:

* One visible row: normalizes it without checking its status; a draft can be
  selected if it is the only visible row.
* Multiple visible rows: raises an ambiguity error.
* Zero visible rows: produces no Theme (`null`).

The checked-in migration/policy is not proof of deployed RLS behavior.
Different grants, RLS policies, cookie-bearing requests, deployment versions,
or database state may expose different rows. The public review explicitly
did not establish deployed role visibility. Therefore, the possibility of
public draft selection is established by source logic **if** only a draft
row is visible; whether that occurs in deployment is unverified.

## Global Row Cardinality Assessment

| Visible global rows | Current source behavior | Deterministic? | DTO-008 consequence |
| --- | --- | :---: | --- |
| Exactly one published row | Normalize it. | Yes for that row, but visibility is not status selection. | Expected value if row is published. |
| Exactly one draft row | Normalize and may return the draft. | Yes for the visible row, but wrong status. | Violation. |
| Draft plus published | Throws on multiple visible rows. | No successful Theme result. | Violation. |
| Duplicate published rows | Throws on multiple visible rows. | No tie-break or published-row selection. | Violation; also exposes data-integrity ambiguity. |
| No rows | Return `null`; root CSS remains. | Deterministic `null`, not canonical default object. | Violation. |

Metadata and layout call the same loader implementation, so they have the
same **source-level precedence rules**. They call it separately, however;
there is no guarantee they observe the same database snapshot. Each call can
fail independently, and rows changing between calls could produce different
results. The review did not verify request-time or deployed cache behavior.

## Canonical Default Assessment

The public catalog contains `createDefaultLovableTheme()`, which builds a
full default Theme object. The reviewed public loader does **not** call that
factory as its final fallback.

When no valid global Theme is normalized, the loader returns `null`; the
provider emits no scoped Theme CSS and root stylesheet values apply. The
public consumer review reports root CSS defaults are separately declared
from the catalog defaults. No token-by-token comparison or browser
rendering evidence establishes that root CSS is behaviorally equivalent to
the canonical default Theme object. Nor is `supabase` seed data the loader's
runtime fallback.

**Result:** DTO-008's “no valid published global Theme → canonical global
default Theme” requirement is not satisfied by the reviewed source.

## Normalizer-Fallback Assessment

| Input | Normalizer behavior from source review | Loader behavior |
| --- | --- | --- |
| Complete canonical Theme | Validates known fields and projects recognized keys. | City result wins; global result is returned if it is the one visible row. |
| Partial canonical Theme | Missing required color/radius/typography/motion members reject the whole object; no per-token inheritance. | Invalid city proceeds to global. Invalid global becomes `null`. |
| Nested legacy Theme | Nested-only color shape is rejected. If an otherwise complete flat Theme also contains nested `colors`, the unknown nested object is stripped from the in-memory normalized result. | City falls through; global becomes `null` if invalid. Stored JSON is not rewritten. |
| Hex/RGB Theme | Rejected by the canonical normalizer; no conversion. | City falls through; global becomes `null`. |
| Unknown keys | Known-key projection strips them in memory. | No persistence change; no unknown-key migration or report is established. |
| Malformed values | Whole object rejected; validator does not do per-token defaults or the catalog's full range/contrast validation. | City tries global; invalid global becomes `null`. |
| Null | Not a valid Theme object. | City null falls through; global null results in `null` and root CSS. |

**Answer to normalizer questions:** invalid city Theme does continue to the
global query. Invalid global Theme does **not** continue to the canonical
default Theme factory; it results in `null` and root CSS fallback.

## Deployment Verification Record

| Evidence item | Result |
| --- | --- |
| Reviewed public source revision | `ca1de61`, per `PUBLIC_THEME_CONSUMER_REVIEW.md`. |
| Public source repository available in this workspace | No. |
| Direct repository lookup | `gh repo view Electrum-Broadcasting/electrumbroadcasting-city` did not resolve the repository with available access; this does not prove that the repository does not exist. |
| Deployed revision / deployment parity | **Unverified.** |
| Anonymous live row visibility by status | **Unverified in this focused review.** Prior source review states no live database verification; checked-in policies are not deployment proof. |
| Cookie-bearing public request result | **Unverified.** |
| Actual deployed global row cardinality | **Unverified.** |
| Actual deployed metadata/layout response | **Unverified.** |
| Browser-rendered canonical-default equivalence | **Unverified.** No browser test or render comparison was run. |
| Data mutation / migration | None. |

Accordingly, all behavior findings above are source-level findings, not
claims about the current deployed application's exact rows or output.

## DTO-008 Compliance Matrix

| Requirement | Status | Rationale |
| --- | --- | --- |
| 1. Published city Theme wins | **PASS — source-level** | Loader reads and returns valid city `published_theme` as a whole. Deployment not independently verified. |
| 2. Draft city Theme is never public | **PASS — source-level** | Public loader selects `published_theme`, not the city draft column. |
| 3. Published global Theme is the only database fallback | **FAIL** | Global query has no published-status filter; it can normalize a sole visible draft row. |
| 4. Draft global Theme is never public | **FAIL** | A sole visible draft row may be normalized and returned. |
| 5. Multiple visible rows cannot create ambiguity | **FAIL** | Multiple visible global rows throw instead of selecting published deterministically. |
| 6. Missing or invalid city Theme falls through correctly | **PASS — source-level, to global query** | Null/missing/invalid/incomplete city Theme proceeds to global. Final result can still fail DTO-008 due to global selection/default behavior. |
| 7. Missing or invalid published global Theme falls through to canonical defaults | **FAIL** | No published-only query or final `createDefaultLovableTheme()` fallback; result can be `null`/root CSS or a draft. |
| 8. Canonical default behavior is deterministic | **FAIL** | The loader's no-Theme result is `null` and independent root CSS, not the canonical default Theme object. |
| 9. Metadata and layout use consistent Theme resolution | **PASS — same source logic; snapshot caveat** | Both call the same loader, but separately; not an atomic shared result, and either call can fail. |
| 10. No fallback path changes authorization or governance | **PASS — source-level scope** | The reviewed loader is read-only; this verification makes no role, policy or governance change. Deployed authorization behavior remains unverified. |

### Overall compliance

**DTO-008 is not satisfied by the reviewed checked-in source.** The primary
source-level failures are global status selection, ambiguity on multiple
visible rows, and absence of a canonical default Theme-object fallback.
Deployment behavior remains unverified.

## Bounded Correction Recommendation

The following is a recommendation only; no code or RLS change is authorized.

### Required for DTO-008

1. **Explicit published city source:** retain selection from
   `city_design_system.published_theme`; do not introduce draft selection.
2. **Explicit global published selection:** query only the global row with
   `status = 'published'`, select its Theme payload, and enforce a clear
   cardinality contract. Do not rely on RLS to choose a status.
3. **Published-row ambiguity:** ensure uniqueness is an enforced invariant
   or reject duplicates with an explicit data-integrity error. Do not pick a
   row by incidental ordering.
4. **Canonical default-object fallback:** if no valid published city or
   global Theme remains, return the canonical object from
   `createDefaultLovableTheme()` (or its verified shared equivalent), not
   `null` with an assumption that root CSS is identical.
5. **Fallback tests:** test valid city, null/missing/invalid/incomplete city,
   valid global published, only draft global, missing/null/invalid global,
   zero rows, duplicates, query errors, and metadata/layout use of the
   resolver. Assert the resulting Theme and error behavior.
6. **No DTO change required:** these selection/fallback corrections can be
   implemented at the loader boundary without changing the canonical Theme
   DTO. Catalog parity and default object must still be verified.

### Required verification, not necessarily code changes

* Verify deployed public revision and grants/RLS-visible rows for anonymous
  and relevant cookie-bearing requests. Do not infer this from migrations.
* Confirm actual status cardinality and uniqueness constraints in the
  deployed database through authorized read-only evidence.
* Compare canonical default object with root CSS/rendering only to understand
  current appearance; DTO-008 requires the object fallback regardless of
  whether current root values appear similar.
* Use one shared resolved Theme result per request path where appropriate
  or demonstrate metadata/layout consistency; this is a robustness
  consideration, not a change to precedence.

### Helpful but unrelated to this bounded DTO-008 correction

* Repair THEME-PERSIST-001's status-filtered UPDATE/409 cause. The fallback
  query is a separate read boundary and does not prove that write failure.
* Change RLS or broaden public row visibility. Explicit status filtering is
  required; policy changes are not assumed and need separate review.
* Convert legacy/partial stored Themes or modify admin editors, Theme
  Protection, branding ownership, governance, authorization or City
  Context. Those are separate repair-plan decisions and authorizations.
* Run or adapt the existing seed migration. It is not a fallback correction
  and the public review warns it replaces stored Themes; it must not be used
  as this task's repair mechanism.

## Theme Repair Readiness Impact

DTO-008 is an **implementation prerequisite for the public fallback
boundary** and a **deployment/data-transition prerequisite** for publishing
or converting Themes under the intended public contract.

The accepted repair package and authorization checklist treat public
consumer compatibility as a gate for canonical write enforcement,
fallback/partial behavior changes, and published-data transition. Therefore:

* **Full Theme Contract Repair is not ready to proceed as an integrated
  implementation or data transition before this fallback correction is
  designed, authorized, and validated.**
* Isolated admin-only, non-persisting investigation or test preparation
  could be separately scoped, but this verification does not authorize it
  and it would not make the overall repair ready.
* The fallback correction itself can be separated as a narrowly scoped
  public-loader change without changing the canonical DTO, but it requires
  its own implementation authorization and deployed validation.
* DTO-008 does not require Theme Protection architecture changes, does not
  resolve THEME BLOCKER 001, and does not repair THEME-PERSIST-001.

### Final readiness decision

**BLOCKED.** The checked-in source violates DTO-008, while deployed row
visibility, status cardinality, public revision and rendering remain
unverified. Reassess after an authorized loader correction and deployed
verification, alongside the independent Theme Protection and persistence
gates.

## Required Final Answers

1. **Does a valid published city Theme always win?** Yes in the reviewed
   source: a valid city `published_theme` is returned as a whole. This is
   source-level evidence, not deployed verification.
2. **Can a city draft Theme ever be selected publicly?** Not by the reviewed
   loader; it selects the `published_theme` column.
3. **Does the public loader explicitly select the published global row?**
   No. The global query has no status predicate or ordering.
4. **Can a global draft row ever be selected publicly?** Yes, if it is the
   only visible global row; source logic normalizes the sole row without
   checking its status. Whether deployed visibility allows this is
   unverified.
5. **What happens when both global rows are visible?** Loader throws an
   ambiguity error rather than selecting the published row.
6. **What happens when no valid published global Theme exists?** The loader
   does not distinguish status; an invalid/null/zero-row result becomes
   `null` and root CSS applies. A visible draft may instead be selected.
7. **Does fallback use the canonical default Theme object or only root
   CSS/null?** It does not call the canonical default factory; it returns
   `null`, leaving root CSS. Their equivalence is not established.
8. **Are metadata and layout resolution consistent?** They call the same
   loader and use the same source logic, but independently; results can
   diverge if data changes between calls, and either can fail.
9. **Does current behavior satisfy DTO-008?** No, in the reviewed source.
10. **If not, what exact correction is required?** Explicit published-status
    global query with deterministic cardinality handling, then canonical
    default-object fallback when neither valid published Theme exists; add
    focused state-matrix tests and deployed visibility verification.
11. **Is deployed behavior verified or source-level only?** Source-level
    only. Deployed revision, row visibility/cardinality and rendering were
    not verified.
12. **Does DTO-008 block Theme Contract Repair implementation or only
    deployment?** It blocks the integrated repair and any public fallback,
    canonical persistence or published-data transition until the correction
    is authorized and validated. It is more than a deployment-only gate;
    any isolated admin-only work would need its own scope and would not clear
    overall readiness.

## Required Final Statement

No implementation was performed.

This review verifies the public Theme fallback boundary against DTO-008.

No Theme behavior, Theme Protection behavior, governance behavior,
authorization behavior, authentication behavior, public UI behavior,
Theme data, or City Context behavior was changed.
