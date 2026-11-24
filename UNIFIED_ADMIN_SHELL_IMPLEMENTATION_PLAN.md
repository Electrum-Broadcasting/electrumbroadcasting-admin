# Unified Admin Shell Implementation Plan

Status: P1 implementation authorized separately; later phases remain planning
only. Scope: `electrumbroadcasting-admin`.

The approved [City Context decision brief](docs/CITY_CONTEXT_DECISION_BRIEF.md)
is the behavioral contract. Its source file labels itself "Proposed Decision"; the workspace authorization
explicitly states that it has been approved. This plan inherits its decisions.
The workspace authorization permits only P1 — Shell Ownership Consolidation;
no later phase is authorized.

## Release principles

- Preserve existing URLs, including bookmarks and direct links. Route-group or
  layout ownership changes must not change the externally visible URL.
- Preserve authentication and middleware. AUTH-001 remains a separately
  tracked risk, not an assumed prerequisite for P1.
- Keep authorization, workflow transitions, and city assignment checks on the
  server. A selected city is never evidence of authority.
- Do not substitute generic tables for city-scoped civic, contributor, or media
  functionality without verifying that they are equivalent and authorized.
- Keep Story governance separate from civic-object governance. The retired City
  Management Dashboard is not part of this plan.
- Record the actual release commit, feature-flag state, deployment identifier,
  configuration, and, where applicable, database migration version before
  each release. The current planning reference is commit
  `fe4ec01e65b019554c9687ab1a9751f1cd3e66f5`; the worktree also contains
  uncommitted P0.1 changes and untracked reports, so this commit alone is not a
  complete rollback snapshot. Establish a clean, approved release baseline
  including the intended P0.1 changes before implementation.

## Dependency map

```text
P0: Capture release baseline, route/role tests and P0.1 state
  |
  +--> P1: Shell ownership and duplicate-shell cleanup
  |      |
  |      +--> P2: Safe navigation repair
  |      |      |
  |      |      +--> P3: Civic shell integration + edit protection
  |      |      |      |
  |      |      |      +--> P4: Activate city context and URL synchronization
  |      |      |              |
  |      |      |              +--> P5A: City Theme integration
  |      |      |              +--> P5B: Ingestion integration
  |      |      |              +--> P6: Remaining verified city consumers
  |      |      |
  |      |      +--> independently ship verified static link repairs
  |      |
  |      +--> P3 can start before P4; P2 is not a technical prerequisite
  |
  +--> G1: CEO-protection enforcement and tests
  |      +--> gate any expanded platform user-management exposure
  +--> G2: Approved civic authority enforcement and tests
         +--> gate claims or controls granting CEO/platform civic approvals
```

P1, safe P2 link repairs, and the G1/G2 governance work are separable release
units; G1 and G2 require their own explicit implementation authorization.
P5A and P5B can be developed in parallel after P4, but must be deployed and
rolled back independently. P6 is complete only when each promised destination
has a real, authorized, correctly scoped implementation; missing features are
not made real by a link.

**Coordinated deployment:** each moved shell owner and removal of its old
wrapper must ship together; each context-aware consumer must ship with its
city synchronization and dirty-work safeguards; ingestion's context binding and
removal of its local selector must ship together; and new authority controls
must not ship before matching server/database enforcement. Backend-first
compatible deployment is acceptable for an authorized policy change, but
until all layers are validated the new capability remains disabled.

## Contract-to-code release gates

The brief is authoritative; existing code is not yet a full implementation of
it. Do not silently reinterpret the contract as current behavior.

