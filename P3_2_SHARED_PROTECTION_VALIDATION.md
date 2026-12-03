# P3.2 Shared Protection Pattern Validation

Status: planning assessment only, 2026-12-03. P3.1 and the P3.1B identity
contract are accepted. This document evaluates source in the current workspace
and the accepted [P3 plan](P3_CIVIC_SHELL_IMPLEMENTATION_PLAN.md); it does not
authorize or implement any subsequent phase.

## Executive Assessment

P3.1 provides a reusable **identity-delivery and shell-presentation pattern**:
client-only identity loading from the no-store Route Handler, fail-open
presentation, and route-group ownership that preserves URLs while excluding
public detail.

It does **not** yet provide a reusable edit-protection pattern. The Places
pages and `CivicShell` have no general dirty-state coordinator, no dirty
registration, and no browser navigation/unload protection. P3.1's synthetic
session matrix and unit tests establish the HTTP identity contract and basic
fail-open rendering, but the Places validation record explicitly says browser
workflow, shell navigation, back/reload and dirty-loss behavior were not
tested.

Neighborhoods and Eras are the lowest-complexity candidates for applying the
shell pattern. They use the common civic mutation hooks, have metadata-only
editors and no relationship editor. They are suitable for a later controlled
pilot after the shared protection scope and dirty-state requirements are
settled. They should be rolled out separately, not bundled, so year-range
validation and workflow issues remain diagnosable. The accepted P3 plan
currently schedules Events and Moments before Neighborhoods and Eras; changing
that order would require review of that plan. No ordering change is made here.

The identity-shell pattern is not sufficient for all civic objects. Events
need relationship partial-save handling; Artifacts and Entities add media and
relationship paths (Entities also has a dedicated API); Moments has a separate
typed relationship snapshot/idempotent retry flow in addition to graph links.
Moments remains the highest-risk milestone and should stay isolated.

## 1. Places Pattern Inventory

| P3.1 element | Classification | Evidence and boundary |
| --- | --- | --- |
| Read-only identity endpoint, `{email, role}` payload and `no-store` | Reusable | `GET /api/admin/shell-identity` uses existing admin-context resolution. It does not return assignment/city data and is not an authorization source. The endpoint and accepted payload are shared, not Places-specific. |
| Client-only identity loader | Reusable | `lib/admin/shellIdentity.ts` requests the endpoint with `cache: "no-store"` and returns `null` for failed status, network error or invalid payload. It must remain out of Server Component identity resolution. |
| Fail-open shell presentation | Reusable with validation | `components/admin/CivicShell.tsx` loads after hydration; children render if identity is absent. Its timeout, navigation experience and hydration/layout behavior were not browser-validated. Fail-open applies to chrome only; it does not grant access or suppress a page's own API/RLS errors. |
| URL-preserving route-group ownership | Reusable | `(shell)` groups own list/create and a nested edit route; group names do not enter the URL. The public `{slug}` detail page is outside those layouts. Each new type must verify the generated route manifest and avoid a layout that captures detail. |
| Existing `AdminNav` and role display | Reusable only as presentation | `CivicShell` accepts verified identity props, but role-driven links are not permissions. City-specific navigation, selected city, assignments and City Context are explicitly excluded. |
| Page-render / endpoint session matrix separation | Reusable | Test page responses independently from identity endpoint statuses and cookie effects. The accepted synthetic matrix is not a real-Supabase, RLS or production test. |
| Place list access endpoint and Create/Edit flags | Places-specific | `/api/admin/civic-places/access` and the page's action visibility remain independent of shell identity. Do not generalize this endpoint as an authorization pattern for other types. |
| Place mutation service, lifecycle API and state rules | Places-specific | The dedicated Place mutation/access paths and Place form semantics are not templates for civic authorization. Other objects retain their existing APIs and actual role/state outcomes. |
| Coordinates, years, neighborhood field, panorama link and ingestion-origin navigation | Places-specific | These need Place workflow checks only; they are not shell infrastructure. |
| Dirty tracking, unsaved-navigation interception and cross-editor coordination | Unknown / not demonstrated | No general `beforeunload` or unsaved-navigation coordinator exists in the reviewed application. P3.1 does not register Places dirty state. This is an unresolved prerequisite for calling the broader shell-plus-protection pattern reusable. |
| Shell nav lifecycle and user experience in a real browser | Unknown / not demonstrated | Current validation did not exercise the added chrome, navigation links, mobile/desktop layout, load timeout, browser back/forward or user interactions. |

