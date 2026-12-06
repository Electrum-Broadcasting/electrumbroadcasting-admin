# THEME-PERSIST-001 Root Cause Analysis

## Executive finding and evidence limits

**The exact underlying cause of the reported 409 persistence failures is not
yet established.** The server code issues those messages when its
status-filtered global-brand UPDATE returns no draft row, or fails to return
both draft and published rows. This is a **server/database visibility or
write-target boundary**, not a JSON-shape check. A zero-row result does not
prove that a row is physically absent: an UPDATE policy can filter it, and
the failing application may be connected to a different project.

On 2026-12-06, read-only queries against the Supabase project configured in
this workspace, using its service role, found exactly **one draft and one
published `global_brand_settings` row**, and **one `global_settings` row**.
Both brand rows were also visible through the anonymous SELECT used in the
probe. These are current observations, not proof of what the affected
browser, deployment, user session, or database saw at the time of failure.
No authenticated browser session, failing request/response capture, server
database error, authenticated UPDATE policy result, or deployment environment
identity was available for this analysis. No mutation was attempted.

There is a **separately confirmed normalization/contract defect**: the
documented public schema uses flat color keys, but the editor merges in
legacy nested `colors`, prioritizes those nested keys and suppresses matching
flat controls. Both observed global rows contain both forms, and all five
overlapping colors have different values. Editing such a control writes the
nested field while leaving the flat field unchanged. This explains a concrete
path to apparently saved but ineffective canonical color changes; it does
**not** explain the specified missing-row 409s.

**Classification:** multiple independent issues: confirmed UI/data-shape
contract mismatch; confirmed misleading server interpretation of zero-row
UPDATE as missing data; underlying cause of the reported zero-row result
unresolved; system-settings 500 independently unresolved. A normalization
regression is established for shape compatibility, not as the proven cause of
the 409s. A missing migration or missing physical records is not established.

## Theme Failure Map

The actual operation results below are limited to the reported error text and
the read-only database observations above. HTTP status and JSON examples are
the current source contract, not captured browser traffic.

| Surface and action | Request and server persistence boundary | Expected response / resulting contract | Actual evidence and failure boundary |
| --- | --- | --- | --- |
| City load | Server-rendered [`page.tsx`](app/admin/CEO/themes/%5BcityId%5D/page.tsx) queries `cities` by ID, `city_design_system` by `city_id` with `maybeSingle()`, and published `global_brand_settings` by status. No Theme GET API is called. | City must exist; city design row and published global row may be absent without query error. Form receives nullable `draft_theme`, `published_theme`, `theme_json`; merged fallback supplies defaults. Query errors render an error rather than a clean editor. | No city-specific failure response or city ID was supplied. Workspace database had 24 city design rows; counts alone cannot determine the affected city's state. |
| City Save Draft | `PATCH /api/admin/themes/<cityId>` with `{"draft_theme": <theme object>}`. Server validates and upserts `city_design_system` on `city_id`. | `{"success":true}`; draft updated, published field not sent or intentionally cleared. | Actual failing request not captured. Server can return 400, 403 or 500. Schema may be accepted while nested edits fail to update canonical flat keys. |
| City Publish | Same PATCH with `{"draft_theme":null,"published_theme":<theme object>}`. CEO or PLATFORM_ADMIN required. | `{"success":true}`; published object written and draft cleared in the same upsert. | No city publish result captured. Stored object can retain the mismatched shapes described below. |
| City Restore Defaults | Same PATCH with `{"draft_theme":<merged published global theme and shipped defaults>}`. | Immediate draft write, not publication; `{"success":true}`. | No city restore result captured. A merged legacy `colors` object can coexist with and shadow flat defaults. |
| Global load | `GET /api/admin/settings/brand`; server separately selects `id,status,theme_json,logo_asset_id,updated_at` for each status using `maybeSingle()`. | `{"draft":<row or null>,"published":<row or null>}`. The editor requires **both non-null**; it does not create missing rows. | Current service and anonymous SELECT probes each saw both in the workspace-configured project. The editor emits a different client-side message if the actual GET returns a null row. Actual browser GET body is unavailable. |
| Global Save Draft | `PATCH /api/admin/settings/brand` with `{"action":"save_draft","theme_json":<theme object>}`; UPDATE where `status='draft'`, returning `id`. | `{"success":true}` after update and audit. If no row is returned and no database error, code returns HTTP 409 `{"error":"Draft brand settings row not found"}`. | User reported this text. It means no draft row was **returned by that UPDATE**, not necessarily absent from the table. The current workspace project has a matching physical row. |
| Global Publish | Same PATCH with `{"action":"publish","theme_json":<theme object>,"logo_asset_id":<string or null>}`; UPDATE where status is draft or published, returning `id,status`. | `{"success":true}` after both statuses are returned and audit succeeds. Otherwise, without a DB error, HTTP 409 `{"error":"Draft and published brand settings rows are required"}`. | User reported this text. One row can already have been updated before the 409. Do not retry blindly; reconcile both rows and audit. The current workspace project has both physical rows. |
| Global Restore Defaults | Uses the same `save_draft` action with merged published global theme and shipped defaults. | Same response and row requirements as global Save Draft; it does not publish. | Its 409 has the same server boundary as Save Draft. No independent restore request capture was provided. |

