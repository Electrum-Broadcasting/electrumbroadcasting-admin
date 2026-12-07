# Theme Protection Compatibility Report

## Result

**Existing Theme Protection integration is preserved in the Admin implementation.** No Protection adapter, coordinator, domain state machine, navigation boundary, or uncertain-write behavior was changed as part of Theme Contract Repair.

## Compatibility Changes

- Theme DTO serialization now carries only the canonical stored DTO; derived token values are computed for preview/runtime and are not submitted as stored fields.
- Save Draft and Publish normalize the submitted color channels before dispatch. The exact normalized candidate is used for confirmation/baseline reconciliation; edits made while a write is in flight remain dirty through the existing state logic.
- Publish uses the canonical contrast gate before dispatch. Invalid/unreadable/uncertain outcomes continue through the existing Protection failure/unconfirmed paths; no auto-retry behavior was added.
- Restore Defaults now uses the canonical default factory. Existing confirmation before replacing dirty parsed/raw input remains intact.

## Verification

- Focused Protection and infrastructure tests passed as part of the 32-test focused suite.
- `ThemeState` still calls the same Protection adapter methods for draft saves, publish, and restore.
- No Protection source files were changed.
- No manual browser validation was performed after the DTO/editor changes. The accepted CEO/Platform Admin browser evidence remains prior evidence; City Admin/Editor browser and live-role/RLS checks remain unverified.

## Scope

No Theme Protection redesign, governance change, publication authority change, permission change, authentication change, database write, migration, or DTO-008 change was performed. THEME BLOCKER 001 remains a separate limitation.
