# Theme Contract Repair — Final Authorization Review

## Decision

**BLOCKED — do not grant full Theme Contract Repair implementation
authorization yet.**

The accepted contract decisions and completed assessments materially reduce
the earlier uncertainty. However, the current Admin still has an independent
generic Theme writer that bypasses canonical validation and Theme Protection.
In addition, the available evidence does not establish full public
consumer/catalog parity. Theme Protection is accepted for the implemented
City and Global editors with documented limitations; its older P3.3B record
needs reconciliation with the newer browser-validation summary.

This is a go/no-go review only. No code, data, API, migration, permission,
governance, Theme Protection, public UI, Story, or City Context changes were
made as part of this review. The worktree already contained uncommitted Theme
editor/catalog changes from prior work; this review leaves them untouched.

## Evidence and limits

Reviewed the accepted alignment, reconciliation, repair package/readiness
review and authorization checklist; DTO-004A and DTO-008 records; the public
consumer review and DTO-008 correction validation; Theme Protection records;
the THEME-WRITER-002 assessment; and the current Admin catalog/editor/validator
source.

The executable catalog is present at
[`src/lib/lovable-theme.ts`](src/lib/lovable-theme.ts), but it is untracked in
this checkout. The public city application source and deployed revision are
not present here. The DTO-008 correction validation reports passing
source-level tests, but does not provide live deployment, RLS/role, or browser
render verification. The Theme Protection browser validation summary is now
present at
[`docs/THEME PROTECTION BROWSER VALIDATION.md`](docs/THEME%20PROTECTION%20BROWSER%20VALIDATION.md);
it records acceptance for the implemented City and Global Theme editor
surfaces. The older P3.3B rollback record has not been reconciled with this
newer acceptance record.

## 1. Theme DTO Readiness Assessment

| Area | Status | Finding |
| --- | --- | --- |
| Colors | **Resolved at specification level; parity incomplete** | Accepted reconciliation selects flat root color fields and percentage-lightness OKLCH serialization. The supplied executable catalog has the complete color inventory and defaults. Earlier DTO-001 material used decimal-lightness notation; the accepted reconciliation supersedes it, but the public catalog normalizer still accepts a broader OKLCH syntax than the Admin validator. Shared acceptance fixtures/parity are still required. |
| Typography | **Resolved at DTO level** | `LovableTypography` defines families, loaded weights, and the named structured style blocks. Legacy `font_*`, `typography.heading`, and string-valued `typography.body` are not canonical. Public use of all style-block fields and loaded weights remains incomplete per the public review. |
| Motion | **Partially resolved** | The canonical `motion` key set and Theme ownership are defined. The reconciliation treats specified motion values as hidden/fixed; catalog and interaction documents still differ on some event details, and public rendering does not establish that these values drive behavior. |
| Radius | **Resolved at shape level** | `radius_base`, `radius_round`, and `radius_search_input` are stored; generated radii derive from `radius_base`. Exact cross-consumer validation and render parity are not demonstrated. |
| Assets | **Partially resolved** | Branding owns city identity assets and the global logo association remains separate. Theme crest/favicon URL fields are reserved/legacy and not public branding authority. Current public rendering does not consume those Theme fields. |
| Editable vs hidden | **Resolved in reconciliation; implementation coverage partial** | The accepted matrix distinguishes editable fields from hidden-but-preserved fields. The rich editor exposes colors, typography, and `radius_base`; it preserves other catalog fields. The generic CRUD path still permits arbitrary raw edits. |
| Stored vs derived | **Resolved at reviewed-source level** | DTO-004A concludes semantic colors are stored and CSS aliases/radii/type/motion variables are derived. This conclusion is scoped to reviewed source, not a deployed-version verification. |
| Unknown keys | **Resolved as target policy** | DTO-009 says reject unknown keys. Existing legacy/unknown stored values and the generic writer remain operational concerns; no data conversion or cleanup is authorized by this review. |
| Fallback | **Resolved as target and reported passing source-level validation** | DTO-008 is city published → published global → canonical default; drafts must never be public. Its correction validation reports passing unit tests, but deployment and browser behavior remain unverified. |

**Overall:** DTO decisions are sufficiently specified to guide a controlled
repair, but not every public/runtime compatibility condition has been
verified.

## 2. Catalog Readiness Assessment

**The executable catalog is the field-inventory/default authority; full
cross-runtime catalog readiness is not established.**

The supplied module defines color groups/defaults, radius defaults, optional
shadows, `LovableTypography`, motion keys, the Theme shape, and a canonical
default factory. The accepted reconciliation governs precedence where
specification sources conflict; it selects percent-lightness storage and
structured typography rather than earlier conflicting catalog prose.

Remaining gaps:

1. The module's `normalizeLovableTheme` uses a permissive OKLCH pattern and
   safe-CSS checks; it does not itself enforce the numeric color bounds or
   base-radius limits now enforced by the Admin validator.
