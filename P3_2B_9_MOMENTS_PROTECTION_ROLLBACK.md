# P3.2B.9 Moments Protection Rollback

## Status

The authorized implementation is present and automated validation passes.
P3.2B.9 acceptance remains **incomplete** pending real-browser and live-role
validation. In particular, Back/Forward interception and recovery of an
in-memory graph guard after reload are not established. Do not treat this
document as phase acceptance.

## Implementation inventory

- `lib/protection/state.ts`: preserves saver retry context through repeated
  unknown outcomes and prevents a definitive retry error from erasing an
  earlier uncertain operation.
- `lib/moments/relationshipClient.ts`: adds a frozen, read-only observation
  of saver-owned pending and completed identity. The saver still retains the
  payload, performs retries and owns completion.
- `lib/protection/momentsAdapter.ts`: registers Moment metadata/media,
  typed-relationship, civic-graph and lifecycle domains; reads complete
  paginated graph state; applies the verification guard.
- `components/admin/protection/MomentsProtection.tsx`: supplies the
  coordinator boundary, per-domain status, in-app navigation prompts and a
  best-effort `beforeunload` warning.
- `app/[citySlug]/moments/create/page.tsx` and
  `app/[citySlug]/moments/[momentSlug]/edit/page.tsx`: wire Moment create,
  edit, typed retry, graph verification, lifecycle and domain-specific save
  results without changing route patterns or persistence endpoints.
- `components/moments/Moment360Form.tsx`,
  `components/moments/MomentTimelineForm.tsx`, and
  `hooks/useMomentState.ts`: expose observable inline-URL text and
  `datetime-local` value/validity signals to dirty-state tracking.
- `hooks/useCivicObjectMutation.ts`: adds an optional callback for observing
  the confirmed created ID before relationship persistence.
- Tests: `tests/moments-protection.test.cjs`,
  `tests/civic-object-client.test.cjs`,
  `tests/moment-relationships.test.cjs`, and
  `tests/protection-infrastructure.test.cjs`.
- `P3_2B_9_MOMENTS_PROTECTION_VALIDATION.md`: validation results, browser
  support summary, authorization comparison and remaining gates.

The P3.2B.8 readiness and decision reports are not rollback targets.

## Coordinator correction

The shared coordinator now permits `begin → unknown → retry-pending →
retry-started → unknown → retry-pending` while retaining the original retry
key and fingerprint. A retry after earlier uncertainty cannot be downgraded
to a definitive failure that discards its context. No payload, idempotency
key or retry dispatch was moved into protection infrastructure.

## Saver observation

`observe()` returns frozen copies of the pending operation and completion
state, including Moment/city IDs, operation identity, key, fingerprint and
uncertainty. Operation identity is the saver-owned key, not a second retry
identity. The exact snapshot remains private to the saver.

## Graph verification behavior

After an ambiguous graph replacement, the graph domain becomes unconfirmed
and no automatic replacement is attempted. A complete paginated read is
required. A matching state confirms without another write; a different state
after a recognizable settled database/HTTP response is rebased and shown to
the user before an explicit new save. Network-ambiguous outcomes remain
unconfirmed even if a read appears to match.

The guard and saver context exist only while the editor is mounted. Reload or
re-entry fetches current persisted state but cannot recover the former
in-memory uncertainty. This limitation is documented and remains an
acceptance gate; it must not be described as durable reconciliation.

## Validation summary

- Focused Moment/protection/civic-client/identity tests: 53 passed.
- Production build and standalone TypeScript check: passed.
- `git diff --check`: passed.
- Browser behavior and live-role behavior: not exercised.
- Back/Forward interception: not implemented or validated.

See the validation report for the exact commands and browser/role matrix.

## Rollback procedure

1. Review the current diff and preserve any unrelated work in the listed
   files. Do not restore whole files if they contain later unrelated edits.
2. Remove the Moment page wiring and its imports from the create/edit pages.
   Remove `MomentsProtectionBoundary`, `MomentsProtection` and
   `momentsAdapter` after the page dependencies are removed.
3. Revert the optional created-ID observer and the URL/date validity
   tracking changes from the hook and Moment controls.
4. Revert the saver observation interface in `relationshipClient.ts`.
5. Revert the coordinator repeated-unknown correction in `state.ts`.
6. Remove only the P3.2B.9 tests and reports if rollback policy requires it.
   Preserve the earlier P3.2B.8 readiness and decision reports.
7. Review `git diff` and run the relevant existing tests/build after rollback.

Rollback changes client code only. Do not alter RPCs, database data,
relationship receipts, permissions, authorization, authentication, URLs or
public Moment detail.
