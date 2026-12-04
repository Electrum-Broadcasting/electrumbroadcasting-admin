# P3.2B.8A Moments Integration Decision

## Status and authority

This decision brief resolves the design choices identified in the accepted
[Moments readiness review](P3_2B_8_MOMENTS_READINESS_REVIEW.md). It does not
implement or authorize implementation. The
[P3.2A protection contract](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md),
P3.2B infrastructure and P3.1B identity contract remain authoritative.

**Decision:** use the existing Moment saver as the sole authority for typed
retry identity; correct the shared coordinator's repeated-unknown state
handling in a separately authorized change; verify ambiguous graph writes
before a new write; and show confirmed and unresolved work simultaneously.
The decisions define the eventual adapter scope, but Moments is **not ready
to implement under the current no-implementation authorization**. The
coordinator fix, saver observation interface, graph retry guard and their
validation require a subsequent explicit implementation authorization.

## Retry Context Ownership

| Information | Authoritative owner | Protection integration |
| --- | --- | --- |
| Typed request key, validated fingerprint, exact snapshot, Moment ID, city ID, uncertainty | The instance of [Moment relationship saver](lib/moments/relationshipClient.ts) that dispatched the request. | A future read-only observation interface provides the real key and fingerprint, operation identity and pending state. The saver retains the exact payload and performs the retry; the coordinator's copies are observational, not a second authority. |
| Completed typed result and its fingerprint | The same saver and its existing completion cache. | Observe confirmed completion; preserve the cache across a later graph failure. Do not clear it until the existing sequence's successful completion or explicit reconciliation/abandonment makes that safe. |
| Created record ID and metadata confirmation | The create mutation/page instance, currently [`useCivicCreate`](hooks/useCivicObjectMutation.ts). | Observe and retain the actual confirmed ID and metadata boundary while mounted; never make the retry key an ID or infer a created ID from a slug. |
| Draft selections and initial snapshot | The editor and its loaded snapshot. | Keep draft and original pending request distinct; do not overwrite hidden entity roles or stories. |
| Displayed domain status and navigation decision | Protection coordinator and adapter, derived from operation observations. | They do not generate keys, reconstruct payloads, dispatch retries or independently declare a request complete. |
| Receipt and committed write | The server RPC's idempotency receipt and transaction. | The client key and exact request enable supported replay; the receipt does not recover an in-memory key lost on exit. |

Today the saver exposes only `hasPending`, `save` and `clearCompleted`, not
the key or fingerprint. The future observation interface must expose a
read-only snapshot of the actual pending operation, with stable identity
through repeated uncertainty; no replacement key, parallel retry cache or
changed payload is permitted. An observation copy may contain the identifiers
needed for diagnostics and coordinator state, but it does not become a
second source of retry authority. Do not persist or log the full snapshot or
key merely to drive the UI.

## Coordinator Compatibility

**Choose A: correct the shared state-machine validation**, rather than
avoiding a real outcome or inventing a Moment-only retry state. Specifically,
permit the existing retry context on `unconfirmed` after a retry in flight;
retain it unchanged when `unknown` is received, then return to
`retry-pending` with that same context. The first unknown has no coordinator
retry context until the adapter observes the real saver-owned context. A
subsequent pending event must not replace an already retained key or
fingerprint. Confirmation or verified reconciliation clears the context;
explicit abandonment ends the editor instance.

Expected transitions:

1. `begin` -> `unknown` -> `retry-pending` with the saver's real context.
2. `retry-started` -> `saving` retains that context.
3. If retry is uncertain, `unknown` -> `unconfirmed` retains the same
   context -> `retry-pending` with the same context. Repeat as necessary.
4. On validated confirmation, `confirm` advances only the typed baseline.
   On verified reconciliation, resolve according to actual evidence.
5. A definitive error on an initial attempt with no earlier uncertainty can
   be `failed`. A definitive error after earlier uncertainty does **not**
   prove the earlier attempt failed: return to `unconfirmed` / `retry-pending`
   with the original context, consistent with the saver. Never use `fail`
   to erase it.

The [current transition and validation](lib/protection/state.ts) do not
permit step 3 through the coordinator; the accepted readiness review
reproduced the resulting exception and stuck `saving` state. This is a
required shared infrastructure correction **for the selected design**, not a
change made or authorized here. Tests must exercise real coordinator events,
context identity, repeated unknown results, later definitive errors, success,
reconciliation and navigation while saving and pending. The coordinator
reflects outcomes; only the saver decides whether and how to retry.

## Graph Retry Decision

**Verify before retry.** The civic graph replacement is separate from the
typed idempotent RPC and has no equivalent retry key. After a dispatched graph
write with an ambiguous or potentially partial outcome, show it as
`unconfirmed`; do not automatically retry, reuse the typed key, or offer an
immediate duplicate replacement. Preserve the desired graph selection and the
confirmed typed result.