2. Public code is unavailable for a fresh comparison of its catalog,
   normalizer, defaults, and acceptance fixtures against this Admin copy.
3. Runtime parity is unproven for typography styles, motion, dark overrides,
   and asset fields; the public review reports several of these outputs are
   not consumed by public UI.
4. The catalog module is currently untracked in this checkout, so its
   committed/deployed parity and maintenance path are not established.

The reconciliation resolves the color-notation conflict for the target
contract; the broad-vs-strict executable validator behavior still needs
shared fixtures and cross-consumer confirmation.

## 3. Public Consumer Readiness Assessment

**DTO-008 fallback: source-level pass per its validation report. Full Theme
consumer compatibility: not established.**

`DTO_008_CORRECTION_VALIDATION.md` reports that the public loader selects a
valid city `published_theme`, then a published global row, then a fresh
canonical default, rejects duplicate rows explicitly, and is shared by
metadata/layout. It reports 26 focused tests passing. The validation does not
cover live database/RLS visibility, deployed revision, or browser rendering.

The earlier
[`PUBLIC_THEME_CONSUMER_REVIEW.md`](docs/PUBLIC_THEME_CONSUMER_REVIEW.md)
identifies remaining broader compatibility limitations: legacy and partial
Theme records are rejected rather than converted/inherited; style and motion
variables are not fully consumed; Theme assets are not public identity
sources; dark-mode activation is unverified; and deployed catalog/default
parity is unknown. DTO-008 correctness does not by itself resolve those
contract/runtime differences.

## 4. Theme Protection Readiness Assessment

**Accepted for the implemented City and Global Theme editor surfaces, with
documented limitations.**

The supplied
[`THEME PROTECTION BROWSER VALIDATION.md`](docs/THEME%20PROTECTION%20BROWSER%20VALIDATION.md)
records browser validation of City and Global Theme editors for CEO and
PLATFORM_ADMIN, including dirty-state navigation warnings, Stay/Leave,
shell/settings navigation, logout, reload/tab-close warnings, and no
automatic save or publish. It classifies CITY_ADMIN validation as N/A because
no CITY_ADMIN Theme editing surface exists. It accepts Protection for the
implemented surfaces.

Known limitations remain: browser Back/Forward is unsupported or
inconsistent; raw JSON, ambiguous outcomes, and re-entry after an unconfirmed
outcome were not manually testable on the reviewed surfaces; and THEME
BLOCKER 001 remains open for settlement after abandonment/re-entry. The
older [`P3_3B_THEME_PROTECTION_ROLLBACK.md`](P3_3B_THEME_PROTECTION_ROLLBACK.md)
still says browser/live-role validation has not been run, so that record
should be reconciled with the newer acceptance summary.

The browser matrix also records failures in Theme load/save/publish/restore
or association workflows. The supplied summary says these are tracked under
Theme persistence and contract-repair workstreams when Protection correctly
preserved dirty state, warned on navigation, and avoided automatic retries
or false settlement.

**Classification:** Theme Protection is not an independent blocker to
contract repair if the repair preserves the accepted Protection behavior.
THEME BLOCKER 001 remains a separate limitation and is not included in this
authorization. The newer browser-validation summary records acceptance and
supersedes the older P3.3B statement that browser validation was outstanding;
the P3.3B record should be updated for documentary consistency, but this
stale record is not a new implementation gate.

## 5. Theme Writer Impact Assessment

**THEME-WRITER-002 is blocking.**

[`THEME_WRITER_002_ASSESSMENT.md`](THEME_WRITER_002_ASSESSMENT.md) finds
that `/admin/city-themes` uses generic raw-JSON CRUD and generic server
actions. That path can create, edit, delete, reassign, and independently write
`draft_theme` and `published_theme`; it does not use the canonical validator
or Theme Protection. Its actual users, deployed RLS behavior, role parity,
and unique operational uses are unknown.

The rich editor does not provide equivalent raw-row, reassignment, deletion,
or all-field capabilities. Removing or redirecting the generic path without
review could change access/workflow. The assessment recommends preserving
temporarily but requires a compatibility/disposition plan. The user
previously directed that it remain unchanged and be reported as a blocker.

**Disposition:** keep unchanged in this review; do not claim one canonical
Theme writer or full repair readiness until the path has an authorized
disposition that preserves existing intended access and workflow.

## 6. THEME-PERSIST-001 Impact Assessment

**Separate workstream; not a prerequisite to this contract repair, provided
the repair does not alter the failing persistence boundary.**

The root-cause analysis does not prove the authenticated 409 cause. DTO
alignment does not establish or repair the row-update result, and this
authorization explicitly keeps THEME-PERSIST-001 separate. Any future change
to the implicated API/update semantics must be gated by that workstream.

## 7. Data Transition Readiness Assessment

