# P3.2B.4 Eras Protection Rollback

## Changed Files

Modified:

- `app/[citySlug]/eras/create/page.tsx`
- `app/[citySlug]/eras/[eraSlug]/edit/page.tsx`
- `tests/civic-object-client.test.cjs`

Added:

- `lib/protection/erasAdapter.ts`
- `components/admin/protection/ErasProtection.tsx`
- `tests/eras-protection.test.cjs`
- `P3_2B_4_ERAS_PROTECTION_VALIDATION.md`
- `P3_2B_4_ERAS_PROTECTION_ROLLBACK.md`

The baseline before this phase was commit `347f2f6`.

## Adapter Behavior

The adapter tracks Era metadata and browser-reported invalid year state,
maintains a separate lifecycle domain and guards cancel, in-boundary same-tab
links and save redirects. It conditionally registers a native unload warning.
It does not add custom Back/Forward protection or change public Era detail.
Rolling it back removes this Era-specific protection, not the shared
infrastructure or other adapters.

## Validation Summary

The targeted automated regression suite passed 92 tests; production build,
TypeScript and the implementation diff check passed. Browser and live-role
testing were not available. See
[validation](P3_2B_4_ERAS_PROTECTION_VALIDATION.md) for limitations, especially
unobservable invalid numeric text and Back/Forward.

## Rollback Procedure

1. Inspect the changes in the three modified files against `347f2f6` and check
   for subsequent work. Preserve and selectively reverse any later edits; do
   not overwrite them. Also check for later imports of the added adapter or
   boundary and remove or migrate those dependencies first.
2. If and only if those three files contain no later work to preserve, restore
   them to the pre-phase baseline:

   ```sh
   git restore --source=347f2f6 --worktree -- \
     'app/[citySlug]/eras/create/page.tsx' \
     'app/[citySlug]/eras/[eraSlug]/edit/page.tsx' \
     tests/civic-object-client.test.cjs
   ```

3. Remove the Era adapter, boundary and Era-specific test named above once no
   remaining code references them. Retain the validation and rollback records
   if required for audit. Review staged changes separately if applicable.
4. Run the existing civic client, shared protection and mutation tests, then
   `npm run build`, TypeScript and `git diff --check`. Confirm Era create/edit
   no longer mount the boundary and that public detail remains unchanged.
