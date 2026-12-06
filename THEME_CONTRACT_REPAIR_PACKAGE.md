# THEME-CONTRACT-REPAIR Implementation Planning Package

## Status and decision gates

**Planning only. No repair, migration, compatibility layer, data conversion or
behavior change is authorized by this package.** The accepted
[`THEME_CONTRACT_ALIGNMENT.md`](THEME_CONTRACT_ALIGNMENT.md) selects the
Lovable token contract: flat root color keys plus structured non-color
objects. [`THEME-PERSIST-001_ROOT_CAUSE_ANALYSIS.md`](THEME-PERSIST-001_ROOT_CAUSE_ANALYSIS.md)
records mixed legacy data and separately unresolved global-brand 409s.
P3.3, P3.3A and P3.3B remain authoritative for Theme Protection.

**Not implementation-ready:** the documented `lovable-theme.ts` catalog,
prototype and public-city repository were not available in this workspace;
the public repository lookup did not resolve with available access. The
current [`THEME_SCHEMA.md`](docs/THEME_SCHEMA.md) identifies token names and
some semantics but not the complete DTO's exact required fields, default
values, types, ranges, structured members, color-conversion rules or unknown
field policy. Those cannot honestly be specified without inventing a contract.
The exact canonical *structural model* is decided below; the complete
machine-executable DTO is **blocked pending catalog and consumer verification**.
No implementation authorization should be granted until the gates in the
roadmap are resolved and incorporated into a reviewed specification.

## Repair Scope Definition

The future repair must align rich city and global Theme reads, edits, preview,
validation, writes, defaults, and existing stored Theme JSON with the accepted
contract. It must preserve current workflow and security boundaries.

| Area | Exact known file / boundary | Planned change or assessment |
| --- | --- | --- |
| Editor | [`ThemeEditor.tsx`](components/admin/themes/ThemeEditor.tsx) | Replace nested-color priority and generic legacy controls with catalog-driven canonical fields; preserve hidden values and protected inputs. |
| State and persistence wiring | [`ThemeState.ts`](components/admin/themes/ThemeState.ts), [`ThemeForm.tsx`](components/admin/themes/ThemeForm.tsx), [`BrandSettingsSection.tsx`](app/admin/platform/settings/sections/BrandSettingsSection.tsx) | Separate stored snapshots, canonical projections, conflict state and submitted/confirmed values; retain existing action semantics. |
| Preview | [`ThemePreview.tsx`](components/admin/themes/ThemePreview.tsx) | Consume the same canonical effective tokens and semantics as public, not the nested legacy values. |
| Loader / defaults | [`loadTheme.ts`](lib/themes/loadTheme.ts), [`default.json`](themes/default.json) | Replace mixed deep merge and nested shipped default with verified canonical catalog and explicit compatibility/fallback rules. |
| Validation / conversion | [`validateTheme.ts`](lib/themes/validateTheme.ts); a shared catalog/compatibility implementation at a path chosen after catalog discovery | Retain safety checks; implement approved DTO validation and loss-aware conversion. No such catalog currently exists in this workspace. |
| Rich APIs | [`themes/[cityId]/route.ts`](app/api/admin/themes/%5BcityId%5D/route.ts), [`settings/brand/route.ts`](app/api/admin/settings/brand/route.ts) | Coordinate validation on the actual write boundary; preserve request envelope, authorization, publish behavior, audit and response outcome semantics unless separately approved. |
| Server loads | [`CEO/themes/[cityId]/page.tsx`](app/admin/CEO/themes/%5BcityId%5D/page.tsx), global Brand GET | Verify nullable/error handling and preserve stored snapshots; change only if contract integration requires it. |
| Generic bypass | [`city-themes/new/page.tsx`](app/admin/%28protected%29/city-themes/new/page.tsx), [`city-themes/[id]/edit/page.tsx`](app/admin/%28protected%29/city-themes/%5Bid%5D/edit/page.tsx), [`config.ts`](lib/admin/config.ts), [`actions.ts`](lib/admin/actions.ts), [`data.ts`](lib/admin/data.ts), [`RecordForm.tsx`](components/admin/RecordForm.tsx) | These generic forms can submit draft/published JSON through generic mutations, independently of the rich Theme APIs. Inventory/authorize a targeted enforcement or controlled operational restriction before claiming canonical storage; do not silently broaden P3.3B protection to them. |
| Tests / documentation | [`theme-protection.test.cjs`](tests/theme-protection.test.cjs), relevant API/loader/editor tests, [`THEME_SCHEMA.md`](docs/THEME_SCHEMA.md), [`DATA_MODEL.md`](docs/DATA_MODEL.md) | Add focused compatibility/round-trip tests and reconcile conflicting city row documentation when separately authorized. Exact test files depend on the chosen implementation. |
| Data and public consumer | Existing Theme JSON columns and separately maintained public city consumer | Inventory, approved resolution and governed conversion; public files and changes remain unknown until access and separate authorization are obtained. |

