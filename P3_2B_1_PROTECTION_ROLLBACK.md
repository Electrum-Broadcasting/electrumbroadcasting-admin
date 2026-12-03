# P3.2B.1 Protection Infrastructure Rollback

Status: infrastructure implemented in the workspace; not deployed and not
activated. No editor, route, shell or browser behavior consumes these
components.

## Changed Files

Added:

- `lib/protection/types.ts` — state, navigation, prompt and registration types.
- `lib/protection/state.ts` — approved state transitions and multi-domain
  aggregation.
- `lib/protection/coordinator.ts` — source/domain registration, updates,
  subscriptions and snapshot coordination.
- `lib/protection/policy.ts` — pure navigation decision/prompt generation,
  navigation-guard evaluation interface and data-only unload bridge.
- `components/admin/protection/ProtectionProvider.tsx` — React provider and
  coordinator/snapshot hooks; not mounted on a route.
- `tests/protection-infrastructure.test.cjs` — infrastructure tests.
- `P3_2B_1_PROTECTION_ROLLBACK.md` — this record.

No existing editor, route, shell, identity, authorization, auth, middleware,
RLS, lifecycle or workflow file was changed.

## Infrastructure and Test Coverage

- State transitions: clean, dirty, saving, saved, failed, unconfirmed,
  retry-pending, reconcile, revert and abandoned. Partially-saved is derived
  at editor/source aggregation level from independently saved and unresolved
  domains.
- Stable/idempotent source and domain registration, updates, unregistration,
  invalid-state checks and subscriptions.
- Aggregation across multiple domains/editors while retaining dirty,
  partially-saved, saving, unconfirmed and retry-pending flags.
- Pure Allow/Warn/Block navigation decision and Stay/Leave prompt models.
- Provider behavior without shell, identity or auth dependencies.
- Evaluation-only navigation guard and data-only unload bridge; neither
  intercepts navigation nor registers a browser event.

Validation run:

- `node --test tests/protection-infrastructure.test.cjs`
- `npx tsc --noEmit --incremental false`
- `git diff --check`

See the task completion summary for the final results.

## Rollback Procedure

1. Confirm no later adapter or route imports from `lib/protection`,
   `components/admin/protection/ProtectionProvider`, or the test file.
2. Remove the six infrastructure/test files listed above and this rollback
   record. Do not remove the accepted P3.2A/P3.2B planning documents or any
   other untracked workspace files.
3. Rerun `npx tsc --noEmit --incremental false` and the relevant tests.

There are no migrations, persisted records, browser listeners, route owners,
runtime registrations or deployed flag changes to undo. Because the provider
is not mounted and no callers exist, removing these files has no runtime
effect. If adapters are added later, remove those consumers first and roll
back each consumer before removing shared infrastructure.
