# THEME-PERSIST-001 Safe Persistence Diagnosis

## Scope and evidence

Diagnosis only; no implementation, data mutation, migration, publish, or repair
was performed. The configured Supabase project was examined with paginated
service-role SELECTs and anonymous SELECTs on 2026-12-07 at approximately
19:54–19:56 UTC. The requests were separate, not a transactional snapshot; the
results are a point-in-time census of that configured project, not proof of the
database, deployed revision, session, or request behind the reported failures.
No authenticated write was attempted. The current checked-in Admin code and
its actual `validateTheme` were used for the audit.

The controlling implemented stored DTO is in
[`lovable-theme.ts`](src/lib/lovable-theme.ts) and
[`validateTheme.ts`](lib/themes/validateTheme.ts), consistent with the
[implementation conformance summary](THEME_CONTRACT_REPAIR_CONFORMANCE_SUMMARY.md).
[`theme-defaults.json`](docs/theme-defaults.json) explicitly identifies itself
as a **partial historical catalog artifact**, not the complete runtime DTO:
its `ink` example is not an allowed stored root key under the current
validator. [`THEME_SCHEMA.md`](docs/THEME_SCHEMA.md) describes an older,
different shape and is not evidence that the current validator accepts it.
Earlier investigation documents are historical, not current live measurements.

## Theme Row Census

| Measure | Observed |
| --- | ---: |
| Cities | 115 |
| City design-system rows | 24 |
| Distinct non-null city IDs represented | 24 |
| Rows with null city ID / IDs not found among cities | 0 / 0 |
| City rows with non-null draft / null draft | 24 / 0 |
| City rows with non-null published / null published | 7 / 17 |
| Cities without a design-system row | 91 |
| Cities with a row and both Theme columns null | 0 |
| Cities with at least one non-null Theme column | 24 |
| Cities with no non-null city Theme, including no row | 91 |
| Global brand rows | 2 |
| Global draft / published rows | 1 / 1 |
| Global null / non-null `theme_json` | 0 / 2 |

City draft and published counts are **columns in the same row**, not city
status rows. There are 31 non-null city Theme values and two global Theme
values: **33 values across 26 database rows**. A city with a draft and a
published Theme contributes two values. Anonymous SELECT returned all 24 city
rows and both global statuses in this configured project. This is SELECT
visibility only; it does not establish an authenticated user's UPDATE or
INSERT visibility. It also differs from the published-only global visibility
described in [`SUPABASE_RLS_GUIDE.md`](docs/SUPABASE_RLS_GUIDE.md); deployed
policies and grants were not independently inspected.

## Contract Conformance Census

`validateTheme` returns only the **first** failure, in root-key insertion order.
Applying it directly to each non-null stored JSON value gave:

| Source | Values | Pass | Fail |
| --- | ---: | ---: | ---: |
| City draft | 24 | 0 | 24 |
| City published | 7 | 0 | 7 |
| Global draft | 1 | 0 | 1 |
| Global published | 1 | 0 | 1 |
| **Total** | **33** | **0** | **33** |

All 24 city rows and both global rows contain at least one failing value. Null
columns are absence, not failed Theme values. `validateThemeForPublish` also
rejects all 33 at the same structural gate; this is not evidence that their
contrast ratios were independently evaluated.

First errors: unsupported root `ink` in 24 values (23 city drafts and global
published); `colors` in six city published values; `card` in three values
(one city draft, one city published, and global draft). All 33 contain
unsupported root `colors`. The `ink` finding does not mean every legacy key
is valid if `ink` alone is removed.

To expose failures masked by the first root-key error, each original group
was independently substituted into a fresh canonical default and passed to
the **same current validator**. For colors each required root color was
tested separately to exclude unrelated contrast errors. These overlapping
counts are group diagnostics, not the validator's sequential first-error
distribution:

| Category | Values failing | Measured reason / limitation |
| --- | ---: | --- |
| DTO root format | 33/33 | All have unsupported root keys, including `colors`. The first error distribution is above. |
| Six decimal OKLCH colors | 33/33 | 27 have strings rejected for notation for **each** of the six root colors; six lack all six root fields. Representative global values use leading-dot channels such as `oklch(.13 .02 240)`; the validator requires a digit before the decimal point. No per-record color conversion or contrast claim is implied. |
| Typography | 33/33 | Every stored group has legacy `body` and `heading`; isolated validation first reports unsupported `typography.body`, rather than the three role-specific registry IDs. |
| Radius | 6/33 | Six lack `radius_base`; the other 27 pass the stored base-radius check. Derived radius keys such as `radius` and `radius_round` are unsupported root fields, not separately stored canonical hierarchy members. |
| Motion | 33/33 | `motion` is absent, so raw DTO validation requires an object. |
| Assets | 33/33 | `assets` is absent, so raw DTO validation requires an object. HTTPS and ownership of actual assets cannot be inferred from this finding. |

