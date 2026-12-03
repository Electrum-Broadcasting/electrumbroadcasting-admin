# P3.2B Protection Infrastructure Implementation Plan

Status: planning only, 2026-12-03. The approved
[P3.2A Dirty-State Protection Contract](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md)
and [P3.1B identity contract](P3_1B_IDENTITY_CONTRACT_DECISION.md) are
authoritative. This plan specifies sequence and boundaries; it does not
authorize code changes or future civic integrations.

## Executive Recommendation

Build protection as a shared client-side coordinator plus object-specific
editor adapters. Mount protection independently of identity-loaded shell
chrome, and keep persistence, authorization, workflow and retry semantics in
their existing object-specific code.

Use **Places as the first end-to-end protection pilot**: it already owns the
civic shell routes, so it can validate shell/page navigation without changing
shell ownership; its forms have no relationship editor or media-upload
transaction. Its dedicated API is not the common civic mutation hook, so follow
it with Neighborhoods to validate the adapter against the shared
`useCivicObjectMutation` path. Neighborhoods is the simplest adapter; Eras is
similar but adds numeric/year validation. Roll each object separately.

Next implementation order should honor the accepted P3 sequence: Events,
Moments (isolated), Neighborhoods, Eras, Artifacts, Entities, then both Story
editor families and Theme before P4. This order may be amended only through
review of the authoritative P3 plan.

The largest unresolved technical gate is browser navigation. Wrapped links and
programmatic navigation can be guarded by application code; reload/close
warnings are browser-controlled and back/forward interception in Next.js
14.2.20 needs an actual supported-browser proof. Do not claim those paths are
reliably protected until tested.

## 1. Protection Architecture Inventory

| Component | Classification | Plan |
| --- | --- | --- |
| Domain state model (`clean`, `dirty`, `saving`, `saved`, `partially saved`, `failed`, `unconfirmed`, `retry pending`, `abandoned`) | Shared | Implement the P3.2A meanings and transitions. Keep state per independently persisted domain; derive editor aggregate state without collapsing partial/unknown results. |
| Adapter contract and registration | Shared mechanism; object-specific registrations | Provide stable editor/record/city/domain identity and idempotent register/update/unregister. Adapters supply baselines, dirty values, operation transitions and retry metadata. |
| State aggregation and navigation decision | Shared | Aggregate all mounted adapters, decide allow/block/prompt, preserve source state on Stay and mark nothing saved on Leave. |
| Confirmation/prompt UI | Shared mechanism; context-specific copy | Provide accessible Stay/Leave behavior and explain known committed, dirty and uncertain work. Retry-pending and partial-save prompts need state-specific details from adapters. |
| In-app navigation guard | Shared | Centralize guarded Link clicks and wrapped `push`/`replace`/Cancel/save-redirect calls. Audit every in-scope route for unwrapped navigation. Do not monkey-patch Next internals as a shortcut. |
| Browser unload integration | Shared, browser-controlled | Register native `beforeunload` only while unsafe state exists. Custom wording is not guaranteed. Verify actual behavior; do not claim guaranteed prevention of browser/OS termination. |
| Back/forward handling | Shared policy; implementation unknown pending proof | Investigate App Router behavior in the supported Next/browser matrix. Do not promise custom history cancellation or use a history-push loop without an accepted, tested design. |
| Per-domain baseline and comparison | Adapter-specific data; shared comparison support | Use adapter-provided normalized snapshots. Include invalid raw input and child-editor state. Do not make the coordinator understand civic schemas. |
| Save confirmation bridge | Shared interface; object-specific semantics | Adapters report operation start and definitive success/failure/unknown. A success advances only its domain baseline. Existing endpoints and confirmation shapes remain unchanged. |
| Retry context | Shared state slot/interface; object-specific protocol | Coordinator records pending/unknown state and blocks unsafe navigation; only the adapter knows if retry is supported, its key and exact payload. No generic retry executor. |
| Lifecycle interaction | Shared navigation coordination; object-specific workflow | Track in-flight status and guard any work-discarding transition. Existing permission/action decisions and confirmation logic remain object-owned. |
| Identity endpoint and shell display | Existing shared P3.1 infrastructure | Reuse unchanged. The protection provider must remain mounted when identity fails and `CivicShell` hides its chrome. |
| API, RLS, authorization, persistence transactions | Explicitly excluded | No server authorization or data writes move into the coordinator. No persistence change to simplify adapters. |
| Logging/telemetry of editor content | Explicitly excluded | Do not capture form payloads, private content or credentials in coordinator logs. Report only bounded state/error metadata if separately authorized. |