**Out of scope / invariant:** no change to City Context, role checks,
authentication, authorization, governance, publication authority, global
logo association semantics, generic unrelated settings, or Theme Protection
architecture. Protection is a mandatory compatibility and regression
constraint; any adapter/integration modification discovered to be necessary
requires explicit approval, rather than being implied by this plan. No
permission escalation, RLS bypass, seed, row bootstrap or system-settings fix
is assumed. Public-code work, data conversion and any migration need their
own explicit authorization. The 409 root-cause investigation is a separate
prerequisite, not a purported consequence of the DTO mismatch.

## Canonical DTO Specification

**Authority:** [`THEME_SCHEMA.md`](docs/THEME_SCHEMA.md) and accepted
alignment. Root color keys use Lovable OKLCH strings; nested `colors` is not
part of the canonical contract. Typography and motion remain structured
objects. Canonical field names are exact below. **Requiredness, nullability,
units, exact object members, ranges and complete defaults are not established
for most fields.** In this package, “documented” does not mean “confirmed
mandatory in every stored object.” Never infer a validator from this list.

| Group | Documented persisted fields | Classification / known format |
| --- | --- | --- |
| Semantic colors | `background`, `foreground`, `primary`, `primary_foreground`, `secondary`, `secondary_foreground`, `accent`, `accent_foreground`, `destructive`, `destructive_foreground` | Root color tokens; documented OKLCH strings; exact required set pending catalog. |
| Neutral | `ink`, `gold`, `gold_glow`, `card`, `card_foreground`, `popover`, `popover_foreground`, `muted`, `muted_foreground`, `header_solid`, `museum_warm` | Same as above. |
| Utility / charts | `border`, `input`, `ring`, `chart_1`, `chart_2`, `chart_3`, `chart_4`, `chart_5` | Same as above. |
| Sidebar | `sidebar`, `sidebar_foreground`, `sidebar_primary`, `sidebar_primary_foreground`, `sidebar_accent`, `sidebar_accent_foreground`, `sidebar_border`, `sidebar_ring` | Same as above. |
| Radius | `radius_base`, `radius_round`, `radius_search_input` | Root fields; `radius_base` editable; `radius_search_input` hidden. Exact types, units, defaults and `radius_round` editability require catalog verification. No root `radius` field. |
| Shadows | `shadow_museum_tile`, `shadow_search_input` | Explicitly optional and hidden; value schema pending catalog. |
| Typography | `typography.families.display`, `.body`, `.serif`; `typography.loaded_weights`; style blocks `typography.body`, `.home_hero_h1_1280`, `.home_h2`, `.explore_h1`, `.explore_tagline`, `.header_brand`, `.header_nav`, `.header_global_nav`, `.search_input_large` | Structured typography; family values and style-block member types/requiredness pending catalog. Weights and unused values hidden. `typography.body` is a style block, not a font string. |
| Motion | `motion.header_background`, `.nav_link_hover`, `.hotspot_ping`, `.search_pulse`, `.story_image_hover`, `.reduced_motion`, `.panorama_auto_rotate_deg_per_sec`, `.panorama_pitch_limit_deg` | Structured motion; types, requiredness, ranges and which fields are hidden pending catalog. |
| Assets / modes | `iconography`, `crest_asset_url`, `favicon_asset_url`, `dark` | Schema describes default-null iconography/assets and empty-by-default hidden dark overrides; precise allowed structure and nullability require catalog. Logo association remains separate. |

Derived runtime fields, not storage: `--color-*`, the ring-offset alias,
`--radius` and `--radius-sm` through `--radius-4xl`, typography and motion
variables, and dark-mode aliases. The schema describes radius offsets relative
to `radius_base`; verify units and computation in the catalog before
implementation. Runtime CSS output is not an alternate persisted DTO.