### Reusable Pattern Boundary

**Reusable:** identity delivery for presentation, fail-open shell rendering,
route-group ownership, public-detail separation, session/page/endpoint test
separation, and slice-level rollback discipline.

**Not reusable as a blanket rule:** page guards, action visibility, admin API
authorization, mutation or lifecycle behavior, relationship persistence,
media handling, record-specific dirty tracking, panorama authorization, or
data-access policy. Those remain owned by each existing page/API/RLS path and
must be tested per object.

## 2. Civic Candidate Assessment

Complexity ratings describe current source structure, not verified production
risk. Shell ownership is structurally low for each; the primary differences
are editor state and independent write paths.

| Object | Shell ownership | Edit complexity | Relationship complexity | Media complexity | Lifecycle complexity | Classification |
| --- | --- | --- | --- | --- | --- | --- |
| Neighborhoods | Low: list/create/edit can use URL-preserving groups; keep detail outside | Low: name, slug, description; shared `useLoadNeighborhood` and `useCivicEdit` | None in these forms | Low: a panorama-manager link, not an inline media editor | Low–medium: common `CivicLifecycleControls` and civic-object mutation API | **Immediate candidate** once the protection/dirty-state release gate is defined |
| Eras | Low: same route shape and group model | Low–medium: name, slug, description and start/end years; numeric inputs need explicit boundary/ordering tests | None in these forms | None apparent in the editor | Low–medium: common lifecycle controls/API | **Immediate candidate** after a separate year-validation gate |
| Events | Low shell ownership | Medium: metadata and date-driven era selection | Medium–high: event-era links (manual plus automatic) and civic graph relationships save separately | Medium: thumbnail URL and panorama route | Medium: common lifecycle hook, but partial saves and auto-association matter | **Deferred candidate** until partial-save and relationship protection are validated |
| Artifacts | Low shell ownership | High: metadata plus multiple media values | High: graph relationships to events, entities and stories; separate save | High: hero, 360 and media URL fields plus panorama route | Medium–high: shared lifecycle hook alongside separately saved work | **High-risk candidate**; needs media and graph-write coverage |
| Entities | Low shell ownership | High: metadata, year/era fields and upload-backed media | High: graph relationships; separate read/write path | High: dedicated upload components for thumbnail, hero, 360 and media, plus panorama route | High: dedicated Entity client/API and page-level lifecycle implementation | **High-risk candidate**; cannot assume generic civic-hook parity |
| Moments | Low shell ownership | High: time, text, spatial selections and media | Very high: typed place/neighborhood/era snapshot plus separate civic graph; idempotency key and retry state | High: inline/thumbnail 360 media plus panorama route | Very high: partial/unconfirmed relationship operations and retry constraints | **High-risk; isolate** as its own milestone |

The shared `useCivicCreate`/`useCivicEdit` pattern covers Events, Moments,
Neighborhoods, Eras and Artifacts. That reuse does not make their independent
relationship writes atomic or make their form state dirty-safe. Entities and
Places have separate service/client paths. Existing lifecycle controls
likewise do not implement unsaved-change protection.

## 3. Neighborhoods Readiness

**Assessment: technically suitable as a low-risk next shell candidate, but not
ready for release as a complete shared-protection slice until dirty navigation
and browser checks are specified and passed.**

- **URLs:** `/[citySlug]/neighborhoods`, `/create`,
  `/[neighborhoodSlug]/edit` and `/{neighborhoodSlug}`. Use route groups for
  list/create and edit; leave detail outside the shell. Validate URL manifest,
  direct/deep links, reload and existing list return paths.
