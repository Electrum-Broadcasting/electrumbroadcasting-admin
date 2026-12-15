# Minimum Role Surfaces Implementation Report

## Result

The backend foundation is implemented. No Contributor or Editor UI was added,
and no migration was applied to production. Until the trusted AI review
service is integrated, submissions remain `submitted` with AI status
`awaiting_ai`; Editors cannot claim or decide them, and publication is blocked.

## Files changed

- `supabase/migrations/20261215001002_editorial_foundation.sql`
- `lib/database.types.ts`
- `tests/editorial-foundation.integration.sql`
- `MINIMUM_ROLE_SURFACES_IMPLEMENTATION_REPORT.md` (this report).

## Routes and components added

None.

## Workflow integrations

None were added.

### Contributor RPCs

- `create_contributor_story_draft` and `save_contributor_story_draft` enforce
  linked, active Contributor identity and ownership.
- `submit_civic_story` enforces the 500-word minimum and active city, creates
  an AI-review queue event, records `submitted_at`, and logs submission or
  resubmission atomically.
- `get_contributor_stories` and `get_contributor_story` return only the
  authenticated Contributor's stories, revision notes, and review results.

### Editor and AI RPCs

- `get_editorial_review_queue` scopes stories to the active Editor's assigned
  cities and exposes AI status/recommendation without changing lifecycle.
- `claim_civic_story_for_review` atomically assigns an AI-reviewed submission.
- `decide_civic_story_review` supports approve, request revision, and reject;
  it enforces assignment, non-empty notes, city scope, and completed AI review.
  Revision notes are required and contributor-visible; approve/reject set
  terminal review metadata.
- `complete_story_ai_review` is service-role-only. `ready` is exposed as an
  advisory recommendation, never as an editorial or publication state.

Review events are stored append-only in `story_reviews`; operational workflow
events are written to `admin_action_logs` in the same transaction. Guard
triggers prevent direct lifecycle writes from bypassing the workflow RPCs.
Another trigger blocks initial CITY_ADMIN publication unless the latest
submission has a completed AI review. It preserves the existing publication
RPC and visibility-restore behavior; it does not grant Editor publication
authority. The Azure AI service itself is not integrated; the service-role
completion RPC accepts only an allow-listed set of structured finding metrics,
not raw model output.

## Validation performed

- Applied the migration and exercised the full initial submission → awaiting
  AI → AI completion → claim → revision request → resubmit → second AI review
  → approval flow against an isolated synthetic PostgreSQL 16 schema.
- Verified the 500-word boundary, contributor/Editor RPC paths, audit events,
  advisory recommendation data, append-only review records, direct lifecycle
  write rejection, the publication AI gate, and the existing publish/unpublish/
  visibility-restore state path.
- The test used synthetic schema and identities, not a production-equivalent
  clone. Deployed grants, existing production triggers, and actual Supabase
  identity enforcement remain unverified. No production migration was run.
- `npx tsc --noEmit`, `npm run lint`, and `npm run build` passed. Lint/build
  retain existing repository warnings unrelated to this change.

## Validation performed

- Inspected the authoritative UI and workflow specifications, existing story
  routes and writer, generated database types, checked-in migrations and RPCs.
- Searched application and database sources for the required editorial audit
  events, review transitions, source tables and AI findings. No matching
  implementation was found.
- Confirmed the checked-in publication function requires `approved` status
  and Contributor and Editor identities.
- Checked local database availability: no local PostgreSQL server responded
  and no running Docker database was listed.
- Inspected the prior synthetic validation report and production preflight.
  Synthetic tests alone cannot establish that all production publication
  paths or existing Story writes enforce the new AI-review gate.
- No automated or live end-to-end tests were run: no functional surface or
  integration was implemented. No deployed schema or access policies were
  inspected.
