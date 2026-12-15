# Publication & Payout Preflight Report

**Snapshot:** 2026-12-11
**Mode:** Read-only. No SQL, migrations, RPC invocations, schema changes, or application changes were made. This report is the only file created for this workstream.

## Evidence scope and limits

Evidence comes from:

- The current repository worktree, including the tracked SQL and application code.
- Read-only Supabase REST/OpenAPI inspection using `GET` requests. The live API exposed table columns and RPC argument schemas.
- A read-only count/status census of live rows, without returning financial amounts, row identifiers, or personal data.

The Supabase CLI could not list projects because this environment has no CLI access token. The live REST API was reachable using the configured service endpoint. REST/OpenAPI does not expose PostgreSQL function bodies, trigger definitions, effective grants, RLS policy definitions, or transaction history. No RPC was invoked because the available publication and financial RPCs may mutate data.

The worktree was already dirty before this report was created. Relevant pre-existing changes include modified `docs/DATA_MODEL.md`, `docs/EDITORIAL_WORKFLOW.md`, and `docs/SUPABASE_RLS_GUIDE.md`, plus untracked editorial documents. Findings below describe the current worktree snapshot and should not be read as a certification that those uncommitted documents are an approved baseline.

## 1. Executive summary

**Overall confidence: Low for transaction behavior; moderate for deployed schema/API surface and the point-in-time data census.**

**Financial system maturity: Structurally present, operationally unverified.** The deployment exposes financial tables and publication, budget, sponsor-credit, and payout RPC names. However, the live financial tables inspected contain no rows, no matching lifecycle audit actions were found, and the repository does not contain implementations for the deployed financial RPCs. No end-to-end financial transaction was observed.

**Repository vs. deployment consistency: Partial and materially unresolved.**

- Live tables and RPCs are present, but key live table fields conflict with the workflow specification. `production_units` has no story foreign-key column; `sponsor_allocations` has no status, remaining-credit, or sponsor-ID column.
- Local generated types represent these live tables and RPC signatures, but generated types prove shape only, not implementation or permissions.
- Tracked application code includes direct Story saves that write `is_published`; the published financial RPCs have no tracked call sites or function bodies.
- Live story publication fields are not internally consistent: 13 rows have `is_published = true`, while only one row has `review_status = 'published'`; 13 of those 13 lack `published_by`.

**Major findings**

1. The target contract describes an atomic publication transaction that creates production and payout candidates, debits a city budget, applies sponsor credit, and writes audit events. That behavior is not established by observed code or live transaction evidence. The target document itself warns that direct Story saves remain.
2. The deployment exposes `publish_story`, `publish_story_with_tier`, and the financial RPCs, but their bodies, triggers, grants, and effects could not be inspected.
3. Live counts: 17 `civic_stories` (13 `is_published = true`); zero `production_units`, `city_budget`, `sponsor_allocations`, `payout_batches`, or `payout_batch_items`.
4. The live table contracts do not match several documented workflow assumptions, creating significant budget, sponsorship, traceability, and payout risks.
5. **Certification: PREFLIGHT BLOCKED.** The core publication-to-finance transaction and effective role enforcement are still unknown.

## 2. Publication transaction analysis

### Documented behavior

