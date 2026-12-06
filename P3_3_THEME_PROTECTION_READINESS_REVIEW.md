# P3.3 Theme Protection Readiness Review

## Decision

**Conditionally ready for a separately authorized implementation.** The
existing protection state model can represent Theme's draft, publication,
raw-input and uncertain-write states, but the current Theme editor is not
connected to it. Readiness is conditional on resolving the integration and
validation gates below. It is not proof that all required navigation paths
can be delivered without shared infrastructure changes.

This is a source review, not a browser, role, database or failure-injection
test. The Protection Acceptance Program is accepted as stated in the
authorization; that acceptance does not itself establish Theme coverage.
The [P3.2A contract](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md), its
Exceptions 001 and 002, the
[P3.2B plan](P3_2B_PROTECTION_IMPLEMENTATION_PLAN.md), and the
[City Context decision](docs/CITY_CONTEXT_DECISION_BRIEF.md) remain
authoritative.

## Theme Architecture Inventory

| Surface | Current ownership and behavior |
| --- | --- |
| City Theme editor | [`/admin/CEO/themes`](app/admin/CEO/themes/page.tsx) lists cities; [`/admin/CEO/themes/[cityId]`](app/admin/CEO/themes/%5BcityId%5D/page.tsx) reads the city, `city_design_system` row and published global defaults, then renders [`ThemeForm`](components/admin/themes/ThemeForm.tsx) / [`ThemeEditor`](components/admin/themes/ThemeEditor.tsx). The [CEO layout](app/admin/CEO/layout.tsx) calls `requirePlatformAdmin`, which permits CEO and PLATFORM_ADMIN, not CITY_ADMIN. |
| Global Theme editor | [`/admin/platform/settings`](app/admin/platform/settings/page.tsx), Brand & Theme Defaults section, uses the **same** `ThemeEditor` with a different [persistence implementation](app/admin/platform/settings/sections/BrandSettingsSection.tsx). The [platform layout](app/admin/platform/layout.tsx) permits CEO and PLATFORM_ADMIN. |
| Generic City Themes administration | [`/admin/city-themes`](app/admin/%28protected%29/city-themes/page.tsx), [new](app/admin/%28protected%29/city-themes/new/page.tsx) and [edit](app/admin/%28protected%29/city-themes/%5Bid%5D/edit/page.tsx) use generic table / [`RecordForm`](components/admin/RecordForm.tsx) and [server actions](lib/admin/actions.ts), not `ThemeEditor` or `ThemeState`. Their draft and published JSON fields need a separate scope decision and protection assessment; this review does not certify them through a `ThemeEditor` adapter. |
| Local state | [`useThemeState`](components/admin/themes/ThemeState.ts) owns the merged local draft, saved draft, saved published theme and a shared `loading` flag. It compares normalized, key-sorted JSON against merged saved draft or published fallback. Props are reapplied in an effect, which can replace local work if inputs change. [`loadMergedTheme`](lib/themes/loadTheme.ts) combines shipped defaults, global defaults and city overrides. |
| Array and other controls | `ArrayValueEditor` holds its own raw textarea and error. Apply parses only a JSON array and then updates the parent theme. Other recursively generated values use text, color, select, checkbox, range and number controls. Diff/badge use saved values; the preview uses local draft only when `isEditing` is true. |
| City storage / writes | [`PATCH /api/admin/themes/[cityId]`](app/api/admin/themes/%5BcityId%5D/route.ts) validates theme objects and upserts `city_design_system` by `city_id`. Save Draft writes `draft_theme`; Publish writes `published_theme` and sets `draft_theme` to null in the same upsert; Restore Defaults immediately writes a draft based on global/shipped defaults. |
| Global storage / writes | [`GET/PATCH /api/admin/settings/brand`](app/api/admin/settings/brand/route.ts) uses separate `global_brand_settings` draft and published rows. Save Draft updates the draft `theme_json`; Publish updates **both rows** with `theme_json` and the selected `logo_asset_id`, then writes an audit record. Restore Defaults calls the same draft save with the merged global published theme/defaults. Both rows are required by the editor. |
| Global logo | [BrandSettingsSection](app/admin/platform/settings/sections/BrandSettingsSection.tsx) separately uploads an asset and saves its draft logo ID. Publish receives the current local logo ID as well as the theme, even if the logo draft has not been saved. Upload, draft attachment and publish are distinct boundaries. |

