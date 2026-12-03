# P3.2B.6 Artifacts Protection Rollback

## Changed Files

Modified:

- `app/[citySlug]/artifacts/create/page.tsx`
- `app/[citySlug]/artifacts/[artifactSlug]/edit/page.tsx`
- `tests/civic-object-client.test.cjs`

Added:

- `lib/protection/artifactsAdapter.ts`
- `components/admin/protection/ArtifactsProtection.tsx`
- `tests/artifacts-protection.test.cjs`
- `P3_2B_6_ARTIFACTS_PROTECTION_VALIDATION.md`
- `P3_2B_6_ARTIFACTS_PROTECTION_ROLLBACK.md`

The pre-phase baseline was commit `d09f73f`.

## Domain Behavior

Metadata, media URLs, relationships and lifecycle are tracked separately.
Existing metadata and media writes are combined and confirmed together;
relationship replacement remains a separate write. Ambiguous replacement
outcomes block retry until verification and reload. No upload or attachment
workflow was added. Rolling back removes Artifact-specific protection and the
retry block without removing the shared infrastructure or Event adapter.

## Validation Summary

The targeted suite passed 104 tests; production build, TypeScript and diff
checks passed. Browser and live-role testing were not available. See
[validation](P3_2B_6_ARTIFACTS_PROTECTION_VALIDATION.md) for limitations.

## Rollback Procedure

1. Inspect the three modified files against `d09f73f` and check for subsequent
   work. Preserve and selectively reverse any later edits; do not overwrite
   them. Check for later references to the added adapter or boundary first.
2. Only if those files contain no later work to preserve, restore them:

   ```sh
   git restore --source=d09f73f --worktree -- \
     'app/[citySlug]/artifacts/create/page.tsx' \
     'app/[citySlug]/artifacts/[artifactSlug]/edit/page.tsx' \
     tests/civic-object-client.test.cjs
   ```

3. Once no remaining code references them, remove only the Artifact-specific
   adapter, boundary and test:

   ```sh
   rm -- lib/protection/artifactsAdapter.ts \
     components/admin/protection/ArtifactsProtection.tsx \
     tests/artifacts-protection.test.cjs
   ```

   Retain these records if required for audit. Review staged changes separately.
4. Run existing civic client, shared protection and mutation tests, then the
   build, TypeScript and `git diff --check`. Confirm Artifact create/edit no
   longer mount the boundary and public detail remains unchanged.
