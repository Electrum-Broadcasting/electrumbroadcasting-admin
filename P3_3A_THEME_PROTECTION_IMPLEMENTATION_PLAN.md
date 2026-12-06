# P3.3A Theme Protection Implementation Plan

## Status and authority

**Planning only. No implementation is authorized by this document.**
[P3.3](P3_3_THEME_PROTECTION_READINESS_REVIEW.md) is accepted, including
its conditional-readiness finding. The
[P3.2A contract](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md),
[P3.2B infrastructure and plan](P3_2B_PROTECTION_IMPLEMENTATION_PLAN.md),
and [City Context decision](docs/CITY_CONTEXT_DECISION_BRIEF.md) remain
authoritative. No new contract exception is proposed.

The strategy is to observe real editor and operation state and feed it to
the existing coordinator; the coordinator does not own persistence, retry,
identity or authorization. The current policy interface is not itself a
router interceptor. Shell/history integration and safe resolution of
unknown writes are **gates to prove**, not assumed capabilities. Any shared
infrastructure, endpoint or architecture change discovered to be necessary
requires separate review and authorization.

## Theme Scope Decision

| Surface | Decision | Scope and limitation |
| --- | --- | --- |
| City rich Theme editor: `/admin/CEO/themes/[cityId]` | **In scope** | Draft, Publish, Restore Defaults, dynamic fields and raw array input; existing CEO/PLATFORM_ADMIN route and city API behavior remain intact. The list is navigation, not an editor. |
| Global rich Theme editor: `/admin/platform/settings`, Brand & Theme Defaults | **In scope** | Same Theme editor plus logo upload, draft association and Publish's combined theme/logo effects. Settings-section switching is in scope. |
| Generic `/admin/city-themes/new` and `/admin/city-themes/[id]/edit` | **Deferred, not out of the P4 obligation** | These use generic JSON record forms and server actions, not the rich editor. Give them a separate assessment, authorization, adapter and validation before claiming all Theme editors are protected or enabling affected P4 context switching. List-only page has no editor draft. |
| Other city brand/settings editors and asset library | **Out of this Theme adapter's scope** | No wholesale retrofit; global logo operations directly owned by Brand & Theme Defaults remain in scope. Inventory other applicable editors separately before any broader protection claim. |
| City Context, governance, authentication, authorization, public theme rendering | **Out of scope** | Preserve existing routes, role checks, workflow, endpoints and persisted data. P4 remains separately authorized. |

This is the recommended implementation scope, not a grant of access. The rich
city editor is currently under a CEO/PLATFORM_ADMIN layout; the city API
also permits assigned CITY_ADMIN draft writes, but this plan does not create
a CITY_ADMIN editor or change approval or publication authority. See
[city route](app/admin/CEO/themes/%5BcityId%5D/page.tsx),
[global section](app/admin/platform/settings/sections/BrandSettingsSection.tsx)
and [generic form](components/admin/RecordForm.tsx).

## Theme Domain Plan

Domain keys describe **real persistence/working boundaries**, not individual
colors, CSS sections or a separate save per array.

| Source/domain | State and baseline | Confirming operation |
| --- | --- | --- |
| City theme draft | Parsed local theme against effective merged confirmed draft, or published/global/default fallback when no draft; retain actual nullable stored draft separately. | City Save Draft and Restore write `draft_theme`. City Publish writes `draft_theme: null` and `published_theme` in the same upsert. |
| City publication | Actual confirmed `published_theme` and publication operation state, distinct from form dirtiness. | City Publish confirms both submitted publication and draft clearing as **one** outcome. Do not separately claim either part from a failed response. |
| Global theme draft / publication | Separate actual stored draft and published row baselines; local theme against effective draft/fallback. | Global Save Draft / Restore update the draft theme row. Publish updates `theme_json` on **both** rows, not a cleared draft. |
| Raw array input | Local text, applied array and parse state per stable field path; local-only subdomain, never a fabricated server write. | Apply affects the parsed local draft only. A server save cannot confirm unapplied raw text. |
| Global logo upload | Selected file, in-flight upload, confirmed asset ID or unknown result; independent of association. | Existing upload response confirms only the asset operation, not attachment to brand settings. |
| Global logo association | Selected ID against confirmed draft and published association baselines. | `save_logo` writes draft association. Global Publish writes the selected ID to both rows along with theme. |

The **global publish** is a single submitted update affecting draft theme,
published theme and both logo associations, followed by separate audit
logging; it is not four independent writes. Missing-row 409 may follow a
partial row update; audit can fail after data was written. Individual
effects may be unresolved on error. Saved draft plus raw edits, an uploaded
but unattached asset, or a confirmed publish plus newer local changes are
partial workflows. Present confirmed and unresolved facts together, not just
the highest-priority aggregate; retain `hasConfirmedWrite` evidence when a
domain is edited again.

