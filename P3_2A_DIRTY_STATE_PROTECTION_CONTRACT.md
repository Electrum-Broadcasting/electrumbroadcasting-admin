# P3.2A Dirty-State Protection Contract

Status: behavior decision, 2026-12-03. P3.2 Shared Protection Pattern
Validation and P3.1 are accepted. The approved
[P3.1B identity contract](P3_1B_IDENTITY_CONTRACT_DECISION.md) remains
authoritative. This document defines behavior only; it does not authorize or
implement protection, shell, workflow, Story, Theme or City Context changes.

## Decision Summary

- Dirty state is any user-authored value or operation intent that is not
  confirmed persisted, including invalid local text and changes to related
  records or media, subject to Exceptions 001 and 002 for native number and
  date inputs below.
- Track persistence independently for each save domain. A successful metadata
  save does not clean unsaved relationships, uploads or other fields.
- Navigation that would discard dirty work requires an explicit Stay/Leave
  decision; no auto-save. While an operation is in flight, prevent duplicate
  submission and prefer keeping the editor in place. If a browser exit cannot
  be intercepted, use its native unload warning where supported.
- An unknown operation outcome is not a failure or a success. Preserve its
  exact retry context; only protocol-supported idempotent operations may be
  retried, and only with the same key and payload.
- Lifecycle operations stay server-authorized and separate from form saves.
  They never clear unrelated dirty state.
- The coordinator must work independently of shell identity/chrome. Fail-open
  shell identity must not disable edit protection.
- Before P4, each applicable civic, Story and Theme editor must have a tested
  adapter and supported navigation paths must be verified, as required by the
  accepted P3 plan.

## 1. State Definitions

States are tracked per editor and per independently persisted domain; they are
not one mutually exclusive global enum. For example, metadata may be `saved`
while relationships are `dirty`, making the editor aggregate
`partially saved`.

| State | Meaning | Entry conditions | Exit conditions |
| --- | --- | --- | --- |
| **Clean** | Every tracked value matches its latest confirmed persisted baseline; no operation is pending or uncertain. | Initial editor data has loaded successfully, or all edited domains have been confirmed saved/reverted. | A tracked value differs from baseline, a write starts, or a request becomes uncertain. |
| **Dirty** | At least one local value or selection differs from baseline and has not been confirmed persisted. | Text/value changes, selected/removed relationship, media change, upload selection, invalid local input, or unsubmitted workflow field differs. | That domain is explicitly reverted to baseline or its save is confirmed. |
| **Saving** | A write has been dispatched and its result is not yet known. | A save, upload, lifecycle operation or relationship mutation begins. | Confirmed success → update only its domain baseline; definitive rejection → `failed`; ambiguous result → `unconfirmed` (and possibly `retry pending`). |
| **Saved** | A specific domain's write received a valid success confirmation. This is a result, not a guarantee that the whole editor is clean. | The endpoint/RPC confirms the expected record/domain and required confirmation data. | A later local edit makes that domain dirty. The overall editor is clean only if every other domain is also clean. |
| **Partially Saved** | A multi-domain user workflow has at least one confirmed persisted part and at least one unsaved, failed or unknown part. | Metadata succeeds but relationships fail/remain unsaved; upload succeeds but attachment/record save does not; or multiple operations have mixed results. | Each remaining domain is confirmed, explicitly reverted where safe, or the user explicitly abandons. |
| **Unconfirmed** | A request may have committed, but no trustworthy response establishes its result. | Network interruption, timeout, malformed response, 5xx/ambiguous service outcome, or missing confirmation after dispatch. | Reconciliation establishes committed/not committed, or a supported idempotent retry confirms the result. Never clear by assuming failure or success. |
| **Retry Pending** | An unconfirmed operation has a supported retry protocol with preserved key/context and exact payload. | The operation supplies a retry key or equivalent durable idempotency context and requires retry/reconciliation. | Same-key/same-payload retry is confirmed; reconciliation resolves it; or user explicitly leaves after warning and loses in-memory retry context. |
| **Failed** | A definitive response says the operation did not succeed. Local edits are still dirty unless reverted. | Validation/authorization/conflict response known not to have committed, or a local operation failed before dispatch. | Corrected/reverted input, or a new explicit attempt when permitted. A 5xx or dropped response is not a definitive failure. |
| **Abandoned** | The user explicitly chose to leave despite the warning, or an unavoidable browser exit discarded local-only state. It is not saved. | Explicit Leave confirmation or unavoidable termination. | Terminal for that editor instance; a new editor must load actual persisted state and reconcile any uncertain write. Already committed partial writes remain committed. |

