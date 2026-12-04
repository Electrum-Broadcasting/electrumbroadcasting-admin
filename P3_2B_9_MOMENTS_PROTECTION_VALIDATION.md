# P3.2B.9 Moments Protection Validation

## Status

**Implementation is present; phase acceptance is incomplete.** Automated
tests, build and TypeScript validation pass. Browser behavior and live-role
validation remain outstanding, and the mounted-only graph guard cannot
recover its uncertainty after reload. Do not mark P3.2B.9 accepted until
those limitations are reviewed and the required checks are completed.

## Moment protection model

The adapter tracks four independent domains:

| Domain | Protected state |
| --- | --- |
| `metadata` | Metadata and media URL values, sharing their existing mutation boundary; includes observable uncommitted inline-360 URL text and Moment time validity. |
| `typed` | Complete typed relationship snapshot: entity IDs and roles, eras, places, neighborhoods and stories. |
| `graph` | Civic graph relationships persisted through the existing delete/insert client path. |
| `lifecycle` | Existing approve/hide/restore workflow, reported independently from form saves. |

No upload domain was added. The create ID is recorded at the existing
confirmed create boundary, before later relationship work; the ID is retained
in the mounted editor so relationship retries do not create a second Moment.

### Retry identity and repeated uncertainty

The Moment relationship saver remains authoritative for the exact typed
payload, key, fingerprint, completed result and retry dispatch. Its
read-only, frozen `observe()` result exposes pending/completed state and the
actual saver-owned identifiers. The adapter does not generate keys, retain a
second payload or issue the retry.

On repeated uncertainty, the coordinator preserves the original context
through `unknown` and `retry-pending`. The saver rejects a changed payload
while an operation is pending and reuses the same key and payload on retry.
After confirmation, the existing completion cache prevents duplicate typed
RPC work in the remaining multi-domain sequence.

### Graph verification and partial save

An ambiguous graph write is shown as unconfirmed and is not retried
automatically. Verification reads all pages and rejects malformed or
incomplete responses. If a known settled database/HTTP response preceded the
read, a matching persisted graph confirms without another replacement; a
different graph is adopted as the current baseline and displayed for review
before the user may explicitly save the desired graph. A network-ambiguous
write remains blocked even when a read matches, because that read alone does
not prove the earlier write has settled.

The UI reports domain state simultaneously, including earlier confirmed
writes and current dirty/failed/unconfirmed/retry-pending work. Lifecycle
confirmation is reported on its own and is not counted as a form partial
save. Navigation prompts list confirmed and unresolved domains.

The graph guard and saver retry identity are in-memory. Reload/re-entry loads
fresh persisted data but cannot recover the former guard or original pending
key. No durable client persistence or server receipt was added. This remains
a significant acceptance limitation.

## Authorization and behavior comparison

No authorization, authentication, identity, permission, RLS or lifecycle
rules were changed. No routes or URL patterns were changed. Public Moment
detail is untouched. The typed snapshot loader/RPC and civic graph
delete/insert persistence boundaries remain the existing ones.

The typed saver’s retry, idempotency and changed-payload rules are unchanged.
The approved graph guard intentionally removes immediate duplicate retries
after ambiguous graph outcomes; it requires verification and an explicit
new save only when the earlier response is recognized as settled.

Automated service tests exercise CEO and PLATFORM_ADMIN, an assigned
CITY_ADMIN, an unassigned CITY_ADMIN and EDITOR. The suite also exercises
identity endpoint error behavior. These are unit/service tests, not live
role/browser tests. Anonymous Moment-page behavior and every role in a real
browser remain unverified; no claim of live authorization parity is made.

## Browser validation summary

No real browser session or browser automation was run. Therefore these
entries describe implementation support, not empirically accepted browser
behavior.

| Navigation/input case | Status |
| --- | --- |
| Stay / Leave prompts | Implemented through the protection decision and browser confirm/alert path; not browser-validated. |
| Cancel and same-origin links, including panorama links | Guarded in the Moment page boundary; not browser-validated. |
| Programmatic cancel and successful-save redirects | Guarded where the Moment editor explicitly routes through `useMomentNavigation`; arbitrary router calls outside that path are not intercepted. |
| Reload and tab close | Best effort only through native `beforeunload`; browsers control wording and may suppress the prompt. No browser validation. |
| Back / Forward | Unsupported: no reliable history interception is implemented. |
| Retry pending / unconfirmed presentation | Covered by focused tests and component logic; not exercised in a browser. |
| `datetime-local` | Observable value and `validity.badInput` are tracked without redesigning conversion; real-browser validity behavior is unverified. |
| Future shell integration | Not integrated or tested. |