`ThemeState` catches errors and shows toasts; it currently treats a successful
HTTP status as confirmation, not an independently validated persisted
snapshot. The city client even tolerates an unreadable success body. The
global client parses JSON but does not check `success`. No Theme adapter,
registration or navigation guard was found on these entry points.

## Persistence Domain Assessment

| Fact | Boundary and protection consequence |
| --- | --- |
| Local parsed theme values, including branding/color/configuration fields | One theme JSON payload per editor operation, not a separate write for each section. Compare against the effective loaded draft baseline; do not fabricate separate saved color/configuration domains. |
| Raw array text and parse state | Local-only child state, not another database write. It must remain independently observable as unsaved input even when parsed theme values have not changed. |
| City draft | One upsert field. A successful draft or restore-default operation confirms its submitted draft only; it does not publish. |
| City published + draft clearing | One city upsert includes both fields. A confirmed publish covers the submitted published value and the null draft result together, not a separately invented transaction. Concurrent or later local edits remain dirty. |
| Global draft and published theme | Separate rows and baselines. Global publish's single database update targets both rows, then checks that both were returned; it **does not clear** the draft. If one row is absent, the update can affect the other before returning 409. An audit failure returns 500 **after** the update. Neither outcome proves no data changed. |
| Global logo asset / association | Upload is independent from draft logo association. `save_logo` updates the draft logo independently; global Publish writes the selected local logo ID to both rows along with theme JSON. These can be partially saved or unconfirmed relative to theme, upload and audit. |
| Generic City Themes form | Its single generic create/update submits fields from the form through a separate server action; it is not the city Theme PATCH workflow. Empty JSON fields are omitted by the generic parser. Do not equate its confirmation or authorization with the Theme API. |

Examples of partial work include a saved draft with uncommitted raw array
text, an uploaded logo without a confirmed draft association, and a
confirmed draft/logo with another operation unresolved. A global publish may
have updated one or both rows even if its response reports an error.
[`logAdminAction`](app/api/admin/settings/brand/route.ts) occurs after the
global update; no atomic theme-plus-audit transaction is established here.

## Dirty-State Compatibility Assessment

| Contract state | Theme interpretation / gap |
| --- | --- |
| Clean | All relevant local values and raw input match confirmed, completely loaded baselines; no in-flight or uncertain work. A persisted unpublished draft can be clean. The city page currently ignores the theme-row query's error, so a failed read must not be mistaken for an absent clean draft. |
| Dirty | Parsed fields, observable raw text or invalid input differ from their baseline; separately track any in-scope logo selection/attachment. `isEditing` alone omits child array text and does not protect it. |
| Saving | Capture operation and exact submitted values before dispatch; block duplicate/incompatible operations and ordinary exits as the contract requires. Buttons are disabled by `loading`, but editor inputs and the separate global logo controls are not all disabled; later edits must survive and remain dirty rather than be overwritten by completion. |
| Saved | Only a trustworthy confirmation of the operation advances the fields and baselines actually written. A toast, local reset or HTTP status without sufficient confirmation is not itself proof of the expected result. |
| Partially saved | Derive from independently confirmed and unresolved work, including raw text or logo work. Keep earlier confirmed work visible when it is edited again; the shared aggregate counts current `saved` statuses, so adapter-level presentation may be needed. |
| Failed | A proven pre-dispatch failure or definitive non-committing rejection preserves the local input and error. Do not classify all 4xx responses alike: global publish's missing-row 409 can follow an update. |
| Unconfirmed | Network loss, malformed/missing confirmation, 5xx, post-write audit failure and any response not proving no commit require reconciliation; no automatic repeat or fresh-write assumption. The current catch/toast path does not expose this distinction. |
| Retry pending | Only for a supported idempotency protocol with actual retained identity and payload. No such key/receipt is exposed by either Theme endpoint. Use unconfirmed and explicit reconciliation, not an invented key or automatic retry. |
| Abandoned | Explicit Leave discards local-only work, not confirmed server writes; re-entry loads actual state and reconciles unknown outcomes. |

