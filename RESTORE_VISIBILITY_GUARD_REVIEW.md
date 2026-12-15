# Restore Visibility Guard Review

**Scope:** Read-only review of the publication foundation and existing Story
visibility paths against the accepted decisions in
[PUBLICATION_AND_PAYOUT_DECISIONS.md](docs/PUBLICATION_AND_PAYOUT_DECISIONS.md).
No code, SQL, schema, policy, trigger, or deployment changes were made.

## 1. Executive Summary

**Current implementation supports the accepted `restore_visibility` behavior:
No.**

The migration adds a `BEFORE UPDATE` guard on Story publication fields. Outside
the publication RPC's transaction-local bypass, the guard rejects changing
`is_published` from false to true and rejects changing `review_status` to
`published`. The existing moderation RPC supports unpublish/hide operations but
has no restore operation. The migration also revokes the legacy republish and
story-status RPCs and supplies no replacement restore path.

Original publication is implemented as a financial action. Visibility-off
actions remain financially inert. The missing financially inert transition back
to visible is the implementation gap.

**RESTORE VISIBILITY IMPLEMENTATION GAP CONFIRMED**

## 2. Action Mapping Validation

| Action | Accepted behavior | Implementation evidence | Result |
|---|---|---|---|
| `publish` | CITY_ADMIN performs the original publication after successful review. This is the only action that creates a Production Unit, two payout items, a gross-cost budget debit, and financial events. | `publish_civic_story` verifies actor, city scope, review status, holds, payees and available budget, then writes publication state, financial records and audit events. `StoryPublishForm` calls this RPC. | **Supported as the original financial publication path.** |
| `hide` | Visibility-only action; no new or reversed financial effects. | `admin_moderate_story` sets `is_published = false` for `hide`; the publication guard permits the transition to false. No unit, payout item or budget write occurs in that operation. | **Supported for hiding; financially inert.** |
| `unpublish` | CITY_ADMIN visibility-only action; existing unit, budget debit and payout eligibility remain. | `admin_moderate_story` sets `is_published = false` and `review_status = 'approved'`; the publication guard permits these transitions. No financial records are changed by that routine. | **Supported for unpublishing; financially inert.** |
| `restore_visibility` | Restore visibility for an already-published Story without repeating publication or financial effects. | No restore operation is present in `admin_moderate_story`; the publication guard rejects the required transition to `is_published = true`. | **Blocked.** |

This review uses the accepted action mapping. It does not treat `republish` as a
second financial publication. CEO workflow documentation describes administrative
republish as visibility-only; the existing legacy `admin_republish_story` path
is revoked, and no replacement visibility-restore path is provided.

## 3. Publication Guards

### Story-field trigger

The migration creates `civic_stories_guard_publication_insert` and
`civic_stories_guard_publication_update`, both invoking
`guard_civic_story_financial_publication()`.

- **Insert:** rejects an inserted Story already marked published or carrying
  publication timestamps/actor.
- **Update outside the bypass:** rejects a false-to-true `is_published`
  transition, a transition to `review_status = 'published'`, or changes to
  `published_at` / `published_by`.
- **Publication RPC:** sets the transaction-local
  `app.publication_transaction` flag before writing the Story, so its original
  publication update passes the guard.
- **Hide/unpublish:** transitions to `is_published = false` are not rejected.
  The City Admin unpublish's transition from `review_status = 'published'` to
  `approved` is likewise not rejected.
- **Restore:** a hidden Story's `is_published = false` to `true` update is
  rejected. If unpublish changed `review_status` to `approved`, changing it
  back to `published` is independently rejected outside the publication bypass.

The guard therefore prevents an implementation from accidentally restoring
visibility through a direct field write, but it also prevents the accepted
visibility-only restore operation. The only bypass evidenced in this migration
is used inside `publish_civic_story`; that function rejects already-published
state and proceeds through financial publication, so it is not a restore path.

### Legacy RPC containment

