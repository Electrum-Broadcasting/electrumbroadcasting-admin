# Theme Data Replacement: Summary and Verification

## Status: data replacement complete

On 2026-12-07 at 20:21 UTC, the configured project's Theme rows were read
using service-role SELECTs and backed up. After the owner confirmed backup
export/verification and a Theme-editing pause, the transition was executed
through linked SQL against the same project. A fresh read at 20:42 UTC
verified **33 replacements across 26 existing rows**.

Live inspection found enabled BEFORE UPDATE triggers on both target tables
that unconditionally set `updated_at = NOW()`. The owner subsequently
authorized these automatic timestamp changes; other metadata must still be
preserved. All 26 target rows' timestamps changed; all other returned
non-Theme fields matched the backup. The recorded post-transition timestamp
was `2026-12-07 20:42:26.962402+00` on all 26 rows. No trigger or database
policy was altered.

The initial SELECTs were separate requests. Immediately before updating, a
single atomic database statement locked both tables, compared all live rows
with the complete backup, and asserted counts and post-update values and
protected metadata. Any mismatch would abort the statement. A prior read-only
PostgreSQL comparison also reported zero snapshot differences. The owner
specified a read-only in-memory reconstruction instead of a database restore
rehearsal.

## Fresh target census

| Item | Count |
| --- | ---: |
| Cities | 115 |
| City design-system rows / distinct city IDs | 24 / 24 |
| Non-null city drafts | 24 |
| Non-null city published values | 7 |
| Null city published values, to preserve | 17 |
| Global rows: draft / published | 1 / 1 |
| Non-null global Theme values | 2 |
| Non-null values total / invalid by current validator | 33 / 33 |
| Values replaced and independently reread | **33** |

These are 33 JSON values across 26 rows, not 33 rows. All 24 city drafts
were replaced; a published value was replaced only when the table below says
yes. The city row IDs and city IDs match for every row in this snapshot.

| City | City / row ID | Draft target | Published target |
| --- | --- | --- | --- |
| Seoul | `1279e5a4-5c9a-473e-96ed-7cbf91f37867` | Yes | No |
| Kampala | `1dd064cb-03f5-42e4-8354-0a9f098c88b0` | Yes | No |
| Dakar | `1faeb46b-fd45-46c4-914a-bdb7e543ff7d` | Yes | Yes |
| Islamabad | `265708a9-31be-4739-b302-599b4d9982d5` | Yes | No |
| Jericho | `2cdc7cb6-52b8-4cf5-b1fe-78487d669791` | Yes | No |
| Abidjan | `34bd97c1-084c-4bde-ac29-4da17a793ce9` | Yes | Yes |
| Jakarta | `42f2f15b-f02c-44ef-97a4-0dec981dcae2` | Yes | No |
| Hong Kong | `518dc2ea-71c9-4aaa-8a4b-ff4e076b9491` | Yes | Yes |
| Kinshasa | `595b48b1-3330-4e30-93fe-e1335bc060f2` | Yes | No |
| Singapore | `66278bb4-8021-4486-b198-cd4b361d72d1` | Yes | No |
| Accra | `6925f96b-411a-41b7-8e11-066a8febb064` | Yes | Yes |
| Manila | `6ac6e1de-4fea-464d-872e-121aa48836f3` | Yes | No |
| San Francisco | `72f9f3fb-8520-4a70-896e-5a92b69f61ec` | Yes | Yes |
| Lagos | `861e8d60-11b3-49ea-991a-9902c0584a6e` | Yes | No |
| Jerusalem | `959734fb-0780-4e94-b883-d4fed0dbe6f2` | Yes | No |
| Nairobi | `abf3fbee-cfc4-4a46-a487-23da3f723acf` | Yes | No |
| Addis Ababa | `b14f9fc7-7cd7-4b9d-9711-9bcb257fb2eb` | Yes | No |
| Mumbai | `b7dfa96a-caac-4ac6-b6e0-428dee1c536a` | Yes | No |
| New Delhi | `c2f9927c-bc99-4786-af11-db0afa27ca99` | Yes | No |
| Shanghai | `d051fe91-e64a-416d-bfc1-a0de354d983d` | Yes | No |
| Test | `e8d5b760-c559-41e1-a876-e66ea4263bdb` | Yes | No |
| TestCity2 | `ed95b3b2-6d66-490b-a12d-305aaf620747` | Yes | Yes |
| Johannesburg | `f3f636e6-772d-42a6-bd31-fa5371dbe7ee` | Yes | No |
| Oakland | `f803d3f2-f6b8-4f32-bf5a-606eccdac5dd` | Yes | Yes |