1. **Civic authority, G2.** The brief grants CEO CITY_ADMIN capabilities and
   PLATFORM_ADMIN CEO-equivalent approval authority, with Stories excluded.
   Current [civic authorization SQL](supabase/migrations/20261117220000_civic_lifecycle_helpers.sql)
   permits only CITY_ADMIN to approve, and
   [Place](lib/admin/civicPlaceMutations.ts),
   [other civic object](lib/admin/civicObjectMutations.ts), and
   [Entity](lib/admin/civicEntityMutations.ts) services likewise restrict
   approval. Preserve these restrictions during presentation-only releases.
   Separately authorized governance work must align server checks, database
   enforcement, action availability and tests before showing or claiming the
   approved authority. Do not create new workflow states or apply civic rules
   to Stories.
2. **CEO hierarchy, G1.** Platform admins must not suspend, remove, demote or
   otherwise alter CEO authority. The current
   [user-management service](lib/admin/user-management.ts) and
   [user API](app/api/admin/users/%5Bid%5D/route.ts) do not show a target-role
   restriction on update/delete; the repository also contains an
   [admin-update RPC definition](supabase/rpc/admin_update_user.sql) that
   accepts CEO and PLATFORM_ADMIN actors without an evident CEO-target guard.
   Deployed RPC status and all write paths require verification. Separately
   authorized enforcement must cover every applicable server, service-role,
   server-action and directly callable database path, not merely hide buttons.
   Do not expand platform user-management access until this is verified.
3. **Primary city and no assignment.** The actual admin field is
   `primary_city_slug`, while `city_ids` contains IDs
   ([context](lib/admin/context.ts)). The existing
   [landing page](app/admin/page.tsx) chooses the first assigned ID or
   redirects an unassigned CITY_ADMIN to login. P4 must instead implement the
   brief's primary-city and valid incomplete-account behavior as a coordinated
   landing/context change. Validate that the primary slug resolves to an
   assigned city; never silently select a different city when missing or
   invalid. Provide the specified account and user-form warnings.
4. **Theme submission.** The brief permits CITY_ADMIN to submit a theme draft.
   The inspected [theme API](app/api/admin/themes/%5BcityId%5D/route.ts)
   supports draft and published fields, but does not establish a separate
   submission operation. Do not label save as submit or invent a governance
   workflow. The submit portion is blocked pending verification of an existing
   mechanism or separate feature authorization.
5. **Unavailable destinations.** The approved sidebar names do not establish
   that an authorized, city-scoped destination already exists. Missing
   functionality is a tracked blocker, not permission to build new features in
   P1 or to link CITY_ADMIN to CEO-only tools.

## Shell consolidation plan

Target: one `AdminShell` component and exactly one shell owner for each
administrative page. Ownership may be distributed across route-group layouts
because `/admin`, `/:citySlug`, login and public detail pages do not share an
appropriate protected ancestor. The authoritative architecture is the shared
shell and a documented one-owner-per-route rule, not necessarily one physical
layout file for every URL.

| Area | Planned owner and coordinated change |
|---|---|
| `/admin/(protected)/*` | Retain the [protected layout](app/admin/(protected)/layout.tsx) as owner; remove inner shells from [story create](app/admin/(protected)/stories/new/page.tsx) and [story edit](app/admin/(protected)/stories/%5Bid%5D/edit/page.tsx) in the same release. Preserve story logic. |
| `/admin/CEO/*` | Make the existing [CEO layout](app/admin/CEO/layout.tsx) the shell owner while retaining its current platform-admin guard; remove page-level shell instances in the same release. Preserve page titles and error presentations. Redirect-only pages remain redirects. |
| `/admin/city/[cityId]/*` | Keep the [city layout](app/admin/city/%5BcityId%5D/layout.tsx) as owner and retain its assignment check. |
| `/admin/platform/*` | Introduce one suitable platform-area owner and remove the shells from settings and system-logs pages together. Preserve each page's existing guard. |
| `/admin/cities/[id]/*` | Integrate the six currently unshelled city settings pages only after page/API access behavior is verified. Preserve their current URL and guards, including safety's slug interpretation. Do not infer access from the shell. |
| `/:citySlug/*` administration | Use a shared shell wrapper or URL-preserving route groups only for the existing administrative list/create/edit surfaces in P3. Public detail pages must not accidentally inherit an admin guard or shell. Resolve exact filesystem grouping against Next routing before release; do not introduce duplicate route paths. |
| Login, root redirects, public content | Do not wrap in an authenticated admin shell. Preserve existing behavior. |