### Executable contract gate

1. Obtain and pin the catalog and public implementation version. Derive a
   complete schema table for every field: type, allowed null/missing,
   default, constraints, editable/hidden, and consumer; reconcile conflicts
   with the above documented names.
2. Obtain approved full canonical defaults and representative valid public
   fixtures; define required sets separately for complete Theme and any
   allowed city partial override. Confirm whether current target
   materialization preserves public inheritance. Do not equate nullable DB
   columns with nullable members of a non-null DTO.
3. Decide unknown-field policy before enforcement: preserve known hidden
   canonical fields; quarantine or explicitly resolve any unknown legacy
   fields before a canonical write. No silent stripping or open-ended
   persisted extension fields as an undocumented second contract.
4. Approve precise OKLCH syntax/alpha rules, parser/color space, numeric
   precision and equivalence thresholds, typography and radius mappings,
   URL and CSS safety. Complete the DTO and executable acceptance fixtures
   before coding or conversion.

No sample in this package purports to be a complete valid payload.

## Legacy Mapping Matrix

Each conversion below is a **candidate**, never an instruction to mutate
data. Conflict and unknown rules apply separately to global draft, global
published, city draft and city published, even when they share a row.

| Legacy source | Canonical target | Candidate migration rule | Conflict / unknown rule |
| --- | --- | --- | --- |
| `colors.primary` | `primary` | Convert a valid legacy color to approved OKLCH. | If both exist, compare by approved semantic rule; differing or unparseable values require review, no automatic winner. |
| `colors.secondary` | `secondary` | Same. | Same. |
| `colors.accent` | `accent` | Same. | Same. |
| `colors.background` | `background` | Same. | Same. |
| `colors.foreground` | `foreground` | Same. | Same. |
| `colors.buttonText` | Unknown | Historical schema used it; no established canonical equivalence. | Preserve source, block destructive conversion until product/catalog assigns a target or disposition; do not assume `primary_foreground`. |
| Other `colors.*` | Unknown unless catalog explicitly maps it | Inventory actual names, consumers and value types. | Preserve and review; no generic flattening or silent drop. |
| `typography.heading` string | Candidate `typography.families.display` | Only after semantic and catalog approval; does not determine style blocks. | If target exists and differs or source is unsupported, review both; no automatic winner. |
| `typography.body` string | Candidate `typography.families.body` | Only after approval; canonical `typography.body` is a style block, not a string. | Resolve family conflict and obtain valid style-block values without overwriting either source; block if incomplete. |
| Other legacy typography members | Catalog-dependent | Inventory by path and type; preserve canonical fields already valid. | Unknown or conflicting member blocks destructive conversion until classified. |
| Root `radius` scalar/object and nested members | Candidate `radius_base` only if verified | Determine semantics, units and transformation from prototype/catalog and usage. | No assumed one-to-one mapping or units; preserve and resolve against `radius_base` individually. |
| Root `shadows` / legacy nested shadows | Unknown | Inventory keys and consumer; compare with optional canonical shadow tokens. | No automatic mapping to `shadow_museum_tile` or `shadow_search_input`. |
| `spacing`, `layout`, `cards`, `sections`, `hero`, `gallery`, `panorama`, `hotspots`, `timeline`, `objects`, other unknown keys | Unknown | These are editor-supported paths, not proof every record contains them. Inventory owners and readers. | Preserve source and hold conversion until approved mapping, external storage, or retirement plan. |
| Old global columns `primary_color`, `secondary_color`, `neutral_palette_json`, `typography_json`, `iconography_style`, `motion_settings_json`, `logo_asset_id`, `dark_mode_enabled` | Varies / unknown; `logo_asset_id` stays separate | Historical API fields; do not assume columns or values still exist. Review history, schema and ownership before any mapping. | Do not move logo into Theme or overwrite current JSON; resolve conflicts and unknown data explicitly. |
| Canonical root tokens / `dark` / hidden fields | Same canonical paths | Preserve unchanged when valid, including hidden values. | Invalid or conflicting values require review, never replaced with an invented default. |
| Derived CSS variables | Runtime only | Recompute from approved canonical tokens at runtime. | Do not persist or silently delete unknown stored data without review. |