Verification must obtain a complete, fresh graph state under existing access
controls and compare it with the intended replacement. A response alone is
not sufficient proof if the earlier request could still complete later, the
read is incomplete, or concurrent changes make the outcome indeterminate.
Only when the earlier operation is known settled and the observed state is
adequate to resolve the uncertainty may the user deliberately initiate a new
replacement using the reconciled state; if the intended state is already
established, do not issue a duplicate write. If those conditions cannot be
established, remain unconfirmed, explain the limitation and block another
write pending an appropriate verification or operational resolution. A failed
read is not verification. Do not silently overwrite concurrent changes.

A definitive pre-dispatch failure may be presented as failed and corrected
without treating it as a committed graph mutation. A response after a
delete/insert sequence is not automatically proof that *no* changes
occurred; use the actual boundary and evidence. This decision intentionally
changes today's offered immediate graph retry for ambiguous outcomes, as
required by P3.2A. It is an adapter safety behavior decision, not a change to
the graph persistence API, authorization or typed saver. Its future
implementation requires explicit authorization; no such behavior is changed
in this phase.

## Partial Save Visibility

Represent state **per domain plus a simultaneous aggregate**, not as a single
message that hides other outcomes. When one part of the current multi-domain
workflow is confirmed and another is dirty, failed or unknown, visibly state
that some work is saved and some remains unresolved. List the relevant
domains and their actual outcomes in the editor and in the navigation warning:

- Metadata and media URLs: confirmed together only after their shared write
  confirms; distinguish any later local edits from the last confirmed values.
- Typed relationships: saved, dirty, saving, failed, or **retry pending
  (outcome unknown; same request may be retried)** as applicable.
- Civic graph: saved, dirty, failed, or **unconfirmed; verify before a new
  write**. Do not label it retry pending merely because the typed RPC is
  idempotent.
- Lifecycle: report its own result, without implying a form save.

When metadata and typed links are confirmed but the graph is unconfirmed,
show both confirmed domains and the unknown graph, including that leaving
does not undo confirmed changes. When a confirmed domain is edited again,
show the confirmed earlier write **and** the current unsaved edit; do not
claim the current value is saved. Retry-pending and unconfirmed warnings must
also state that the server may have committed and that leaving can lose
in-memory context. Saving remains the highest-priority navigation block, but
does not erase other domain facts.

The [current aggregation](lib/protection/state.ts) uses current `saved`
status rather than `hasConfirmedWrite`, and the
[default prompt](lib/protection/policy.ts) gives retry/unknown precedence
without domain detail. The selected design is an adapter-level
workflow-scoped presentation using actual confirmed-write evidence and
current per-domain state, including in its guard prompt; it must not rely
solely on `isPartiallySaved` or blindly treat an unrelated old lifecycle
success as a partial form save. No shared aggregate rewrite is required by
this decision, but the result must be tested against P3.2A.

## Created-ID Handling

Once create returns and validates an ID, metadata and its submitted media URLs
are confirmed, even if a subsequent snapshot load, typed write or graph
replacement fails. Retain the actual ID in the mounted editor, show the
record as created with remaining relationship domains unresolved, and do not
submit another create. Capture that boundary before the outer create
observer's all-links completion; the current callback does not expose it
separately. A future narrow observation change is needed, without changing
the request or create semantics.

While mounted, preserve the ID, local draft, typed pending context and
completed typed cache. On explicit leave, warn what is already saved and
what can be lost. The database record and any committed relationships
survive; in-memory ID, draft, pending key/snapshot and cache are not
guaranteed to survive navigation, reload or tab close. This decision does not
add durable local storage.

On re-entry, locate the record using a confirmed ID when available or an
authorized manual lookup and fetch complete current state. Reconcile
uncertain work explicitly before further unsafe writes; if the record or
outcome cannot be established, leave it unresolved and do not silently
create a new record or replay with a fresh key. If the original create
itself is unconfirmed and no ID was received, do **not** represent metadata as
confirmed or assume absence from a search proves that creation failed.

## datetime-local Clarification

**Exception 001 as currently written does not cover `datetime-local`:** its
scope is HTML number inputs. Exception 002 covers native date inputs; this
decision interprets its existing native-date-control limitation as including
the date-and-time browser control `datetime-local`, for the same
unobservable-invalid-input constraint. This is a clarification of
application to this control, not a new exception or a claim that Exception
001 already has broader wording.

For the [Moment time control](components/moments/MomentTimelineForm.tsx),
track observable value changes and browser validity signals where available.
Preserve current time conversion, validation and precision behavior; test
baseline comparison with existing timestamps and time zones. Exact rejected
raw text that the browser does not expose cannot be guaranteed to be tracked.
The uncontrolled 360 URL entry is an ordinary observable text input and is
not covered by this limitation; its uncommitted text must be protected.

The proposed unified browser-controlled-input wording captures the intended
observability limitation **if** paired with explicit examples and a statement
that it does not weaken protection for observable input. However, it would
broaden the published Exception 001 and must not silently supersede or delete
Exception 002 or its existing references. This brief leaves the contract
unchanged as instructed; consolidation or broader applicability beyond the
existing number/date exceptions requires separate contract authorization. No
new exception is required for the selected `datetime-local` interpretation.