### Unknowns to Resolve in the Pilot

- Whether Next.js App Router 14.2.20 supports reliable back/forward blocking
  without unsupported history manipulation.
- Whether all relevant same-tab navigation paths can be routed through shared
  guarded primitives without changing existing navigation outcomes.
- Which browser versions are supported and whether their native unload warning
  meets the product's minimum protection threshold.
- How overlapping editor registrations behave in nested/child editor surfaces
  and whether any editor can have multiple independent dirty sources.

## 2. Coordinator Design Plan

### Responsibilities

The shared coordinator should:

1. Hold registrations keyed by editor identity and save-domain identity.
2. Aggregate domain state and produce a decision for a requested navigation:
   allow if clean; otherwise Stay/Leave; saving should block ordinary
   in-app navigation while it resolves; unconfirmed/retry-pending needs a
   stronger warning.
3. Offer the same decision to shell links, in-app page links, programmatic
   navigation, Cancel and save redirects.
4. Attach/detach the native unload warning while relevant unsafe state exists.
5. Preserve source registrations through a rejected navigation. A source
   unregistering after an accepted transition is not evidence that it saved.
6. Expose read-only status to prompt/accessibility UI; Leave abandons
   local-only state and does not undo committed data.

### Exclusions

The coordinator must not resolve identity, authorize a user, infer role or
city permissions, call an API/RPC, serialize civic forms, auto-save,
automatically retry, decide whether a lifecycle action is legal, or treat a
toast/navigation/local reset as persistence confirmation. It is not a
replacement for RLS or server guards.

### Mounting and Registration

Place the provider at an editor route-group boundary, outside any conditional
shell-chrome rendering. In the current P3.1 shell, identity is fetched in
`useEffect` and chrome is absent on failure; placing the coordinator inside
that conditional would silently disable protection for exactly those sessions.
The provider can wrap page children whether the shell is shown or not, while
public detail remains outside the admin editor provider unless it contains an
editable surface authorized separately.

Each adapter registers after its baseline is loaded and unregisters only when
the editor is truly leaving/unmounting. A navigation guard must run before
unmount; cleanup must not clear state early enough to bypass the decision.
Use stable keys (surface, city, record/create instance, domain) and avoid
transient rerenders creating duplicate registrations.

The provider should expose a narrow interface: register/update domain state,
report operation transitions, and request a navigation decision. It should
not expose an API client or mutable persistence state to arbitrary shell
components.

## 3. Adapter Strategy Plan

All adapters follow P3.2A domain-baseline and state rules. These entries are
planning requirements, not changes to existing workflows.