The observed snapshot in THEME-PERSIST-001 found global flat/nested
disagreement for all five named colors in **both** global rows. It is not
evidence of which color is intended or of current production state. City
legacy objects and null fields must be inventoried afresh.

## Conflict Resolution Strategy

1. **Inventory:** for each environment and Theme value, capture authorized
   row identity, city ID or global status, column, current source JSON and
   comparison token, read time, source paths/types/values and candidate
   targets, unknown fields, fallback dependency, and consumer version.
   Store snapshots securely with controlled access; do not put Theme content
   into public logs. Scope permissions and retention separately.
2. **Classify:** canonical-only, unambiguous legacy-only, mixed-equivalent,
   mixed-conflicting, invalid, unknown, null, and missing row. Use approved
   color parser and comparison tolerance; string inequality alone is not
   semantic difference. Capture cases where equivalence cannot be proven.
3. **Review:** an authorized product/design owner reviews both values,
   rendered comparisons, and draft/published effects, including external
   consumer and inheritance behavior. Record explicit decision per
   record/path, reason, approver, time, source snapshot/version and proposed
   canonical value. Decisions for one status do not automatically apply to
   another.
4. **Gate:** unresolved, unsafe, invalid, missing, unknown or stale records
   remain unconverted; do not allow an automated conversion to choose flat,
   nested, latest timestamp, default or preview appearance as winner.
   A deliberate editable projection must surface unresolved conflicts and
   block writes that would lose them, while preserving raw input.
5. **Apply only later with approval:** re-read immediately before mutation;
   atomically compare row identity and exact source JSON / agreed concurrency
   token. If source changed, stop and re-review. Record outcome and approved
   decision. A hash can aid comparison but must be backed by collision-safe
   equivalence or exact source checks. Protect against races for all writers.
6. **Verify:** compare persisted output, unchanged non-Theme columns,
   lifecycle states, public render, logo and audit records. Failed,
   ambiguous, or partially applied work is quarantined for reconciliation,
   never silently retried.

An unambiguous legacy-only mapping is still conditional on approved mapping
and verified format conversion. A successful read projection is not a
persisted migration or a user-confirmed save.

## Admin Alignment Plan

Current behavior: [`ThemeEditor.tsx`](components/admin/themes/ThemeEditor.tsx)
prefers `colors` fields over overlapping root colors and treats unknown
objects generically; its picker falls back to black for a non-hex value.
[`ThemeState.ts`](components/admin/themes/ThemeState.ts) merges a nested
default into saved values. [`BrandSettingsSection.tsx`](app/admin/platform/settings/sections/BrandSettingsSection.tsx)
supplies global storage and [`ThemeForm.tsx`](components/admin/themes/ThemeForm.tsx)
supplies city storage.

**Future read:** retain exact persisted snapshots and nulls; classify each
source; build a non-mutating canonical candidate only if mapping, conflict,
and fallback decisions are explicit. Show source and conversion/conflict
status; do not treat a failed query as an absent row. Keep published and
draft distinct.

**Future edit:** controls write canonical paths, driven by verified catalog
fields and editing/hidden flags. Preserve hidden canonical data. Avoid
automatic representation changes caused by merely displaying an OKLCH
color; support safe editing, formatting and conversion. Hold unrecognized or
conflicted data until explicitly resolved. Keep raw array work and in-flight
edits observable to Protection.

**Future write:** after explicit user action, send the verified canonical
object in existing envelopes: city `draft_theme` or `published_theme`;
global `theme_json` with current action. Preserve city Publish's draft clear
and global Publish's two-row/theme-plus-logo effect. A validated canonical
projection does not itself constitute a persisted confirmation. Reject
unresolved loss or unsafe data before dispatch and preserve work.

## Preview Alignment Plan

Preview the canonical effective draft while editing and the canonical
effective published state where the existing UI calls for it. Apply the same
verified token derivations, style semantics, typography families and
fallback behavior as public; don't prioritize `colors` or legacy typography
strings over canonical fields. If a valid canonical candidate can be
constructed from legacy data, label it a projection, not a persisted fact;
if ambiguous, surface the conflict and do not claim a definitive preview.
Do not silently pick flat or nested values.