Sources: [`ThemeState.ts`](components/admin/themes/ThemeState.ts),
[`brand/route.ts`](app/api/admin/settings/brand/route.ts),
[`themes/[cityId]/route.ts`](app/api/admin/themes/%5BcityId%5D/route.ts),
and [`BrandSettingsSection.tsx`](app/admin/platform/settings/sections/BrandSettingsSection.tsx).
Theme Protection requires a ready adapter before dispatch, verifies
`success: true`, treats the global publish 409 as potentially partial, and
blocks conflicting operations after ambiguous outcomes. It does not generate
the server's two missing-row error strings.

## Settings Failure Analysis

[`SettingsLayout.tsx`](app/admin/platform/settings/SettingsLayout.tsx) initially
selects System Preferences.
[`SystemSettingsSection.tsx`](app/admin/platform/settings/sections/SystemSettingsSection.tsx)
performs `GET /api/admin/settings/system` and displays the returned error.
[`system/route.ts`](app/api/admin/settings/system/route.ts) checks for CEO or
PLATFORM_ADMIN, then uses the cookie-aware Supabase client to query
`global_settings.select("*").single()`. Success is the single raw settings
row, including `id`, `default_timezone`, `default_language`,
`maintenance_mode`, `support_email`, `legal_footer_json`, and
`public_launch_mode`. A query error or exception returns HTTP 500
`{"error":"Failed to fetch system settings"}`; an explicit role denial is 403.
The actual underlying error and actual browser payload were not captured.

The service-role read of the workspace project returned one row with those
fields of the expected broad types. An anonymous read of the exact query
returned PostgreSQL `42501` (permission denied); that is an **anonymous probe,
not the failing authenticated request**. Authenticated grants, RLS visibility,
session forwarding, deployment configuration, and server logs must be
examined before attributing the reported error. A `.single()` cardinality
error, permissions, or another database/client exception can produce the same
message.

This is a **separate settings query and table**, not a prerequisite for the
global brand section to fetch or persist Theme. It can coexist with a shared
database access/configuration problem, but a common cause is not proven. The
user could navigate from System Preferences to Brand & Theme Defaults; this
observation is recorded in
[`P3_3B_THEME_PROTECTION_ROLLBACK.md`](P3_3B_THEME_PROTECTION_ROLLBACK.md).

## Draft Row Analysis

The expected row is one `global_brand_settings` record with literal
`status='draft'`, a stable `id` and `theme_json`; a nullable logo ID is
allowed. [`brand/route.ts`](app/api/admin/settings/brand/route.ts) GET reads it
with `maybeSingle()`. Save Draft and Save Logo instead **UPDATE**, filter by
that exact status and select the returned `id`. The explicit 409 is reached
only when Supabase reports no query error and returns no row; a query error
instead maps to a different 500 message. Payload validation happens first.

The workspace project currently has exactly one such physical row, visible to
both service-role and anonymous SELECT. Therefore **currently missing,
renamed, or never created in this project is disproved for this snapshot**;
historical deletion/recreation, the failed deployment's project, and the
affected actor's UPDATE visibility remain unknown. The SELECT probes cannot
prove UPDATE rights or visibility. Status filtering or RLS UPDATE filtering
are possible; neither has been demonstrated for the affected request. The
theme JSON's contents cannot cause this particular zero-return branch after
the validation step.

