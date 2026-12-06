# P3.4B Story Protection Rollback and Validation Record

## Status

Story Protection is implemented on the authorized editor routes, but P3.4B
acceptance is not complete. Browser validation and live role validation remain
unperformed, and browser back/forward protection is unsupported. Do not treat
the implementation as accepted until the outstanding gates below are resolved.

## Route and Domain Coverage

| Route | Protection coverage |
| --- | --- |
| City Story Create | Story row (including publish/freeze inputs and media references), canonical relationships, and 360-media uploads |
| City Story Edit | Story row (including publish/freeze inputs and media references), canonical relationships, and 360-media uploads |
| Protected Story Edit | Story row (including publish input and media references) and the hero/360 upload operations used by `saveStory`; no relationship or freeze domain |
| Protected Story Create | Deferred and unchanged |

City Story relationship baselines use complete `civic_relationships` reads.
Legacy relationship arrays and `moment_stories` are not used by Story
Protection. Relationship replacement validates targets before deleting,
checks delete/insert responses, and reconciles failures by reading the complete
saved set. Unknown outcomes block another save; no automatic retry or replay is
performed.

Upload completion and reference persistence are separate states. Upload
success alone does not confirm the Story's media reference. Publish and freeze
remain inputs in the existing Story-row save operation; this implementation
does not change their authority or workflow.

## Validation Summary

### Browser

- Automated real-browser validation was not run.
- Cancel, same-tab links (including list/detail, shell, and panorama links),
  explicit save redirects, and `beforeunload` protection are wired in source.
- Reload and tab-close behavior relies on the browser's native
  `beforeunload` prompt and is best effort; neither was exercised in a browser.
- Back/forward navigation is unsupported by the current protection integration.
- Dirty metadata, relationships, media, publish, and freeze behavior has
  automated adapter/source coverage, not end-to-end browser confirmation.

### Roles

- The required CEO, PLATFORM_ADMIN, assigned CITY_ADMIN, unassigned CITY_ADMIN,
  EDITOR, and anonymous login matrix was not run.
- No authorization or authentication files or role rules were changed. This
  establishes source-level non-interference only; it is not a substitute for
  live role validation.

### Relationships

- Automated tests cover complete paginated reads, rejection of incomplete
  snapshots, validation before delete, Story ID binding, and stopping after
  delete failure.
- No live database reads or writes were performed as validation.

### Regression and Build

- `node --test tests/stories-protection.test.cjs tests/protection-infrastructure.test.cjs tests/events-protection.test.cjs tests/places-protection.test.cjs tests/civic-shell-identity.test.cjs tests/moments-protection.test.cjs tests/neighborhoods-protection.test.cjs tests/entities-protection.test.cjs`: 54 passed, 0 failed.
- `npx tsc --noEmit`: passed.
- `npm run build`: passed; existing image-related lint warnings were reported.
- Targeted ESLint: 0 errors, 7 image/alt-text warnings in the existing Story
  image forms.
- `git diff --check`: passed.

## Outstanding Acceptance Gates

1. Run browser coverage for dirty metadata, relationships, media, publish,
   freeze, cancel, shell navigation, reload, tab close, and panorama links.
2. Resolve or formally accept the unsupported back/forward behavior without
   introducing a prohibited history-manipulation workaround.
3. Run the required live role matrix and confirm route access parity.
4. If required by the acceptance authority, verify relationship reads and
   writes against the test environment.

## Changed File Inventory

- `app/[citySlug]/stories/create/page.tsx`
- `app/[citySlug]/stories/[storySlug]/edit/page.tsx`
- `app/admin/(protected)/stories/[id]/edit/EditStoryClientWrapper.tsx`
- `components/admin/protection/StoriesProtection.tsx` (new)
- `components/stories/Story360Form.tsx`
- `components/stories/StoryHeroImageForm.tsx`
- `lib/protection/storiesAdapter.ts` (new)
- `lib/protection/storyRelationships.ts` (new)
- `lib/stories/saveStory.ts`
- `tests/stories-protection.test.cjs` (new)

## Rollback Procedure

1. Disable the Story protection boundary and adapter wiring on the two city
   editor pages and Protected Story Edit wrapper.
2. Restore the original save and upload call paths in the three existing
   component/helper files listed above. Preserve their legacy behavior for
   routes outside the authorized Story editor scope.
3. Remove the Story-only protection module, adapter, relationship helper, and
   focused test file after confirming there are no remaining imports.
4. Re-run TypeScript, relevant Story and protection tests, and the production
   build. Confirm that route URLs, role guards, workflow behavior, and the
   deferred Protected Story Create route are unchanged.

Rollback must be limited to these Story Protection changes. Do not revert
unrelated worktree changes or use a broad repository reset.
