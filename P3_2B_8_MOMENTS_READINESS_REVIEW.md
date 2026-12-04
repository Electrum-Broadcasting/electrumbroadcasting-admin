# P3.2B.8 Moments Protection Readiness Review

## Decision

**Not ready for implementation under the current, unmodified integration
interfaces and standard coordinator transitions.** The protection contract
can express the intended Moment behavior, but the existing saver does not
expose its real retry context to an adapter and a repeated uncertain retry is
rejected by the coordinator. The partial-save aggregation and prompt also need
an explicit design resolution. The safe handling of an uncertain civic graph
write conflicts with the current UI's offered retry and requires a separately
approved behavior decision.

This is a readiness assessment, not authorization to change code, the
contract, or existing behavior. [P3.2A](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md)
remains authoritative.

## Moment Architecture Inventory

| Concern | Current implementation and boundary |
| --- | --- |
| Metadata | Title, slug, body and `moment_time` are saved through the existing civic create/metadata mutation. Edit has a separate **Save Metadata** action. |
| Media | `thumbnail_360_url` and `inline_360_urls` are URL values in the same metadata create/PATCH, not a separate media save or upload. The edit page links to separate panorama management; its own persistence is not part of this editor's save. |
| Typed relationship snapshot | A complete snapshot includes entities and their roles, eras, places, neighborhoods and stories. Edit changes eras, places and neighborhoods while retaining loaded entities/roles and stories. The dedicated Moment relationship endpoint saves the complete snapshot atomically via an RPC. |
| Civic graph | The `RelationshipSelector` handles event, entity, artifact and story graph links via a separate civic relationship replacement. This is not the typed snapshot RPC and is not part of its idempotent transaction. |
| Lifecycle | Existing civic lifecycle actions and server-provided action flags are separate from metadata and relationship saves. |
| Retry and idempotency | A page-owned relationship saver retains an in-memory pending key, exact snapshot, IDs, fingerprint and uncertainty flag; it also caches a completed typed result until the full relationship sequence succeeds. The RPC keeps an idempotency receipt. |

Evidence: [create page](app/%5BcitySlug%5D/moments/create/page.tsx),
[edit page](app/%5BcitySlug%5D/moments/%5BmomentSlug%5D/edit/page.tsx),
[Moment media form](components/moments/Moment360Form.tsx),
[snapshot schema](lib/moments/relationships.ts),
[relationship client](lib/moments/relationshipClient.ts),
[relationship endpoint](app/api/admin/civic-objects/%5BobjectType%5D/%5BobjectId%5D/relationships/route.ts)
and [RPC](supabase/migrations/20261118184000_admin_replace_moment_relationships.sql).

## Domain Assessment

| Domain | Independent persistence? | Protection implication |
| --- | --- | --- |
| Metadata and media URL values | **One shared write**, including on create. | Metadata and media can have separate dirty comparisons, but a confirmed shared write must advance both submitted baselines together. Do not invent an upload/attachment success or independently saved media operation. |
| Typed snapshot | Yes; one atomic, idempotent RPC for all five typed families. | Track its complete snapshot and preserve hidden values. A successful typed save does not confirm the graph. |
| Civic graph | Yes; a separate delete/insert replacement without the typed RPC's idempotency protocol. | Track separately from the typed snapshot; a failed/ambiguous replacement may have partially applied. |
| Lifecycle | Separate action, when available. | Track independently without clearing form or relationship state or changing permissions. |
| Retry context | In-memory operation state, not another database persistence domain. | Preserve it while the editor is mounted, and protect against losing it. |

On create, metadata is created first, then a complete typed snapshot is loaded
and saved, then the graph is saved. An already-created ID is retained in
memory and a subsequent attempt does not create another record. On edit,
metadata and relationship actions are separate; the relationship action saves
typed links before the graph. Consequently metadata or typed links can be
confirmed while later work remains dirty, failed or unknown. A failed
relationship load disables relationship editing rather than establishing an
incomplete baseline ([loader](hooks/useLoadMomentInitial.ts)).

The [create mutation observer](hooks/useCivicObjectMutation.ts) confirms only
after its `saveLinks` callback finishes, and folds a post-create error into
its failure callback. The edit link helper catches errors without an
operation-specific observer. A future adapter must capture each real
confirmation boundary, including the created ID, rather than treating the
outer callback as one atomic result.