The editor's load check and this server error are distinct: a current editor
cannot dispatch Save Draft unless both rows loaded and Protection is ready.
Thus, if the reported 409 followed that editor's successful GET in the same
session, a difference between SELECT and UPDATE visibility, an intervening
change, a different backend, or another caller/version must be investigated.
The supplied evidence does not establish which.

## Published Settings Analysis

Global Publish requires **two distinct returned status values**, `draft` and
`published`, in one UPDATE result. The request supplies one theme object and
optionally a logo ID; the server writes the same supplied values to both rows,
then searches the returned array for each status. The 409 means at least one
status was not returned, not necessarily that either physical row was deleted.
The editor's earlier GET separately insists both rows are non-null.

The read-only workspace snapshot has one of each status; both are SELECT-visible
to the anonymous probe. The failing UPDATE result and affected role are not
available. Duplicate statuses would make GET `maybeSingle()` fail, rather than
explain this particular successful no-error UPDATE result; none were present
in the service-role snapshot. Because the UPDATE occurs **before** the row
check, one affected row may have changed even when the response is 409.
Audit follows the row check and separately can fail after a successful update.

## Normalization Impact Assessment

[`docs/THEME_SCHEMA.md`](docs/THEME_SCHEMA.md) specifies flat snake_case
colors, OKLCH strings, `radius_base` and structured Lovable typography; it
states that `radius` is not a stored key. The shipped
[`default.json`](themes/default.json) instead has nested `colors` and
`typography.heading/body` strings. [`loadMergedTheme`](lib/themes/loadTheme.ts)
deep-merges those defaults with the stored object and does not normalize or
remove legacy fields.

The read-only snapshot found:

* Both global `theme_json` objects contain flat colors and a nested `colors`
  object. For `primary`, `secondary`, `accent`, `background`, and `foreground`,
  both forms exist and their respective values differ in **both** rows.
  Both also contain `radius` and `radius_base`, and typography keys `body`
  and `heading`. This establishes a stored-shape mismatch with the documented
  contract, without exposing values.
* Of 24 city design rows, 22 draft themes and seven published themes are
  objects; all these objects have nested `colors` and no root `primary`.
  Two drafts and 17 published themes are null. These are aggregate snapshot
  counts, not a diagnosis of a particular city.
* [`ThemeEditor.tsx`](components/admin/themes/ThemeEditor.tsx) builds color
  controls from nested `colors` first and suppresses same-name flat keys.
  [`ThemeState.ts`](components/admin/themes/ThemeState.ts) writes the selected
  path into the submitted JSON without synchronizing the other form.
  [`ThemePreview.tsx`](components/admin/themes/ThemePreview.tsx) likewise
  prefers nested colors. Even a flat-only input acquires nested defaults during
  the merge. The UI can therefore display and persist legacy nested values
  while the documented public consumer expects the unchanged flat values.
* [`validateTheme.ts`](lib/themes/validateTheme.ts) checks generic JSON safety
  and size, not the documented canonical color/typography schema. It does
  not establish that the public consumer accepts the submitted theme. The
  public consumer is outside this workspace and was not tested.

History supports a contract transition but not a specific causal claim about
the observed 409s. At checkpoint `82a7048`, the city editor sanitized to
nested colors and string typography, and the old global brand API read one
row and wrote individual fields such as `primary_color` and
`typography_json`. Its city endpoint updated an existing row and did not
verify an affected row; it also set omitted theme fields to null. The
`eafdd63` checkpoint replaced the global single-row/column API with separate
status rows and `theme_json` actions, added current row checks and generic
merge behavior, and expanded the editor. It is a broad checkpoint, not proof
that a particular external normalization or migration caused the incident.
The current settings/brand and city Theme APIs and loader are unchanged between
pre-protection `2de4caf` and `efb5b2c`; P3.3B added protection and a
city-query error check, not these server 409s.

Thus previously working behavior is consistent with the older nested city
model and different global API, but prior real database state, RLS, public
consumer version and successful end-to-end outcomes were not captured. We
cannot establish the exact historical reason for the reported change, nor
infer that the old success response always meant a row was updated.

## Contract Compatibility Review