### Aggregate State

The editor reports all relevant domains. If all are clean, it is `clean`.
If any write is active, it is `saving`; if any outcome is unknown, it is
`unconfirmed` or `retry pending`; if some domains are saved and others remain
dirty/failed/unknown, it is `partially saved`. Definitive failure is surfaced
alongside the still-dirty input; it does not erase it. No status is inferred
from navigation, a toast alone, a local state reset or an attempted request.

## 2. Dirty Detection Contract

### Counts as Dirty

- Any editable value that differs from the loaded/initial persisted baseline
  after field-appropriate normalization: text, numbers, dates, booleans,
  arrays, nullable values and structured objects.
- A relationship added, removed or changed, including ordering where order is
  persisted. A removal is dirty just like an addition.
- A selected, changed, removed or newly uploaded media item; a pending upload;
  an uploaded object not yet confirmed attached to its record; and an
  attachment removal not yet persisted.
- Invalid or uncommitted local input, even when it cannot yet be parsed into
  the value sent to the server. Examples include an invalid number/date and
  Theme's raw JSON-array text and parse error, subject to Exceptions 001 and 002.
- Locally selected Story publishing/freeze fields or other editable workflow
  fields until their existing authorized save operation confirms them.
- Any editor with one or more independently saved domains not yet confirmed.

### Exception 001: HTML Number Inputs

Approved limitation: native HTML number controls do not guarantee that exact
rejected raw text is observable. For these controls, protection tracks the
persisted value, dirty state and browser validity signal instead. This exception
does not guarantee that a browser reports every rejected input or change the
requirements for other inputs.

### Exception 002: Native Date Inputs

The protection system tracks the current value, dirty state and browser
validation state where exposed by the browser. Exact rejected raw text entered
into native date controls is not guaranteed to be observable and therefore
cannot be guaranteed to participate in dirty-state tracking. Existing native
date-control behavior is preserved.

### Does Not Count as Dirty

- Focus, hover, opening/closing a section, a preview toggle, or a value changed
  and then restored to the baseline.
- Loading, an error message, a server-refreshed permission/action flag, a
  lifecycle status fetched from the server, or an operation confirmation
  dialog that has not been accepted.
- A persisted unpublished draft merely because it is not published. Dirty
  concerns unpersisted work, not governance or publication status.
- A successful save to one domain does not make other domains clean.

### Baseline Rules

- Capture the persisted baseline only after the relevant data and relationship
  domain has loaded successfully. A failed/incomplete load must not silently
  present an incomplete editor as clean.
- Compare normalized form state with a stable baseline for each independent
  save domain. Keep invalid raw inputs in the comparison, subject to
  Exceptions 001 and 002 for native number and date controls.
- On confirmed save, advance only the baseline for the exact fields/domain
  confirmed by that operation. Do not clear the whole editor.
- Reverting one domain clears only that domain's dirty state. Preserve other
  domains and any pending retry context.
- Do not replace a dirty editor's baseline with a background refresh or
  changed route data. Record/reconcile external changes separately; do not
  discard local edits.
- A create operation may create a persisted record before its links/media
  finish. Keep the created ID and represent the remaining work as partial,
  rather than treating the create form as wholly saved or retrying creation.

## 3. Navigation Protection Contract

