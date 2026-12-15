# Editorial Phase 0 Preflight Report

**Workstream:** Editorial Deployment & Compatibility Preflight
**Mode:** Read-only inspection and verification
**Authorization boundary:** No implementation, schema, policy, RPC, trigger, UI, or configuration changes were made.
**Decision:** **PHASE 0 BLOCKED**

## 1. Executive Summary

### Overall readiness

The repository contains useful evidence of the intended story lifecycle, public eligibility, safety moderation, search synchronization, and financial publication contract. Read-only Supabase CLI access to the linked active project was available, and its migration history was retrieved. That ledger contains only remote versions `20261005` and `20261005220456`; none of the checked-in local migrations dated `20261104181056` through `20261120143000` are recorded as applied remotely.

This confirms a **migration-ledger mismatch**, but does not prove that no changes were applied manually. The only remote check was the read-only CLI command `supabase migration list --linked`; no SQL statements were authored or applied. The live schema catalog, effective grants/RLS, trigger/function definitions, or production rows were not inspected. The requested deployment verification therefore cannot be certified. The repository is also not a complete implementation record: its generated types declare publication functions whose definitions are absent from checked-in migrations/RPC files, and several story triggers are described in specifications without a matching checked-in migration.

### Confidence

| Evidence area | Confidence | Basis |
|---|---|---|
| Repository-visible schema and application paths | High for the files inspected | Checked-in Data Model, generated database types, application callers, RPC files, and migrations were compared. |
| Intended publication/search behavior | Moderate | Specifications and selected SQL definitions describe intent, but do not prove deployment or execution. |
| Remote migration ledger | High for the retrieved snapshot | Supabase CLI connected to the linked active project. Only two remote versions appeared; current checked-in local migration versions did not. |
| Deployed schema, policies, triggers, RPCs, and financial effects | **Unverified** | The migration ledger is not a live catalog, effective-grant report, trigger/function inventory, or production read-only observation. Manual changes cannot be ruled out. |

### Critical findings

1. **The remote migration ledger is materially behind the checked-in migration set.** It contains only `20261005` and `20261005220456`; local migrations from `20261104181056` through `20261120143000` are not recorded remotely. Manual changes are possible, so actual catalog drift remains to be determined.
2. **The checked-in Story Page route does not implement its specified eligibility gate.** It reads a story by slug/city and renders review notes, revision notes, safety-relevant fields, and identifiers. Whether RLS prevents public access to this route's selected row is unknown; this is a conditional exposure risk, not a confirmed live disclosure.
3. **Publication and financial behavior is not reproducible from checked-in runtime SQL.** `publish_story` and `publish_story_with_tier` appear in generated database types, but no corresponding checked-in function definition was found. The publication specification describes atomic financial effects, but those effects were not observed in runtime code.
4. **Repository schema documentation drifts from generated types.** The civic story DDL in `DATA_MODEL.md` omits `published_by`, while generated types include it and declare a foreign key to `admin_users`.
5. **Story write paths include direct client-side writes.** Creation and edit paths write `civic_stories` directly, including `is_published`; an edit path also deletes directly. Their effective authorization depends on deployed policies that were not available.

### Non-critical findings

- The panorama publication guard is present in a checked-in migration and only runs when the city feature toggle requires a published story panorama. Its deployed status is unknown.
- The new search trigger is defined in a checked-in migration, but `SEARCH_INDEXING_GUIDE.md` explicitly says that migration is a draft and requires deployment verification. `DATA_MODEL.md` still documents the older trigger name and behavior.
- `trg_story_page_settings_on_publish` and `set_updated_at_stories` are described in documentation, but no matching checked-in migration definition was found.
- The current code inspected contains a safety moderation path, but no current Contributor review or EDITOR decision mutation path was found. The editorial workflow contract is documented; its deployed implementation is unverified.