## Theme Adapter Strategy

1. Register distinct stable source identities, e.g. city ID and global
   brand, only after complete relevant data has loaded successfully. A failed
   city theme-row read cannot be treated as an absent draft; do not present
   an incomplete baseline as clean.
2. Share a small Theme-specific comparison/observation approach between
   city and global modes. Keep baselines and dispatch details with the
   editor/adapter, not in the coordinator; use existing merged defaults and
   stable comparison without changing the saved payload or value conversion.
3. Keep actual persisted draft and published snapshots distinct from the
   effective merged local baseline. A saved draft differing from published
   is **clean** when local work matches it; publication status is not dirty.
4. Bridge `ThemeState`, array children and global logo operations to report
   loaded state, local edits, exact submitted snapshots, dispatch and outcome.
   The current catches/toasts hide outcomes; the future bridge must expose
   them without double dispatch or transferring persistence authority.
5. Capture each submission at dispatch. On confirmation advance only
   submitted effects; compare the current value again and retain later edits,
   uncommitted raw text and unrelated logo work. Do not overwrite dirty work
   on prop refresh or successful Restore; surface external changes for
   reconciliation.
6. Map clean, dirty, saving, saved, failed, unconfirmed and abandoned to
   coordinator states. `partially-saved` is an aggregate/presentation, not
   an extra persistence event. No Theme retry-pending state without an
   existing supported key and exact request; neither Theme API supplies one.
7. Keep authorization server-owned. A Theme-specific navigation boundary
   must share the same coordinator with the relevant shell and settings
   transitions; do not create an isolated editor-only provider and claim it
   guards sibling shell links.

Exact implementation files and any narrowly needed observation changes
must be approved in the subsequent implementation authorization. No
coordinator redesign is assumed.

## Raw Input Protection Plan

[`ArrayValueEditor`](components/admin/themes/ThemeEditor.tsx) currently
holds text and parse error locally; Apply alone parses an array into the
parent. Capture the observable raw text per field path from the first edit,
including invalid JSON **before** Apply, invalid non-array JSON, formatting
changes and valid but unapplied text. Report error state independently;
do not make an error flag the only dirty signal.

- Establish a raw baseline from the displayed representation of the
  confirmed parsed value. Reverting the text exactly to its current baseline
  clears only that raw input's dirtiness. Applying a valid array updates the
  parsed local theme and the raw/applied comparison; parsed theme remains
  dirty until its corresponding write confirms it.
- If an applied value is semantically unchanged but formatting differs,
  preserve the displayed raw text and treat unapplied differing text as
  dirty; never silently normalize away user text. A confirmed parsed save
  alone must not clear an unrelated raw edit.
- Save/Publish use the existing last-applied parsed object; do not implicitly
  parse, apply, discard or persist invalid/unapplied text. Keep it dirty and
  show what was saved versus what remains. Restore or another change that
  would replace raw input requires a single explicit Stay/Leave decision;
  Stay retains all text and no automatic save occurs.
- Array value changes, background props, component re-mounts and in-flight
  results must not silently overwrite protected raw text. Handle removed
  dynamic paths explicitly and test exact preservation on Stay.
- Track number input value and exposed browser validity under Exception 001;
  do not promise unobservable rejected keystrokes. Exception 002 does not
  apply to the current rich Theme controls. JSON text is observable and needs
  no new exception.

## Publication Protection Plan

| Action | Submission and confirmed baseline | Remaining protection |
| --- | --- | --- |
| Save Draft | Capture parsed snapshot. City writes draft only; global writes draft `theme_json` only. Advance that draft baseline only after valid confirmation. | Published baseline, later edits, raw input and logo state remain independent. |
| Publish | Capture parsed theme and, globally, selected logo ID. City sends published theme and clears draft together. Global writes theme and logo to both existing rows; do **not** invent draft clearing. | Confirm only actual submitted effects. Later or unapplied edits stay dirty. Confirmed publication plus unsaved work is partial and must list both; publication is not a blanket form reset. |
| Restore Defaults | Capture the actual computed defaults. Existing action immediately writes a draft, not just a local revert. On valid confirmation advance the submitted draft only. | Preserve/explicitly warn about work that replacement would discard, retain in-flight edits, and do not infer publication. |

Where an action will reset or make local work inaccessible, use one
accessible, explicit confirmation describing affected work; Stay makes no
change. Do not add a blanket permission restriction to unrelated dirty
fields. Prevent duplicate or incompatible operations while a write is in
flight, including overlapping global theme, upload and logo operations when
their effects conflict. The editor must not silently save or publish another
domain as a navigation side effect.