Moving a title from a page into a common owner must preserve the correct
page-specific heading, loading/error states, responsive navigation and
logout behavior. Avoid adding unnecessary render-time auth calls; record
AUTH-001 failures separately rather than changing auth.

## Navigation repair plan

Implement a role-aware destination inventory in the existing navigation
component, with URLs mapped only to real routes and verified authorization.
Preserve working links first; do not silently remove existing utilities.
Selected-city links require P4. Show no misleading actionable link where the
destination or authorization is missing.

| Destination | Route strategy and order |
|---|---|
| Dashboard | CEO `/admin/CEO`; PLATFORM_ADMIN `/admin/dashboard`. CITY_ADMIN's current `/admin/city/{id}` link has no page; use the existing `/admin/city/{id}/pages` landing only as the existing **Pages** destination, not a fictional dashboard. The requested CITY_ADMIN dashboard remains blocked until an existing equivalent is verified or separately authorized. |
| Stories | CEO `/admin/CEO/stories`; existing `/{slug}/stories` list is city-scoped. Preserve Story governance and verify intended role access before linking. Do not assume `/admin/stories` generic table is equivalent. |
| Seven civic types | `/{slug}/{places,neighborhoods,events,moments,artifacts,entities,eras}` exist. Add links after city mapping and access checks; in Global require a city before city-only navigation rather than inventing a cross-city list. |
| Contributors | `/admin/CEO/contributors` and its [API](app/api/admin/contributors/route.ts) are CEO/platform-only and cross-city. CITY_ADMIN's advertised route is missing. Do not widen access or pretend a city-scoped contributor view exists; track separately. |
| Media Library | `/admin/media-assets` is a generic table and the CITY_ADMIN city route is missing. Verify city filtering, permissions and suitability before linking; otherwise leave unavailable and track separately. |
| City Theme | CEO/platform `/admin/CEO/themes` and `/admin/CEO/themes/{cityId}` exist. CITY_ADMIN route is missing and the CEO layout blocks that role. P5A supplies the approved city-scoped entry without weakening existing theme permissions. |
| Ingestion | `/admin/ingestion` exists for all three roles. Keep the existing selector until P5B's coordinated cutover. |
| Safety | The sidebar's `/admin/city/{id}/safety` is missing. `/admin/cities/{id}/safety` exists but resolves `id` as a slug and enforces safety/city checks. Link only for roles accepted by those checks, with the correct slug. |
| Settings | `/admin/platform/settings` is CEO/platform guarded. Existing `/admin/cities/{id}/...` pages are distinct city settings; verify their individual access and ID semantics before linking. |
| Existing broken platform links | `/admin/reset-password` has no page; the shell already links to `/admin/update-password`. `/admin/admin-users` has no list page; CEO users exists behind its guard. Correct a destination only when behavior and authorization are verified; G1 gates expanded user-management exposure. |

Static, verified link repairs can precede shell consolidation, provided they
do not depend on context and do not widen access. P2 follows P1 in the
recommended sequence to avoid redoing navigation during shell ownership work.

## Civic integration plan

P3 can precede City Context: the URL already contains the city slug. Integrate
administrative list, create and edit surfaces, retaining the exact existing
URLs and lifecycle controls. Preserve public detail pages, view links, API
checks, media/panorama links, and existing CITY_ADMIN/CEO/platform workflow
behavior until G2 is separately authorized and released.

Roll out in separately reversible slices:

1. Places list/create/edit as pilot, including navigation to/from ingestion
   and panorama management.
2. Events, Moments, Neighborhoods and Eras.
3. Artifacts and Entities.

