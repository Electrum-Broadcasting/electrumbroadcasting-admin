# P3.2B.5 Events Protection Rollback

## Changed Files

Modified:

- `app/[citySlug]/events/create/page.tsx`
- `app/[citySlug]/events/[eventSlug]/edit/page.tsx`
- `components/events/EventDatesForm.tsx`
- `tests/civic-object-client.test.cjs`
- `P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md` (approved Exception 002)

Added:

- `lib/protection/eventsAdapter.ts`
- `components/admin/protection/EventsProtection.tsx`
- `tests/events-protection.test.cjs`
- `P3_2B_5_EVENTS_PROTECTION_VALIDATION.md`
- `P3_2B_5_EVENTS_PROTECTION_ROLLBACK.md`

The pre-phase baseline was commit `a4de4cf`. Exception 002 is an independent
approved contract decision and should remain recorded when rolling back the
adapter unless separately superseded.

## Domain Behavior

Metadata, Era selections, graph relationships, upload and lifecycle are
tracked independently. Confirmed writes advance only their own baselines.
Ambiguous Event relationship replacement outcomes require verification and
reload before retry; this intentionally changes the old manual retry
availability. No shared mutation, authorization or shell ownership code is
changed. Rolling back removes Event-specific protection and that retry block.

## Validation Summary

The targeted suite passed 98 tests; production build, TypeScript and diff
checks passed. Browser and live-role testing were not available. See
[validation](P3_2B_5_EVENTS_PROTECTION_VALIDATION.md) for limitations.

## Rollback Procedure

1. Inspect the four implementation/test files below against `a4de4cf` and
   check for subsequent work. Preserve and selectively reverse any later edits;
   do not overwrite them. Check for later references to the added adapter or
   boundary and remove or migrate those dependencies first.
2. Only if the four files contain no later work to preserve, restore them:

   ```sh
   git restore --source=a4de4cf --worktree -- \
     'app/[citySlug]/events/create/page.tsx' \
     'app/[citySlug]/events/[eventSlug]/edit/page.tsx' \
     components/events/EventDatesForm.tsx tests/civic-object-client.test.cjs
   ```

3. Once no remaining code references them, remove only the Event adapter,
   boundary and test:

   ```sh
   rm -- lib/protection/eventsAdapter.ts \
     components/admin/protection/EventsProtection.tsx \
     tests/events-protection.test.cjs
   ```

   Keep the contract exception and these records. Review staged changes
   separately if applicable.
4. Run existing civic client, shared protection and mutation tests, then the
   build, TypeScript and `git diff --check`. Confirm Event create/edit no
   longer mount the boundary and public detail remains unchanged.