**Conclusion:** **PHASE 0 BLOCKED.** The repository review and migration-ledger check are complete, but catalog, authorization, trigger, publication, financial, and route-access verification remains outstanding. Do not treat repository declarations or migration history alone as proof of deployed behavior or advance to Phase 1 on this report alone.

## 2. Story Schema Verification

### 2.1 Evidence interpretation

The `civic_stories` definition in [DATA_MODEL.md](DATA_MODEL.md#39-table-civic_stories) is a documentation DDL block. [lib/database.types.ts](../lib/database.types.ts) is a generated type snapshot. Neither proves the live catalog. The fields below are therefore reported as **repository evidence**; deployed status remains **unknown** unless separately confirmed.

| Field | Repository evidence and observed use | Documentation/deployment finding |
|---|---|---|
| `review_status` | Present as nullable `text` in the Data Model and generated type. Search eligibility and hotspot eligibility require `published`; the safety moderation function can set it to `approved` when City Admin unpublishes. Editorial review transitions otherwise appear in specifications, not in an inspected current review writer. | No enum/check constraint or deployed values verified. It remains the documented canonical editorial state. |
| `review_notes` | Present as nullable `text` in the Data Model and generated type. The checked-in Story Page route renders it. No current review writer was found in the inspected application paths. | Internal data is rendered by the route implementation; whether it is protected by RLS is unknown. |
| `editor_id` | Present as nullable `uuid` in the Data Model and generated type. Editorial specs use it for review attribution. No current Editor decision writer was found. | The `civic_stories` generated relationship list inspected did not establish a foreign key for this field. Live constraint and identity semantics are unknown. |
| `reviewed_at` | Present as nullable timestamp in the Data Model and generated type; named in editorial workflow documentation. | No current runtime review write was observed; deployed population and constraints unknown. |
| `revision_requested` | Present as nullable boolean in the Data Model and generated type; described in workflow documentation. | No current runtime revision-transition writer was found; deployed semantics and values unknown. |
| `revision_notes` | Present as nullable text in the Data Model and generated type; the checked-in Story Page route renders it. | No current runtime review writer was found. Public-read protection is unknown. |
| `revision_submitted_at` | Present as nullable timestamp in the Data Model and generated type; described in workflow documentation. | No current runtime resubmission writer was found; deployed population unknown. |
| `published_at` | Present as nullable timestamp in the Data Model and generated type; read by Story Page/CEO surfaces and used by publication specifications. | No checked-in story publication function body was found to verify that it is set on publication. |
| `published_by` | Present in generated types as nullable `string`, with `civic_stories_published_by_fkey` referencing `admin_users.id`. | **Confirmed repository documentation drift:** omitted from the `civic_stories` DDL block in `DATA_MODEL.md`. Whether the live column/FK match generated types is unknown. |
| `is_published` | Present as nullable boolean in Data Model and generated type. Direct story create/edit paths include it in write payloads. Moderation code can set it false; search and hotspot eligibility require true. | This is the documented visibility field, but direct write capability and effective publication authority depend on deployed RLS/RPC controls. Live constraints/defaults unknown. |
| `safety_hold` | Present as non-null boolean with default false in Data Model and generated type. Moderation RPC sets/lifts it; search and hotspot eligibility check it. | Repository behavior separates safety from editorial review. Deployed constraints and effective policies unknown. |
| `safety_hold_notes` | Present as nullable text in Data Model and generated type. Moderation RPC writes and returns it; the administrative safety route selects it. | It is intended as non-public safety data. The Story Page implementation does not render this field in the excerpt inspected, but deployed table access remains unknown. |
| `contributor_id` | Present as nullable UUID in Data Model and generated type. Story records and generated views expose it. The inspected Contributor story-creation payload does not explicitly include it. | A database default/trigger or another creation path may set it, but none was verified. Ownership attribution and live FK behavior remain unknown. |
| `flag_reason` | Present as nullable text in Data Model and generated type; the checked-in Story Page route renders it. | Public-read protection and current writer are unknown. Treat as internal until deployed access is verified. |

### 2.2 Schema answers

- **Repository-visible fields:** All requested columns except `published_by` are present in the Data Model table block and generated story row type; `published_by` is present in generated types but absent from the Data Model DDL block.
- **Unexpected deployed schema condition:** **Unknown.** No live catalog query or schema export was available.
- **Confirmed documentation drift:** `published_by` omission; additional older trigger declarations are addressed in Section 4.
- **Remote migration-ledger observation:** Two remote-only versions (`20261005`, `20261005220456`) were listed; no checked-in local migration version from `20261104181056` through `20261120143000` was recorded remotely.
- **Unknowns:** Deployed nullability/defaults, constraints, foreign keys (including `editor_id` and `contributor_id`), actual column presence, whether any absent migration effects were applied manually, and existing row values.

## 3. Publication Contract Verification

### 3.1 Repository contract

[PUBLICATION_AND_PAYOUT.md](PUBLICATION_AND_PAYOUT.md#3-publication-lifecycle) documents CITY_ADMIN publication after editorial approval. Its publication action sets `review_status = 'published'`, records `published_at` and `published_by`, creates a `production_unit`, applies rate-card values, debits the city budget, applies sponsor credit when applicable, creates payout candidates, and emits a publication event. It also says publication is blocked by safety/legal holds.

The reconciled architecture and [STORY_PAGE_MODEL.md](STORY_PAGE_MODEL.md#22-eligibility-gate) require public visibility to satisfy all three conditions:

```text
review_status = 'published'
is_published = true
safety_hold = false
```

The publication action list in `PUBLICATION_AND_PAYOUT.md` does **not explicitly list setting `is_published = true`**, although `DATA_MODEL.md` and the public eligibility contracts require it. The missing publication function body prevents determining whether this is only an omission in the prose or a behavior mismatch.

### 3.2 Observed runtime evidence

- `lib/database.types.ts` declares `publish_story`, `publish_story_with_tier`, and `create_production_unit`.
- No checked-in migration, `supabase/rpc` function body, or application call implementing `publish_story` / `publish_story_with_tier` was found.
- Current story create/edit code writes `is_published` directly. `lib/stories/saveStory.ts` updates it; the city-slug story creation and edit pages also include it in their row payloads.
- The checked-in `admin_moderate_story` function handles safety, hide, unpublish, escalation, and audit actions. It is not the documented publish-and-finance transaction.
- Generated types contain financial tables and function signatures, but these types do not prove deployed function behavior or transactional coupling.

### 3.3 Verification result by dependency

| Contract element | Repository evidence | Actual deployed behavior |
|---|---|---|
| `review_status` | Required by editorial/search/publication specifications; checked in search and hotspot eligibility. | Not verified. |
| `is_published` | Used by direct client writes and visibility checks; publication docs do not explicitly enumerate setting it true. | Not verified. |
| `safety_hold` | Blocks search/hotspot eligibility; safety moderation writes it. | Not verified. |
| `published_at` / `published_by` | Present in types and described as publication attribution; `published_by` DDL drift noted above. | Publication writer and actor identity not verified. |
| Production Units | Publication docs describe creation and content-tier pricing; generated types contain related records/signatures. | No transaction/function definition or production observation available. |
| Budget effects | Publication docs describe city-budget debit and budget checks. | Not verified. |
| Sponsor effects | Publication docs describe sponsor-credit application when applicable. | Not verified. |
| Payout eligibility | Publication docs describe payout item candidates; generated types include payout tables and relations. | Not verified. |

**Result:** Publication authority and financial behavior are documented but not proven in the deployed platform. No undocumented financial coupling was observed in checked-in runtime code; deployment-only coupling cannot be ruled out.

## 4. Trigger Inventory

“Repository-defined” means a trigger/function declaration is present in a checked-in migration. It does not mean the migration was applied.

| Trigger | Repository purpose and source | Repository status | Risk / unknown |
|---|---|---|---|
| `trg_civic_stories_require_published_panorama` | The checked-in `20261113190400_city_panorama_requirement.sql` defines a BEFORE INSERT or UPDATE OF `is_published` guard. It runs only when `NEW.is_published` is true and the city toggle `require_published_panorama` is enabled; it requires a published panorama for the story. | Migration-defined; version `20261113190400` is absent from the retrieved remote migration ledger. Manual installation unknown. | **Medium.** A publication write may fail for enabled cities without a published story panorama. No deployed toggle values or trigger state verified. |
| `trg_sync_search_civic_stories` | `20261116230000_search_index_repair.sql` defines an AFTER INSERT/UPDATE/DELETE trigger using the civic search-index trigger. Story eligibility is `is_published = true`, `review_status = 'published'`, and `safety_hold = false`. | Migration-defined; version `20261116230000` is absent from the retrieved remote migration ledger. `SEARCH_INDEXING_GUIDE.md` also labels it a draft. Manual installation unknown. | **High.** A missing, old, or partial installation can leave search stale or make source writes fail; live trigger state and function definition unknown. |
| `trg_search_index_story` (legacy name) | `DATA_MODEL.md` documents an AFTER INSERT/UPDATE trigger. The search repair migration drops this name on `civic_stories` before creating `trg_sync_search_civic_stories`. | Documentation-only declaration in current schema section; replacement migration exists. | **Medium.** The Data Model and search migration describe different names/event coverage. Actual installed trigger unknown. |
| `trg_story_page_settings_on_publish` | `STORY_PAGE_MODEL.md` documents a trigger that creates default `story_page_settings` on insert-as-published or transition to published. | Documentation-only; no matching checked-in migration found. | **Medium.** Whether settings are created on publication, and whether an existing live trigger depends on the exact publication fields, is unknown. |
| `set_updated_at_stories` | `DATA_MODEL.md` documents a BEFORE UPDATE trigger invoking `set_updated_at()`. | Documentation-only; no matching checked-in trigger creation found. | **Low–Medium.** Actual timestamp update behavior and whether it affects search recency are unknown. |

No evidence available from this workspace confirms which of these triggers are present in the deployed database, their definitions, enablement state, or execution ordering.

## 5. RLS & Access Review

### Repository-visible access model

- `supabase/rls.sql` defines policies for cities, themes/design settings, and `admin_users`; it does not enable RLS on or define policies for `civic_stories`.
- A search across checked-in Supabase migrations and `supabase/rls.sql` found no `CREATE POLICY ... ON public.civic_stories` definition.
- `DATA_MODEL.md` and `SUPABASE_RLS_GUIDE.md` describe editorial role access and the conjunctive public visibility rule. Those descriptions are not a substitute for effective deployed grants and policies.
- The safety moderation migration defines `admin_moderate_story` as SECURITY DEFINER and grants execution to `service_role`; the server wrapper separately validates role, city access, and operation.
- The story browser pages use a browser Supabase client for direct reads/writes. Their access therefore depends on deployed table grants/RLS.

### Role findings

| Role / audience | Repository evidence | Compatibility finding |
|---|---|---|
| Contributor | Story creation/edit surfaces exist; creation payload does not explicitly set `contributor_id`. No live contributor-specific story RLS was found in checked-in policy sources. | Ownership and allowed row operations cannot be confirmed. |
| EDITOR | Workflow specifications describe review actions and restrictions; no current Editor review mutation path was found in inspected application code. | No executable review authority boundary was verified. |
| CITY_ADMIN | Story safety operations are role/city-scoped in the moderation wrapper and RPC. Publication is specified as CITY_ADMIN-only, but the publish function body/access grants are not in the repository. | Safety authority has repository evidence; publication authority remains unverified. |
| CEO | The moderation RPC permits selected emergency/safety operations for CEO; publication docs deny CEO publication authority. | Separation is documented and reflected in the inspected safety RPC, but deployed grants are unknown. |
| PLATFORM_ADMIN | The moderation RPC includes it for selected safety operations; publication docs deny publication authority. | Same deployment/access uncertainty as CEO. |
| Public/anonymous | Search/Story Page specs require published, visible, non-safety-held stories and limited fields. The current checked-in Story Page client selects `*` and does not apply the gate itself. | Whether deployed RLS blocks this read is a critical unknown. |

**Policy conflict result:** No deployed policy conflict can be confirmed or ruled out. The repository has an implementation-evidence gap for story-table policies, and effective deployed access was not inspected.

## 6. RPC & Mutation Inventory

| Mutation path | Repository evidence | Bypass / compatibility concern |
|---|---|---|
| Story creation | `app/[citySlug]/stories/create/page.tsx` inserts directly into `civic_stories` using the browser client. The row payload includes `is_published`; it does not explicitly include `contributor_id`. | Authorization, identity assignment, permitted initial visibility, audit, and panorama/search trigger interactions depend on deployed defaults, RLS, and triggers. |
| Story editing | `app/[citySlug]/stories/[storySlug]/edit/page.tsx` and `lib/stories/saveStory.ts` directly update the story row; payloads include `is_published`. | Direct visibility writes may bypass the intended CITY_ADMIN publication transaction unless effective RLS restricts them. The current publication path is not proven. |
| Story deletion | The city-slug edit page directly issues `.delete()` against `civic_stories`. | Deletion rights and effects on audit, search index, sources, reports, and financial records are not verified. |
| Admin story editor | Protected admin story pages call `saveStory`, which writes through a browser client to `civic_stories`. | Role and field restrictions depend on deployed table access. The writer is not limited to editorial fields by the helper. |
| Safety/moderation | `lib/admin/storyModeration.ts` validates actor/city/operation and calls `admin_moderate_story`; the migration writes safety/admin audit records. | Repository evidence exists for safety controls; its migration version `20261106174000` is absent from the retrieved remote migration ledger. Manual installation, grants, and transaction state unknown. |
| Legacy admin status/visibility | `supabase/rpc/admin_hide_story.sql`, `admin_republish_story.sql`, `admin_update_story_status.sql`, and related files define older paths. `20261106220000_revoke_legacy_story_mutation_rpcs.sql` revokes execute from `PUBLIC`, `anon`, and `authenticated` and checks `service_role` access. | The revoke migration version `20261106220000` is absent from the retrieved remote migration ledger. Older privileged/server callers, function ownership, and production grants were not inspected. |
| Publication | Generated types declare `publish_story` and `publish_story_with_tier`; no checked-in function body or call site was found. | The authoritative City Admin publish path, validation, atomicity, and financial side effects remain unknown. |
| Review actions | Existing specifications define Editor review transitions; no current application/RPC writer for those transitions was found in the inspected sources. | AI/editorial review cannot be treated as an implemented or deployed mutation path based on repository evidence. |
| Search reindex | Search migration defines `search_index_entity` for `service_role`; generated types include search functions. | Migration deployment and effective execute grants are unknown. |

## 7. Search Impact Review

### Repository-visible behavior

- `20261116230000_search_index_repair.sql` computes story index eligibility as the conjunction of `is_published`, `review_status = 'published'`, and `safety_hold = false`; it marks index rows unpublished when a source becomes ineligible.
- `lib/hotspots/publicEligibility.ts` applies the same three conditions to story hotspot targets.
- `SEARCH_INDEXING_GUIDE.md` documents this same eligibility contract and says the repair migration is a draft whose deployment must be verified.
- The retrieved remote migration ledger does not record `20261116230000_search_index_repair.sql` as applied. This is a ledger fact, not proof the trigger or function is absent if it was installed manually.
- The migration defines an AFTER INSERT/UPDATE/DELETE story trigger, but the legacy Data Model trigger documentation differs as described in Section 4.

### Route and deployment findings

- Search indexing behavior in the live database, current indexed rows, `rpc_search` behavior, and public route filtering were not verified.
- The checked-in city-slug story list selects all stories for a city without an application-level publication filter. The checked-in story detail route selects a story by slug/city without checking `review_status`, `is_published`, or `safety_hold`.
- These routes may rely on RLS, but no deployed RLS evidence is available. The route behavior must not be interpreted as proof that unpublished stories are publicly readable; it is a conditional exposure risk.

**Result:** The repository's intended search eligibility remains architecturally compatible with the approved editorial rules. Whether deployed search and routes enforce it cannot be certified.

## 8. Story Page Impact Review

- `STORY_PAGE_MODEL.md` specifies a server-side eligibility gate, 404 for ineligible stories, and the same gate for public transparency reports.
- The checked-in route `app/[citySlug]/stories/[storySlug]/page.tsx` is a client component. It fetches by city and slug, selects `*`, and renders `review_notes`, `revision_notes`, `flag_reason`, `review_status`, `contributor_id`, and `editor_id`. It has no application-level triple eligibility check in the inspected code and includes an Edit Story link.
- The route does not show implementation of the specified public transparency report. Public report schema/content is currently specified, not demonstrated by the inspected route.
- Story Page settings are modeled in documentation and generated types. Automatic settings creation depends on the documented `trg_story_page_settings_on_publish`, whose migration/deployment status is unknown.
- Related-story eligibility was not verifiable from the inspected Story Page route; the specification's published-only rule remains a requirement, not a confirmed runtime behavior.

**Risk statement:** The repository contains a route that would expose internal fields if its effective read permissions allow it. No deployed access test was performed, so no actual data exposure is asserted.

## 9. Financial Contract Review

### Documented contract

`PUBLICATION_AND_PAYOUT.md` ties publication to a production unit, tier-based pricing, city-budget debit, optional sponsor credit, payout-item candidates, and a publication event. It says these effects are atomic with City Admin publication and describes subsequent CEO payout authorization.

### Observed repository implementation evidence

- Generated types describe `production_units`, payout tables, and publication/production RPC signatures.
- No matching checked-in definition for `publish_story`, `publish_story_with_tier`, or `create_production_unit` was found in Supabase migrations/RPC sources.
- No application call to the two story-publication RPCs was found in inspected app/lib/components sources.
- `admin_moderate_story` handles safety/unpublish operations and does not implement the publication financial transaction.
- No read-only production records or database function definitions were available.

### Result

There is **no observed undocumented financial dependency in checked-in runtime code**. However, the documented publication-to-finance contract cannot be confirmed as actual behavior, and database-only behavior cannot be ruled out. Production-unit creation, budget decrement, sponsor-credit application, payout eligibility generation, reversals, and unpublish effects remain deployment unknowns.

## 10. Risk Register

Probabilities are not inferred where deployment state is absent. “Unknown” means the preflight could not measure likelihood from available read-only evidence. The remote-ledger mismatch itself is confirmed; it does not, by itself, prove matching schema drift.

### Critical risks

| Risk | Area | Probability | Impact | Mitigation / evidence required |
|---|---|---|---|---|
| Remote migration ledger records only `20261005` and `20261005220456`; checked-in `20261104`–`20261120` migrations are not recorded remotely. | Deployment baseline | Confirmed ledger mismatch; whether database objects were applied manually is unknown. | Critical: the repository migration set cannot be assumed to describe deployed state. | Compare the live catalog against each relevant migration, identify manual/untracked changes, and reconcile migration ownership/history before Phase 1. |
| Deployed schema, grants, RLS, functions, and triggers may differ from repository artifacts. | Deployment baseline | Unknown | Critical: Phase 1 could be planned against false assumptions. | Obtain a read-only deployed catalog/schema export, migration ledger, effective grants/policies, trigger/function inventory, and reconcile every mismatch. |
| The public Story Page route has no application-level eligibility gate and renders internal review fields. | Public visibility / privacy | Unknown; depends on deployed RLS | Critical if public reads are allowed: unpublished/internal data could be exposed. | Verify the deployed anon/authenticated SELECT policy and execute approved read-only role tests against published, unpublished, and safety-held fixtures before proceeding. |
| Publication-finance transaction cannot be matched to a checked-in function body. | Publication / finance | Unknown | Critical: editorial integration could omit or duplicate publication, budget, sponsor, or payout effects. | Inspect deployed `publish_story`/`publish_story_with_tier` definitions, grants, transaction body, and read-only evidence of resulting finance relationships. |

### Medium risks

| Risk | Area | Probability | Impact | Mitigation / evidence required |
|---|---|---|---|---|
| Direct client story writers include `is_published` and direct deletion. | Mutation authority | Unknown; depends on effective RLS | High: publication or deletion could bypass the intended gated workflow. | Inventory deployed policies/grants and all server/client writers; verify which roles can write each field and delete rows. |
| Search migration is documented as draft and conflicts with older trigger documentation. | Search / trigger state | Unknown | High: stale index rows or writes that fail during reindex could result. | Verify deployed trigger definitions, function bodies, index eligibility rows, and migration history. |
| `published_by` is in generated types but absent from Data Model DDL. | Schema / identity | Unknown | Medium–High: planning against the wrong identity/FK contract can misattribute publication. | Confirm live column, FK target, nullability, and generated-type provenance; reconcile documentation before data-model planning. |
| Story Page settings and updated-at triggers are documented without checked-in migrations. | Story settings / timestamps | Unknown | Medium: publication-dependent settings and timestamp/search recency behavior may be assumed incorrectly. | Verify catalog trigger/function definitions and current settings row coverage. |
| Story create payload omits `contributor_id`; no assignment mechanism was verified. | Contributor ownership | Unknown | Medium–High: ownership and future source ownership could be incorrect or absent. | Verify deployed defaults/triggers and inspect read-only story records against authenticated creator identity. |
| Legacy visibility RPC revocations are checked in but deployment is unknown. | Admin mutation paths | Unknown | Medium–High: legacy functions may remain callable or be used by old server paths. | Verify effective EXECUTE privileges and search application/runtime callers in deployed release. |

### Low risks

| Risk | Area | Probability | Impact | Mitigation / evidence required |
|---|---|---|---|---|
| Panorama guard may reject publication when the city toggle is enabled and no published story panorama exists. | Publication precondition | Unknown | Low–Medium operational friction; could block a valid editorially approved story if unanticipated. | Read the deployed trigger/function and city toggle values; confirm expected error behavior with existing operational evidence. |

## 11. Implementation Readiness Checkpoint

1. **Are any unexpected story schema conditions present?**
   Repository documentation drift is confirmed: `published_by` is in generated types (including an `admin_users` foreign key) but omitted from the Data Model DDL. The remote migration ledger also lacks the current local migration versions. Other deployed schema conditions are unknown.

2. **Are any undocumented publication dependencies present?**
   No additional undocumented financial dependency was observed in checked-in runtime code. The documented publication function and transaction could not be inspected, so deployment-only dependencies remain unknown. The documented publish steps also omit an explicit `is_published = true` write.

3. **Are any undocumented search dependencies present?**
   The panorama and search triggers can affect publication/story writes in repository-defined migrations. Their migration versions are absent from the retrieved remote ledger; manual installation and live trigger state are unknown.

4. **Are any undocumented trigger dependencies present?**
   Repository documentation describes `trg_story_page_settings_on_publish` and `set_updated_at_stories`, but no matching checked-in creation migration was found. Their deployed existence and dependencies are unknown.

5. **Are any undocumented financial dependencies present?**
   None observed in checked-in runtime source. Actual function-level and production-data coupling cannot be ruled out without deployed read-only evidence.

6. **Are any implementation-planning assumptions invalidated?**
   Yes. The assumption that deployment and compatibility facts are known is not supported. The live publication function, RLS boundary, route eligibility, trigger installation, and financial atomicity are not verified. Phase 1 should not assume any of those contracts are deployed as documented.

### Blockers to Phase 0 completion

1. **Migration/deployment state mismatch:** the remote ledger contains only `20261005` and `20261005220456`; no checked-in local migration version from `20261104181056` through `20261120143000` appears remotely. Determine which effects, if any, were installed manually and compare the actual catalog with repository migrations.
2. **Live schema evidence missing:** deployed `civic_stories` columns, constraints, defaults, and foreign keys have not been compared against Data Model and generated types.
3. **Live authorization evidence missing:** effective table grants/RLS policies and function EXECUTE privileges for anon, authenticated users, Contributors, Editors, CITY_ADMIN, CEO, and PLATFORM_ADMIN have not been inspected.
4. **Live trigger evidence missing:** installed trigger inventory, definitions, enabled state, and whether absent ledger entries were installed manually have not been verified.
5. **Publication implementation missing from repository evidence:** deployed publication function bodies and transaction semantics have not been inspected; financial effects cannot be certified.
6. **Public visibility evidence missing:** the current route's access under deployed roles has not been tested read-only, and route-level eligibility is absent in repository code.
7. **Ownership evidence missing:** deployed story creator attribution (`contributor_id`) and Editor/publication actor identity behavior have not been verified.
8. **Search evidence missing:** deployed search function/trigger installation and public index/route eligibility have not been inspected.

## Final Certification

**PHASE 0 BLOCKED**

Repository inspection and remote migration-ledger inspection are complete, but Phase 0 requires catalog and effective-access verification. The workstream cannot certify “No implementation blockers identified” while the deployed schema, RLS, triggers, publication RPC, financial effects, and public route access remain unverified and the migration ledger is out of sync with checked-in migrations.

No code, SQL, migration, schema, RLS, RPC, trigger, UI, or configuration changes were made. Authorization of **Phase 1 — Editorial Data & Access Foundation** is **not recommended** until the blockers above are closed with read-only deployment evidence and the observed repository/documentation discrepancies are dispositioned.

### Key repository references

- [DATA_MODEL.md](DATA_MODEL.md), §§3.9, 7.5.e, search eligibility
- [EDITORIAL_WORKFLOW.md](EDITORIAL_WORKFLOW.md), lifecycle and role authority
- [PUBLICATION_AND_PAYOUT.md](PUBLICATION_AND_PAYOUT.md), §§2–3
- [SEARCH_INDEXING_GUIDE.md](SEARCH_INDEXING_GUIDE.md), §§1 and 4
- [STORY_PAGE_MODEL.md](STORY_PAGE_MODEL.md), §§2.2 and 5
- [SUPABASE_RLS_GUIDE.md](SUPABASE_RLS_GUIDE.md), public visibility and role access
- [lib/database.types.ts](../lib/database.types.ts), `civic_stories` row and RPC type declarations
- [supabase/migrations/20261113190400_city_panorama_requirement.sql](../supabase/migrations/20261113190400_city_panorama_requirement.sql)
- [supabase/migrations/20261116230000_search_index_repair.sql](../supabase/migrations/20261116230000_search_index_repair.sql)
- [supabase/migrations/20261106174000_admin_story_moderation.sql](../supabase/migrations/20261106174000_admin_story_moderation.sql)
- [supabase/migrations/20261106220000_revoke_legacy_story_mutation_rpcs.sql](../supabase/migrations/20261106220000_revoke_legacy_story_mutation_rpcs.sql)
- [app/[citySlug]/stories/[storySlug]/page.tsx](../app/[citySlug]/stories/[storySlug]/page.tsx)
- [app/[citySlug]/stories/create/page.tsx](../app/[citySlug]/stories/create/page.tsx)
- [app/[citySlug]/stories/[storySlug]/edit/page.tsx](../app/[citySlug]/stories/[storySlug]/edit/page.tsx)
- [lib/stories/saveStory.ts](../lib/stories/saveStory.ts)
- [lib/admin/storyModeration.ts](../lib/admin/storyModeration.ts)