Acceptance compares semantic color/rendered output and typography against
actual public reference fixtures, including dark and hidden fields, rather
than assuming the current small preview is a full replica of public pages.
Confirm browser support and conversion behavior for OKLCH before rollout.

## Loader Alignment Plan

Current [`loadMergedTheme`](lib/themes/loadTheme.ts) recursively merges
shipped nested default, optional base and input without schema validation;
it can manufacture a mixed object. The replacement design is:

1. Load and retain independent source snapshots and status, including null,
   missing, query error, invalid and conflict; they are not interchangeable.
2. For each non-null source, validate or classify legacy and generate an
   explicit in-memory compatibility candidate only where safe; never write
   on read or drop unknown fields.
3. Use the verified canonical shipped catalog as default, then apply global
   and city values according to the **public consumer's verified** rules.
   The current admin starts from draft if present, otherwise published, and
   uses published global plus shipped default as base. Preserve this editing
   lifecycle unless a separate decision authorizes change. Do not assume
   public and admin use the same draft precedence.
4. A null city draft means no draft, and a null city published value can
   mean fallback; keep those facts distinct from an empty object. Global
   editor currently requires both status rows; a row's null `theme_json`
   requires explicit validation/fallback design, not an invented row.
5. Incomplete canonical objects need a catalog-approved policy: either
   preserve verified partial city inheritance or surface an actionable
   incomplete state; do not fill unknown required values silently. A
   transitional projection can use documented fallback only when semantics
   and provenance are explicit.

## Validation Alignment Plan

[`validateTheme.ts`](lib/themes/validateTheme.ts) currently enforces generic
JSON object, size/depth, key and unsafe-value limits, not the Lovable schema.
The future design retains appropriate safety protections and adds the
catalog-backed checks below **before persistence**:

* Complete canonical object: require the exact verified required color and
  structure set, OKLCH format, approved constraints/types for radii,
  typography, motion, assets, dark overrides and optional fields. Exact set
  and constraints are a blocking catalog decision, not inferred here.
* Partial city object: accept only if public inheritance is verified and
  approved; validate every present field and preserve missing/null semantics.
  Complete global default must meet the approved full-theme contract.
* Canonical writes reject nested `colors`, legacy string typography and
  `radius`, derived CSS aliases and unsupported/unclassified fields, **but
  only after compatibility rollout and explicit handling of existing data**.
  Do not silently drop data to pass validation.
* Both rich API endpoints and every other writer, including generic city
  CRUD, need equivalent enforcement at an approved write boundary. Catalog
  validation must not inadvertently affect `save_logo` or existing role and
  audit behavior.
* Errors identify affected paths and preserve input; distinguish invalid,
  unknown and conflict from absent records and authorization. Validation is
  not a substitute for diagnosing the current 409.

Test valid verified fixtures, missing required values, safe optional/hidden
fields, unsafe or malformed values, forbidden hybrid, unknown keys, null
columns, partial overrides if allowed, and semantic/color bounds. Test the
exact approved JSON shape, not merely a generic object check.

## Data Transition Plan

**Read compatibility, temporary mixed-mode coexistence, and governed data
conversion are required for an online transition** unless a separately
approved coordinated maintenance cutover removes the need for mixed mode.
Long-term storage is canonical only. Code and data changes are necessary to
align the observed legacy records; whether conversion uses a formal data
migration or an audited operational workflow is an approval decision. A
database *schema* migration is not established as necessary.

**May change, only on separate authorization:** validated Theme JSON values
in `global_brand_settings.theme_json` for each status and
`city_design_system.draft_theme` / `.published_theme` for each city, and
canonical shipped defaults/code. Preserve exact original snapshots, provenance
and per-field decisions. Conversion of published JSON may affect the public
site even if no Publish button is used; it requires explicit authorization,
before/after render review and a release window.

**Must not change:** row IDs, city IDs, draft/published statuses, existing
null lifecycle values, `logo_asset_id`, ownership, unrelated settings,
permissions, role grants, city context or unrelated columns. Audit and
metadata handling must be explicitly specified and approved rather than
quietly resetting `updated_at`/`updated_by` or pretending the conversion was
an ordinary human publish. Do not insert missing records or copy a draft
over published. Hidden canonical values and unknown source data must not be
lost.

Proposed sequence:

1. Verify actual public/catalog contracts and 409 access boundary; inventory
   all readers, writers, grants, snapshots, hidden values and conflicts.
2. Define and approve the complete DTO, mapping, conflict decisions, data
   retention, canonical/default policy and a conversion mechanism. Prove a
   real rollback and safe authorization/audit path in non-production.
3. Deploy separately authorized **read compatibility before data writes**,
   with no write-on-read; prove existing legacy and new canonical data are
   consumable by all readers and legacy writers cannot corrupt the target.
   A compatible old public reader is required before writing canonical data.
4. Enable canonical writes only after generic CRUD, external writers and
   old admin instances are addressed. If safe compatibility cannot be proven,
   use an explicitly approved coordinated maintenance window, not a silent
   mixed-format cutover.
5. Dry-run per-record conversion with compare-and-swap, decisions and
   reversible snapshots; resolve every conflicting record before its write.
   Execute in approved batches with concurrency checks, verification,
   auditing and stop-on-unknown behavior. Avoid assuming multi-row global
   publish is atomic with audit.
6. Verify all target values, nulls, roles and public rendering, then retire
   legacy read/write compatibility only after inventory proves no remaining
   dependent consumers or unconverted records. Rollback points are below.

## Repair Strategy Assessment

| Mode | Risk / scope | Public impact and rollback |
| --- | --- | --- |
| A. Code alignment first, no compatibility | High: old data and public/old writers can become unreadable or fail validation. Scope looks small but misses data. | Public could reject canonical-only behavior or admin could discard legacy values; code rollback is simple only before data writes. Not recommended. |
| B. Data alignment first | Highest: existing admin/public readers and generic writer may not understand or preserve canonical data; unresolved conflicts risk data loss. | Published visuals may change immediately; data rollback is hard after concurrent edits. Reject as initial step. |
| C. Compatibility layer first | Lowest staged approach if public reader support and every writer are proven. Non-mutating read projection, explicit conflict reporting and staged writer controls. | Can preserve current public outputs; rollback is code-only until canonical data/new writes exist. Does not itself complete alignment. |
| D. Combined repair / cutover | Potentially sound **after C's compatibility gates**, or via a verified, authorized coordinated maintenance window. Requires code, data, consumer and operational coordination. | Cross-version matrix and exact-data snapshots are essential; rollback after writes is conditional and may require forward repair. |

**Recommendation:** C first, then D in controlled batches. No option
authorizes implementation here.

## Public Compatibility Review

The city repository, Lovable catalog and prototype are unavailable. The
current documentation says public consumes published city Theme and falls
back to published global; actual code, CSS behavior, stored shape acceptance,
deployed versions, caching and fallback/partial semantics are not verified.
Do not assert that public rejects or accepts any specific mixed object
without testing its real implementation.

Before any conversion or write enforcement, obtain and test:

* Exact versioned catalog/consumer DTO, supported color syntax/precision,
  typography, dark mode and asset semantics.
* City-vs-global fallback for null, invalid and partial values; cache and
  propagation behavior; representative published renders at supported
  breakpoints and color modes.
* A matrix of old/new public readers and old/new admin/generic/external
  writers against legacy, canonical and unresolved mixed data. Determine
  deployment ordering and a safe maintenance alternative where no
  compatible overlap exists.
* Unchanged public authorization and data visibility. A conversion of
  published data is a production-facing release even without a code deploy.

Current global snapshot values conflict; matching the canonical field name
alone does not prove that the visual result preserves intended branding.

## Theme Protection Impact Review

[`themeAdapter.ts`](lib/protection/themeAdapter.ts) uses stable serialization
of current objects for draft/publication baselines, path-keyed raw JSON,
number validity, and submitted snapshots. Shape/path changes affect those
comparisons even if colors look equivalent. The plan must:

* Retain global/city source keys and the existing draft, publication, raw,
  upload and logo-association domains; no shared coordinator redesign is
  inherently required.
* Keep original persisted snapshots separate from effective canonical
  projections, exact submitted values and confirmed results. A projected
  baseline may represent clean **local editing** only if the UI separately
  and truthfully reports unresolved/unpersisted conversion; projection must
  never falsely mark a write or migration as confirmed. No conversion-induced
  loss of dirty work.
* Verify path changes preserve uncommitted raw arrays, errors, formatting
  and number validity. Never reset raw baselines solely because data was
  normalized; preserve pending edits across refresh and in-flight responses.