## Outcome Classification Plan

Evidence and error handling must be operation-specific, not status-only.
Capture the request's subject, affected fields, snapshot and operation kind
in memory while mounted; never log content or invent a retry key.

| Case | Classification / evidence |
| --- | --- |
| Valid city Theme response | A successful HTTP response with valid JSON `{ success: true }` from the dispatched city endpoint is its existing success contract. It confirms the submitted city operation, not a returned row or independent proof of later concurrency. Malformed/missing body is unconfirmed even though the current client accepts it. |
| Valid global Theme or logo association response | HTTP success with valid `{ success: true }` confirms the endpoint's completed update and audit path. It does not confirm later edits. Require the actual operation and captured submitted values; do not advance state from a toast. |
| Valid logo upload response | HTTP success and a valid nonempty `asset_id` from the existing upload response confirms an asset was returned; record that ID. It does not confirm brand association. Verify expected response shape and type; never treat an ID as an association. |
| Definitive rejection | A local pre-dispatch failure, or a known server validation/auth rejection whose code path is before all writes, is failed; preserve input and show the error. Do not assume every 4xx means no write. |
| Ambiguous dispatch/result | Network/timeout, malformed success, 5xx, unknown upload result or insufficient evidence is unconfirmed. Keep conflicting writes disabled, explain that the server may have committed and prevent automatic retries. |
| Global publish missing-row 409 | The update can have changed an existing row before the missing-row response. Treat as potentially partial/unconfirmed, not a definitive no-write. |
| Global audit failure after update | The endpoint can report that settings were updated but audit logging failed. Present that explicit server-reported data-write fact and unresolved audit outcome separately; reconcile actual affected rows and audit status using authorized evidence. A generic 500 or lost response alone proves neither. Never silently retry a write to fix audit. |

### Reconciliation and settlement

While mounted, retain the submitted values, known IDs, affected domains and
uncertainty. Obtain a fresh, complete, authorized no-cache read of the city
theme row or both global rows and their logo IDs, and compare with submitted
and baseline values. City currently loads on the server rather than exposing
a dedicated Theme GET; the implementation must identify a permitted
existing read path and prove it is fresh and complete. Global has a no-store
GET client path. Do not introduce an endpoint or alter permissions by
assumption.

A matching read **alone** does not prove a timed-out request settled; a
mismatch does not prove it cannot still commit later. For a received response
whose actual server path establishes the operation completed, a complete
fresh read can establish present state, subject to concurrent modifications.
Resolve only effects supported by evidence, show observed differences and
audit uncertainty, and require an explicit new user action for any later
write. If concurrency, incomplete reads, a late request, missing asset ID,
or audit outcome cannot be resolved, remain unconfirmed and block unsafe
replay. Do not treat status codes or elapsed time alone as universal proof
of settlement.

The upload generates its ID on the server and writes storage before the
asset row; its failure cleanup may itself be uncertain. If its response is
lost, the client may lack an asset ID and cannot infer absence or safely
re-upload automatically. Use an authorized operational investigation, not
filename matching or a guessed ID, to resolve it. Never delete an uploaded
asset merely as protection rollback.

On explicit Leave or reload, in-memory operation context can be lost. A fresh
read on re-entry is necessary but does not recover the earlier request or
prove settlement. **Durable re-entry safety is unresolved:** before claiming
full acceptance, establish an approved operational or technical
reconciliation mechanism and validate it. If that requires persistence,
receipts or endpoint changes, stop for separate architectural authorization;
this plan neither authorizes nor assumes those changes.

## Theme Navigation Protection Plan

| Path | Planned interception and current classification |
| --- | --- |
| Page / shell links | **Required; unproven for Theme.** Provider/guard must encompass `AdminShell` and editor, preserving the existing server identity/layout contract; route supported same-tab links through one coordinator. A child-only boundary cannot guard shell siblings. |
| Settings-section switch | **Required; unproven.** Intercept `SettingsLayout`'s active-section button before the brand section unmounts; coordinator must live above that transition. Stay retains theme and logo state. |
| Programmatic navigation, Cancel where present, post-save redirects | **Required; unproven.** Use the same evaluation for actual router calls and callbacks; the rich Theme editor currently has no Cancel. Do not change destinations or intercept new-tab openings that leave the editor mounted. |
| Logout | **Required; unproven.** Guard the actual `AdminShell` logout form submission before the existing action runs; preserve authentication semantics and avoid duplicate confirmations. |
| Save / Publish / Restore replacing work | **Required; unproven.** One explicit confirmation before discarding affected local work, not an invented navigation event; block incompatible operations while saving. |
| Reload / tab close / same-tab external navigation | **Best effort.** Conditional native `beforeunload` while unsafe; browser controls wording and may suppress it. No promise of durable state or guaranteed blocking. |
| Back / Forward | **Unproven.** Verify independent real history sequences and Stay/Leave with supported browsers and Next.js; preserve history semantics. Prior [browser matrix](docs/PROTECTION_BROWSER_VALIDATION_MATRIX.md) recorded Back failures and did not directly reproduce Forward independently; it did not test Theme. No monkey-patching/history loops assumed. |
| Future city change | **Future integration, unproven.** Use this same coordinator before changing context/URL; do not implement P4 here. Block affected P4 switching if required warnings cannot be demonstrated. |