## Retry Model Assessment

The [saver](lib/moments/relationshipClient.ts) validates the complete
snapshot and fingerprints JSON containing the Moment ID, city ID and validated
snapshot. It generates a UUID key for a new operation. After an uncertain
result it retains the exact request and reuses the same key and payload; it
rejects a different fingerprint while pending. A definitive error before any
uncertainty clears the pending operation; a later definitive error does not
erase an earlier uncertainty. A validated completion is cached so that
retrying after a later graph failure does not repeat the typed write.

The [RPC receipt](supabase/migrations/20261118184000_admin_replace_moment_relationships.sql)
is scoped by actor, RPC and key. It compares a normalized request hash,
rejects a reused key with a different request and returns a recorded response
for an equivalent replay. Its normalization is more permissive than the
client fingerprint, which preserves array order. The client also checks the
expected IDs, change counts and audit confirmation before accepting success.
These safeguards apply to the typed RPC, **not** to the separate graph
replacement.

The saver exposes `hasPending`, `save` and `clearCompleted`, but not the
actual pending key, fingerprint or payload. The coordinator requires a key
and fingerprint for `retry-pending`; a fingerprint alone also cannot replay
the exact snapshot. The existing saver can retain the payload in memory, but
the integration needs a trustworthy way to represent its actual operation
identity without generating a second key or changing retry semantics.

Today, after a graph error, the page offers retry of the relationship action.
The typed completion cache avoids repeating the confirmed typed write, but the
graph replacement can be repeated without first verifying its outcome.
P3.2A instead requires reconciliation before a new non-idempotent write when
its outcome is ambiguous. Blocking that retry would change existing retry
availability; reconciling this conflict requires explicit architectural and
product approval, not an assumption that both behaviors can be preserved
verbatim.

## Compatibility Assessment

| Contract state | Mapping and limitations |
| --- | --- |
| Clean / dirty | Compare successfully loaded metadata/media, typed snapshot and graph against their own baselines, including unsubmitted user input. Do not initialize incomplete relationships as clean. |
| Saving | Mark the specific dispatched operation; prevent duplicate submission and ordinary in-app departure while active where practical. |
| Saved / partially saved | Confirm only the actual write boundary. A metadata confirmation can coexist with unresolved typed or graph work; a typed confirmation can coexist with an unresolved graph. |
| Failed | A definitive pre-commit rejection retains local input. A later definitive error does not cancel an earlier unknown typed outcome. |
| Unconfirmed | A dispatched operation with an ambiguous outcome remains unknown; do not infer failure or success. For graph replacement, require verification before another write. |
| Retry pending | The contract models the typed operation's same-key/same-payload retry, provided its actual key, identity and exact payload remain available. Existing coordinator integration has the gaps below. |
| Abandoned | An explicit leave or unavoidable exit can lose local inputs, created ID and retry/cache context; re-entry loads actual state and reconciles. It does not undo confirmed writes. |

**Repeated uncertain retry defect:** in
[state.ts](lib/protection/state.ts), `retry-started` retains retry context
while entering `saving`; a subsequent `unknown` keeps that context on
`unconfirmed`, but validation forbids it there. Calling these events through
the coordinator throws and leaves the domain `saving`. The existing
[infrastructure test](tests/protection-infrastructure.test.cjs) exercises
the pure transition but not coordinator validation for this sequence. A
reviewed alternative adapter integration might avoid that specific event
sequence, but must demonstrate correct, durable-in-editor retry state and
must not disguise an unknown result. A shared state-machine correction is
another possible solution; neither is authorized by this review.

**Partial-save visibility:** the current
[aggregate](lib/protection/state.ts) recognizes a confirmed domain only while
its current status is `saved`, not when `hasConfirmedWrite` remains true after
a later edit. Thus a confirmed domain that becomes dirty again can cease to
establish `isPartiallySaved` even while confirmed work and unresolved work
coexist. Also, the [default prompt](lib/protection/policy.ts) prioritizes
retry-pending/unconfirmed over the partial-save prompt and does not identify
which domains are confirmed and unresolved. An adapter-specific presentation
or a reviewed shared change must meet the contract without losing the warning.
Neither possibility has been demonstrated here.