- **Edit flow:** browser-loaded metadata state, `useLoadNeighborhood`,
  `useCivicEdit`, separate Save Metadata and Cancel. No relationship editor.
  The existing form has no persisted-baseline comparison or dirty warning.
- **Authorization:** existing civic-object mutation API/action flags and
  server-side role/city/state checks remain authoritative. Shell visibility
  must not gate form access or infer `canEdit`; test the actual API denial
  matrix and browser RLS reads.
- **Lifecycle:** common `CivicLifecycleControls` and generic civic-object
  lifecycle path. Preserve the current permitted transitions and test state
  and role denials; do not copy Place-specific access behavior.
- **Panoramas:** edit has a `Manage panoramas` link. It opens the separate
  panorama route, which is not part of this shell slice. Test that the link
  stays city/object-correct and the target retains its own authorization.
- **Decision:** no new relationship or media infrastructure is indicated.
  Neighborhoods is suitable for the first object-specific adoption of the
  shared shell pattern once its dirty-state treatment is explicitly gated.

## 4. Eras Readiness

**Assessment: suitable as a low-risk candidate, after Neighborhoods or as a
separate adjacent slice; not a combined rollout.** It shares the same generic
mutation/lifecycle mechanism, but year values add a distinct validation edge.

- **URLs:** `/[citySlug]/eras`, `/create`,
  `/[eraSlug]/edit` and `/{eraSlug}`. Route-group and public-detail boundaries
  match the Neighborhoods pattern.
- **Lifecycle:** common civic-object actions and lifecycle control; preserve
  current server/RPC outcomes and explicitly test state/role denials.
- **Years:** create/edit fields convert numeric input to `number | null`.
  The API schema declares `start_year` and `end_year` integers, but the page
  does not establish a valid range relationship. Test empty values, integer
  enforcement, start-after-end and supported boundary years against existing
  server/database behavior before integration. Do not add validation rules
  during shell adoption without separate authorization.
- **Validation behavior:** source inspection identifies numeric conversion
  and integer parsing; no assessment here proves all persisted constraints,
  error messages or real database outcomes.
- **Decision:** suitable after a focused year-validation characterization.
  Separate release from Neighborhoods so a year edge case does not obscure
  route/shell parity.

## 5. Relationship Boundary Assessment

| Object | Existing mechanism | Boundary / blocker to direct Places adoption |
| --- | --- | --- |
| Events | `event_eras` link-table writes plus `civic_relationships` graph writes from browser Supabase; metadata uses civic-object Route Handler. Some era links are computed from event dates in addition to manual selection. | Metadata success does not confirm relationship success. Link helpers delete existing rows then insert replacements; an insert failure after delete is a partial outcome. Must preserve separate-save semantics, automatic/manual era logic, RLS denials and retry/reload behavior. |
| Artifacts | Metadata via civic-object API; graph links to events/entities/stories saved separately through browser Supabase. | A separate relationship save can fail after metadata has succeeded; delete/insert replacement semantics require partial-failure tests. Media fields and panorama are extra independent state, not part of Place's simple form. |
| Entities | Dedicated `/api/admin/civic-entities` metadata/lifecycle API and `entityRequest`; unified graph rows saved directly through browser Supabase; dedicated upload components and era association. | Separate client/action contract and media upload lifecycle. Must not replace with generic object API or assume flags/results match. Relationship permission/RLS and partial writes must be tested separately. |
| Moments | Typed spatial/era relation snapshot through a dedicated guarded Route Handler and saver; separate browser Supabase civic graph replacement; separate metadata API. | Typed snapshot has completeness/city checks, an idempotency key and pending retry state. Typed relationships may save before graph relationships fail. Preserve same-key retries, partial-success messaging and no retry with changed payload while outcome is uncertain. This is not the Place lifecycle pattern. |

The common shell may wrap any of these pages, but Places did not validate the
relationship portions. No generic transaction or relationship abstraction is
authorized by this assessment. The security and persistence contracts of each
existing write path stay independent.