All in-app warnings must be accessible and distinguish saved, dirty and
unknown work. Saving blocks ordinary exits where practical; explicit Leave
does not undo a write. If shell or history coverage cannot be built using
currently authorized interfaces, stop and request a separately approved
design rather than claim support.

## Theme Validation Plan

All checks below are future acceptance gates, not results from this planning
review. Use controlled fixtures and preserve existing role/endpoint behavior.

### Unit and integration

- Baselines: absent draft/published fallback, merged defaults, saved draft
  differing from published, revert and subsequent edit; incomplete/failed
  city and global loads cannot become clean. No stale prop refresh overwrites
  a dirty editor.
- Dynamic arrays: invalid JSON before/after Apply, valid non-array, valid
  unapplied text, formatting-only edit, apply, exact revert, changed parent
  value and unmount/Stay; errors and raw input survive unrelated saves.
  Exercise number validity under Exception 001.
- City Save Draft, Publish and Restore: verify exact payloads, response
  shape, null draft on publish, baseline advancement, in-flight edits,
  rejected validation/authorization, malformed 2xx, timeout and 5xx.
- Global draft, Publish and Restore: verify both returned rows, selected
  logo, no draft clearing, partial-row 409, post-write audit failure,
  concurrent edits, malformed responses, missing rows and failed reads.
  Show confirmed and unresolved work simultaneously.
- Logo: valid upload ID, selection and separate association, upload/metadata
  partial failure, unknown upload with no ID, save-logo and Publish
  overlap; no automatic retry, duplicate upload or deletion.
- Reconciliation: complete fresh reads, mismatch, match without settlement,
  late response, conflicting concurrent changes, failed read, unresolved
  audit and exit/re-entry with lost in-memory context. Prove a safe
  operational/technical re-entry procedure or fail the gate.
- Coordinator: registration/unregistration, states, aggregate and
  domain-specific partial display, failed vs unknown outcomes, duplicate
  submit prevention, Stay/Leave and no fabricated retry context. Run
  existing protection, identity and Theme-related regression suites, build,
  TypeScript and diff check; include concrete commands/results in the
  implementation's validation record.

### Real-browser validation

Test city and global editors in the supported browser matrix with dirty
parsed fields, invalid/unapplied raw arrays, saved draft, partial/unknown
outcomes and in-flight writes. Record actual browser/version and results:
Stay, Leave, section switch, shell/page links, logout, applicable programmatic
paths, Save, Publish, Restore, logo upload/association, reload and tab close.
Exercise Back and Forward **independently**, including history semantics and
Stay; record failures and untested cases rather than substituting equivalent
paths. Native unload is best effort; test what the browser actually shows.
Verify keyboard/focus and accessible prompts, and no unrelated route or
identity behavior changes.

### Role and authorization parity

Compare before/after results with controlled identities:

| Role | Required verification |
| --- | --- |
| CEO | Existing city/global editor entry, draft, publish, restore and logo permissions and denials remain unchanged. |
| PLATFORM_ADMIN | Same comparisons for actually available city/global paths; retain existing server decisions. |
| CITY_ADMIN | Confirm existing rich-editor route restrictions; test city API draft only for assigned city and denial for unassigned city and publication. Do not create a new entry point or infer generic CRUD authority from the Theme API. |

Include anonymous/other-role denials where existing paths apply, exact
status and destination parity, and no new publish/draft authority. Generic
CRUD needs its own role/behavior baseline when its deferred phase is
authorized. No test in this document claims live parity.

## Theme Rollout Strategy

Every phase below is a **proposed separately reviewed/authorized** unit, not
permission to implement. Do not enable a partial guard as if it satisfies
P3.2A; ship behind an existing approved gating mechanism if available, or
keep incomplete units undeployed until their dependencies pass. No new flag
is assumed authorized.