* Confirm city publish clears draft and global publish retains both status
  rows and associates the selected logo. Preserve 409 partial/unconfirmed,
  post-write audit failures, 5xx, timeout and no-automatic-retry behavior.
* Revalidate the actual adapter, integration and browser flows. Adapter or
  integration modifications **may be necessary**, but are not authorized by
  this document. The in-memory settlement/re-entry limitation remains
  THEME BLOCKER 001; canonical reads do not prove settlement.

Existing focused tests use legacy-shaped examples, so test fixtures must not
be treated as proof the canonical path is covered. Browser Back/Forward,
full live-role parity and durable re-entry remain unverified under P3.3B.

## Rollback Planning Package

Rollback requires prior approval, backup and tested cross-version
compatibility. Never blindly restore an entire snapshot over later edits.

| Point | Required rollback approach |
| --- | --- |
| Before code deployment | No behavioral rollback; preserve baseline artifacts and explicit scope. |
| Compatibility-only code, before canonical writes | Revert deployment if legacy readers/writers and data remain unchanged; verify public/admin loads and protection. |
| Canonical writes enabled | Stop or gate writers, settle in-flight operations, inventory what changed since deployment. Do **not** deploy an old reader/writer against canonical data unless proven compatible. Prefer compatible forward repair when safe rollback cannot be proved. |
| Data conversion batch | Restore an individual pre-conversion JSON snapshot only after comparing current row identity and exact post-conversion value/version to recorded output, verifying no subsequent user write and confirming audit/authorization. If changed, stop for manual reconciliation; never overwrite. Verify both global status rows separately and preserve logo and unrelated columns. |
| Published conversion | Coordinate public cache/reader versions and restore visual behavior; restore only under the same concurrency and approval rules. Do not copy draft to published or invoke ordinary Publish as a rollback shortcut. |
| Compatibility retirement | Retain a rollback-capable compatible release and original snapshots until the rollback window closes. Restoring legacy code after canonical-only writes may require an approved reverse conversion; that conversion can be lossy and is not assumed safe. |

Record backup verification, mapping/catalog version, decisions, execution
IDs, compare tokens, audit results, per-record after-values and a stop/review
runbook. Use protected storage and least privilege. Rollback of an ambiguous
write is not safe until settlement is established; this plan does not solve
THEME BLOCKER 001.

## Theme Contract Repair Roadmap

All phases below require separate approval appropriate to their activity.
No phase is executed here.

| Phase | Dependencies and planned work | Validation / go-no-go gate | Rollback point |
| --- | --- | --- | --- |
| 1. Evidence and incident diagnosis | None. Obtain catalog, prototype, public repo/deployment and actual actor/environment/DB evidence for the 409s; inventory all sources, status rows, consumers and writers. | Confirm catalog provenance, public version, row visibility/policies and full writer list; do not infer missing data from a 409. Stop if unavailable. | No changes. |
| 2. Contract and conflict decisions | Phase 1. Produce exact field schema, requiredness, defaults, inheritance, conversion/precision, unknown handling and per-record conflict decisions. | Approve complete fixtures, authorized reviewers, snapshot/retention, safety and no-loss strategy. Unresolved data stays blocked. | No changes. |
| 3. Compatibility and tests | Phases 1–2 and implementation authorization. Plan/implement non-mutating compatibility; catalog-backed editor/preview and staged validation. Coordinate generic writer and public reader rather than permitting reintroduction. | Cross-version fixture matrix; no silent write-on-read, no field loss; canonical and legacy render parity where approved; protection tests and authorization parity. | Revert compatibility code only while stored data/writers remain legacy-compatible. |
| 4. Controlled write cutover | Phase 3 and separate authorization. Establish public-compatible reader deployment, writer gating or approved maintenance window, canonical writes, existing endpoint semantics and observability. | Test city/global load/save/publish/restore; role matrix; hidden values; 409, audit failure, timeout, invalid data and in-flight edits. Confirm old writers cannot reintroduce legacy. | Disable/gate new writes; old code rollback only if data compatibility is proven. |
| 5. Approved data transition | Phase 4 and explicit data/migration authorization. Back up, dry-run, resolve conflicts, convert bounded batches using atomic source checks and approved audit path. | Compare exact output to approved decisions, unchanged non-Theme fields and nulls, public appearance, metrics and protected editor state; stop on stale/partial/unknown. | Per-record conditional restore only where no subsequent changes; otherwise reconcile or forward repair. |
| 6. Retirement and acceptance | Phase 5 verified across all environments/readers/writers. Retire legacy support only after approved inventory proves none depend on it. | Regression tests, production role/browser/public verification, rollback exercise, and monitoring. Theme Protection acceptance remains subject to independent settlement gate. | Restore compatible reader release; never assume old legacy-only code handles canonical records. |