| Surface | Dirty sources / domains | Retry and partial-save semantics | Lifecycle interaction |
| --- | --- | --- | --- |
| **Places** | Create/edit form fields; track metadata as a domain. A list has no editor state. | Dedicated Place endpoints; no relationship editor in these pages. An ambiguous response is not a safe automatic retry unless the existing API proves otherwise. | Existing Place action path remains separate. Lifecycle success does not clean metadata. |
| **Neighborhoods** | Name/slug/description metadata. | Shared civic-object mutation hook; no relationship domain. | Common lifecycle hook, track in-flight/result without changing server action flags. |
| **Eras** | Name/slug/description and start/end year; retain invalid raw numeric values. | Shared civic-object mutation hook; no relationship domain. | As Neighborhoods; no assumption that a changed year range is valid until existing server validation confirms it. |
| **Events** | Metadata/dates/tags, era selection, graph links and thumbnail input as separate domains. | Metadata, `event_eras` and graph writes are separate; link replacement can partially apply. No automatic replay of ambiguous non-idempotent relationship writes. | Existing civic lifecycle hook; status success does not confirm metadata or links. |
| **Artifacts** | Metadata, year/tags, media URL/attachment values and graph links separately. | Metadata, graph replacement and any media persistence may have independent outcomes. Retain record ID after confirmed create; never recreate to retry links. | Common lifecycle hook; never use lifecycle success to clear media/relationship dirtiness. |
| **Entities** | Metadata/era, each upload/media domain and graph relationships separately. | Dedicated Entity API plus upload and browser relationship paths; adapter must preserve each actual confirmation contract. | Page has dedicated lifecycle client/handler. Keep its action flags and outcomes distinct. |
| **Moments** | Metadata/time, typed era/place/neighborhood snapshot, civic graph and media separately. | Preserve snapshot fingerprint, idempotency key and pending state. Only retry identical payload/key; typed success plus graph failure is partial. | Common civic lifecycle hook is separate from pending relationship retry; do not clear or discard retry state after lifecycle success. |
| **Stories (city + protected)** | Separate adapter for each route family; track content, metadata, media/sponsor, relationships, and publish/freeze fields. | City and protected paths differ. Story row and relationships may be separate. Existing broken/incomplete handlers need separate resolution before claiming coverage. | Preserve editorial governance; do not map publish/freeze/delete to civic lifecycle. |
| **Theme** | Parsed theme values, raw JSON-array text/parse errors, draft and published baselines separately. | Save draft, publish and restore defaults are distinct writes; confirm each before advancing only its own baseline. | Preserve current theme permissions and draft/publication semantics. |

Adapters must report source and per-domain detail sufficient for prompts
without sending form content to the coordinator. Loading/incomplete baselines
must not register as clean. Each object gets tests for revert-to-baseline,
failed save, confirmed save of one domain, and partial/unknown outcomes that
apply to its existing APIs.

## 4. Pilot Adapter Recommendation

| Question | Finding |
| --- | --- |
| Simplest adapter by editor state | **Neighborhoods**: metadata only, no relationship or inline media domains, and it uses the common `useCivicObjectMutation` hook. |
| Best first end-to-end infrastructure pilot | **Places**: list/create/edit already have P3.1 shell ownership, making it possible to validate provider + guard + shell links without changing shell ownership or integrating a new civic object. Forms have no relationship editor. |
| Lowest rollout risk | **Places**, because shell identity, route groups and public-detail boundary already exist and no object integration is being added. Its dedicated API makes it less representative of generic-hook adapters, so Neighborhoods must follow as a distinct compatibility check. |
| Recommendation | Implement the coordinator with a **Places adapter first**, then Neighborhoods to test the shared civic hook, then Eras separately. Do not combine Neighborhoods and Eras in one release. |

The Place adapter must not be used to claim relationship, upload or generic
retry support. Its first-pilot validation is deliberately narrow: metadata
baseline, create/edit state, operation confirmation, shell/page navigation
guard, public-detail exclusion and identity-failure independence.

## 5. Navigation Protection Plan