For each slice verify one shell, direct URL/reload/back, authorized and
unauthorized access, create/save/approve/hide/restore as **currently**
permitted, view/panorama links, status UI, responsive layout and unchanged
audit behavior. Run existing civic client and mutation tests, and add focused
shell/browser coverage during implementation. Do not change access to
previously reachable routes merely by introducing a shell; if an authenticated
shell cannot preserve the current route's access behavior, block that slice
until its route boundary is explicitly authorized.

Before P4, integrate dirty-state reporting into all editable surfaces named in
the brief: Stories, the seven civic types and City Theme. Intercept shell
switching and in-app navigation; handle browser unload/history with the
capabilities of the browser and verify actual behavior. Do not auto-save. If a
surface cannot reliably warn, do not activate context switching on that
surface. Existing unsaved work must never be treated as saved by a shell move.

## City Context rollout plan

1. **P0/P1 preparation:** inventory route-to-city resolution, the authenticated
   city list, and all specified dirty editors. Shell identity and page titles
   may be consolidated without exposing a selector or changing scope.
2. **P3:** complete and test dirty-state integration, including Story and
   Theme editors. A non-interactive context display may ship only if it
   accurately reflects the URL and does not imply a functioning selector.
3. **P4 atomic activation:** provide an authorized city list and validated
   slug/ID mapping; introduce selector, URL synchronization, account-specific
   initialization, missing-assignment warnings, and the corresponding landing
   behavior together. CEO/platform can select Global or any city;
   CITY_ADMIN can select only assigned cities. Initialize CITY_ADMIN from
   `primary_city_slug` when valid; show the brief's incomplete-account state
   rather than silently choosing the first assigned city. Do not alter login
   authentication. Add create/edit user warnings without making incomplete
   account creation invalid.
4. **URL and switching:** an authorized city-bearing URL overrides saved
   selection; validate assignment and resolve the slug or ID before updating
   context. Global represents cross-city oversight, not a city edit or
   ingestion target. Reject or show an explicit unavailable state for unknown,
   removed or unassigned cities. Warn Stay/Leave for unsaved edits; no
   auto-save. Verify reload, deep link, back/forward and any chosen persistence
   across tabs; never let stale persisted context override a city-bearing URL.
5. **Consumers:** activate each consumer only with its own scope, stale-data
   and dirty-work tests. Until then, the selector must not imply that an
   unchanged global screen is city-filtered. A Global destination must remain
   honestly labeled as global.

Browser unload and history prompts are subject to browser restrictions; release
acceptance requires demonstrated behavior on supported browsers, not an
assumption that a custom prompt can always be displayed.

## City Theme integration plan

After P4 and theme dirty-state protection:

1. Reuse the existing theme editor and theme API. Add a city-aware entry using
   the selected city's verified ID; preserve the existing CEO URL and global
   theme under platform settings.
2. Provide an assigned CITY_ADMIN entry without relying on the CEO-only
   layout. Validate city access server-side and retain draft-write versus
   CEO/platform publish restrictions. Coordinate entry, server-side city
   validation and role-appropriate controls in one release. Direct API
   publication by CITY_ADMIN must continue to be rejected.
3. Do not claim a distinct draft submission feature until the contract-to-code
   gate above is resolved. No theme states or permission redesign are assumed.
4. Test assigned/unassigned cities, both privileged roles, draft save, publish
   denial, URL precedence, dirty switching, global theme separation, API
   failures and existing published/draft data. Roll back the entry and UI
   together; retain stored drafts and audit records.

## Ingestion integration plan

P5B is a separate, higher-risk release after P4:

- The shell city becomes the default and ultimately the sole selector. Global
  requires explicit city selection before any operation.
- Bind active boundary, geometry, box, preparation, review, batch and
  confirmation to the selected city. A switch with active ingestion work
  requires the brief's explicit clear-and-continue confirmation; do not
  silently retarget. Guard shell navigation, browser history and any other
  switch entry point, including while dialogs or review requests are active.