The merge changes which failures apply to the editor: for all 24 city rows,
the merged draft's motion, assets, and base radius pass these isolated group
checks because defaults fill absent fields; typography still fails in all
24. Root legacy keys and invalid color strings survive the merge. The
validator also has hard contrast and publish-threshold gates, but no
independent contrast count was derived from structurally invalid originals.

## Preview Failure Analysis

1. **Load.** The [CEO city editor](app/admin/CEO/themes/%5BcityId%5D/page.tsx)
   and [city Theme editor](app/admin/%28protected%29/city-themes/%5Bid%5D/edit/page.tsx)
   read the city draft/published columns and the published global Theme.
   [`ThemeState.ts`](components/admin/themes/ThemeState.ts) initializes the
   local draft by deep-merging canonical defaults, then global published,
   then city draft, or city published if the draft is null.
   [`loadTheme.ts`](lib/themes/loadTheme.ts) retains unknown keys; it does
   not translate legacy values.
2. **Validation.** The editor validates the merged draft and disables save and
   publish if it fails. Preview independently merges its selected input with
   defaults and calls `validateTheme`; an error displays the unavailable
   message in [`ThemePreview.tsx`](components/admin/themes/ThemePreview.tsx).
3. **Normalization / rendering.** Preview calls `resolveTheme` only *after*
   validation succeeds. Save has an additional ingestion normalization and
   validation; it cannot rescue an unsupported legacy shape through the UI
   gate. Neither merge nor normalization updates stored data on load.

**Important distinction:** on initial load `isEditing` is false and
`savedPublishedTheme` is `cloneTheme(publishedTheme)`. A null published value
becomes `{}`, which is non-null and therefore selected by preview instead of
the local draft. `loadMergedTheme({})` produces valid canonical defaults.
Thus, in this snapshot, all 91 cities with no row and the 17 existing city
rows with null published Theme initially select a default-only preview; the
seven city rows with non-null published Themes select invalid values and
fail preview. When editing switches preview to the local draft, all 24
existing city rows produce an invalid preview in the measured merge.

The default-only city behavior does **not** establish that the draft is
valid: with the observed global published value, even a no-row city's local
draft fails on `ink`; after a change causes `isEditing`, its draft preview
fails too. The global editor's initial published preview and merged draft
also fail in the measured data. Browser, session-specific row visibility,
and deployed-source equivalence were not verified, so the exact observed
individual incident cannot be attributed beyond these conditional paths.
This analysis is of Admin preview, not public DTO-008 behavior.

## Draft Row Analysis

[`PATCH /api/admin/settings/brand`](app/api/admin/settings/brand/route.ts)
uses `action: save_draft`, validates `theme_json`, normalizes and validates
it again, then updates `global_brand_settings` where `status = 'draft'`,
selects `id`, and applies `maybeSingle()`. The same no-row message is also
used by `save_logo`, which does not validate Theme JSON. If the UPDATE
returns no data **and no database error**, the API returns HTTP 409,
`Draft brand settings row not found`; a database error instead returns HTTP
500. Multiple returned rows can produce an error rather than this 409.