| Path | Planned support | Implementation constraint |
| --- | --- | --- |
| Shell navigation | Supported | Route shell links through the shared guard. Coordinator remains active even when fail-open identity hides shell chrome. |
| Page `<Link>` navigation | Supported when application-managed | Use guarded link primitive or a common click handler that preserves modifier/new-tab semantics, download links, external destinations and default browser behavior when allowed. Inventory and migrate in-scope links. |
| Programmatic `router.push` / `replace`, Cancel and post-save redirects | Supported when routed through wrapper | Add/use one guarded navigation function and migrate all in-scope calls. Confirmed save redirects may bypass the discard prompt only for domains actually confirmed. |
| Browser back/forward | Needs investigation | App Router popstate behavior is not established by existing tests. Prototype against supported Next/browser versions; do not assume `beforeunload` fires for SPA history. If reliable Stay/Leave cannot be demonstrated, block P4 context switching and document the limitation. |
| Reload, close tab, same-tab external navigation | Best-effort supported by native browser warning | `beforeunload` prompt is browser-controlled, text is not customizable and may be suppressed (especially some mobile/termination paths). Test actual supported browsers; never promise prevention of OS/browser kill. |
| Open another tab/window | No source-tab block required | The current editor remains mounted; preserve normal new-tab behavior. |
| Panorama links | Supported for in-app navigation | Route through the common guard when leaving a dirty editor. Do not change panorama endpoint authorization or ownership. |
| Ingestion-origin links | Supported at the editor boundary | Preserve existing return/origin URLs. An incoming link does not itself abandon editor state; a later same-tab departure from an editor uses the normal guard. |
| Future City Context switch | Reserved; no implementation in this phase | Must ask before changing URL/context when any source is dirty/partial/unknown. URL city remains authoritative; context never changes authorization. |

### Navigation Inventory Gate

Before coding the guard, inventory every relevant `Link`, direct anchor,
`router.push`/`replace`/`back`, form action redirect, `window.location`,
panorama route and shell navigation path. Unwrapped paths are bypasses. Keep
external/new-tab semantics intact. Do not globally patch private Next router
internals unless separately justified and proven stable.

## 6. Retry Infrastructure Plan

### Reusable Infrastructure

- Represent operation state (`idle`, `saving`, `failed`, `unconfirmed`, and
  optional `retry pending`) at the adapter/domain boundary.
- Expose a safe-to-leave decision and explanation to the coordinator.
- Prevent duplicate submit while the same operation is active or unresolved.
- Preserve operation labels and a bounded indication of confirmed domains;
  never keep arbitrary payloads in shared coordinator state.
- Support an adapter-provided retry capability descriptor, not a generic
  request replay mechanism.

### Object-Specific Behavior

- **Places:** preserve only outcomes its dedicated API confirms. No generic
  replay should be introduced.
- **Events/Artifacts/Entities:** relationship replacements and uploads do not
  become idempotent by registering with the coordinator. Unknown results
  require reload/reconciliation or their existing explicitly safe operation.
- **Moments:** only object with a demonstrated pending idempotency key and
  same-payload retry contract in this scope. The adapter retains exact
  snapshot/fingerprint/key while mounted; changed payload with pending key is
  blocked. Leaving after explicit warning loses in-memory retry context and
  requires reconciliation on re-entry.
- **Stories/Theme:** use current save behavior; no retry key is inferred.
  Ambiguous writes remain unconfirmed until state is fetched/reconciled.

No persistent retry queue, background retry, automatic replay, new API,
database idempotency mechanism or modified endpoint is in scope. Any such
capability requires a separate proposal and authorization.

## 7. Lifecycle Interaction Plan

1. Operation availability and permission remain exactly where they are today:
   server action flags, route handlers, RPC and current governance.
2. Starting approve/hide/restore/submit/publish/freeze sets the relevant
   operation to `saving` and suppresses duplicate submits.
3. If an operation will discard editor data or navigate, combine its existing
   confirmation with a clear statement about unsaved work; do not show
   duplicate prompts. Stay cancels the operation; Leave does not auto-save.
4. A confirmed lifecycle action advances only its own workflow/status domain.
   Dirty metadata, links and media remain dirty. A failed operation retains
   local work; an ambiguous result follows object-specific retry rules.
5. If the operation stays on the page, refresh server status/actions as the
   current flow does, without replacing form values or baselines.
6. Story and Theme publish/freeze are not civic transitions. Their existing
   save/publish authority and semantics remain independent.

## 8. Protection Test Strategy

### Unit Tests

- Coordinator registration/update/unregister, stable source keys, duplicate
  operations and aggregate state transitions.
- Dirty normalized equality, revert-to-baseline, invalid raw fields and
  independently saved domains.