| Navigation case | Required behavior |
| --- | --- |
| Clean editor | Allow navigation without a warning. |
| Dirty editor or definitive failed save with dirty input | Intercept in-app navigation and offer **Stay** / **Leave without saving**. Stay preserves every local value; Leave explicitly abandons local-only changes. No automatic save. |
| Partially saved editor | Warn that some changes are already persisted and others are not. Stay retains the editor state; Leave does not roll back committed domains. Make clear which domains are known saved and which remain. |
| Unconfirmed or retry-pending operation | Strong warning that the server may have committed and leaving can lose retry context; recommend staying to retry/reconcile. Permit Leave only after explicit confirmation where navigation cannot otherwise be blocked. Never automatically resubmit. |
| Saving operation | Disable duplicate submits and prevent ordinary in-app navigation until the result is known where practical. Do not claim the request was canceled if the user exits. For reload/tab close that cannot be blocked, use the browser's native unload warning where supported. |
| Shell navigation | Uses the same coordinator as page links. Shell identity/chrome visibility is irrelevant to dirty aggregation. |
| Browser back/forward | Apply Stay/Leave protection to route changes and preserve browser history semantics. Verify actual behavior in supported browsers/Next.js; do not promise custom history cancellation without tests. |
| Reload / close tab | Register the native `beforeunload` warning only while dirty, partially saved, saving or retry-pending. Browsers control wording and may suppress it; do not depend on custom text. |
| Open in another tab/window | The current editor remains mounted; opening a new tab does not abandon its state and should not block the source tab. If navigation replaces the current tab, use the applicable guard. |
| Same-tab external page | Use the in-app guard for app-managed links and native unload warning for cross-origin/unmanaged navigation. A browser limitation is a release blocker for context switching. |
| Panorama/view links | Treat as navigation that may leave the editor. Warn for dirty state; keep the target route's own authorization and behavior unchanged. |
| Ingestion-origin links | On entry, do not treat navigation into an editor as an exit from an editor. If a user follows an ingestion link while another editor is dirty in the same tab, guard that source editor using the normal rule. Preserve origin/return URLs. |
| Future P4 city switch | Treat a city/context change as navigation. Warn Stay/Leave for any dirty editor before changing URL or context; never auto-save or change permissions. A city-bearing URL remains authoritative. |
| Cancel / programmatic push / successful-save redirect | Route through the same decision. Cancel is not an implicit discard. After an explicit confirmed save, allow its intended navigation only when all relevant work is confirmed; otherwise retain protection. |

Stay/Leave prompts must be accessible and unambiguous. Stay must not mutate
data. Leave must not suggest that unsaved work was saved. If any supported
route, history or browser exit cannot reliably warn, document and block
activation of the affected context-switching feature before P4.

## 4. Partial Save Contract

Treat metadata, relationships, each media/upload/attachment group, and
workflow state as separate domains whenever they can persist independently.

1. A domain becomes clean only after its own successful, valid server
   confirmation. The baseline advances only for that domain.
2. Confirmed metadata plus unsaved relationships is `partially saved` and
   still requires a warning. A persisted record with unsaved links is not an
   uncreated record; retain its ID and do not retry create.
3. If a delete-then-insert relationship replacement partially applies, report
   the relationship domain as failed or unconfirmed according to the response.
   Do not assume the previous set remains. Reload/reconcile before attempting
   an unsafe retry.
4. An upload may be stored even if the record update/attachment fails. Keep
   both outcomes distinct; do not silently delete a successfully uploaded
   object, mark it attached, or discard the selected file on navigation.
5. Saving one domain must not clear invalid input or dirtiness in another.
   Retrying relationships must not resubmit metadata; saving metadata must not
   imply relationship success.
6. If one operation is atomic only within a particular endpoint/RPC, its
   confirmation can clean only that endpoint's domain. Do not infer a
   cross-endpoint transaction.
7. Navigation warnings describe confirmed and unresolved domains separately.
   Leaving does not undo committed changes, complete missing changes, or
   convert an unknown outcome to a failure.

## 5. Retry-State Contract

- Preserve operation identity, exact payload/fingerprint, created record ID
  (when known), idempotency key and retry state for as long as the editor
  remains active.
- Retry only when the endpoint/service contract explicitly supports it.
  Moment's relationship saver requires the same idempotency key and exact
  snapshot/payload after an uncertain result. A changed payload cannot reuse
  that pending key.
- For helpers without idempotency (including delete/insert relationship
  replacement), do not automatically repeat an ambiguous request. Reload and
  reconcile the persisted state first; make any subsequent write a conscious
  new operation.