The shared [state machine](lib/protection/state.ts) and
[coordinator](lib/protection/coordinator.ts) can express these categories,
but an adapter must receive real load, input, dispatch and outcome facts.
In particular, [`ThemeState`](components/admin/themes/ThemeState.ts)
currently catches errors internally and returns no structured result to a
caller. Integrating an observation/operation bridge is implementation work,
not evidence that it already exists.

## Draft versus Published Assessment

1. **Loaded saved draft differs from published:** local input matching the
   effective saved draft is clean. The difference is a publication/workflow
   fact, not unsaved work. The badge/diff does not establish local cleanliness.
2. **Save Draft:** confirm the exact submitted draft baseline only; retain
   the published baseline and any raw or later edits not included. Saved
   draft does not mean published.
3. **Publish:** publish the current local parsed theme under existing
   authorization. For city, confirmed publication also clears the stored
   draft; for global, it writes both theme rows and the selected logo rather
   than clearing draft. Record those actual results separately, preserving
   unsubmitted raw text and later edits. The contract's draft-clearing
   requirement must be interpreted against this global behavior, not used to
   alter it.
4. **Restore Defaults:** this is an immediate draft write, not a local reset.
   On valid confirmation it establishes the submitted defaults as the new
   draft baseline, without publishing. Existing code replaces local draft on
   success, so protect uncommitted/invalid raw text and edits made while the
   request is in flight; do not treat a failed or uncertain restore as clean.
5. **No stored draft:** compare the effective merged published/default
   fallback, not an invented empty object, against the editor baseline.
   Keep the actual stored draft/published facts distinct from merged display
   values. A later prop refresh must not silently overwrite dirty inputs.

The desired handling when Publish or Restore would discard uncommitted raw
text needs an explicit, accessible warning/decision consistent with the
contract; do not silently apply invalid input, auto-publish it, or change
server workflows.

## Parse-State Assessment

Each dynamic array is a JSON textarea with local `text` and `error`; typing
does not update the parsed parent until **Apply array** succeeds. `JSON.parse`
failure or a non-array sets an error, and the previous parsed value remains.
On a changed array `value`, an effect resets text from the parent, potentially
discarding uncommitted text. Invalid text can exist before Apply without an
error. Saving or publishing currently acts on the last parsed theme, not on
unapplied text.

Protection should report each raw input by stable field path and retain
observable text and parse validity independently from the parsed baseline.
Invalid or unapplied text remains dirty; a write of other values must not
erase it or imply it was persisted. Confirmed writes advance only the
submitted parsed fields. Preserve exact textarea text on Stay and warn before
an operation that would replace it. Object fields recurse; strings, colors,
selects, booleans and ranges update parsed state directly.

Number inputs convert `event.target.value` with `Number`, so empty/invalid
browser values can be normalized or hidden; track observable value and
validity under **Exception 001** without promising rejected raw keystrokes.
There is no native date control in this editor; **Exception 002** is not
needed for its current controls. JSON text is observable and is not covered
by either exception. **No new exception is identified or requested.** Tests
must cover invalid/non-array JSON, unapplied valid text, reversion,
parent-value changes, formatting-only changes, numeric validity and
save/publish/restore while raw text remains.

## Navigation Risk Assessment

| Path | Current evidence and future requirement |
| --- | --- |
| Cancel | `ThemeEditor` has no Cancel button; the generic `RecordForm` has a Cancel link. If either future editor offers one, route it through Stay/Leave, not an implicit discard. |
| Settings section switch | `SettingsLayout` changes local active section with buttons; switching away unmounts `BrandSettingsSection` and its Theme/unsaved logo state without a route change. A page-link-only interceptor cannot protect it. Guard this transition at a boundary that survives the section switch. |
| Shell / page links and programmatic routes | [`AdminShell`](components/admin/AdminShell.tsx) renders navigation outside the editor and does not receive a protection callback. Theme needs a shared coordinator at a boundary reachable by both shell navigation and editor, plus coverage of logout/form and programmatic transitions as applicable. A provider confined to `ThemeEditor` cannot intercept sibling shell links. Preserve identity and destinations. |
| Reload, close, external navigation | Conditional native `beforeunload` is best effort; browser controls wording and may suppress it. No Theme-specific unload behavior was established. |
| Back / Forward | The [browser matrix](docs/PROTECTION_BROWSER_VALIDATION_MATRIX.md) records Back failures on most tested civic surfaces and Forward through an equivalent path rather than an independently reproduced sequence; Theme was not tested. No reliable Theme history interception is established. Verify real Next/browser behavior and preserve history semantics; no unsupported history manipulation is assumed. |
| Publish / Restore Defaults | Not navigation, but can change or replace editor state. Warn before losing uncommitted work, preserve later edits and distinguish submitted values from other work; never automatically save or retry. |
| Future city change | A city/theme switch must use the same guard before changing context or URL. Block activation of affected context switching if reliable warnings are not demonstrated, as required by P3.2A. `CITY-SCOPE-001` independently requires a real city before a URL becomes Current City. No City Context is introduced here. |

