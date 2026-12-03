# P3.2B.7 Entities Protection Rollback

## Changed Files

Modified:

- `app/[citySlug]/entities/create/page.tsx`
- `app/[citySlug]/entities/[entitySlug]/edit/page.tsx`
- `components/entities/EntityThumbnailUpload.tsx`
- `components/entities/EntityHeroImageUpload.tsx`
- `components/entities/EntityHero360Upload.tsx`
- `components/entities/EntityMediaUpload.tsx`
- `tests/civic-entity-client.test.cjs`

Added:

- `lib/protection/entitiesAdapter.ts`
- `components/admin/protection/EntitiesProtection.tsx`
- `components/entities/uploadProtection.ts`
- `tests/entities-protection.test.cjs`
- `P3_2B_7_ENTITIES_PROTECTION_VALIDATION.md`
- `P3_2B_7_ENTITIES_PROTECTION_ROLLBACK.md`

The pre-phase baseline was commit `8870baa`.

## Domain Behavior

Metadata, media references, relationships, four storage uploads and lifecycle
are tracked separately. Metadata and media references persist in the existing
combined Entity mutation. Uploads and relationship replacement retain their
existing write paths. Ambiguous writes block retry until verification and
reload. Rollback removes the Entity protection and retry block, not the shared
coordinator or other adapters.

## Validation Summary

The targeted suite passed 123 tests; production build, TypeScript and diff
checks passed. Browser and live-role testing were not available. See
[validation](P3_2B_7_ENTITIES_PROTECTION_VALIDATION.md) for limitations.

## Rollback Procedure

1. Inspect the seven modified files against `8870baa` and check for later work.
   Preserve and selectively reverse later edits; do not overwrite them. Check
   for later references to the added adapter, boundary and observer type.
2. Only if the files contain no later work to preserve, restore them:

   ```sh
   git restore --source=8870baa --worktree -- \
     'app/[citySlug]/entities/create/page.tsx' \
     'app/[citySlug]/entities/[entitySlug]/edit/page.tsx' \
     components/entities/EntityThumbnailUpload.tsx \
     components/entities/EntityHeroImageUpload.tsx \
     components/entities/EntityHero360Upload.tsx \
     components/entities/EntityMediaUpload.tsx \
     tests/civic-entity-client.test.cjs
   ```

3. Once no remaining code references them, remove only the Entity-specific
   adapter, boundary, observer type and test:

   ```sh
   rm -- lib/protection/entitiesAdapter.ts \
     components/admin/protection/EntitiesProtection.tsx \
     components/entities/uploadProtection.ts \
     tests/entities-protection.test.cjs
   ```

   Retain these records if required for audit. Review staged changes separately.
4. Run Entity client/mutation and shared protection tests, then build,
   TypeScript and `git diff --check`. Confirm Entity pages no longer mount the
   boundary and public detail remains unchanged.