The target specification says publication should atomically set editorial/publication fields, create a tiered production unit, calculate rate-card values, apply sponsor credit, debit the city budget, create payout candidates, and emit an event. It also requires approval, an active city, sufficient budget, and no safety hold. See [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L39-L57) and [EDITORIAL_WORKFLOW.md](docs/EDITORIAL_WORKFLOW.md#L280-L310).

The specification explicitly calls this a target contract, not proof of enforcement, and acknowledges that direct Story saves can change `is_published` without an audit entry: [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L210-L220), [DATA_MODEL.md](docs/DATA_MODEL.md#L3122-L3134).

### Observed repository behavior

- The city Story edit path includes `is_published` in a `civic_stories` row update: [edit page](app/%5BcitySlug%5D/stories/%5BstorySlug%5D/edit/page.tsx#L362-L370).
- Story creation includes `is_published` in the inserted row and later updates the row: [create page](app/%5BcitySlug%5D/stories/create/page.tsx#L278-L320).
- The protected admin Story editor also maintains an `isPublished` field in its editable state: [EditStoryClientWrapper.tsx](app/admin/%28protected%29/stories/%5Bid%5D/edit/EditStoryClientWrapper.tsx#L100-L110).
- The tracked `admin_moderate_story` SQL handles unpublish, emergency unpublish, hide, holds, and escalations—not normal publication—and writes a moderation audit row: [admin story moderation migration](supabase/migrations/20261106174000_admin_story_moderation.sql#L3-L20), [state changes and audit](supabase/migrations/20261106174000_admin_story_moderation.sql#L85-L145).
- The deployed API exposes `publish_story` and `publish_story_with_tier` with the expected story/admin/tier arguments. Their function bodies and call sites are not in the tracked repository; their behavior was not invoked or inferred from their names.

### Deployment snapshot

Read-only census:

| Observation | Result |
|---|---:|
| `civic_stories` rows | 17 |
| `is_published = true` | 13 |
| `review_status = 'published'` | 1 |
| Published rows missing `published_at` | 2 |
| Published rows missing `published_by` | 13 |
| `production_units` | 0 |
| `payout_batch_items` linked to those published stories | 0 |

This is evidence of inconsistent publication state and no observed financial records attached to the current dataset. It does **not** prove that deployed publication RPCs have no financial side effects; their bodies are unknown.

### Unknown

Atomicity, actual status/metadata changes performed by either publish RPC, duplicate-publication handling, safety/budget enforcement, trigger side effects, event emission, and whether an untracked caller invokes the RPCs remain unverified.

## 3. Production unit analysis

**Documented:** A production unit is intended to be created during publication, with the City Admin selecting a tier and the unit holding the cost and payout breakdown. The workflow describes a story association and a publish-time creation path: [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L47-L60), [EDITORIAL_WORKFLOW.md](docs/EDITORIAL_WORKFLOW.md#L299-L315).

**Repository evidence:** `lib/database.types.ts` defines production-unit fields and a `create_production_unit(city_admin_id, story_id)` RPC signature, but no tracked migration or RPC body implementing that function was found. No application call site for this financial RPC was found.

**Deployment evidence:** The live `production_units` table exists and has cost, tier, status, and optional `city_budget_id` fields. It has **no `story_id` or `civic_story_id` column**. The live `payout_batch_items` table has both `production_unit_id` and `civic_story_id`; that may provide an indirect association, but no transaction or constraint proving it was used was inspected. The live `production_units` table currently has zero rows.

**Unknown:** Which publication path creates units; whether a trigger or RPC creates them; who can insert/update them in practice; and how a unit is uniquely associated with its story and contributors.

## 4. Rate card analysis

**Intended source and entry point:** `RATE_CARD.md` says City Admin selects the tier at publication and the selected tier determines production-unit costs and payouts. It specifies:

| Tier | Gross cost | Contributor | Editor |
|---|---:|---:|---:|
| Standard | 5,000¢ | 3,000¢ | 2,000¢ |
| Feature | 12,000¢ | 7,200¢ | 4,800¢ |
| Investigation | 25,000¢ | 16,250¢ | 8,750¢ |

See [RATE_CARD.md](docs/RATE_CARD.md#L13-L13), [compensation table](docs/RATE_CARD.md#L55-L66).

**Observed:** The live production-unit schema includes `content_tier`, `gross_cost`, `contributor_payout`, and `editor_payout`; `publish_story_with_tier` accepts a `content_tier` argument. No rate-calculation code, function body, or runtime read of `RATE_CARD.md` was found. There are no live production units with which to validate applied values.

**Conclusion:** The rate card is a documented contract. Its values and tier-selection path have not been verified as deployed behavior.

## 5. City budget analysis

**Documented:** Publication checks remaining budget and debits net city cost; `recalculate_city_budget(city_id)` is described as a repair/reconciliation helper. See [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L140-L168) and [budget workflow](docs/PUBLICATION_AND_PAYOUT.md#L287-L310).

**Observed:** The live `city_budget` table exists with `total_budget_cents`, `allocated_cents`, `spent_amount_cents`, `remaining_amount_cents`, and status. It currently has zero rows. The deployed API exposes `recalculate_city_budget(city_id)`, but its body, write effects, and authorization are unknown. No publication debit, trigger, or budget event could be verified.

**Schema/document discrepancy:** Some target text refers to `remaining_cents`, while the live field and generated type are `remaining_amount_cents`. The generated type also treats it as nullable, whereas documentation describes a generated/computed field. No schema definition or generated expression was available to resolve the conflict.

**Conclusion:** No evidence that publication changes a city budget today. The presence of a helper RPC and schema fields alone is insufficient to establish debit behavior.

## 6. Sponsor credit analysis

**Documented:** Sponsor credit is intended to reduce city cost, not contributor/editor compensation. The publication contract calls for an active, city-matched allocation with available balance, and describes a credit application during publication: [PUBLICATION_AND_PAYOUT.md](docs/PUBLICATION_AND_PAYOUT.md#L108-L116), [allocation rules](docs/PUBLICATION_AND_PAYOUT.md#L170-L185).

**Observed:** `sponsor_allocations` exists in deployment but has zero rows. The live table exposes `amount_cents`, `city_budget_id`, `city_id`, `sponsor_name`, and `sponsor_ref`; it does not expose `status`, remaining/allocated counters, or `sponsor_id` as required by the documented matching rules. The deployment exposes `apply_sponsor_credit(production_unit_id)`, but its body and callers are absent from the repository evidence.

**Assessment:** Sponsor credit is **structurally represented and callable by name, but operationally unverified**. The current schema surface does not show the state needed to establish the documented allocation eligibility and remaining-credit calculation. No applied credits were observed.

## 7. Payout eligibility analysis

**Documented intent:** A published story’s production unit supplies contributor and editor amounts; payout-batch items represent payees. The rate card defines the amounts, but does not establish a deployed eligibility transition beyond the publication/batch workflow.

**Observed:** The live `production_units` schema has payout amounts but no contributor/editor IDs and no story ID. `payout_batch_items` has `payee_id`, `civic_story_id`, `production_unit_id`, amount, and status; the table is empty. No code was found creating items from published stories or mapping a unit’s contributor/editor amounts to payees.

**Conclusion:** Neither Contributor nor Editor eligibility timing is verified in deployed behavior. “Published work becomes payable” is a documented expectation only.

## 8. Payout batch analysis

**Documented:** City Admin manually assembles batches; CEO authorizes; payment is then expected through Stripe transfers. See [batch creation and authorization](docs/PUBLICATION_AND_PAYOUT.md#L118-L139) and [Stripe flow](docs/PUBLICATION_AND_PAYOUT.md#L187-L207).

**Deployment evidence:** `payout_batches` and `payout_batch_items` exist, both empty. The API exposes:

- `assemble_payout_batch(admin_id, city_id)`
- `authorize_payout_batch(batch_id, ceo_id)`
- `mark_payout_item_paid(item_id)`

No function bodies, application callers, or Stripe payment integration were found in tracked source. The visible batch schema includes status and `paid_at`, but no Stripe transfer/group identifier. No batch creation, CEO approval, authorization check, payment, failed-item retry, or settlement transition was observed.

**Conclusion:** Batch lifecycle is documented and represented by tables/RPC names, but no actual payable workflow or payment path is verified.

## 9. RPC inventory

“Deployed” below means the RPC was present in the read-only live API schema; it does not mean its current grants or runtime effects were inspected.

| RPC | Purpose indicated by name/signature | Repository evidence | Deployment evidence / status |
|---|---|---|---|
| `publish_story` | Publish a story | Generated signature in [database.types.ts](lib/database.types.ts#L5776-L5779); no tracked body/caller found | Exposed; args `story_id`, `city_admin_id`; effect unknown |
| `publish_story_with_tier` | Publish with selected tier | Generated signature in [database.types.ts](lib/database.types.ts#L5780-L5785); no tracked body/caller found | Exposed; args `story_id`, `city_admin_id`, `content_tier`; effect unknown |
| `create_production_unit` | Create production unit for story | Generated signature in [database.types.ts](lib/database.types.ts#L5109-L5112); no tracked body/caller found | Exposed; args `story_id`, `city_admin_id`; effect unknown |
| `apply_sponsor_credit` | Apply credit to unit | Generated signature in [database.types.ts](lib/database.types.ts#L4985-L4988); no tracked body/caller found | Exposed; arg `production_unit_id`; effect unknown |
| `recalculate_city_budget` | Recalculate budget | Generated signature in [database.types.ts](lib/database.types.ts#L5839-L5839); no tracked body/caller found | Exposed; arg `city_id`; effect unknown |
| `assemble_payout_batch` | Assemble batch | Generated signature in [database.types.ts](lib/database.types.ts#L4989-L4992); no tracked body/caller found | Exposed; args `admin_id`, `city_id`; effect/authorization unknown |
| `authorize_payout_batch` | Authorize batch | Generated signature in [database.types.ts](lib/database.types.ts#L4998-L5001); no tracked body/caller found | Exposed; args `batch_id`, `ceo_id`; effect/authorization unknown |
| `mark_payout_item_paid` | Mark item paid | Generated signature in [database.types.ts](lib/database.types.ts#L5729-L5729); no tracked body/caller found | Exposed; arg `item_id`; effect and payment linkage unknown |
| `admin_moderate_story` | Unpublish/hide/hold/escalate/resolve | Implemented in [moderation migration](supabase/migrations/20261106174000_admin_story_moderation.sql#L3-L20); checks actor, city scope, and operation; writes `admin_action_logs` | Exposed; repository migration grants it to `service_role`; deployment grant status not inspected. It is not the normal publish path |
| `admin_update_story_status` | Legacy status/visibility changes | [RPC source](supabase/rpc/admin_update_story_status.sql#L1-L5) can set `is_published` for `republish`/`hide` and writes `admin_override_logs` | Exposed; tracked migration revokes `anon`/`authenticated`, but actual deployed grants were not inspected |
| `admin_republish_story` | Legacy republish | [RPC source](supabase/rpc/admin_republish_story.sql#L1-L8) sets `is_published = true` and writes `admin_override_logs` | Exposed; tracked migration revokes `anon`/`authenticated`; current deployment grants unknown |
| `admin_freeze_story`, `admin_unfreeze_story`, `admin_hide_story` | Administrative visibility/moderation | Legacy RPCs are named in the tracked revoke migration: [revocations](supabase/migrations/20261106220000_revoke_legacy_story_mutation_rpcs.sql#L3-L11) | Exposed; exact deployed grants/effects not inspected |
| `admin_get_story_details` | Read Story details | Used in [story actions](components/admin/CEO/stories/actions.ts#L20-L24) | Exposed; read behavior not part of financial transaction |

No tracked SQL definition for the deployed publication/financial RPCs was found in the repository’s migrations or `supabase/rpc` files. Their generated TypeScript declarations must not be treated as implementations.

## 10. Financial audit trail analysis

**Documented requirement:** Publication and payout actions should be represented in `admin_action_logs`; the target publication document identifies `story_published`, `story_unpublished`, tier, production, budget, sponsor, and payout actions. The data model distinguishes operational audit from editorial/publication decision history: [publication audit contract](docs/PUBLICATION_AND_PAYOUT.md#L210-L225), [DATA_MODEL audit contract](docs/DATA_MODEL.md#L2601-L2625).

**Observed repository behavior:**

- `admin_moderate_story` writes its moderation action and context to `admin_action_logs`, but uses `entity_type = 'story'` and its own action names: [moderation audit insert](supabase/migrations/20261106174000_admin_story_moderation.sql#L132-L149).
- Legacy `admin_update_story_status` and `admin_republish_story` write to `admin_override_logs`, not the canonical publication action contract: [status RPC](supabase/rpc/admin_update_story_status.sql#L37-L74), [republish RPC](supabase/rpc/admin_republish_story.sql#L35-L67).
- Direct Story row writes shown above have no associated audit call in the same code path.

**Deployment census:** No rows matched the queried publication, production, budget, sponsor-credit, or payout action names. This is an absence of observed matching events, not proof that no differently named events or unqueried history exist.

**Authorization:** The available API schema does not expose effective table policies or RPC grants. Repository SQL documents particular grants, but whether those migrations are applied and unchanged in deployment is unknown.

## 11. Role authority analysis

| Role | Documented authority | Verified live authority |
|---|---|---|
| Contributor | Cannot publish; may receive contributor payout for eligible published work | No payout records or effective policy/grant evidence |
| EDITOR | Reviews/approves content; does not publish or select tier | Editorial workflow is documented; actual publication/payment grants unknown |
| CITY_ADMIN | Final publication, tier selection, batch assembly; not batch authorization | Direct Story writes exist in repository; deployed RPC bodies and grants unknown |
| CEO | Authorizes/rejects batches; no editorial publication authority | `authorize_payout_batch` is exposed with `ceo_id`; role validation unverified |
| PLATFORM_ADMIN | Platform-level administrative authority; not the ordinary City Admin publication actor | Effective publication/finance permissions unverified |

The tracked `admin_moderate_story` function applies explicit CITY_ADMIN city scoping and role-operation constraints, and allows CEO/PLATFORM_ADMIN only specific administrative operations; it does not implement normal publication. These are repository-source facts, not confirmation of current deployed grants.

**Authority conclusion:** Documented boundaries are clear; effective deployed boundaries for publication, compensation, budget changes, batch generation, and authorization cannot be certified.

## 12. Risk register

Probability is qualitative and describes exposure inferred from the evidence—not an incident likelihood estimate.

| Risk | Area | Probability | Impact | Evidence | Mitigation before implementation |
|---|---|---:|---:|---|---|
| Publication can be changed through direct Story writes without the documented financial transaction or canonical audit | Publication / direct writers | High | Critical | Direct `is_published` update/insert paths; documented warning; deployment has publication-state gaps | Inventory every writer and confirm deployed RLS/triggers; require one verified publication transaction before redesign |
| Duplicate publication or repeated financial effects cannot be ruled out | Publication / idempotency | Medium | High | RPC bodies unavailable; no duplicate/idempotency test evidence; multiple publication surfaces | Inspect locks, uniqueness constraints, idempotency keys, and all retry paths read-only |
| Published stories lack a traceable production unit and finance rows | Publication / production | High | High | 13 live published stories, zero units; production table has no story FK | Confirm linkage design and historical backfill/exception handling before planning changes |
| Budget values may not follow documented debit/remaining invariants | Budget | High | Critical | Zero budgets/units; `remaining_amount_cents` vs `remaining_cents` discrepancy; RPC body unavailable | Inspect generated expression, triggers, RPC body, and ledger reconciliation rules |
| Sponsor credit eligibility/counters may not match the documented contract | Sponsorship | High | High | Live allocation schema lacks documented status and remaining counters; no rows; credit RPC body unavailable | Reconcile deployed schema and matching rules; establish atomic allocation reservation and duplicate prevention |
| Payout items may be duplicated, misattributed, or generated without correct contributor/editor payees | Payout eligibility | Medium | Critical | No units/items; production unit has no payee/story identifiers; no item-generation code found | Verify payee derivation, constraints, retry behavior, and batch-item uniqueness |
| Payout authorization/payment may not enforce separation of duties or link to real payment settlement | Payout authorization/payment | Medium | Critical | RPC names exist but bodies/grants/payment integration unverified; no batches/items | Inspect role checks, transfer provider calls, reconciliation, failure/retry semantics, and audit writes |
| Operational actions may be missing or written to incompatible audit systems | Audit | High | High | Direct row writers; legacy `admin_override_logs`; moderation uses `entity_type='story'`; no matching canonical event rows | Reconcile all writers against one audit taxonomy and verify live records/grants |
| Undocumented deployment-side financial coupling | Cross-system integration | High | Critical | Deployment exposes publication and finance RPCs absent as tracked implementations/callers; behavior unknown | Obtain versioned function/trigger/policy definitions and compare to repository before architecture decisions |
| Role boundaries may differ from documentation | Authorization | Medium | Critical | RPC schema reveals arguments, not effective grants or RLS; no live policy inspection | Verify deployed grants, policies, and server authorization for each role and entrypoint |

## 13. Implementation readiness checkpoint

1. **Is publication behavior fully understood?** No. Direct writers are evidenced; deployed publish RPC effects and triggers are unknown.
2. **Is production-unit behavior fully understood?** No. Table/API surface exists; no rows, tracked creator implementation, or story FK.
3. **Is budget behavior fully understood?** No. Table is empty; debit/recalculation implementation and generated-column definition are unknown.
4. **Is sponsor-credit behavior fully understood?** No. Table is empty; live schema lacks documented eligibility fields and RPC body is unknown.
5. **Is payout behavior fully understood?** No. Tables are empty; batch/payment/authorization implementations are unavailable.
6. **Does documented behavior match observed behavior?** No. Direct writers and live publication-state discrepancies conflict with the target contract; live schema differs from documented sponsorship and production relationships.
7. **Are any undocumented financial dependencies present?** Yes, at the deployment surface: publication and financial RPC entrypoints are exposed but lack tracked implementations/callers. Whether they actually couple publication to finance remains unknown.
8. **Is the current payout architecture sufficiently understood to plan modifications?** No.

## Final certification

# PUBLICATION & PAYOUT PREFLIGHT BLOCKED

**Blockers**

1. Live definitions for `publish_story`, `publish_story_with_tier`, and the financial RPCs are unavailable; only names and argument schemas were visible.
2. Live trigger definitions, effective grants, RLS policies, and PostgreSQL constraints/generated expressions were not inspectable through the available read-only interface.
3. The deployed financial tables are empty, so there is no observed transaction trail to validate publication-to-payout behavior.
4. The live schema conflicts with required documented behavior for production-story linkage, sponsor allocation status/balance, and budget remaining field naming.
5. Publication state is inconsistent in the live data, and tracked direct Story writers can set `is_published` without a verified financial transaction.
6. Effective role authority for publication, budget changes, batch creation, authorization, and payment is unverified.

**Trusted behaviors:** Only the observed read-only schema/API presence, the point-in-time row counts, the tracked direct Story-write paths, and the tracked source behavior of the moderation/legacy RPCs.

**Uncertain behaviors:** Atomic publication, rate-card application, production-unit creation, city-budget debits, sponsor-credit reservation, payout eligibility, batch authorization, payment execution, duplicate handling, audit completeness, and deployed authorization.

**Recommended next workstream:** Obtain authorized read-only access to the deployed PostgreSQL definitions for relevant functions, triggers, policies, constraints, and grants; reconcile them against the repository and the live schema before planning publication or payout changes. No implementation is recommended until those blockers are resolved.