- Network interruption, timeout, malformed response and ambiguous server
  errors are `unconfirmed`, not proof of failure. Keep controls from issuing a
  duplicate write until the outcome is resolved or the defined safe retry is
  available.
- A definitive validation/authorization rejection is `failed`; preserve the
  user's inputs, present the server error, and allow correction when the
  existing workflow permits it. Do not retry rejected data automatically.
- If the user navigates away while retry-pending, warn that in-memory key and
  payload may be lost and that the server may already have committed. On
  re-entry, fetch persisted state and reconcile; never mint a fresh key and
  replay the old operation silently.
- A retry confirmation advances the baseline only after the expected
  operation/record/audit confirmation is validated. An error refreshing
  permissions after a confirmed lifecycle operation does not turn the
  lifecycle write back into an unconfirmed mutation; report the two outcomes
  separately.

## 6. Lifecycle Protection Rules

Applies to civic approve/hide/restore and the existing Story/Theme submit,
publish and freeze controls without changing their role/state rules.

- A lifecycle action is an independent server-authorized operation, not a
  form save. Its success never clears metadata, relationship or media dirty
  state.
- It may run only when the existing server-provided action state and server
  authorization permit it. The shell/coordinator never grants lifecycle
  authority.
- Do not blanket-disable currently permitted lifecycle actions merely because
  unrelated metadata is dirty. If the operation itself will navigate, reset
  the editor, or make local changes inaccessible, provide one explicit
  confirmation that explains both the lifecycle action and any work that
  would be abandoned. Do not stack a duplicate confirmation prompt.
- If a lifecycle operation does not navigate, retain the dirty form and its
  baseline after the operation; refresh server status/actions as today without
  overwriting local fields. Warn before any later navigation that would lose
  those edits.
- While the operation is in flight, prevent duplicate submission. A definite
  failure preserves dirty work. An uncertain result uses the retry rules and
  the operation's existing idempotency contract; do not auto-repeat.
- Story publish/freeze and Theme publish are governed workflow actions. Their
  unsaved local choices count as dirty; a confirmed publish/freeze only
  confirms the fields included in that action. Do not translate them into
  civic approve/hide/restore, change governance or infer publication from a
  shell state.

## 7. Story And Theme Protection Contract

### Stories

- Apply dirty tracking to both city-slug and already-protected `/admin`
  create/edit surfaces; keep their identity and authorization models distinct.
- Track content, metadata, media/sponsor fields, neighborhood selection,
  relationship selections and locally changed publish/freeze controls against
  their own persisted baselines.
- City Story flows can persist the story and relationships separately. A
  confirmed story write followed by relationship failure is partial, not clean.
  Protected Story flows use different `saveStory` paths; do not assume they
  have equivalent fields, relationship behavior or outcome confirmation.
- Preserve existing Story editorial governance and direct API/RLS outcomes.
  Do not recast Story publishing, deletion or freeze as civic lifecycle
  operations. Existing incomplete/broken field handlers or flows require
  separate resolution; protection work must not silently repair them or claim
  them validated.

### Theme

- Track each locally edited theme value against the last persisted draft (or
  published fallback when no draft exists). A persisted but unpublished draft
  is clean for navigation purposes; publication is a separate governance
  state.
- Track raw array-editor text and parse errors independently of the parsed
  theme object. Invalid JSON remains dirty even though `isEditing` may not
  reflect uncommitted raw text.
- Save Draft confirms only the saved draft; Publish confirms its own published
  state and draft-clearing result. Restore Defaults is a write operation; its
  result must be confirmed before treating the editor as clean.
- Preserve global/city theme permissions, draft/published distinctions and
  existing save/publish endpoints. Do not add City Context or new publishing
  authority through the protection coordinator.

## 8. Protection Surface Matrix

