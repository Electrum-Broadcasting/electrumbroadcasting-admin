# Theme Contract Repair Rollback

## Status

The canonical contract is implemented in the CEO city and global Theme editor
surfaces. Full Theme Contract Repair remains **blocked** by the generic
`city_design_system` CRUD path documented below; that path was explicitly
excluded and left unchanged.

## Changes in this work

- The Admin Theme loader uses the canonical catalog defaults and preserves
  city-over-global-over-default merge precedence.
- The rich editor exposes catalog root colors, structured typography, and
  `radius_base`; noncanonical fields are not editable.
- Preview reads flat colors and structured typography rather than nested
  colors or legacy typography strings.
- Shared Theme validation enforces the catalog shape, percentage-lightness
  OKLCH bounds, the base-radius limit, and rejects unknown keys. Existing
  Theme API route handlers use this validator; their route and payload shapes
  were not changed.
- Save and publish are blocked for noncanonical loaded data. The editor
  reports the validation error and leaves stored values untouched until an
  explicit user operation, such as Restore defaults.
- Theme Protection adapter and its domain/state transitions were not changed.

No Theme data records, API routes, database schemas, migrations, governance,
authorization, authentication, City Context, or public DTO-008 behavior were
modified. The supplied `src/lib/lovable-theme.ts` catalog was used as
read-only input and was not edited.

## Changed file inventory

- `components/admin/themes/ThemeEditor.tsx`
- `components/admin/themes/ThemePreview.tsx`
- `components/admin/themes/ThemeState.ts`
- `lib/themes/loadTheme.ts`
- `lib/themes/validateTheme.ts`
- `tests/theme-contract.test.cjs`
- `THEME_CONTRACT_REPAIR_ROLLBACK.md`

## Validation summary

- `node --test tests/theme-contract.test.cjs tests/theme-protection.test.cjs`:
  passed, 13 tests.
- `npx tsc --noEmit --pretty false`: passed.
- `npm run lint`: passed with existing warnings in unrelated files.
- `npm run build`: passed; existing unrelated lint warnings were reported.
- `git diff --check`: passed.

No live database, browser, or role-based Protection test was run.

## Remaining blocker

The standard `/admin/city-themes` CRUD pages still expose raw JSON fields and
write `city_design_system` through generic server actions. Those actions do
not use the canonical Theme validator or the Theme Protection workflow, so
they remain an active route for noncanonical Theme data. They were left
unchanged at the user's direction to exclude this surface and report it as a
blocker. A separate authorization is required to align or replace that CRUD
flow without changing its existing access rules.

## Deferred follow-up: THEME-WRITER-002

Generic city-theme CRUD remains active and writes raw JSON to
`city_design_system`. This path was excluded from Theme Contract Repair and
has not been changed.

After Theme Contract Repair is complete, review this writer and determine
whether to:

- retire it;
- redirect it to the canonical Theme editor;
- align it with the canonical Theme contract; or
- replace it with an approved alternative.

The source-level [THEME-WRITER-002 assessment](THEME_WRITER_002_ASSESSMENT.md)
records a temporary preserve disposition and the evidence required before a
final decision.

## Rollback procedure

1. Preserve any unrelated or subsequent work in the worktree.
2. Revert only the five implementation files listed above using their
   task-specific diff; do not reset or restore the entire worktree.
3. Remove `tests/theme-contract.test.cjs` and this rollback document only if
   the repair is being fully withdrawn.
4. Do not remove or revert the supplied `src/lib/lovable-theme.ts` catalog or
   other pre-existing untracked documentation.
5. Re-run TypeScript, lint, build, and the Theme Protection tests after
   rollback.