| Phase | Deliverable and prerequisites | Gate / rollback point |
| --- | --- | --- |
| **P3.3A.1 — Integration and outcome proof** | Resolve complete-load observation, city/global response classification, settlement/read and lost-context strategy, shell/section boundary and exact scope. Confirm any needed shared changes are separately approved. | Design review and failure-injection proof; no production enablement if a safe reconciliation path is missing. Roll back any separately authorized probe without altering stored data. |
| **P3.3A.2 — City rich editor** | After A.1, implement city source, parsed/raw tracking, draft/publish/restore outcomes and verified navigation wiring. | Focused state/API tests, city browser/role matrix and rollback review. Independently disable/revert city wiring if its gate fails; do not claim global or generic coverage. |
| **P3.3A.3 — Global rich editor and logo** | After A.1 and validated shared Theme integration, extend to both global rows, logo upload/association and settings-section unmount. | Global partial/audit/upload tests and browser/role matrix. Revert global wiring independently while retaining validated city behavior. No stored logo or brand data rollback. |
| **P3.3A.4 — Generic CRUD follow-up** | Separately assess and authorize protection for the generic new/edit paths and their server-action confirmation; it is not covered by the rich editor adapter. | Own unit/integration/browser/role evidence and rollback. Deferral keeps the applicable P4 Theme coverage gate open. |
| **P3.3A.5 — Cross-surface acceptance / P4 gate** | Verify all applicable Theme editors, shell/section/history/unload and re-entry strategy, plus existing protection/identity regressions. | Publish results with unresolved paths and rollback inventory. Do not enable affected P4 switching until all required editor and navigation gates pass. |

Rollback in reverse dependency order: remove/disable the affected navigation
and adapter wiring, restore editor observation changes without reverting
unrelated work, then remove only unused shared integration after verifying no
other editor depends on it. Run the relevant tests and compare authorization
and browser behavior. Never undo published data, drafts, asset storage,
association, audit records, roles or database receipts as part of code
rollback; any data repair needs separate approval.

## P4 Readiness Assessment

Validated protection for the two rich editors would **partially remove** the
Theme dirty-state blocker. It does not close it while generic City Themes
CRUD remains deferred or while an applicable navigation/re-entry path cannot
meet the contract. P4 also requires all other applicable civic, Story and
Theme editor protections and reliable warnings for affected context
switching. `CITY-SCOPE-001` independently requires a URL city to resolve to
a real city before becoming Current City or driving city-scoped navigation.
These are existing gates and implementation findings, not authorization for
P4, governance work or new exceptions.

## Required Answers

1. **Protected:** city rich Theme editor, global rich Theme editor and its
   logo upload/association as part of the proposed phased scope.
2. **Deferred:** generic City Themes new/edit; separate assessment and
   protection remain required before an all-Theme/P4 coverage claim. Other
   brand/settings editors are outside this adapter and need separate review.
3. **Domains:** separate real city/global draft and publication effects,
   local raw inputs, global logo upload and logo association; a shared
   operation confirms all fields it actually writes, not invented saves.
4. **Invalid JSON:** preserve exact observable text and parse status as
   dirty independently of the parsed draft; never silently apply, clear or
   claim it saved.
5. **Save and Publish:** distinct operations with submitted snapshots;
   Save confirms only draft, city Publish writes published plus clears draft,
   global Publish writes both rows and selected logo without clearing draft.
6. **Ambiguous outcomes:** remain unconfirmed; fresh authorized complete
   reads plus evidence of settlement and concurrency-aware reconciliation
   are needed. A read alone cannot establish settlement; unresolved upload,
   audit or re-entry cases remain blocked pending approved resolution.
7. **Navigation:** shell/page links, settings-section switch, actual
   programmatic routes, Cancel where present, logout, reload/tab close,
   Back/Forward, external exits and future city switches; warn before
   operations that discard local state.
8. **Validation:** focused unit/integration tests, production build and type
   checks, real browser/history/unload and accessibility tests, CEO/
   PLATFORM_ADMIN/CITY_ADMIN parity, reconciliation and rollback evidence.
9. **Rollout:** A.1 proof, A.2 city, A.3 global/logo, A.4 separately
   authorized generic CRUD, A.5 cross-surface acceptance and P4 gate.
10. **P4 blocker:** rich-editor completion only partially removes it;
    deferred applicable Theme surfaces, navigation/re-entry and other P4
    prerequisites remain.

No implementation was performed.

This document defines the implementation strategy for Theme Protection only.

No protection behavior, governance behavior, workflow behavior,
authorization behavior, authentication behavior,
or City Context behavior was changed.
