# Contributor Surface Implementation Report

## Files changed

- `app/contributor/actions.ts`
- `app/contributor/layout.tsx`
- `app/contributor/page.tsx`
- `app/contributor/login/page.tsx`
- `app/contributor/stories/page.tsx`
- `app/contributor/stories/new/page.tsx`
- `app/contributor/stories/[storyId]/page.tsx`
- `components/contributor/CreateStoryForm.tsx`
- `components/contributor/StoryEditor.tsx`
- `supabase/migrations/20261215001002_editorial_foundation.sql`
- `lib/database.types.ts`
- `tests/editorial-foundation.integration.sql`

## Routes added

- `/contributor` redirects to My Stories.
- `/contributor/login` signs in users with an active Contributor profile linked to their Supabase account.
- `/contributor/stories` lists the signed-in Contributor's stories with status, updated time, and city.
- `/contributor/stories/new` creates a draft.
- `/contributor/stories/[storyId]` edits an eligible draft or revision and shows review status and feedback.

## Components added

- `CreateStoryForm` creates a draft through the Contributor RPC.
- `StoryEditor` provides Content, Sources, and Review tabs; draft saving, word count, submission, AI status, revision notes, and editor feedback.

## Workflow integrations

- Uses the authenticated Supabase session and Contributor-scoped RPCs for list, detail, create, save, and submit actions.
- Draft creation now derives the city from the authenticated Contributor's assigned active city rather than trusting a client-supplied city ID. Story list/detail RPCs return the city name for display.
- Submission saves the current draft and invokes `submit_civic_story`; the backend enforces the 500-word minimum and keeps AI review pending until AI review is operational.
- The UI does not expose publication controls. Editorial `Rejected` is kept distinct from CITY_ADMIN `Publication Declined`; the current Contributor RPCs do not expose a publication-decision record.
- The Sources tab is present, but source creation/linking is not available because no source-management backend exists in the current workflow foundation.

## Validation performed

- `npx tsc --noEmit` — passed.
- `npm run lint` — passed; reported existing repository warnings outside the added files.
- `npm run build` — passed.
- `tests/editorial-foundation.integration.sql` — passed in a disposable local PostgreSQL 16 cluster.
- No migration was applied to production.
