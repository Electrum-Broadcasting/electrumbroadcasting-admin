# Restore Visibility Implementation Report

## Summary

A separate migration adds an authorized, financially inert Story visibility
restore path. The approved publication foundation migration was not modified or
applied to a deployed database during this work.

## Affected Files and Functions

| File | Change |
|---|---|
| [20261215001001_restore_story_visibility.sql](supabase/migrations/20261215001001_restore_story_visibility.sql) | Adds `admin_restore_story_visibility`, a transaction-scoped, one-use guard authorization table, and a replacement definition of `guard_civic_story_financial_publication` for the existing triggers. |
| [storyModeration.ts](lib/admin/storyModeration.ts) | Routes `restore_visibility` through the service-role restore function; other moderation operations retain their existing RPC. |
| [storyModerationTypes.ts](lib/admin/storyModerationTypes.ts) | Adds the operation to validation and role permissions. |
| [StoryModerationControls.tsx](components/admin/StoryModerationControls.tsx) | Adds the restore operation to the existing moderation controls. |
| [StoryPublishForm.tsx](components/stories/StoryPublishForm.tsx) and [edit/page.tsx](app/%5BcitySlug%5D/stories/%5BstorySlug%5D/edit/page.tsx) | Identify previously published Stories in the city edit flow and direct their users to Story moderation rather than offering original publication. |
| [database.types.ts](lib/database.types.ts) | Adds the restore RPC signature. |

## Migration Summary

The restore function checks the linked active administrator, role, city scope,
Story state, absence of a safety hold or freeze, non-null original publication
fields, and an existing Production Unit for that Story. It locks the Story,
restores its public state, and records an operational audit action. It does not
call `publish_civic_story`, change the original publication fields, create a
Production Unit or payout item, debit budget, or write a financial event.

The function inserts a one-use authorization record keyed by transaction and
Story. The publication guard consumes it only for the matching previously
published Story and permitted restore state. The token table is not writable by
application roles, including `service_role`; the restore function itself is
executable only by `service_role` and its owner. Failure rolls back the Story
update, token, and audit together. The original financial-publication path and
the foundation's production and payout uniqueness constraints are unchanged.

## Resulting State Transitions

| Action | `review_status` | `is_published` | Original publication fields |
|---|---|---|---|
| Original CITY_ADMIN publish | `published` | `true` | Set once by original publication |
| CITY_ADMIN unpublish | `approved` | `false` | Preserved |
| CITY_ADMIN restore after unpublish | `published` | `true` | Preserved |
| Administrative hide | `published` | `false` | Preserved |
| Restore after administrative hide | `published` | `true` | Preserved |

CITY_ADMIN may restore a Story in an assigned city after either kind of
visibility-off action. CEO and PLATFORM_ADMIN may restore a previously
published Story whose `review_status` remains `published`, without changing
editorial fields. If CITY_ADMIN unpublish returned it to `approved`, an
authorized CITY_ADMIN must perform the restore. A Story on safety hold or
frozen is not restored. Existing publication eligibility triggers remain in
effect.

## Validation Performed

- Applied the existing moderation migration, the **unchanged** approved
  foundation migration, and the new migration in order to a fresh, isolated
  PostgreSQL 16 database with a synthetic schema and synthetic identities.
- Verified original publication creates one unit, two payout items, and one
  gross-cost debit; then verified publish → unpublish → CITY_ADMIN restore and
  publish → administrative hide → CEO restore.
- Verified both restores preserve original publication fields and do not add
  units, items, budget spending, or financial audit events. Verified operational
  restore audit entries and token consumption.
- Verified missing publication timestamp, missing publisher, missing linked
  unit, an Editor actor, wrong city, and an active safety hold are rejected.
  Verified CEO cannot change an editorially unpublished Story back to
  `published`.
- Verified direct restoration is rejected, including when the existing
  publication transaction flag is set; repeat original publication is
  rejected. Checked function/table privileges and successfully invoked restore
  as `service_role`.
- Targeted ESLint and TypeScript checks passed. `npm run build` passed with
  existing repository lint warnings. The approved foundation migration's
  SHA-256 remained
  `87e5dcfb7b38c6125f384d5d03d47e091c9d8248f2b178c8965cec16e39d6a7e`.

The database test used a minimal synthetic schema, not a production clone. It
did not exercise all deployed triggers, real Supabase authentication, the
browser UI, or concurrent sessions. Production-like staging and effective
permission verification remain necessary before deployment; no deployed data
or users were changed.

## Final Certification

1. **Is `restore_visibility` implemented?** Yes, through the moderation path.
2. **Does it preserve publication financial invariants?** The implemented path
   makes no financial writes; the listed invariants passed isolated tests.
   Deployment-wide behavior remains subject to production-like validation.
3. **Does publish-once behavior remain intact?** The original RPC and uniqueness
   constraints are unchanged, repeat publication was rejected in the isolated
   test, and the new restore guard does not accept a forged publication flag.
   This is not a certification of every pre-existing direct writer or grant.
4. **Does the new migration preserve the foundation's qualified approval?**
   The approved migration file is unchanged. The separate migration requires
   its own review and does not by itself certify deployment readiness.

# RESTORE VISIBILITY IMPLEMENTATION COMPLETE
