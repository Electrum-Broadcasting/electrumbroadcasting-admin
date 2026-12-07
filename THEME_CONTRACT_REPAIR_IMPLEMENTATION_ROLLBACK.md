# Theme Contract Repair Implementation Rollback

## Scope

This rollback record covers only the Admin Theme Contract Repair changes made under the implementation authorization. The worktree contained pre-existing THEME-WRITER-002 alignment edits, reports, and untracked files before this task. Do not revert those user-owned changes or reset/restore whole files that contain them.

## Changed File Inventory

Implementation files:

- `src/lib/lovable-theme.ts`
- `lib/themes/validateTheme.ts`
- `components/admin/themes/ThemeEditor.tsx`
- `components/admin/themes/ThemeState.ts`
- `components/admin/themes/ThemePreview.tsx`
- `app/api/admin/themes/[cityId]/route.ts`
- `app/api/admin/settings/brand/route.ts`

Tests adjusted/added:

- `tests/theme-contract.test.cjs`
- `tests/theme-writer-alignment.test.cjs` (this file was already untracked from prior writer-alignment work; retain its existing content and remove only this task's added assertions if rolling back.)

Reports created:

- `THEME_CONTRACT_REPAIR_CONFORMANCE_SUMMARY.md`
- `THEME_PROTECTION_COMPATIBILITY_REPORT.md`
- `THEME_CONTRACT_REPAIR_IMPLEMENTATION_ROLLBACK.md`

Generated validation metadata:

- `tsconfig.tsbuildinfo` (updated by TypeScript/build validation; no runtime behavior)

## Conformance Items Changed

- Stored DTO reduced to the completion-spec stored colors, radius, typography family IDs, motion preferences, and nested Theme assets.
- Decimal OKLCH validation, sRGB chroma clamping, and ingestion advisories added.
- Derived color/radius/CSS and runtime typography/motion resolution added.
- Registry ID/role validation and completion-spec font weight selection added.
- Contrast advisory, hard-floor and publish checks added to Admin validation/write flows.
- Theme editor, state, preview, and defaults aligned to the new stored DTO.
- Existing Theme Protection state machine and authorization checks retained.

## Validation at Implementation

- Focused Theme contract/Protection/writer suites: 32 passed.
- TypeScript: passed.
- Lint: completed with warnings, no errors; includes a preview `<img>` warning.
- Build: compiled successfully and completed route generation.
- Full Node suite: 208 passed, 1 unrelated failure in `tests/p2-navigation.test.cjs` because its test mock cannot resolve the existing `ThemeProtection` import.
- No Theme records, schemas, migrations, or Public/DTO-008 code were changed.

## Rollback Procedure

1. Stop further rollout or Theme writes that depend on the new DTO. No data rollback is needed because this implementation performed no writes or migrations.
2. Review `git diff` and revert only this task's hunks in the seven implementation files above. Preserve pre-existing writer-alignment changes in `ThemeEditor.tsx` and any other shared files.
3. Remove only this task's test cases from `tests/theme-contract.test.cjs` and the added assertions from the pre-existing untracked writer-alignment test; do not delete the whole latter file.
4. Remove the three reports listed above only if the rollback decision includes withdrawing the audit records.
5. Restore only the generated `tsconfig.tsbuildinfo` content if the rollback policy requires a clean validation cache; do not overwrite any pre-existing user modification.
6. Re-run TypeScript, lint, build, and the focused Theme/Protection tests after rollback.

Do not use a whole-worktree reset or restore. There are no database, migration, DTO-008, governance, authorization, authentication, City Context, Story, or Protection-engine changes to roll back.