Global changed rows: draft `c91b758f-b57b-4f50-830f-252bb2ea1fe7` and published
`c1ca8dfa-1542-401a-a52d-5134c33c9414`, each `theme_json` only. Status and
logo association were preserved. No row was inserted or deleted.

## Backup inventory

The private, session-local
[backup](/home/codespace/.copilot/session-state/819bcfee-9ca0-440f-911e-6f595d30ed7e/files/theme-replacement-backup-20261207.json)
is at
`/home/codespace/.copilot/session-state/819bcfee-9ca0-440f-911e-6f595d30ed7e/files/theme-replacement-backup-20261207.json`.
It contains the raw JSON responses for all 24 city design rows and two global
rows, including original Theme JSON, identifiers, nulls and other returned
metadata, plus the city name/ID inventory and generated default. It contains
no configured credentials. File mode is `0600`; the parent session directory
is private. Readback matched the generated file and parsed row counts matched.
SHA-256:
`8bc934d4f06468f6581e794c99c37701d33cc86e4ee05e6073392b182ebf8a57`.

On 2026-12-07 a fresh SELECT of both tables matched the complete backup; an
in-memory reconstruction of all 24 city and two global rows matched their
then-current Theme, identity, status and logo fields. No database write
occurred during the rehearsal. This is not a database restore test.

The file is session-local, not a verified durable retention system. The owner
subsequently directed that the complete backup not be stored in this public
repository and will secure it independently. No repository backup or OneDrive
copy has been created by this workspace. The owner confirmed manual export
and verification using the recorded checksum. See
[rollback guidance](THEME_DATA_REPLACEMENT_ROLLBACK.md).

## Default and verification status

- The default was generated by `createDefaultLovableTheme()` from
  [`lovable-theme.ts`](src/lib/lovable-theme.ts), not the partial historical
  JSON catalog. The current `validateTheme` and `validateThemeForPublish` both
  returned no error for **each of the 33 reread values**, all of which matched
  the generated default exactly.
- The 17 null city published values, all 24 city row IDs and city IDs, both
  global IDs, statuses and logo associations, and all other non-Theme
  metadata except approved `updated_at` values matched the backup. No rows
  were inserted or deleted. Existing noncanonical JSON was overwritten in
  active Theme columns; the original JSON remains in the verified backup.
- Post-transition focused local contract, writer, Theme Protection and
  infrastructure tests passed: **32/32**. They exercise dirty state,
  navigation decision logic, draft confirmation, partial publish, restore
  state, and mocked city API role cases. They do not prove live browser
  navigation, draft save, publish, or Restore Defaults workflows.
- The [DTO-008 correction report](docs/DTO_008_CORRECTION_VALIDATION.md)
  documents source-level published-city → published-global → canonical
  default behavior. The Public source and deployed revision were not
  available in this workspace; no post-transition Public execution or
  end-to-end rendering verification was possible. No DTO-008 code was changed.
- CEO, PLATFORM_ADMIN and CITY_ADMIN role behavior was not verified against
  live sessions. Existing mocked role tests cover city draft, publish and
  denial cases; they do not establish live RLS rights. No permission or
  governance settings were changed. The transition used direct linked SQL,
  not the end-user APIs, and does not prove they can write.

## Remaining blockers

1. Verify Public DTO-008 behavior, rendering and cache effects against the
   deployed Public revision.
2. Verify Theme Protection and CEO, PLATFORM_ADMIN and CITY_ADMIN workflows
   in authenticated live/browser sessions under separately approved actions.
3. Independently unresolved THEME-PERSIST-001 409/500 causes remain outside
   this authorization. Live policy inspection showed different predicates for
   city and global UPDATE; no authenticated write was attempted and no
   conclusion about a particular user's access was drawn.

## Required answers

1. **33 values** were replaced: 24 city drafts, seven city published, and
   one each global draft and published.
2. All 26 row identities are listed above.
3. Seventeen null published columns, row/city IDs, statuses, logo associations
   and other non-Theme metadata were preserved. `updated_at` changed on all
   26 rows with owner approval. No assets or logos were changed.
4. All 33 reread values pass both current validators.
5. Protection-focused tests pass; live browser behavior is not verified.
6. DTO-008 source-level correction was previously tested; deployed behavior
   after this transition is not verified.
7. No permissions were changed.
8. No governance rules were changed.
9. No rows were deleted. The old 33 JSON values were replaced in active
   columns and remain in the backup.
10. Yes, for the observed 33-value population at post-write reread; all
    active non-null values in the two tables passed the current validator.
11. Public rendering/fallback, live role and Protection workflows, and the
    separate THEME-PERSIST-001 write-error diagnosis remain open.