## Changed-Payload Analysis

While a typed save is pending, the client rejects any different validated
fingerprint, including reordered arrays, and does not send it under the old
key. The pages disable relevant relationship selectors while the typed
operation is pending. The existing contract expressly requires same-key,
same-payload retry and supports preserving a changed local draft separately
from the pending request; it does not require allowing that draft to be
submitted. Current UI restrictions should not be relaxed by an adapter.

The coordinator has fields for a key and fingerprint, but neither retains the
exact snapshot nor enforces the saver fingerprint itself. The saver already
enforces the restriction, but its context is private and the repeated-unknown
transition is defective. Therefore the **contract** represents the
restriction, while a correct end-to-end implementation using the current
interfaces is not yet demonstrated. No contract exception is established as
necessary.

## Navigation Risk Assessment

| Exit | Current behavior / required review |
| --- | --- |
| Cancel | Edit currently warns only for a pending typed retry; metadata, media and graph edits can otherwise be lost. Create has no Cancel control. A future adapter must guard its actual navigation without changing its destination. |
| Page links and programmatic redirects | Panorama management and successful-save navigation can leave the editor. Guard dirty, partial and uncertain work, including a create whose record already exists. |
| Shell links | Moment routes currently have no Moment shell owner. If shell navigation is separately introduced, it must share the same guard; this review does not authorize shell integration. |
| Reload / tab close | No Moment protection boundary currently registers a warning. A future conditional `beforeunload` is best effort: browsers control and may suppress the prompt. No browser validation was performed here. |
| Back / Forward | The existing protection boundary does not implement custom history interception. Back/Forward protection remains unverified and not reliably supported; preserving history semantics needs real browser validation. |
| Losing retry state | Leaving can discard the private key, exact snapshot, completed cache, local selections and, on create, the created ID. The server receipt does not by itself recover a lost key. Reload fresh state and explicitly reconcile; do not silently mint a key and replay. A current-state read alone may not prove the outcome in the presence of later concurrent writes. |

Browser limitations are known platform gaps, not evidence that these paths
meet the contract. P3.2A requires supported exits to be verified and blocks
activation of affected context switching before P4 when reliable warning is
unavailable. The [existing Entity validation](P3_2B_7_ENTITIES_PROTECTION_VALIDATION.md)
also records the prior Back/Forward, browser and live-role verification gaps.

The 360 URL form contains an uncontrolled text entry before the user adds it
to the list; that uncommitted text is user work and must not disappear from
dirty detection merely because it has not entered `inline_360_urls`.
[MomentTimelineForm](components/moments/MomentTimelineForm.tsx) uses
`datetime-local`, with display conversion that can omit seconds. Baseline
comparison must preserve existing validation and timezone behavior without
creating false dirtiness or losing invalid input. Exception 002 refers to native
date inputs but does not explicitly name `datetime-local`; reviewers must
decide its applicability rather than silently assuming an exception.

## Architecture Sufficiency Review

| Capability | Classification | Evidence / qualification |
| --- | --- | --- |
| Separate logical dirty domains, shared metadata/media write, and typed versus graph boundaries | **Requires configuration** | Current domain registrations and baselines can model these boundaries, if all real confirmations are observable. |
| Lifecycle isolation and page-level navigation | **Requires configuration** | Existing patterns can be adapted while preserving action flags and URLs; browser/history gaps remain. |
| Typed retry and changed-payload rule at contract level | **Supported** | P3.2A explicitly specifies same-key/same-payload retry and pending context. Saver already enforces it. |
| Actual retry context delivery | **Requires integration/interface design** | The saver owns the real key and payload privately. A narrowly scoped saver interface or another verified integration may suffice; a shared architecture change is not yet proven necessary. |
| Repeated uncertain retry via standard coordinator events | **Requires change or an explicitly reviewed alternative integration** | The coordinator rejects the valid retry sequence. If standard events are retained, the shared transition/validation mismatch must change; an alternative must be proved correct and approved. |
| Complete partial-save and domain-specific warnings | **Requires design and verification** | Current aggregation and default prompt have the limitations above. A correct adapter-level solution may avoid shared changes; this is not yet established. |
| Ambiguous graph replacement | **Requires behavior decision** | Current offered graph retry and the contract's verification requirement cannot both remain unchanged for an unknown result. No exception is authorized. |
| `datetime-local` rejected raw input | **Requires interpretation / browser validation** | Applicability of Exception 002 needs explicit review. No new exception has been established. |
| Back/Forward and browser unload | **Requires validation / potentially architecture change** | Existing shared boundary does not provide verified custom history protection. Do not represent best-effort unload as guaranteed. |