- Stay retains state; Leave never reports saved; partial-save messages name
  known domains without leaking form values.
- Retry-pending leaves only by explicit decision; same key/payload preserved;
  changed Moment payload rejected by adapter, not generalized in coordinator.
- Lifecycle success/failure/unknown does not clear unrelated domain dirtiness.

### Component and Integration Tests

- Provider remains active when identity endpoint returns 401/403/500, network
  failure, timeout or malformed response; page remains usable and no shell is
  required for the guard.
- Shell links and page links call one guard; modifier-click/new-tab and
  external-link semantics remain unchanged.
- Programmatic Cancel and `router.push`/`replace` are guarded; successful
  confirmed-save redirect only clears its confirmed domains.
- Place integration exercises current shell route groups/public-detail
  exclusion with the adapter; Neighborhoods then proves common-hook behavior.
- Fake endpoint/store tests for each object's separate save domains and
  server-confirmation semantics. Keep these distinct from auth/permission
  tests.

### Browser Tests and Manual Validation

- Use real supported browsers for Stay/Leave on shell navigation, page links,
  Cancel, programmatic navigation, browser back/forward, reload, tab close,
  same-tab external links and panorama paths.
- Verify native unload warning presence where supported, without asserting
  custom wording. Test browser/mobile limitations and record unprotectable
  exits.
- Verify prompt keyboard/screen-reader behavior, focus return on Stay,
  responsive shell behavior and no content remount/loss after identity
  success/failure.
- Exercise dirty, partial, save-in-flight, definitive failure, unknown result,
  Moment retry-pending and lifecycle-in-flight states in browser workflows.
- Test Create flows after confirmed object creation but failed relationship or
  media sub-save; no duplicate object creation.
- Run existing civic mutation/client, Entity, Moment, panorama/hotspot,
  authentication and ingestion regressions. Build/type-check on every unit.
- Compare role/assignment and direct API outcomes before/after; these are
  parity checks, not permission redesign.

The current repository has Node `node:test` client/mutation/integration tests,
but no in-scope browser protection suite is established by this assessment.
Select or authorize browser tooling in the implementation phase if needed; do
not treat unit mocks as browser navigation evidence.

## 9. Rollout Strategy

All steps below are proposed independently deployable units after separate
implementation authorization. P3.2B itself changes no files besides this plan.

| Step | Scope | Go/no-go and rollback boundary |
| --- | --- | --- |
| **P3.2B.1 Infrastructure** | State/domain model, adapter registration, aggregation, accessible decision UI, guarded navigation API, unload bridge; unit tests only before adapters. | No object workflow changes. Go only when transitions and clean/dirty/partial/unknown cases pass. Roll back coordinator as a unit before any adapter consumes it. |
| **P3.2B.2 Pilot adapter** | Places create/edit (and any tracked Place form surface), provider at existing route-group boundary, shell/page/Cancel/programmatic guard integration. Do not change route ownership, identity endpoint, mutations, permissions or public detail. | Gate on the Place matrix, shell-hidden/identity-failure behavior, public detail, direct links and browser checks. Roll back adapter/provider consumer together; keep P3.1 shell and APIs. |
| **P3.2B.3 Shared-hook check** | Neighborhoods adapter; compare hook success/failure outcomes and navigation behavior to Places. | Independent slice and rollback; no combined Neighborhood/Era deployment. |
| **P3.2B.4 Civic sequence** | Per-object adapters for Events, Moments (isolated), Neighborhoods/Eras as ordered by the accepted P3 plan, then Artifacts and Entities. | One object per deployable wave; object-specific gates in the accepted P3 plan. Keep shared coordinator while any released adapter depends on it. Do not alter shell ownership in this planning phase. |
| **P3.2B.5 Editorial adapters** | City and protected Story editors as separate adapters; Theme as a separate draft/publish adapter. | Must preserve editorial/theme authority; resolve or explicitly block pre-existing incomplete handlers before claiming a flow protected. Complete before P4. |
| **P3.2B.6 P4 gate** | No City Context until all required adapters and navigation/browser paths pass. | No P4 selector/context behavior in P3.2B. Roll back/disable P4 atomically if any path bypasses protection. |