| Surface | Dirty sources | Partial-save sources | Retry / unknown state | Navigation risks | Required adapter/protection |
| --- | --- | --- | --- | --- | --- |
| **Places** | Name/slug/type/description, coordinates, years, neighborhood and any local media/metadata fields | Dedicated Place metadata/lifecycle API; no relationship editor on these forms | Existing Place UI has no general retry-state protocol; preserve current endpoint behavior and do not invent automatic retries | Cancel/list links, shell links, panorama manager, ingestion-origin paths, reload/back | Baseline all form fields; track save and lifecycle outcomes independently; protect shell/page/panorama and browser exits. P3.1 did not demonstrate this guard. |
| **Events** | Metadata/dates/tags, manual/automatic era selections, graph targets, thumbnail URL | Metadata, `event_eras`, civic graph each save separately; link replacement can partially apply | Generic mutation hook distinguishes some unconfirmed metadata outcomes; relationship replacement has no equivalent idempotency key | Cancel, list/detail, shell, panorama, relationship and history routes | Separate metadata, era and graph baselines; test automatic/manual era behavior, partial outcomes and no duplicate create. |
| **Neighborhoods** | Name/slug/description | Metadata only in editor; lifecycle is a separate operation | Generic hook tracks uncertain mutation results; no general editor dirty baseline | Cancel/list, shell, panorama, browser history/unload | Metadata adapter plus lifecycle-outcome state; no relationship state should be fabricated. |
| **Eras** | Name/slug/description/start/end year, including invalid local numeric input | Metadata only in editor; lifecycle separate | Generic hook tracks uncertain mutation result; no year-field dirty adapter | Cancel/list, shell, browser history/unload | Metadata/year adapter; preserve invalid text and independently validate year boundaries against current backend behavior. |
| **Artifacts** | Title/slug/type/description/year/tags, hero/360/media URLs, graph selections | Metadata, graph relationship replacement and media attachment/persistence may be separate | Generic hook covers metadata uncertainty; graph helper does not provide equivalent idempotent retry | Cancel/list/detail, shell, panorama, media navigation/history | Separate metadata/media/graph domains; track uploaded-versus-attached state and relationships independently. |
| **Entities** | Metadata, birth/death/year, era, tags, uploads/media, graph selections | Dedicated metadata/lifecycle API, upload endpoints/storage, and browser relationship writes | Entity request marks some outcomes unconfirmed; relationship/upload paths need independent reconciliation | Cancel/list/detail, shell, upload flow, panorama, history | Entity-specific adapter; track each upload, association, metadata and relationship confirmation without substituting generic civic behavior. |
| **Moments** | Title/body/time, spatial place/neighborhood/era selections, graph selections, 360 URLs | Metadata; typed snapshot endpoint; separate civic graph; individual domains can disagree | Dedicated idempotency key and in-memory pending snapshot; same payload/key only; changed retry blocked | Cancel, shell, panorama, back/reload/tab close; leaving can destroy retry key | Highest-risk adapter; preserve operation fingerprint/key, track typed and graph state separately, explicit partial/unconfirmed warning and reconciliation before changed retry. |
| **Stories** | City and protected editors: content, metadata, relationships, media/sponsor fields, publish/freeze controls | Story row and relationships can save separately; different code paths by route family | Current city flow has no general safe retry/idempotency contract; protected path differs | Cancel/save redirects, shell, panorama, view/list, history/unload | Separate adapters for each route family; track field domains and workflow intent; do not alter Story governance. |
| **Theme** | Parsed theme values, raw JSON-array text, invalid parse state, restore-default intent | Draft save, publish, restore defaults; raw editor text can differ from parsed value | Existing save errors are surfaced, but protection needs a confirmed persistence baseline per operation | Shell/navigation, city/theme route changes in future P4, reload/back/tab close | Theme-specific adapter over `ThemeState`; track raw and parsed values, draft and published baselines separately; no authority or context changes. |

## 9. Protection Architecture Recommendation

### Per-Editor Adapters