- Scope and clear stale data, dialogs and selections on a confirmed switch;
  ignore stale asynchronous responses. An already-submitted operation remains
  bound to its original city, and its result is attributed to that city.
  Cancellation or navigation does not imply a server-side operation was undone.
- Confirm target city on prepare, register and import. Verify selected
  preparation, batch, Place and boundary belong to the intended city; preserve
  existing server-side validation, authorization and audit behavior. Remove
  the local selector only in the same release as these protections.
- Test authorized two-city switching, rapid A/B/A changes and delayed
  responses, Global, unassigned cities, active preparations, confirmations,
  concurrent review/import, failed or unconfirmed requests, and mismatched
  city/boundary/resource IDs. Exercise existing
  [route tests](tests/osm-ingestion-routes.test.cjs) and
  [database integration tests](tests/osm-ingestion.integration.sql) against an
  isolated test database, not production.

## Validation and rollback plan

Each release requires a named baseline and a go/no-go review. Automated tests
supplement browser and authorization checks; no production writes are used as
test fixtures. Validate existing login, logout, callback, password flow,
admin access, P0.1 controls and unchanged Story governance as relevant to the
affected route. Run `npm run build` and the relevant existing Node test files;
run database integration tests only with the repository's isolated fixture and
test database. Record failures and do not call a release validated when a
required environment is unavailable.

| Phase | Validation gate | Rollback point and principal risk |
|---|---|---|
| P0 Baseline | Snapshot release SHA, worktree/P0.1 inclusion, deployment/configuration and test results. Confirm known broken links and role behavior. | No application deployment. Risk: incorrect baseline makes later rollback incomplete. |
| P1 Shell | Exactly one shell per affected page; correct titles, role, guards, login/logout, redirects, mobile navigation, error states; verify no public page gains an admin shell. | Redeploy pre-P1 application artifact as one unit. Risk: nested/missing shell or altered access. |
| P2 Navigation | Test every changed link and active state per role and scope, including direct links and denial. Do not claim blocked destinations work. | Redeploy pre-P2 artifact or disable the navigation change. Risk: broken links or unintended exposure. |
| P3 Civic/dirty guards | Per-slice tests above; all required editor dirty guards before P4, including Story and Theme. Validate P0.1 UI and existing audit/authorization. | Roll back only the affected slice to its prior artifact/flag, retaining unrelated slices and data. Risk: changing public behavior or losing edits. |
| P4 Context | All role/default/URL/assignment/Global cases, user warnings, dirty edits, back/reload and supported browsers; no city data or actions mislabeled. | Disable context atomically and redeploy pre-P4 landing and navigation together. Retain any saved preference only if the previous release ignores it; do not mutate assignments. Risk: wrong-city scope and lost edits. |
| P5A Theme | Role, city, dirty state, draft/publish and global-theme checks listed above. | Disable/redeploy the theme entry and UI together; preserve persisted drafts. Risk: unintended publish or wrong-city draft. |
| P5B Ingestion | Two-city race, resource ownership, operation confirmation, API/database authorization and audit tests listed above. | Disable the integration and restore the pre-P5B ingestion selector and page together. Never undo, delete or retry batches/boundaries automatically; reconcile in-flight or unconfirmed work by original city and audit IDs. Risk: wrong-city operations. |
| P6 Remaining consumers | Per-destination city filtering and role enforcement; no cross-city leaks, missing links or unguarded actions. | Disable or revert that consumer's integration independently. Risk: presenting global data as city-scoped. |
| G1/G2, if separately authorized | Complete role matrix, direct API/RPC bypass and regression tests; verify deployed database definitions and migration state. | Follow an approved application/database compatibility rollback, including a tested compensating migration if needed. Do not automatically reverse recorded business actions or audit logs. Rolling back G1 may restore a known CEO-protection gap: disable affected user-management entry points and record the security exception rather than silently exposing it. |