Accordingly, Moments fits the *conceptual contract*, but the current
infrastructure and interfaces are **not demonstrated sufficient unchanged**.
No new contract exception has been shown necessary; whether a shared
architecture change is unavoidable depends on review and proof of the
alternatives. A change to the standard coordinator transition is necessary if
that transition sequence is used.

## Readiness Assessment

**Not ready** for an unchanged-infrastructure adapter implementation. Before
implementation is authorized, reviewers must:

1. Approve an integration that exposes or otherwise faithfully represents the
   actual pending typed key, fingerprint, exact payload and operation IDs,
   while keeping the saver authoritative and retaining the created ID.
2. Resolve and test repeated uncertain retries through the real coordinator,
   including a definitive response after prior uncertainty.
3. Resolve partial-save aggregation after re-edit and present confirmed versus
   unresolved domains even when retry-pending/unconfirmed takes precedence.
4. Decide and authorize how to reconcile ambiguous graph writes before retry,
   explicitly acknowledging the change to existing retry availability.
5. Specify interception of each real create/edit save boundary, including
   post-create and typed-success/graph-failure outcomes, without duplicate
   writes or changed server semantics.
6. Decide how Exception 002 applies to `datetime-local`; include uncommitted
   URL input and invalid browser-visible input in the design.
7. Agree on the release gate for actual browser Back/Forward, reload/tab
   close, and live-role checks; no such validation is claimed here.

These are design and authorization gates, not changes made by this review.

## Adapter Scope Recommendation

Once separately authorized, scope an adapter to the create and edit editors:

- Register stable source/domain keys for logical metadata/media, complete
  typed snapshot, graph and lifecycle. Preserve their actual shared or
  independent write boundaries; do not add a nonexistent upload domain.
- Track loaded baselines and all visible or uncommitted input, preserving
  hidden typed entities/roles and stories. Do not enable relationships after
  an incomplete load.
- Capture metadata creation, typed RPC confirmation and graph outcome
  separately; retain created ID, partial state and the original typed retry
  context. Do not repeat metadata or a confirmed typed write during retry.
- Preserve the existing typed retry protocol; do not submit changed payloads
  under a pending key. Treat ambiguous graph writes as unconfirmed and use
  the approved verification path before a new write. Never silently replay
  lost context after re-entry.
- Protect current same-tab links, Cancel, programmatic navigation and panorama
  links; connect any separately authorized shell to the same coordinator.
  Provide truthful partial/unknown messages and native unload warnings where
  supported. Test browser history rather than claiming unsupported coverage.
- Keep authorization, action flags, lifecycle rules, public detail, URLs,
  server persistence and City Context unchanged except for any separately
  approved retry-availability decision. Prepare an independently executable
  rollback that identifies adapter changes and any separately authorized
  shared/interface change.

Focused future tests should cover the real coordinator on multiple uncertain
retries, key/payload preservation and changed-payload rejection, typed
completion followed by graph uncertainty, created-ID retention, baseline
updates for the shared metadata/media write, re-edit after confirmed writes,
uncommitted URL text, incomplete loads, lifecycle independence and guarded
navigation. Browser and live-role verification remain separate release checks.

## Evidence and Validation

Existing focused tests were run:
`node --test --test-reporter=dot tests/moment-relationships.test.cjs tests/protection-infrastructure.test.cjs tests/civic-object-client.test.cjs`
(41 passed). A read-only coordinator probe confirmed that
`begin -> unknown -> retry-pending -> retry-started -> unknown` throws
`Retry context is only valid while retry is pending or in flight` and leaves
the domain in `saving`. No browser or live-role checks were run. These
results are evidence for the assessment, not acceptance of an adapter.

No implementation was performed.

This review evaluates whether Moments can be integrated into the existing protection architecture.

No protection infrastructure, retry behavior, workflow behavior, authorization, or City Context behavior was changed.