| Boundary | Contract and compatibility |
| --- | --- |
| City Theme API | PATCH accepts `draft_theme` and/or `published_theme`, each object or null, validates generic safety, and returns `success:true`. Role and city checks precede upsert. It does not enforce the documented flat Lovable DTO or return the stored row. |
| Global Brand API | GET returns `{draft,published}` row wrappers; PATCH uses `save_draft`, `publish`, or `save_logo` actions and returns `success:true` after audit. The current rich client sends these shapes correctly. No evidence of a current request-envelope mismatch causing the 409s. |
| System Settings API | GET returns a raw singleton row, not the global-brand wrapper; PATCH requires the ID, strings, boolean, JSON object footer, and valid launch mode. Its UI stringifies/parses the footer for editing. No observed payload proves a system DTO mismatch. |
| Legacy city Brand APIs | The separate `brand/palette`, `brand/logo`, `brand/typography`, and `brand/motion` routes operate on `city_brand_settings`, not the rich Theme editor's `city_design_system` or global brand action API. They are not the source of the cited global errors. See [`palette/route.ts`](app/api/admin/settings/brand/palette/route.ts). |
| Other settings API | [`/api/platform/settings`](app/api/platform/settings/route.ts) uses `platform_settings` and a different response; it is not the System Preferences endpoint. |
| Theme data | Documented public flat schema and admin nested defaults/editor/preview are incompatible in the specific overlapping-key case described above. Generic API validation accepts both; persistence success does not prove semantic compatibility. |

## Persistence Assumption Review

| Record / invariant | Implementation expectation and evidence |
| --- | --- |
| Global draft and published | Exactly one visible row for each status at editor load; both must be UPDATE-returned at publish. Status values are documented in [`SUPABASE_RLS_GUIDE.md`](docs/SUPABASE_RLS_GUIDE.md); generated [`database.types.ts`](lib/database.types.ts) represents status as a string and cannot prove uniqueness or provisioning. The code checks but does not insert. No relevant seed or table-creation migration was found in the repository's 30 checked-in migrations. Live unique constraints and provisioning outside the repository were not verified. |
| City design system | Zero or one row per city for this rich editor, holding both `draft_theme` and `published_theme`; PATCH upserts on `city_id`, which requires a matching database conflict constraint. Generated types show a one-to-one relationship; live constraint and affected city were not inspected. A missing row is deliberately allowed on load. |
| Global settings | Exactly one row visible to the requesting role because `.single()` has no filter. The service-role snapshot has one; uniqueness/enforcement and authenticated visibility were not verified. |
| Theme format | Schema documentation calls for flat Lovable JSON, but the current defaults, editor and observed records also use nested legacy JSON. The API does not enforce canonical structure. |

Documentation is internally inconsistent: [`DATA_MODEL.md`](docs/DATA_MODEL.md)
section 11 and city workflow docs describe separate status rows for city
design systems, while current rich code and generated types use a single
row with two JSON columns and no status field. The global RLS guide describes
draft as not anonymous-readable, but the exact anonymous SELECT probe
returned the draft in this configured project. This is a documentation/live
access discrepancy, not evidence that the affected authenticated UPDATE was
filtered. Live policies and grants were not read.

## Root Cause Assessment

1. **Primary root cause:** for the reported global 409s, the proven failure
   point is the server's assumption that the status-filtered UPDATE will
   return both required records. The physical or policy/configuration cause
   of the missing returned row is **undetermined**. Separately, a confirmed
   editor/loader versus canonical data contract mismatch makes canonical
   color changes ineffective even when a write succeeds.
2. **Code / data / migration / contract / normalization:** code has a
   misleading missing-row diagnosis and a concrete nested-vs-flat shadowing
   defect; observed data has divergent duplicate representations; the
   canonical DTO contract is misaligned. Normalization compatibility is
   implicated in that shape defect. Missing physical data and missing
   migration are not established as causes of the reported 409s.
3. **Why Theme currently fails:** the reported global writes did not return
   the statuses the server demanded; the underlying reason needs request-role
   evidence. Separately, the editor changes nested keys rather than matching
   flat canonical keys where both exist. City operation failure is not
   established by the supplied error strings.
4. **Why it previously worked:** the earlier city editor and defaults used
   the nested model; the earlier global interface used a different singleton
   column model. This explains a plausible compatibility change, not the
   incident's verified historical cause.