If a database migration is needed for G1/G2, record its exact version and test
both forward and compensating paths before deployment. An application rollback
alone is not evidence that database authorization was reverted; never remove
or rewrite audit history as a rollback shortcut.

## Recommended implementation roadmap

| Phase | Purpose and expected changes | Dependency and deployment |
|---|---|---|
| **P0 — Baseline** | Capture the real release state, destination/role matrix and focused regression harness. | First; independently deployable as tests/documentation only. |
| **P1 — Shell ownership** | Consolidate protected, CEO and platform ownership; remove duplicate wrappers and preserve URLs, guards and titles. Integrate other unshelled admin areas only after access verification. | After P0. Each owner and its page-level removals ship together. |
| **P2 — Navigation repair** | Fix verified static links and role-aware presentation without inventing city features. | Recommended after P1; safe static repairs can deploy independently before it. |
| **P3 — Civic shell and edit protection** | Pilot Places, then other civic slices; add dirty-edit integration for all specified civic, Story and Theme surfaces. | After baseline; P1 is recommended. Civic shell slices can precede P4. Each slice deploys independently; P4 is gated on complete dirty protection. |
| **P4 — City Context** | Activate selector, authorized city mapping, URL precedence, primary-city initialization, valid incomplete-account state and switching safeguards. | After P1/P3 and role/destination validation. Context, landing and corresponding navigation must ship as a coordinated release. |
| **P5A — City Theme** | Add verified city-scoped entry and role-appropriate draft controls; preserve publication permissions and global theme separation. | After P4 and theme dirty protection; independent of P5B. Submission remains blocked as described above. |
| **P5B — Ingestion** | Adopt City Context and remove competing selector with full operational safety. | After P4; independently deployable from P5A, but all P5B safety and selector changes ship together. |
| **P6 — Remaining destinations** | Integrate existing verified city-scoped contributors, media, safety, settings and dashboard destinations where available; track missing functionality separately. | After relevant context and authorization checks. No feature or permission expansion without separate approval. |
| **G1/G2 — Governance gates** | Enforce the approved CEO-protection and civic-authority rules across applicable server/database paths. | Separate explicit authorization; may proceed independently of shell phases. G1 gates expanded platform user management; G2 gates CEO/platform civic approval controls and claims. |

The detailed validation and rollback for every phase is in the preceding
table. No phase grants permission to start the next one.

## Required answers

1. **Safest first implementation phase:** P0, establishing an accurate
   baseline and regression harness. P1 is the first production UI phase.
2. **Independent fixes:** verified static broken links, duplicate shell
   cleanup within a route owner, and separately authorized governance work
   can be released independently when their own guard and regression gates
   pass. A wrapper move and its matching wrapper removal are one unit.
3. **Coordinated deployments:** ownership moves with wrapper removal; P4
   context with landing, URL and unsaved-work protections; each context-aware
   consumer with its scope protections; P5B with removal of its local selector;
   and any new authority control with its server/database enforcement.
4. **Highest risk:** P5B ingestion, because it combines persistent context,
   asynchronous cross-city work and consequential writes. P4 is also high
   risk because it changes scope and navigation across multiple editors.
5. **Civic integration before context:** yes, using existing city-bearing URLs
   and unchanged access/workflow behavior, with route-boundary verification.
6. **Navigation before shell consolidation:** yes for verified static links;
   city-derived destinations and missing features require their stated gates.
7. **Recommended deployment sequence:** P0 → P1 → P2 → P3 → P4 → P5A/P5B
   independently → P6. G1/G2 proceed only with separate authorization and
   must clear their specific exposure gates.

No implementation was performed during this phase.

This document defines the implementation sequence and rollout strategy for Unified Admin Shell only.

All behavioral decisions are inherited from CITY_CONTEXT_DECISION_BRIEF.