## Navigation Decision

These are requirements for a future adapter, not claims about current Moment
behavior. With retry pending or an unconfirmed outcome:

| Navigation | Decision |
| --- | --- |
| Cancel, page links, panorama links, programmatic push/replace, or future shell link | **Warn** with explicit Stay / Leave. Stay preserves local state and retry context. Leave is allowed only after explicit confirmation; explain possible committed writes and lost context. Future shell links must use the same coordinator if separately integrated. |
| Successful-save redirect | **Warn** rather than redirect silently if another domain remains unresolved; allow without a prompt only when no protected work remains. |
| Reload / tab close | **Warn best effort** using conditional native `beforeunload`; browser controls wording and may suppress it. The application cannot guarantee blocking or preserve in-memory context after exit. |
| Back / Forward | **Warn and allow Stay / Leave** as the contract target, preserving history semantics. Current shared boundary does not reliably intercept these paths; actual browser/Next.js verification is required. Do not claim supported until verified. |
| A write actively saving, including an in-flight retry | **Block ordinary in-app navigation and duplicate submits** where practical. Browser unload is best-effort warning, not a guaranteed block. After an uncertain response, the warning rules above apply. |

No automatic save or retry is triggered by navigation. Leave does not cancel
or undo a server operation. On re-entry, use fresh state and explicit
reconciliation. If supported exits cannot reliably warn, document the gap
and block activation of affected context switching before P4 as required by
P3.2A. Browser/history and live-role verification remain open validation
gates, not accepted evidence of support.

## Adapter Scope Approval

The following is the **approved design scope for a future authorization**,
not authorization to implement now:

1. Register stable source and domain keys for metadata and media URL
   comparisons, complete typed snapshot, civic graph and lifecycle. Metadata
   and media URLs share one actual persistence boundary and advance together
   on its valid confirmation. Do not fabricate an upload domain.
2. Track observable local edits and uncommitted URL text; load full typed and
   graph baselines before enabling their edits. Preserve hidden typed links and
   role values. Confirm each operation independently, including the
   create-ID boundary and typed success before graph outcome.
3. Add a narrow read-only saver observation interface and the selected
   coordinator validation correction in a separately authorized change.
   Keep the saver authoritative for keys, exact payload, changed-payload
   restriction and completed cache. Preserve typed retry semantics.
4. Apply the graph verification decision and workflow-scoped partial-save
   presentation above; make the intentional graph retry-availability change
   explicit. Preserve existing server endpoints, authorization, RLS,
   lifecycle and identity behavior.
5. Guard current editor navigation and any separately introduced shell
   navigation. Implement and verify the specified unload and history
   behavior without changing destinations or public detail routes.
6. Prepare rollback covering the adapter, saver observation and coordinator
   changes as separately identifiable units, with dependent changes reverted
   together in reverse dependency order. Never roll back previously committed
   server data or alter existing relationship receipts.

Before any implementation, obtain explicit authorization for the adapter,
the shared coordinator correction and the narrow integration changes,
including the intentional graph retry guard. Before acceptance, test the
state machine through the coordinator; original-key/payload retries and
changed-payload rejection; incomplete loads; partial saves including re-edit
and create ID; graph verification including incomplete reads and concurrency;
uncommitted URL text; lifecycle independence; identity/role and URL parity;
and real browser navigation, unload and date/time behavior. A supported
history implementation and live-role/browser results are not established by
this document.

## Required answers

1. **Retry identity owner:** the Moment relationship saver; the create
   mutation/page separately owns the created ID.
2. **Coordinator interaction:** observe the saver's real context; correct
   repeated-unknown validation and preserve context through retries. Do not
   generate or dispatch a second retry identity.
3. **Ambiguous graph retry:** verify a settled, complete outcome before a
   conscious new write; otherwise remain unconfirmed.
4. **Partial save:** display confirmed and unresolved domains together,
   including earlier confirmed values when later edits are dirty.
5. **Created but unfinished:** confirmed record and metadata/media plus
   separately unresolved relationships, retaining the created ID in memory.
6. **Exception 001:** no; it currently covers number inputs. Interpret
   Exception 002's native date-control limitation as covering
   `datetime-local`.
7. **New exceptions:** none required for this decision; the contract is
   unchanged.
8. **Infrastructure changes:** yes, the chosen coordinator correction is
   required in a future separately authorized implementation.
9. **Architecture changes:** yes, a narrow integration/interface change is
   required to observe the real saver context and create confirmation; no
   new protection architecture or persistence protocol is proposed.
10. **Ready:** design choices are resolved, but implementation is not yet
    authorized and the current coordinator is not ready unchanged.
11. **Remaining blockers:** separate implementation authorization; delivery
    and validation of the coordinator fix and observation boundaries; graph
    verification/guard; domain-specific partial-save presentation; and
    browser/history and live-role validation before acceptance.

No implementation was performed.

This document resolves the architectural decisions required for Moment protection.

No protection infrastructure, retry behavior, workflow behavior, authorization, or City Context behavior was changed.
