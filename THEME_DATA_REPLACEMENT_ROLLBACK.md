# Theme Data Replacement Rollback

## Current state

On 2026-12-07 the 33 identified Theme values were replaced in 26 existing
rows. The original targets, exact row IDs and verification are in
[THEME_DATA_REPLACEMENT_SUMMARY.md](THEME_DATA_REPLACEMENT_SUMMARY.md).
The following is a recovery plan, not authorization or an instruction to
restore production data now.

## Backup location and contents

Private session artifact:
`/home/codespace/.copilot/session-state/819bcfee-9ca0-440f-911e-6f595d30ed7e/files/theme-replacement-backup-20261207.json`.
It contains all 24 original city design rows with their IDs, city IDs and
both Theme columns, and both original global rows with their IDs, statuses,
Theme JSON and logo associations. It also contains a city inventory and the
generated default. File mode `0600`; the SHA-256 is
`8bc934d4f06468f6581e794c99c37701d33cc86e4ee05e6073392b182ebf8a57`.
The original REST JSON is retained in the file without reserializing values.
No credentials are included.

The backup was read back, parsed and compared to fresh SELECT results; all 26
rows matched. In-memory reconstruction of Theme and identifying fields also
matched, with no database writes. A database restore has **not** been
rehearsed and session-local retention is not guaranteed. The owner specified
read-only reconstruction for this task and will secure and retain the backup
independently. The owner requires manual export and verification before any
replacement and has confirmed the export and manual verification using the
recorded SHA-256. The complete snapshot must not be stored in the public
repository.

## Affected rows and fields

The completed transition affected 24 `city_design_system.draft_theme`
values, seven non-null
`city_design_system.published_theme` values and two
`global_brand_settings.theme_json` values. Exact IDs and null states are in
the [inventory](THEME_DATA_REPLACEMENT_SUMMARY.md#fresh-target-census). No
logo associations, statuses, row identities, city associations, or null
published columns are authorized to change. The owner authorized only the
automatic `updated_at` changes caused by existing database triggers; all
other metadata remained unchanged. The post-transition timestamp recorded
on all 26 rows is `2026-12-07 20:42:26.962402+00`; the replacement JSON is
the `canonical_default` in the backup.

## Restore sequence, only with separate authorization

1. Confirm the environment, owner approval, intended targets and current
   publication impact. Pause Theme writes and coordinate affected users and
   caches. Restoring published JSON can immediately change public output.
2. Verify backup identity, checksum and secure access. Verify the approved
   read-only rehearsal and inspect current live row/trigger behavior. Both
   target tables currently have BEFORE UPDATE triggers that set `updated_at`
   to `NOW()`; obtain specific restore authorization for this metadata effect.
   Use a transactional path; do not insert or delete any rows.
3. Compare each current targeted Theme and all protected identity, status,
   logo and metadata fields against the recorded post-transition state.
   Stop on drift; never overwrite later edits blindly. Resolve conflicts with
   the data owner rather than assuming defaults are still current.
4. Within the approved transaction, restore only the original backed-up
   Theme columns for the approved exact row IDs. Preserve originally null
   values and all unrelated columns; assert expected row counts and verify
   that triggers have not altered protected fields. Roll back the transaction
   on any mismatch or failure.
5. After commit, reread and compare every restored value to the backup and
   check row IDs, city IDs, status, logo associations and other protected
   metadata. Verify Admin/Protection behavior and deployed Public fallback,
   presentation and caches. Reconcile any concurrent work before reopening
   editing.

The saved originals are known to fail the current canonical validator.
Restoring them may reintroduce preview/save failures; this is not evidence
that THEME-PERSIST-001 has been repaired. Record any partial or uncertain
outcome and stop rather than assuming recovery succeeded.