Each wave records artifact/SHA, deployment, route/provider ownership and
rollback procedure. Rollback removes adapter consumers before shared
infrastructure; it never reverts persisted records, uploads, relationship
changes, audit history or an operation that may still complete. Reconcile
unknown outcomes against existing records before retrying.

## 10. P4 Readiness Assessment

### Completed Prerequisites

- P3.1 identity-delivery contract and asynchronous shell presentation are
  accepted and tested in a synthetic session matrix.
- P3.2A defines state, navigation, partial-save, retry, lifecycle and
  shell-independent protection behavior.
- The architecture boundary is defined: shared coordinator, per-editor
  adapters, existing authorization and persistence paths.

### Remaining Before P4

- Implement and unit/component/integration-test the coordinator and
  navigation decision flow under separate authorization.
- Implement/test the Places pilot adapter, then every required civic adapter:
  Places, Events, Neighborhoods, Eras, Artifacts, Entities and Moments.
- Implement/test adapters for both city and protected Story editor families
  and Theme; preserve their separate workflows.
- Prove same-document navigation protection for all relevant links, shell
  navigation, Cancel, programmatic redirects and panorama paths.
- Establish supported-browser evidence for back/forward, reload, tab close
  and external navigation. If a supported path cannot reliably warn, block
  P4 context switching on that surface and document the limitation.
- Validate partial saves, uploads, lifecycle operations, unknown outcomes and
  Moment same-key retry behavior with each existing API's actual contract.
- Run full role/assignment and direct-route/API parity checks; maintain URL,
  identity, permission and workflow behavior.
- Only after protection is complete may P4 separately implement its
  authorized-city mapping, URL precedence, selector and city-switch warning.

### Blocked Items

All coordinator, adapter, navigation, browser-hook and P4 work remains
unauthorized by this planning document. P4 is not ready: no dirty-state
infrastructure or adapters have been implemented, and browser history/unload
behavior is not proven. Approval of this plan is not authorization to begin
implementation.

## Required Final Answers

1. **What infrastructure is shared?** Domain state model, registration,
   aggregation, prompt/decision flow, guarded navigation interface and
   best-effort unload bridge; no API or authorization logic.
2. **What remains adapter-specific?** Baseline normalization, dirty sources,
   independent save domains, confirmation semantics, media/relationship
   partials, lifecycle state and retry keys/payloads.
3. **Which editor should become the protection pilot?** Places, because its
   shell is already integrated, its public detail is isolated, and it has no
   relationship editor. Neighborhoods is the simplest adapter and should
   follow to validate the shared civic hook.
4. **Safest rollout sequence?** Infrastructure → Places adapter → one
   object-specific adapter per wave, following accepted P3 order → Story and
   Theme adapters → P4 gate. Keep Moments isolated and Neighborhoods/Eras
   separate.
5. **What browser behaviors can reliably be protected?** App-managed links
   and programmatic routes can be guarded when all paths use the shared
   wrapper. Reload/close/external exits rely on browser-controlled,
   best-effort `beforeunload`. Back/forward reliability in Next 14.2.20 needs
   browser proof; do not claim it until passed.
6. **What Moment behavior remains unique?** Typed relationship snapshot,
   idempotency key, exact-payload retry, changed-payload block, in-memory
   retry context and partial success across typed and graph writes.
7. **What must be validated before broad rollout?** Coordinator transitions,
   shell-hidden behavior, all navigation paths, per-domain partial/unknown
   outcomes, lifecycle separation, object-specific retries, supported-browser
   history/unload behavior, and role/direct-API parity.
8. **What remains before P4 City Context?** Implement and validate all civic,
   Story and Theme adapters and demonstrate navigation protection on supported
   paths; resolve or block any browser path that cannot reliably warn.

No implementation was performed.

This document defines the implementation strategy for protection infrastructure only.

Protection implementation remains unauthorized pending review.