## Governance Compatibility Assessment

The [City Context decision](docs/CITY_CONTEXT_DECISION_BRIEF.md) describes
CITY_ADMIN draft editing and CEO/PLATFORM_ADMIN approval, with Global Theme
separate. Current implementation must be distinguished from that target:

- The city Theme API permits CEO, PLATFORM_ADMIN and an assigned CITY_ADMIN
  to write drafts; only CEO/PLATFORM_ADMIN may send `published_theme`.
  The currently identified rich city editor is under a layout restricted to
  CEO/PLATFORM_ADMIN. This review does not establish a CITY_ADMIN rich-editor
  entry point or a separate submit/approval workflow.
- The global brand API and platform layout allow CEO/PLATFORM_ADMIN; global
  settings are not a city-scoped editor.
- Generic City Themes create/edit is a different protected-layout and
  generic server-action path. Its actual effective permissions and behavior
  must be assessed separately; do not infer them from the Theme PATCH API.
- Protection can remain neutral: observe existing actions and results, do
  not grant draft access, add approval stages, change publish authority,
  switch context or replace server-side checks. This is a feasibility
  conclusion, not proof of live-role parity.

Any alignment between present route exposure and the future governance
decision is separate governance work, not a prerequisite to invent in this
adapter. No role, authentication or RLS behavior was tested here.

## Protection Sufficiency Review

| Classification | Assessment |
| --- | --- |
| Supported | Shared state/coordinator represent dirty, saving, saved, failed, unconfirmed, abandoned and aggregate partial state; separate domain keys can reflect distinct writes. No new retry protocol is needed or justified. |
| Requires configuration / adapter integration | Stable city/global source and domain keys; merged draft and published baselines; raw child state; real operation observation, result classification and reconciliation; shared shell/settings transition wiring; truthful domain-specific partial display and unload registration. These are not present today. |
| Requires contract exception | None identified. Exception 001 covers the native number-control observability limitation; Exception 002 covers native date controls but does not apply to current Theme inputs. |
| Requires infrastructure changes | **Not established either way.** The coordinator is usable as a state/policy mechanism, but its navigation guard is an evaluation interface, not a router/shell interceptor, and `AdminShell` does not expose a Theme guard. Whether compliant shell/history behavior can be implemented with existing interfaces and authorized integration work must be demonstrated; shared changes would require separate authorization. |
| Requires architecture changes | None demonstrated for the domain state model. Nevertheless a safe resolution of ambiguous operations cannot be assumed: a fresh read alone cannot prove a timed-out write has settled, and the global endpoint can report error after a write. If adequate settlement/reconciliation cannot be established within existing contracts, this is a blocker for architectural review, not permission to add receipts or change endpoints. |

Global publication updates two rows and a logo, while the generic
`ThemeState` locally sets saved draft to null after any publish. That local
model is not proof that the global persisted draft was cleared; the future
adapter must reflect each persistence implementation's actual semantics.

## Readiness Assessment

**Conditionally ready:** a Theme-specific adapter is plausible without
changing governance, City Context or the shared state machine. It is not
ready for unqualified implementation acceptance until these gates are
resolved in an approved implementation plan:

1. Decide and authorize coverage for both `ThemeEditor` entry points, the
   global logo/upload and the distinct generic City Themes create/edit
   forms; do not claim all Theme surfaces protected if any are deferred.
2. Specify how to observe complete successful loads, raw array text/validity
   and exact submitted values, including in-flight edits, prop refreshes and
   restores, without changing persistence semantics.