Each editor owns the facts only it can know: stable editor/record/city
identity, loaded baseline, normalized values, dirty domains, current operation,
confirmed outcomes, and retry context. Adapters register separate domains for
metadata, relationships, media/uploads and workflow fields as applicable.
Child editors (such as Theme's raw JSON input) report their own uncommitted
state. Create flows preserve a confirmed created ID when subsequent domains
remain incomplete.

### Shared Coordinator

Use one client-side navigation coordinator to aggregate registered editor
domains and perform Stay/Leave decisions. The coordinator is policy and
navigation plumbing, not a data layer. It does not interpret object payloads,
change API calls, save automatically or make authorization decisions.

### Mounting and Shell Integration

Mount protection independently from conditional shell chrome—e.g. at the
editor route-group/provider boundary—so it remains active when identity
loading fails and the shell is absent. The shell's links consult the same
coordinator as page navigation; they do not own dirty state. Route groups
continue to keep public detail outside the civic admin shell. Future P4 city
selection must use the same guard before changing URL/context.

### Registration and Aggregation

- Register sources with stable keys including editor type, city, record or
  create-session identity, and domain.
- Registration/update/unregistration is idempotent. Unmounting because the
  user navigated must not imply save or clear state before the coordinator has
  authorized the transition.
- Aggregate domain states without collapsing partial/unconfirmed/retry states
  into a boolean. Keep known-saved, dirty, in-flight and unknown domains
  visible to prompt logic and accessible status text.
- On a permitted Leave, stop guarding the outgoing instance only after the
  user's explicit decision; never mark it saved. New route data establishes a
  new baseline.

### Where Protection Does Not Live

Do not put dirty tracking in the identity endpoint, server-rendered identity,
RLS, mutation authorization, generic shell role/navigation logic, lifecycle
RPCs, or a global assumption that every object saves atomically. Do not
rewrite persistence APIs to make adapters look uniform. The coordinator cannot
prevent a browser or server operation from completing after an explicit exit;
it must describe that limitation and require reconciliation.

### Validation Gate Before P4

Before P4 City Context activation, implement and validate adapters for all
editable civic surfaces, both Story editor families, and Theme; test
same-document navigation, shell links, Cancel, programmatic redirects,
panorama paths, browser back/forward, reload, tab close and external
navigation in supported browsers. Cover partial saves, invalid inputs,
uploads, lifecycle operations and retry-pending Moments. No city switch may
activate where a supported path cannot reliably warn. Preserve current
authentication, authorization, workflow and URL behavior.

## Required Final Answers

1. **What constitutes dirty state?** Any user change from the persisted
   baseline, including invalid raw input, relationship/media changes, uploads
   and unsubmitted editable workflow fields.
2. **What constitutes partially saved state?** At least one independent
   domain is confirmed persisted while another remains dirty, failed or
   uncertain.
3. **What constitutes retry-pending state?** An unconfirmed operation with
   preserved retry context and a supported idempotent retry contract; Moments
   requires the same key and exact payload.
4. **When should navigation be blocked?** Block/intercept in-app navigation
   for dirty/partial work pending a Stay/Leave choice, and prevent ordinary
   in-app navigation/duplicate submissions while writes are in flight where
   practical. Use native unload warnings for browser exits.
5. **When should warnings be shown?** Dirty, partial, failed-with-dirty-input,
   saving where exit is unavoidable, unconfirmed or retry-pending work; the
   warning must state when some changes already committed or may have
   committed.
6. **Can lifecycle actions occur while dirty?** Yes, if the existing
   server-authorized action permits them; they never clear form dirtiness. If
   they discard work or navigate, use one combined confirmation, not duplicate
   prompts.
7. **What special rules apply to Moments?** Keep typed relationship snapshot
   and graph links separate; preserve exact idempotency key/payload; never
   retry changed data under a pending key; warn that leaving can lose retry
   context and require reconciliation.
8. **What special rules apply to Story and Theme?** Story needs separate
   adapters for city and protected workflows, preserving publication/freeze
   governance and relationship/media partials. Theme tracks saved draft,
   published baseline, raw array text and parse errors separately; no
   authority or City Context changes.
9. **What architecture should future civic editors follow?** Per-editor
   baseline/domain adapters register with a shared client coordinator mounted
   independently of fail-open shell chrome; the coordinator guards
   navigation but does not authorize or persist.
10. **What must be implemented before P4 City Context?** Tested dirty-state
    adapters and route/browser navigation protection for all applicable civic
    types, both Story editor families and Theme, including partial/unconfirmed
    writes and Moments retry; block activation on any unprotectable supported
    navigation path.

No implementation was performed.

This document defines the authoritative protection contract for future civic editors and City Context integration.

Future protection implementation remains unauthorized pending review.