The actual expected physical draft row exists in this snapshot
(`c91b758f-b57b-4f50-830f-252bb2ea1fe7`, status `draft`); one published row
also exists. Both were SELECT-visible to service-role and anonymous clients.
The [global editor](app/admin/platform/settings/sections/BrandSettingsSection.tsx)
requires both rows from GET before enabling its editor. GET uses separate
status-filtered `maybeSingle()` queries. The API's database client is
[cookie-aware and uses the caller's session](lib/supabase/server.ts), not
the service-role census client.

The 409 therefore proves only that the particular UPDATE returned no draft
row without an error, *if that response came from this source revision*.
Missing or changed status, differing project/deployment, UPDATE/RLS or
RETURNING visibility, concurrent changes, and session-dependent behavior
remain possible. SELECT visibility cannot distinguish them. The real
request, response, session identity/role, server logs, and live policy
definitions were not available. Do not retry a write to diagnose this.

## Theme Save Failure Analysis

| Boundary | Current code behavior | What is established |
| --- | --- | --- |
| Client/editor | Invalid merged draft disables Save and Publish; Protection readiness and dirty state add independent gates. `saveDraft` normalizes, validates and then sends. | The measured local draft for every city row fails; a no-row city also fails with the measured global fallback. |
| API validation | City and global APIs validate supplied Theme JSON before database mutation; shape errors generally return 400, contrast/lightness errors 422. Publish has an additional threshold. | Submitting the observed raw Theme values would be rejected before the write. This is **not** the generic city 500 message. |
| Authorization | City endpoint checks CEO, platform or assigned city role; published writes require CEO/platform. Global endpoint requires CEO/platform. | A role mismatch normally returns 403; actual incident role is unknown. |
| City persistence | City PATCH upserts `city_design_system` with `onConflict: city_id`, `updated_at`, `updated_by`, and supplied Theme fields. | A returned Supabase error logs details and returns HTTP 500 `Failed to update theme`. Conflict constraint, grants, RLS, triggers and live DB errors were not verified. |
| City exception | The city PATCH catch also returns HTTP 500 `Failed to update theme`. | The same message can arise from an exception before or around the database call, including request parsing or context resolution. It does not prove a database failure. |
| Global persistence | Draft update is status-filtered; publish expects both statuses; audit follows update. | A 409 can be a zero-returned-row condition. Publish may have already updated one row before a 409; audit failure can occur after an update. No write outcomes were tested. |

The expected request envelope used by the current clients matches their
respective API actions; no specific failing payload or response was captured.
The raw-data/validator incompatibility is proven; the cause of the reported
500 and the specific reason for the reported 409 are **unresolved**, not
proven to be validation, database constraints, row mismatch or authorization.
The validator blocks invalid Theme writes, but permits valid DTOs to proceed
to the database; it does not govern `save_logo`.

## Theme Record Classification

Classes are mutually exclusive **per non-null Theme JSON value**, not per
database row. `Canonical`: passes the actual validator. `Mixed`: fails and
has both an object-valued legacy `colors` and at least one of the six flat
stored color keys. `Legacy`: fails, has object-valued `colors`, and has none
of those six root keys. `Invalid`: fails without that legacy marker.
`Unknown`: non-object JSON. These are structural labels, not claims about
provenance or which competing value is authoritative. Both Mixed and Legacy
are contract-invalid; this classification does not imply other failures are
absent.

| Value source | Canonical | Legacy | Mixed | Invalid | Unknown |
| --- | ---: | ---: | ---: | ---: | ---: |
| City drafts | 0 | 0 | 24 | 0 | 0 |
| City published | 0 | 6 | 1 | 0 | 0 |
| Global draft | 0 | 0 | 1 | 0 | 0 |
| Global published | 0 | 0 | 1 | 0 | 0 |
| **Total** | **0** | **6** | **27** | **0** | **0** |

Every city row has a Mixed draft. Published classifications, identified by
city and city/row UUID (the IDs match in this snapshot):

| City | City / row ID | Published |
| --- | --- | --- |
| Dakar | `1faeb46b-fd45-46c4-914a-bdb7e543ff7d` | Legacy |
| Abidjan | `34bd97c1-084c-4bde-ac29-4da17a793ce9` | Legacy |
| Hong Kong | `518dc2ea-71c9-4aaa-8a4b-ff4e076b9491` | Legacy |
| Accra | `6925f96b-411a-41b7-8e11-066a8febb064` | Legacy |
| San Francisco | `72f9f3fb-8520-4a70-896e-5a92b69f61ec` | Legacy |
| TestCity2 | `ed95b3b2-6d66-490b-a12d-305aaf620747` | Legacy |
| Oakland | `f803d3f2-f6b8-4f32-bf5a-606eccdac5dd` | Mixed |

The remaining 17 city rows have null published columns: Seoul, Kampala,
Islamabad, Jericho, Jakarta, Kinshasa, Singapore, Manila, Lagos, Jerusalem,
Nairobi, Addis Ababa, Mumbai, New Delhi, Shanghai, Test, and Johannesburg.
Global draft `c91b758f-b57b-4f50-830f-252bb2ea1fe7` and published
`c1ca8dfa-1542-401a-a52d-5134c33c9414` are both Mixed. Thus every existing
row/value is characterized above; null is not a classification of a Theme.

## Repair Strategy Comparison

No option below is authorized or implemented. No option should silently
choose between conflicting flat and nested values or discard noncanonical
preferences without an explicit decision.

| Option | Scope and data impact | Risk | Rollback complexity |
| --- | --- | --- | --- |
| A. In-memory compatibility adapter | Read/editor boundary translates explicitly mapped legacy inputs into a canonical candidate; retain original data; strict writes still receive validated DTOs. Later explicit user saves would modify data. | Ambiguous color precedence, font mappings, unmapped legacy preferences, contrast and public-consumer parity; a permissive validator alone would break the canonical contract. Must surface conflicts and fail closed. Does not explain or fix independent 409/500. | Low for code deployment; any later saves require separate data recovery. |
| B. Theme record rewrite | Back up and transform selected draft/published data into canonical DTOs, after mapping and explicit authorization. | Permanent loss or semantic change, mixed-source conflicts, published/public impact, operational constraints and role failures. Requires rehearsal, backup and per-record verification. | High: restore original rows, reconcile subsequent edits and any publication. |
| C. Replace with defaults | Explicitly replace some or all Themes with defaults. | Destroys customization and published identity; ignores independent write errors. No basis to choose this for all cities. | High without verified backups; later edits must be reconciled. |
| D. Targeted request/policy diagnosis | Obtain the actual failing request ID, HTTP status, server error, authorized session and read-only live policy/constraint metadata. No Theme data impact. | May reveal a separate RLS, constraint, provisioning or environment issue; cannot establish write success without a separately authorized controlled test. | Minimal; evidence collection only. Any subsequent fix needs its own approval. |

Safest candidate for preserving existing data is **A**, provided explicit
mapping and conflict decisions precede any conversion and strict canonical
write validation remains intact. It needs no immediate data modification for
read/preview compatibility; actually persisting a repaired Theme necessarily
changes data, regardless of whether conversion is interactive or a batch.
Fixing a separate database/policy defect might not require Theme data changes,
but its cause is not yet known. Rewrites or default replacement are not
justified by this census.

## Recommended Next Action

**One next implementation step, subject to separate authorization:** implement
a fail-closed, in-memory legacy-to-canonical compatibility adapter at the
Admin read/editor boundary. Preserve original stored values, report
unmapped/conflicting fields for explicit resolution, validate the resulting
candidate with the existing strict validator, and never write merely by
loading or previewing. Agree mappings and consumer compatibility before
implementation; do not silently make precedence choices. This targets the
proven contract boundary while preserving data and the write contract.
It is not a claim that the separate 409 or 500 will be fixed; those still
need request-specific, read-only evidence before any persistence repair.

## Required Answers

1. **Why do default-only cities render?** The initial preview selects `{}` for
   a null published Theme, which merges into valid canonical defaults. The
   local draft can still be invalid because it inherits the global Theme.
2. **Why do existing Themes fail?** All measured stored values contain
   unsupported legacy structure; many also have incompatible color and
   typography formats and missing groups. Which preview fails depends on the
   selected draft/published value.
3. **How many fail?** 33/33 non-null values, across all 26 rows; 24 city
   rows and two global rows each contain at least one failing value.
4. **Classification?** Six Legacy, 27 Mixed, zero Canonical, zero separately
   classified Invalid, zero Unknown. Both Legacy and Mixed fail validation.
5. **Is the validator blocking writes?** Yes, for invalid Theme payloads;
   UI and API enforce it before persistence. It is not the documented source
   of the generic city 500 or the global zero-row 409.
6. **Is the database blocking writes?** Unknown. No authenticated write,
   failing database error, or live write-policy inspection was performed.
7. **Data, validation, or persistence?** A proven stored-data/current
   contract incompatibility at the merge-to-validation boundary. The
   separately reported persistence failures remain undiagnosed at the
   request/database boundary.
8. **Safest repair strategy?** A fail-closed in-memory compatibility adapter,
   with explicit mapping decisions and strict canonical write validation.
9. **Does repair require data modification?** Read/preview compatibility
   need not modify data. Persistent correction of stored rows does.
10. **Next action?** The single separately authorized adapter step above.

## Verification

Read-only census used the checked-in validator loaded via TypeScript
transpilation, with no row rewriting. Focused local tests:
`node --test tests/theme-contract.test.cjs tests/theme-writer-alignment.test.cjs tests/theme-protection.test.cjs`:
22 passed, 0 failed. These tests use local fixtures/mocks and do not verify
deployed behavior or live write authorization.

No implementation was performed.

This report diagnoses THEME-PERSIST-001 without modifying data and identifies the safest repair path.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, Story behavior, Theme data, or City Context behavior was changed.