3. Define trustworthy confirmation and safe reconciliation separately for
   city and global endpoints. Account for malformed 2xx, lost responses,
   5xx, global post-write audit failure and the potentially partial 409;
   never treat a fresh read as proof of settlement when the earlier write
   could still finish. Determine what happens if proof is unavailable.
4. Resolve global publish's theme-plus-logo and two-row semantics, including
   partial visibility and the contract's city-style draft-clearing wording,
   without silently changing existing global behavior.
5. Specify and verify a coordinator boundary and guards for shell links,
   settings section switches, logout, programmatic navigation and native
   unload; prove Back/Forward on supported browsers or document the gap and
   block affected P4 context switching. Shell integration feasibility
   without shared changes remains unproven.
6. Add focused tests and real browser/role validation of both persistence
   modes, actual confirmation shapes, partial failures, invalid arrays,
   in-flight edits, Restore, Save, Publish and authorized/denied roles.
   Existing browser/role acceptance is not evidence that Theme was tested.
7. Respect the separate P4 dirty-protection and CITY-SCOPE-001 gates; do not
   use this readiness review to authorize City Context, governance or server
   changes.

## Adapter Scope Recommendation

For later authorization, use a Theme-specific source keyed by city ID or
global scope, with adapter-managed parsed draft and published baselines,
per-path raw input/validity, and operation status. Model city publish as one
write affecting published plus draft-clearing; model global publish as its
actual combined two-row theme/logo write. Where global brand logo editing is
included, represent upload and attachment independently and coordinate
concurrent operations. Avoid treating every color or array as an independent
database save.

Place the provider where the editor and **actual** shell/section navigation
can share it; guard Cancel where present, page/shell links, settings section
switch, programmatic changes, unload and verified history behavior. Warn
about already committed work and unresolved work together. Preserve server
permissions, destinations, merge behavior, payloads and endpoint semantics.
Do not silently discard unsaved raw input or overwrite edits made during an
in-flight request. Do not invent idempotency, automatic retry or a new
contract exception.

Rollback should remove the adapter, operation-observation and navigation
wiring together in reverse dependency order, preserving unrelated shell and
other editor work. Do not revert stored theme/brand data, uploaded assets,
audit records, permissions or publication state. Re-run focused tests and
browser checks against the resulting baseline. The generic CRUD route and
global logo scope must be decided before finalizing rollback boundaries.

## Required Answers

1. **Persistence domains:** city draft and published theme fields, with city
   publish also clearing draft in one upsert; global draft and published rows,
   global logo upload and draft attachment, with global publish updating
   both theme rows and logo. Raw JSON text is local state, not storage.
   Generic City Themes uses a separate record-form path.
2. **Draft / published:** compare local values with confirmed effective
   draft or published fallback. An existing unpublished draft is clean if
   unchanged; publish confirms only actual submitted effects, with city and
   global draft behavior distinguished.
3. **Invalid JSON:** keep observable text and error dirty; preserve it on
   Stay and do not claim it was applied or saved. Warn before any operation
   that would discard it.
4. **Fit:** the shared state model is suitable in principle; editor,
   persistence-outcome and navigation integration are not yet proven.
5. **Exceptions:** no new exception identified; Exception 001 applies to
   native numbers, and Exception 002 does not apply to current Theme fields.
6. **Infrastructure changes:** not yet shown necessary or unnecessary for
   compliant shell/history navigation; require proof before claiming none.
7. **Architecture changes:** none demonstrated for domain state, but safe
   settlement/reconciliation after ambiguous writes is unresolved and may
   require separate architectural review.
8. **Governance:** protection can be implemented without changing existing
   server roles or workflow; this is not live-role validation or governance
   alignment.
9. **Ready:** conditionally ready for a separately authorized implementation
   after the listed gates are resolved; not ready for acceptance today.
10. **Blockers:** scope, raw-input and in-flight observation, trustworthy
    load/confirmation and ambiguity handling, global logo/row semantics,
    shell/settings/history integration, and Theme-specific automated,
    browser and role validation.

No implementation was performed.

This review evaluates whether Theme can be integrated into the existing Protection Architecture.

No protection behavior, governance behavior, workflow behavior, authorization behavior, authentication behavior, or City Context behavior was changed.