## 6. Dirty-State Dependency Report

The accepted P3 plan requires tracking persisted baselines, separately saved
portions, invalid local text, save/unconfirmed states, and navigation through
shell links, Cancel, programmatic pushes, panorama links, lifecycle controls,
back/forward and unload. It also requires a per-editor adapter. These are not
present in `CivicShell` or demonstrated by P3.1.

| Object | Can take shell chrome before a general dirty framework? | What protection is needed before a full protected integration? |
| --- | --- | --- |
| Neighborhoods | **Technically yes for presentation only**, but shell navigation can create new ways to leave a dirty form. Do not call it protected or release the full slice without a route-exit decision. | Baseline for name/slug/description; Cancel, shell navigation, back/forward, reload/unload; lifecycle outcome and panorama navigation behavior. |
| Eras | Same as Neighborhoods | Same, plus start/end year local values and invalid/range inputs must remain dirty even when parsing fails. |
| Events | Shell-only is technically separable, but not a protection-complete editor | Independent metadata baseline, era selection baseline, graph baseline; separately saved/partially saved states; date-derived era selection; retry/reload and navigation. |
| Artifacts | Shell-only is technically separable, not a protected integration | Metadata, media URL/upload state and graph relationships need separate baselines and partial-save outcomes; panorama and all navigation paths. |
| Entities | Shell-only is technically separable, not a protected integration | Dedicated metadata/API outcome, each upload/media part, era field and graph relationships; partial/unconfirmed state, retry and navigation. |
| Moments | **No full integration before its protection model is designed and validated.** Presentation-only mounting is not a substitute. | Metadata, spatial/era selections and graph relationships tracked separately; preserve typed-snapshot completeness, idempotency key, pending retry state, partial success, stay/leave warning, and changed-payload retry block. |

**Conclusion:** an object does not need a generic dirty framework merely to
render presentation chrome. However, shell links plus existing Cancel and
programmatic navigation can discard edits. P3.2 must define which P3 release
gate applies: either no shell integration for editable surfaces until a
navigation guard exists, or an explicitly approved shell-only slice with the
known dirty-loss limitation. For the accepted goal of a shared *protection*
pattern, a per-editor dirty adapter is required; shell-only integration is not
completion.

## 7. Shared Civic Shell Pattern

The reusable pattern validated by P3.1 is limited to presentation ownership:

1. **Identity:** use the approved browser-loaded identity endpoint, returning
   only email and role. Never call admin context/auth from a city-slug Server
   Component. Endpoint failure means no shell, not a page redirect/error.
2. **Route ownership:** add URL-preserving route groups for list/create and
   edit; keep public detail outside the shell. Check generated routes for
   collisions and ensure each admin page has exactly one owner.
3. **Shell ownership:** a client shell may render role labels/navigation only
   after valid identity. Children remain available and shell state does not
   influence action visibility, route access or server checks.
4. **Public separation:** public `{city}/{type}/{slug}` detail routes receive
   neither shell nor identity-loader call unless separately authorized.
5. **Per-object adapter:** retain existing reads/RLS, mutation APIs, action
   flags, lifecycle rules, relationships, media and return URLs. Add an
   object-specific dirty adapter only after its state boundaries are mapped.
6. **Testing:** separately check identity endpoint session effects and page
   outcomes; anonymous/valid/expired/invalid/revoked matrix; active roles,
   inactive and assigned/unassigned city admin; direct page/API denials; one
   shell per route; public detail; object workflow, relationship/media
   partials, lifecycle, reload/back/deep-link, dirty navigation and responsive
   browser behavior. Synthetic tests are not production/RLS evidence.
7. **Rollback:** record release artifact and ownership. Revert each route move,
   layout and adapter together; do not rollback shared providers while an
   active consumer depends on them. Preserve committed records, relationship
   history, audit records, media and ambiguous-operation state.

**Explicit exclusions:** authorization and permission logic; authentication,
middleware and AUTH-001; RLS; lifecycle rule changes; city context, assignment
lists or primary city; persistence changes; shared relationship/media
rewrites; auto-save; unrelated workflow changes; public detail wrapping.