The migration revokes execution on `admin_republish_story` and
`admin_update_story_status` along with legacy publication writers. The
pre-existing `admin_moderate_story` routine supports `unpublish`,
`emergency_unpublish`, and `hide`, but does not support restoration. It is
invoked through the service-role moderation path; that does not remove the
Story trigger's protection.

## 4. Financial Boundary Validation

The accepted boundary is preserved for implemented hide/unpublish operations:
their moderation routine changes Story visibility/editorial state and writes an
operational audit record, but does not create Production Units or payout items,
debit budget, or invoke the financial publication RPC.

The accepted boundary for `restore_visibility` cannot be verified in behavior:
there is no restore routine to exercise. The trigger would block the direct
visibility update before it could occur. Consequently, the codebase provides
no restore path that could create financial effects, but it also provides no
supported restore path at all.

## 5. Visibility Restoration Path

| Transition | Actual behavior |
|---|---|
| Visible → Hidden | The moderation RPC's `hide`, `unpublish`, or `emergency_unpublish` operation sets `is_published = false`. City Admin `unpublish` also changes `review_status` to `approved`. The guard allows these updates; the moderation routine does not touch financial records. |
| Hidden → Visible | No restore operation is exposed by the moderation routine. A direct update setting `is_published = true` is rejected by the publication trigger. For a Story returned to `approved` by City Admin unpublish, setting `review_status` back to `published` is also rejected. Legacy republish/status RPCs are revoked. |

The publication form does not provide a restore control: for a Story it regards
as published, it displays that visibility actions are managed separately; for
an unpublished Story, it exposes original publication through
`publish_civic_story`, which is not an accepted restore operation.

## 6. Required Corrections

No correction or implementation is proposed in this review. The verified
mismatches are:

| Artifact | Exact blocker | Reason |
|---|---|---|
| [20261215001000_publication_financial_pipeline.sql](supabase/migrations/20261215001000_publication_financial_pipeline.sql) | `guard_civic_story_financial_publication()` rejects `is_published: false → true` and a transition to `review_status = 'published'` outside the publication transaction flag. | Accepted restoration is visibility-only and must be possible without invoking the financial publication transaction. |
| [20261106174000_admin_story_moderation.sql](supabase/migrations/20261106174000_admin_story_moderation.sql) | `admin_moderate_story` has no restore operation or corresponding state transition. | The existing moderation path can hide/unpublish but cannot restore visibility. |
| [20261215001000_publication_financial_pipeline.sql](supabase/migrations/20261215001000_publication_financial_pipeline.sql) | Legacy `admin_republish_story` and `admin_update_story_status` execution is revoked; there is no replacement restore routine in the migration. | The previously named republish/status paths are not available as a visibility-only restore route. |
| [StoryPublishForm.tsx](components/stories/StoryPublishForm.tsx) | Published Stories receive no restore control; unpublished Stories are offered the original financial publish action. | The UI does not expose a distinct visibility restoration action. |

## 7. Deployment Impact

- **Launch-time moderation:** visibility-off moderation remains supported through
  the existing moderation RPC, subject to its role checks. Visibility restoration
  is unavailable, so workflows that require restoring a hidden Story are blocked.
- **CITY_ADMIN:** may unpublish a live Story, but cannot restore that Story through
  the reviewed application path. Calling original publication is not an
  equivalent restore action; it is guarded as a financial publication and has
  different preconditions and effects.
- **CEO / PLATFORM_ADMIN:** the existing moderation routine permits their
  administrative hide/emergency-unpublish operations without changing editorial
  fields. It has no restore operation. The legacy `admin_republish_story` is
  revoked, so their documented visibility-restoration authority is not supported
  by the reviewed implementation.

## Final Certification

1. **Is `restore_visibility` supported?** No.
2. **Can visibility be restored without creating financial effects?** No such
   restore path exists in the reviewed implementation; the direct state
   transition is blocked.
3. **Does the publication guard conflict with the accepted architecture?** Yes.
   The guard blocks the accepted financially inert visibility restoration.

# RESTORE VISIBILITY IMPLEMENTATION GAP CONFIRMED