No browser executable or browser test dependency was available in the
workspace during this validation. Required Stay/Leave/Cancel/Reload/Tab
close/Back/Forward/Panorama/retry/date-time browser checks remain open.

## Regression results

Commands run:

```text
node --test tests/moments-protection.test.cjs tests/moment-relationships.test.cjs tests/protection-infrastructure.test.cjs tests/civic-object-client.test.cjs tests/civic-shell-identity.test.cjs
53 passed, 0 failed

npm run build
passed

npx tsc --noEmit
passed

git diff --check
passed
```

The production build emitted lint warnings elsewhere in the application but
completed. The Moment create/edit missing-dependency warnings introduced by
the initial-baseline setup were removed; no build/type errors remain.

## Changed-file inventory

- `app/[citySlug]/moments/create/page.tsx`
- `app/[citySlug]/moments/[momentSlug]/edit/page.tsx`
- `components/admin/protection/MomentsProtection.tsx` (new)
- `components/moments/Moment360Form.tsx`
- `components/moments/MomentTimelineForm.tsx`
- `hooks/useCivicObjectMutation.ts`
- `hooks/useMomentState.ts`
- `lib/moments/relationshipClient.ts`
- `lib/protection/momentsAdapter.ts` (new)
- `lib/protection/state.ts`
- `tests/civic-object-client.test.cjs`
- `tests/moment-relationships.test.cjs`
- `tests/protection-infrastructure.test.cjs`
- `tests/moments-protection.test.cjs` (new)
- `P3_2B_9_MOMENTS_PROTECTION_ROLLBACK.md`
- `P3_2B_9_MOMENTS_PROTECTION_VALIDATION.md` (this report)

The untracked P3.2B.8 readiness and decision reports predate this
implementation and are excluded from this phase inventory.

## Required answers

1. **Moment domains:** metadata/media URL values; complete typed
   relationships; civic graph relationships; lifecycle.
2. **Retry identity observation:** frozen read-only snapshot of the saver’s
   operation ID/key, fingerprint, Moment/city IDs, pending uncertainty and
   completion state.
3. **Retry identity protection:** the saver retains the exact request and
   owns retries; the adapter only observes. Changed payloads are rejected
   while pending.
4. **Repeated unknown outcomes:** coordinator retains the same key and
   fingerprint through repeated unknown/pending transitions.
5. **Changed-payload retries:** rejected; only the saver’s original payload
   and key can be retried.
6. **Graph verification:** ambiguous write is unconfirmed; complete fresh
   reads plus evidence the write settled are required. A match prevents a
   duplicate write; a mismatch is surfaced and requires explicit user save.
   Network-ambiguous state remains blocked.
7. **Partial save:** per-domain status presents confirmed work and all
   remaining dirty, failed, unconfirmed or retry-pending work together.
8. **Persistence semantics:** unchanged; no RPC or persistence endpoint
   changes.
9. **Retry semantics:** typed saver semantics unchanged. The approved graph
   guard changes immediate retry availability after ambiguity; no automatic
   graph retry is performed.
10. **Authorization:** no implementation changes; automated role/service
    coverage passes, but live-role acceptance is outstanding.
11. **Authentication:** unchanged.
12. **URLs:** unchanged.
13. **Public Moment detail:** unchanged; only create/edit pages were wired.
14. **Complete architecture validation:** the adapter exercises typed retry,
    partial-save, idempotency and graph verification in automated tests, but
    it does **not** yet validate the complete acceptance matrix because real
    browser/live-role checks and reload/re-entry graph-guard recovery are
    unresolved.

## Acceptance gate

Do not state “P3.2B.9 Moments Protection Adapter is complete.” Complete the
browser matrix and live-role checks, and resolve or formally accept the
mounted-only graph uncertainty limitation, before phase acceptance.