5. **Violated assumptions:** at the failing UPDATE boundary, the code's
   required returned-row set was incomplete; physical absence is not proven.
   The documented canonical shape assumption is demonstrably violated by
   current global data/editor behavior. System query failure indicates that
   its singleton read did not complete successfully, but why is unknown.
6. **Safest repair strategy:** first establish the affected environment,
   actual authenticated SELECT/UPDATE policies and exact no-error response,
   then separately align canonical Theme editing and persistence with an
   explicitly approved data conversion strategy. Preserve existing roles,
   publication semantics and protection outcomes.
7. **Migration:** not demonstrated as necessary. Do not seed already
   existing rows. A controlled data migration/backfill or schema/policy
   migration may be necessary only after the actual deployed state,
   authoritative values, constraints and access rules are established.
8. **Theme Protection:** no evidence it causes the server 409s. Any later
   change to write response, atomicity or DTOs must preserve/revalidate its
   confirmation, partial-publish and unconfirmed-write handling. Its existing
   ambiguous-write settlement blocker remains separate.
9. **City Context:** no evidence connects it to these failures. A repair
   should preserve city ID scoping and not alter City Context; city-specific
   shape changes require validation under the existing city authorization.

**False leads eliminated or bounded:** the current workspace project is not
missing either global row or its singleton system row; the exact 409s are not
caused by theme validation or JSON field-name validation; `platform_settings`
is not the failing system query; P3.3B did not introduce the relevant server
error branches. These facts do not exclude a different deployed database,
past missing rows, RLS, grants, or a concurrent change.

## Repair Recommendation

**No repair is authorized or performed here.** Recommended next steps:

1. **Read-only incident correlation:** identify whether the failing
   deployment points to the workspace-configured project; obtain sanitized
   network captures for brand GET, Save Draft and Publish, operation time,
   deployment version and actor role. Obtain the system GET's server-side
   database error. Inspect live grants/RLS and compare authorized SELECT and
   UPDATE eligibility for that actor without issuing a write. Reconcile both
   global rows and audit after any prior publish 409 before retrying.
2. **Access/contract correction, conditional:** if rows exist but are filtered,
   address the actual grant/policy or server access mismatch while retaining
   authorization and audit semantics. If the correct environment truly lacks
   records, determine why and provision only through an approved,
   idempotent and concurrency-safe bootstrap or data migration. If the
   environment differs, correct configuration instead. Do not weaken RLS
   or switch to service role merely to make the error disappear.
3. **Canonical Theme alignment, separately authorized:** decide which
   existing flat or nested values are authoritative with the public consumer,
   align defaults, loader, editor, preview and server validation consistently,
   and plan reversible handling of existing divergent records. Do not silently
   choose or overwrite values. Validate City and Global load/save/publish/
   restore against the public consumer and Theme Protection, including 409,
   500, role and partial-write paths.

| Potential scope | Expected files / systems | Risk |
| --- | --- | --- |
| Evidence and server access fix | [`brand/route.ts`](app/api/admin/settings/brand/route.ts), [`system/route.ts`](app/api/admin/settings/system/route.ts), live grants/policies or environment, depending on evidence | Medium to high: privileges, auditing and partial writes. No change justified until the actor's access is known. |
| Theme contract alignment | [`ThemeEditor.tsx`](components/admin/themes/ThemeEditor.tsx), [`ThemeState.ts`](components/admin/themes/ThemeState.ts), [`ThemePreview.tsx`](components/admin/themes/ThemePreview.tsx), [`loadTheme.ts`](lib/themes/loadTheme.ts), [`default.json`](themes/default.json), [`validateTheme.ts`](lib/themes/validateTheme.ts), relevant APIs/tests and public consumer as needed | High: conflicting existing values and potential public rendering changes. Requires approved authoritative mapping and protection regression testing. |
| Data/schema migration or seed | Only if verified necessary; affected global/city theme records, constraints or policies | High if converting or seeding without reconciliation; migration necessity is currently unknown. |

## Required Final Statement

No implementation was performed.

This analysis identifies the root cause of THEME-PERSIST-001 and recommends a repair path only.

No Theme behavior, protection behavior, governance behavior, authorization behavior, authentication behavior, or City Context behavior was changed.