The pattern ends at the boundary between **who may see presentation chrome**
and **what the object page/API allows**. It does not make data or actions
uniform, guarantee edit safety, or turn the shell into an authorization layer.

## 8. Expansion Sequence Recommendation

This sequence is a planning recommendation only. The accepted P3 plan's
current P3.3 order is Events, Moments, Neighborhoods, Eras, Artifacts, Entities.
Do not silently change that approved ordering.

| Proposed step | Scope | Gate |
| --- | --- | --- |
| P3.2A | Freeze shared shell/identity and ownership boundary; reconcile P3.1's browser-validation gaps and define explicit shell-only versus dirty-protected acceptance | No implementation in P3.2; review and authorize before work |
| P3.2B | Specify shared navigation/dirty-state contract, state aggregation and per-editor adapter requirements; map Place adapter first because it is the pilot and tests the common shell nav | No shared implementation or object expansion without separate phase authorization |
| P3.2C | Candidate readiness decision for Neighborhoods and Eras; characterize Eras year validation and Neighborhood panorama navigation; select first pilot | They are low-risk and technically suitable, but P3.3 order places Events/Moments first. Reordering requires an approved plan revision |
| P3.3 first civic slice | Events per existing plan | Complete partial-save, automatic/manual era link, graph and dirty-state coverage |
| P3.3 next isolated milestone | Moments per existing plan | Dedicated approval/gate for typed snapshot, idempotency, partial outcomes and retry-safe dirty navigation; do not batch with another object |
| P3.3 simpler slices | Neighborhoods, then Eras as separate releases | Each gets route/access/lifecycle/browser matrix; Eras additionally passes year validation |
| P3.3 complex slices | Artifacts, then Entities, separately | Media/relationship partial-save coverage; Entity's dedicated API and uploads tested |

Neighborhoods and Eras should **not move together in one release**. They share
the low-complexity shell and metadata pattern, but independent waves make
rollback and diagnosis clear; Eras has additional year validation. They are
good candidate objects but do not supersede the accepted sequence without
review.

## Required Final Answers

1. **What parts of the Places pilot are reusable?** The async presentation
   identity contract, fail-open shell loader, URL-preserving route-group
   ownership, public-detail exclusion, page-versus-endpoint test split and
   slice rollback approach.
2. **Which objects can adopt the pattern immediately?** Neighborhoods and
   Eras are the immediate low-complexity candidates for shell ownership once
   the protection/dirty-state release gate is settled. "Immediate" does not
   mean implementation is authorized or that they have a dirty guard.
3. **Which require additional infrastructure?** Events require partial-save
   relationship validation; Artifacts need media/graph save handling; Entities
   need dedicated API/upload coverage; Moments needs its typed relationship,
   idempotency and retry protection.
4. **Do Neighborhoods qualify for the next pilot?** Technically yes as a
   low-risk candidate after protection gates; current P3 plan schedules
   Events/Moments first, so moving it earlier needs plan review.
5. **Do Eras qualify for the next pilot?** Technically yes after focused year
   validation, but it should be a separate slice after Neighborhoods and any
   approved earlier P3.3 waves.
6. **Which object becomes the next high-risk milestone?** Moments is the
   highest-risk isolated milestone in the accepted sequence.
7. **What must exist before Moments can be integrated?** A tested dirty-state
   adapter that separately tracks metadata, typed relationships and graph
   links; partial/unconfirmed state; stable same-payload idempotent retry; and
   stay/leave behavior that does not lose its retry key. Also the per-object
   relationship/API/browser acceptance matrix.
8. **Is the Places pattern sufficient for all civic objects?** No. It is
   sufficient for identity delivery and shell ownership, not object
   authorization, relationship/media persistence, lifecycle semantics or
   dirty-state protection.

No implementation was performed.

This document validates the reusable civic shell pattern established by the Places pilot.

Future civic integrations remain unauthorized pending review.