The accepted disposition that drafts are disposable and Theme data is not
historically sacred reduces the requirement to preserve draft history. It
does not itself authorize replacing published Theme values, changing rows,
or running a migration.

No database schema migration is shown to be inherently required by the DTO:
the existing JSON columns can hold the canonical shape. A data transition
may still be required for existing legacy, invalid, or conflicting objects.
Before any authorized write, specify whether those objects will be explicitly
discarded/replaced or converted, assess the public appearance impact, and
define a backup/rollback boundary. No Theme data was changed in this review.

## 8. Repair Boundary Confirmation

### In scope for a future, separately authorized repair

- Rich Theme editor/state, preview, validation, defaults, and admin loading.
- Canonical catalog/runtime parity and focused contract tests.
- Preserve existing Theme Protection behavior and verify compatibility.
- Preserve published-only DTO-008 fallback assumptions.

### Out of scope

- THEME-PERSIST-001 write-409 repair.
- DTO-008 public-loader implementation changes.
- Database schema migration or Theme data changes absent separate approval.
- Governance, publication authority, authorization, authentication,
  permissions, City Context, Story, or Theme Protection redesign.
- Changing the generic CRUD access model without explicit disposition and
  authorization.

## 9. Final Authorization Decision

**BLOCKED.**

### Prerequisites satisfied or substantially resolved

- DTO target and authority precedence are recorded in accepted alignment and
  reconciliation.
- DTO-004A and DTO-008 assessments are complete; DTO-008 correction reports
  passing source-level tests.
- An executable catalog is available in the Admin workspace.
- Theme Writer 002 has been assessed, and its bypass capabilities and
  unresolved access/usage impact are documented.
- THEME-PERSIST-001 is explicitly separate from this repair.
- Draft disposability and non-sacred Theme data policy reduce data-retention
  constraints, without granting mutation authority.

### Exact remaining blockers

1. **Generic writer disposition:** it bypasses canonical validation and
   Protection. Its access, usage, capability needs, and safe final disposition
   are unresolved; it was explicitly retained as a blocker.
2. **Public/runtime parity:** DTO-008 passes only at reported source/test
   level; the city checkout/deployed revision and full rendering/validation
   parity are unavailable here. Public review records remaining typography,
   motion, dark, asset, partial/legacy, and deployment limitations.
3. **Shared validator/catalog parity:** Admin and catalog normalizers do not
   enforce identical strictness. Shared valid/invalid fixtures and public
   compatibility checks are needed before asserting the runtime matches the
   canonical DTO.
4. **Data transition procedure:** existing noncanonical records require an
   explicit authorized treatment. No migration is inherently indicated, but
   no change to stored/published rows is authorized by this review.

## 10. Next-Step Recommendation

**Resolve the specific remaining blockers before authorizing the full repair:**
complete the THEME-WRITER-002 disposition without changing intended access
implicitly, and verify shared catalog/validator plus public compatibility
against fixtures. Keep THEME-PERSIST-001 separate. Update the older P3.3B
record as a documentation follow-up, not a Protection redesign.

## Required Final Answers

1. **Are all DTO decisions resolved?** The target DTO is resolved at
   specification level; cross-runtime enforcement and public rendering parity
   are not.
2. **Is the Theme catalog authoritative?** The supplied executable catalog
   defines inventory/defaults; the accepted reconciliation governs conflicts.
   Deployed/public parity is unverified.
3. **Is the public consumer compatible?** DTO-008 reports a source-level
   pass; full Theme compatibility and deployed behavior are not established.
4. **Is Theme Protection sufficiently complete?** Accepted for the
   implemented City and Global Theme editors, with documented browser-history
   and ambiguous-settlement limitations. THEME BLOCKER 001 remains separate;
   the older P3.3B record is stale and should be updated, but it does not
   block contract repair.
5. **Does THEME-WRITER-002 block repair?** Yes, until its bypass path has an
   authorized disposition and single-writer compatibility is established.
6. **Does THEME-PERSIST-001 block repair?** No, as long as its write boundary
   is not changed; it remains a separate workstream.
7. **Is any critical source material still missing?** The Theme-specific
   Protection browser-validation summary is present. The current/deployed
   public consumer source/revision is not available here for fresh parity
   verification.
8. **Are any contract conflicts still unresolved?** The accepted
   reconciliation resolves the target color/typography authority conflicts;
   validator/runtime parity and actual public consumption remain unresolved.
9. **Is Theme Contract Repair READY?** No — **BLOCKED**.
10. **If not, what exactly remains?** Writer disposition, public/runtime
    parity, shared validator fixtures, and an authorized data transition plan
    for existing noncanonical values.
11. **Recommended next step?** Resolve those blockers before granting
    implementation authorization; keep THEME-PERSIST-001 separate.

## Required Final Statement

No implementation was performed.

This review determines whether Theme Contract Repair is ready for implementation authorization.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, Story behavior, or City Context behavior was changed.