### Required test matrix

* Catalog/validator: every documented token group, exact verified required
  and optional fields, wrong types, malformed/unsafe OKLCH, unknown and
  hidden fields, partial/null cases and canonical round trips.
* Conversion: five legacy colors, same/different mixed values, semantic
  equality versus formatting, invalid color, typography `body` type collision,
  unknown radius/sections, deterministic repeatability and no-loss dry run.
* Persistence: actual city and global request/response envelopes and reload
  for draft, publish and restore; global logo association and audit;
  concurrent edit and compare-and-swap failure; role denial and no-write
  validation; generic writer controls.
* Protection: local clean vs conversion pending, dirty/revert, invalid and
  unapplied arrays, in-flight edit, logo upload vs association, city
  draft-clearing, global two-row semantics, partial 409, post-write 500,
  malformed response, timeout, navigation and re-entry limitations.
* Public: actual old/new readers against approved legacy/canonical fixtures,
  null/partial fallback, color and typography rendering, dark mode, caching,
  deployed role/access and before/after published output.
* Operations: backup restore, stale-record rejection, partial batch stop,
  no overwrite of later edits, audit reconciliation, and rollback on a
  non-production copy. Existing repository checks include
  `node --test tests/theme-protection.test.cjs`, `npx tsc --noEmit` and
  `npm run build`; add targeted tests as implementation warrants.

## Explicit Answers

1. **Canonical shape:** flat root snake_case Lovable OKLCH color fields;
   structured typography/motion and documented root radii, hidden fields,
   assets and dark overrides. Exact complete DTO is blocked on the missing
   catalog and public consumer, not guessed here.
2. **Legacy:** known nested `colors` paths, string `typography.heading` and
   `typography.body`, root `radius`, and historical column-based brand data;
   unknown editor sections require classification.
3. **Storage path:** authorize and deploy compatible readers and controlled
   canonical writers, resolve every conflict, then perform an audited,
   backed-up, compare-and-swap conversion of the exact Theme JSON columns.
4. **Conflicts:** inventory both values and context, require an explicit
   authorized per-record/path decision, verify unchanged source, then apply;
   never automatically prefer flat or nested.
5. **Systems that must change:** rich editor/state/preview, loader/defaults,
   catalog/validation, affected write enforcement and tests; existing
   noncanonical data must be transitioned. Generic and public readers/writers
   must be assessed and coordinated; their precise changes remain unverified.
6. **Must not change:** City Context, governance, authentication,
   authorization, publication authority, unrelated data, row/status
   identity and logo association. Theme Protection is preserved, not
   redesigned; separately approved integration changes may be needed.
7. **Migration:** data transition plus code is required to align existing
   records; a formal schema migration is not proven necessary. The mechanism
   and authorization remain open.
8. **Compatibility:** yes for a staged online transition; a separately
   approved coordinated cutover may instead avoid mixed-mode coexistence.
9. **Protection modification:** architecture redesign is not inherently
   required; adapter/integration changes may be needed and require separate
   approval. Preserve existing behavior and revalidate.
10. **Safest sequence:** obtain missing evidence, approve precise DTO and
    conflict decisions, compatibility first, control all writers, then
    approved reversible conversion and eventual retirement.
11. **Rollback:** preserve exact snapshots, gate writers and compare current
    data with recorded post-conversion results before any per-record restore;
    reconcile later edits rather than overwrite. Keep compatible releases
    and coordinate public caches/readers.
12. **Recommended path:** compatibility-first staged combined code/data
    repair, with catalog/public verification, distinct 409 diagnosis and
    explicit approvals as hard gates.

## Required Final Statement

No implementation was performed.

This package defines the complete Theme Contract Repair strategy.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, or City Context behavior was changed.
