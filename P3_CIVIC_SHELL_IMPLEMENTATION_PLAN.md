# P3 Civic Shell Implementation Plan

Status: planning only, 2026-11-28. Workspace source was reviewed at `39b1a32`;
this is not a production deployment or runtime-access audit. P1, P2 and P2
reconciliation are accepted as complete for this planning request. The
[city-context brief](docs/CITY_CONTEXT_DECISION_BRIEF.md) and
[unified-shell plan](UNIFIED_ADMIN_SHELL_IMPLEMENTATION_PLAN.md) remain
authoritative; no phase is authorized by this document.

## Scope And Boundaries

Plan URL-preserving shell integration for the seven civic list/create/edit
surfaces. Public object detail routes must remain outside an admin-only shell.
No City Context selector, primary-city initialization, persistence or URL
synchronization is part of P3. Theme integration is P5A, ingestion integration
is P5B, and AUTH-001 remains deferred. Do not change authentication, existing
permissions or lifecycle transitions. Story editorial governance is separate
from civic governance. Dirty-state instrumentation of existing Story and Theme
editors is a prerequisite for P4, not permission to redesign those workflows.

P3 can use the city slug already in a URL to preserve that URL; it must not
treat a slug or shell presence as authorization. Preserve current server and
database checks, direct API access outcomes, and public access behavior. If
the proposed shell cannot do so, block that slice pending explicit authority;
do not add a protective redirect under the guise of presentation.

## Surface Inventory

For brevity, `{city}` denotes `/{citySlug}` and `{slug}` the type-specific
slug. Each list, create and edit path below is backed by an existing `page.tsx`
under `app/[citySlug]`; view/detail is `{city}/{type}/{slug}`. These are
distinct from generic protected `/admin/{type}` table modules. Root layout
provides branding but no `AdminShell`; there is no city-slug layout, and
middleware matches `/admin/:path*`, not these paths. Browser reads are subject
to their existing Supabase session/RLS behavior; lack of a page-level guard is
not proof that all underlying data is publicly readable.

| Type | List / create / edit URLs | Existing guards and lifecycle controls | Editable state and readiness |
| --- | --- | --- | --- |
| Places | `{city}/places`, `{city}/places/create`, `{city}/places/{slug}/edit` | List uses `/api/admin/civic-places/access` for create/edit visibility; edit loads `/api/admin/civic-places/{id}` actions. Dedicated guarded mutation API provides approve, hide and restore. Client list/create/edit reads use Supabase. | Form metadata, coordinates, years and neighborhood; panorama link. Smallest end-to-end pilot, but page access boundary must be demonstrated first. |
| Events | `{city}/events`, `{city}/events/create`, `{city}/events/{slug}/edit` | No shared page guard; browser reads plus shared `useCivicCreate`/`useCivicEdit` guarded object API. Edit exposes returned approve/hide/restore controls. | Metadata, date-driven automatic plus manually selected eras, and graph relationships; metadata and relationships save separately. Ready only after shell boundary and partial-save tests. |
| Moments | `{city}/moments`, `{city}/moments/create`, `{city}/moments/{slug}/edit` | No shared page guard; shared guarded civic object API and lifecycle controls. Typed relationships have a separate guarded relationship endpoint; graph links use the existing client. | Time, media, places, neighborhoods, eras and graph links; multiple independent saves and unconfirmed retry key. Highest risk; keep an independent wave. |
| Neighborhoods | `{city}/neighborhoods`, `{city}/neighborhoods/create`, `{city}/neighborhoods/{slug}/edit` | No shared page guard; shared guarded civic object API and lifecycle controls. | Name, slug and description; no relationship editor on these forms. Panorama link. Relatively simple shared-hook consumer after pilot. |
| Artifacts | `{city}/artifacts`, `{city}/artifacts/create`, `{city}/artifacts/{slug}/edit` | No shared page guard; shared guarded civic object API and lifecycle controls. | Metadata, media and graph relationships to events/entities/stories; separate relationship save and partial failure. Panorama link. Requires relationship and media coverage. |
| Entities | `{city}/entities`, `{city}/entities/create`, `{city}/entities/{slug}/edit` | No shared page guard; dedicated `/api/admin/civic-entities` client/service and shared lifecycle controls. | Metadata, era, uploads/media and graph relationships; separate create/edit and relationship handlers with unconfirmed states. Panorama link. Requires its own tests rather than assuming generic-hook parity. |
| Eras | `{city}/eras`, `{city}/eras/create`, `{city}/eras/{slug}/edit` | No shared page guard; shared guarded civic object API and lifecycle controls. | Name, slug, description and year range; no relationship editor on these forms. Relatively simple shared-hook consumer. |
| Stories | `{city}/stories`, `{city}/stories/create`, `{city}/stories/{slug}/edit`; separately `/admin/stories`, `/admin/stories/new`, `/admin/stories/{id}/edit`, and `/admin/CEO/stories`. | City-slug pages have no shared shell/page guard and use direct Supabase/RLS paths. Protected admin Story pages use the existing protected shell and `getAdminContext`; CEO Stories use the CEO shell. Story controls are editorial, not `CivicLifecycleControls`. | Story metadata, body, media, sponsor, publishing/freeze and relationships vary by editor. The protected new page contains unimplemented field handlers; do not claim it works or fix it as a side effect. Shell integration of city Story routes may be deferred, but every in-scope Story editor must have demonstrated dirty protection before P4. |

The API role matrix for existing civic mutation services is CEO,
PLATFORM_ADMIN and assigned CITY_ADMIN for create/edit; only CITY_ADMIN may
approve; CEO and CITY_ADMIN may hide/restore. State and publication flags also
gate the actions. Preserve the actual server/RPC response and denial behavior;
do not imply the future G2 authority has shipped. Relationship write paths
have their own current authorization/RLS and are not proven equivalent to
those metadata APIs. See [civic mutations](lib/admin/civicObjectMutations.ts),
[Place mutations](lib/admin/civicPlaceMutations.ts), and
[Entity mutations](lib/admin/civicEntityMutations.ts).

## Pilot And Shared Patterns

**Pilot: Places**, as required by the authoritative sequence. It has a small
metadata form, an explicit list access probe, a dedicated lifecycle API and a
panorama link, with no relationship selector on its create/edit forms. It
exercises URL preservation, status/permissions and existing ingestion-to-Place
navigation while limiting relationship-save blast radius. Its dedicated API
and absence of a general unconfirmed-state UI mean it must not be used as
evidence that other types share identical behavior. First establish the actual
anonymous, assigned/unassigned and privileged route behavior; its URL boundary
is a release blocker, not a reason to change access.

Shared structural patterns are root-only city-slug pages, client-side city
lookup, list/create/edit navigation, and the shared
[lifecycle control](components/admin/CivicLifecycleControls.tsx). Events,
Moments, Neighborhoods, Artifacts and Eras use
[useCivicObjectMutation](hooks/useCivicObjectMutation.ts). Neighborhoods and
Eras are the simpler metadata-only consumers; Events, Moments and Artifacts
also have relationship editors. Entity and Place have separate clients and
must be integrated explicitly. Do not rewrite mutation or RLS paths merely to
make shell integration uniform.

**Highest-risk object: Moments.** Its typed place/neighborhood/era snapshot,
independent civic graph writes and in-memory idempotency/retry state can
produce partial or unconfirmed outcomes. Entity and Artifact media/relationship
operations are also high risk. The existing Moment cancel confirmation covers
one pending-retry case, not a general unsaved-work guard.

## Dirty-Edit Protection Design

There is no general `beforeunload` or unsaved-navigation guard in the reviewed
application. Each future editor adapter should report independently tracked
state to one shell-compatible navigation coordinator:

1. Capture the loaded or initial **persisted** baseline per form and compare
   normalized current metadata, relationship selections, media inputs and
   locally edited workflow fields. Track separate baselines for separately
   saved portions; revert-to-baseline should clear only that portion. Loading,
   errors, focus changes and server-provided status changes are not edits.
2. Register each dirty source with a stable editor/record/city identity;
   unregister on unmount without assuming the data was saved. Aggregate all
   sources, including child controls and invalid/uncommitted text, not just
   the last successfully parsed object. Theme currently has `isEditing` for
   its draft but JSON-array inputs also hold local text and parse errors, which
   must be accounted for before P4.
3. Keep `clean`, `dirty`, `saving`, `partially saved` and `outcome
   unconfirmed/retry pending` distinguishable. Clear a portion only after its
   own confirmed persisted result; don't clear relationship dirtiness on a
   metadata save, infer success from navigation, or retry ambiguous mutations
   automatically. Preserve created IDs and Moment retry keys while the user
   stays; warn that leaving may lose retry state and requires reconciliation.
4. Intercept app links, shell navigation, editor cancel, programmatic pushes,
   relevant panorama/view links, and lifecycle actions that navigate or risk
   discarding work. Offer Stay/Leave without saving. A successful explicit
   save may navigate only when the relevant work is confirmed; do not
   auto-save, duplicate a lifecycle prompt, or reinterpret a transition as a
   form save. An already-submitted operation may still complete after leaving.
5. Test browser back/forward, refresh, tab close and cross-origin navigation.
   Use the browser's native unload warning where supported; custom text and
   history cancellation cannot be assumed portable in Next.js 14. If a
   supported browser or navigation path cannot reliably protect edits, block
   P4 activation on that surface and document the limitation.

Per-editor adapters must cover: Place form and neighborhood; Event metadata,
era selections and graph links; Moment metadata, spatial/era/graph selections,
partial saves and retry key; Neighborhood/Era metadata; Artifact metadata,
media and graph; Entity metadata, media/uploads, era and graph; both city and
protected Story create/edit variants, including publish/freeze fields and
relationship state; and existing Theme draft plus raw local input. Media or
relationship writes already committed separately cannot be undone by leaving.
Use the existing controls and identity semantics; do not introduce new
workflow states or change Story/Theme authority in this instrumentation.

## Rollout, Gates And Rollback

Before each independently deployable wave, capture the release artifact/SHA,
worktree inclusion, flags, configuration and deployment ID. No production
writes as test fixtures. Route-group moves and their matching wrapper ownership
changes deploy and roll back together. Confirm Next.js route-group design in
the actual route manifest: list/create/edit must each have exactly one shell,
while `{city}/{type}/{slug}` remains the existing public detail route. Avoid a
parent layout that captures both edit and public detail; block if route-group
collision or access parity cannot be demonstrated.

| Wave | Scope and affected file candidates | Go/no-go and independent rollback |
| --- | --- | --- |
| P3.0 Baseline | Route/role fixtures, browser harness, exact ownership/access matrix; no route or behavior change. | Record existing anonymous/authenticated behavior, P0.1 and known failures. Roll back tests/flags only; no data change. |
| P3.1 Place pilot | `app/[citySlug]/places/{page.tsx,create/page.tsx,[placeSlug]/edit/page.tsx}` and any URL-preserving route-group shell owner; pilot guard adapter and tests. Do not move detail into the owner. | Place-specific matrix below plus public/direct URL, role and mobile checks. Redeploy pre-pilot artifact or disable its isolated wrapper and adapter together; retain all saved data and logs. |
| P3.2 Shared protection pattern | Extract only the demonstrated shell/dirty coordination from pilot; adapters for the pilot and tests. No unrelated object or workflow changes. | Re-run pilot and navigation/unconfirmed cases; version/flag shared behavior. Roll back together with pilot adapter only if no later wave depends on it; otherwise first disable/revert dependent waves. Never leave incompatible providers/consumers deployed. |
| P3.3 Civic slices | Independently release Events, Moments, Neighborhoods, Eras, then Artifacts and Entities, matching the authoritative grouping. Each slice touches its own `app/[citySlug]/{type}` list/create/edit, its adapter and tests, plus a shared owner only where it can be rolled back safely. | Run common and type-specific tests for each slice before release; roll back that slice's wrapper, route relocation and adapter as one unit. Preserve prior released slices, URLs, persisted relationships, retry/audit history and data. Shared infrastructure cannot be rolled back underneath active consumers. |
| P3.4 Story evaluation and cross-editor protection | Evaluate both city-slug Story editors and already-shelled protected Story editors, plus existing Theme editor dirty-state registration. Candidate files: `app/[citySlug]/stories/{create,[storySlug]/edit}`, `app/admin/(protected)/stories/{new,[id]/edit}`, `components/admin/themes/{ThemeEditor.tsx,ThemeState.ts}` and tests. | Story shell integration may remain deferred beyond P3; do not add civic controls or alter Story publishing. Dirty protection for all applicable Story and Theme editors remains mandatory before P4. Pre-existing broken Story handlers block validation of that flow until separately resolved; do not silently fix it here. Roll back each adapter independently without changing saved editorial/theme data or governance. |

In each wave, a flag must actually isolate the affected owner/adapter if used;
otherwise redeploy the recorded artifact. Rollback never undoes or retries
committed creates, lifecycle changes, uploads or relationships. Reconcile
ambiguous in-flight operations against the original city and audit records.

## Validation Matrix

For **every** object and every wave, test in isolated fixtures: list, create,
edit/save and error/empty/loading states; current role and assignment matrix
(CEO, PLATFORM_ADMIN, assigned/unassigned CITY_ADMIN, EDITOR, anonymous and
inactive); direct API and page URLs including denial; browser Supabase/RLS
reads; pending/unpublished creation; currently permitted approve, hide and
restore plus invalid transitions and denials; unchanged audit IDs/state;
single shell/title; list/create/edit/view, deep link/reload/back, mobile and
desktop, and public detail without an admin shell. Verify existing return
targets, accessible controls, panorama links where present, and no new city
context or authority. Use actual current permissions, not the desired G2
matrix. Test no changes on canceled/failed actions and no silent data loss on
dirty navigation, lifecycle, unload, partial saves and ambiguous responses.

| Object | Additional create/edit, relationship and workflow checks |
| --- | --- |
| Places | Validate coordinate/year/neighborhood values, action probe and visibility, separate Place API and role/state checks; view/edit, panorama manager and ingestion-origin navigation. No relationship editor exists on these forms. |
| Events | Manual/automatic era associations, graph targets, metadata versus link save, denied/partial delete-insert failures and retry without duplicate creation; panorama link. |
| Moments | Time validation; typed places/neighborhoods/eras and graph targets; partial success across the two relationship mechanisms, stale snapshots, unconfirmed outcome, same-key retry, blocked changed retry and leave/stay behavior. |
| Neighborhoods | Metadata-only create/edit, lifecycle and panorama navigation; verify no relationship operation is assumed. |
| Artifacts | Media fields and graph links; independent metadata/relationship saves, failed or partial relationship writes and retries; panorama link. |
| Entities | Dedicated API response and action flags, uploads and media state, era and graph associations, partial save, unconfirmed outcome and retry; panorama link. |
| Eras | Year range and metadata create/edit, lifecycle, list/view navigation; verify no relationship editor is assumed. |
| Stories, separate gate | Test each existing editor's actual editorial create/edit/publish/freeze and relationship behavior and denials, including pre-existing failures. Do not test civic approval as a Story operation. Confirm dirty guards on both route families before P4; do not claim protected create works while its handlers throw. |
| Theme, separate gate | Verify local draft and invalid JSON text dirty detection, save/publish failure and confirmation, stay/leave and unload. Preserve current theme controls and permissions; city-aware Theme integration remains P5A. |

Required regression gates: `npm run build`, relevant `node --test` civic object,
Entity, Moment, panorama/hotspot, ingestion and authentication suites, plus
new isolated browser tests for route boundaries, role/assignment denial and
dirty navigation. Run database integration checks only against isolated
fixtures when available. Run Story and Theme tests or add focused coverage
before their P4 gate; existing tests are not proof of full browser behavior.
Validate login, logout, callback, password behavior and P0.1 controls remain
unchanged. A missing environment or failing required check blocks that release;
record the limitation instead of declaring the gate passed.

## P4 Readiness

P4 remains unauthorized. Before its later activation, demonstrate dirty-edit
protection across **all seven civic types, all applicable Story editors and
Theme**, including route transitions, supported-browser history/unload and
partial/unconfirmed writes; resolve or explicitly block any untestable editor.
Validate assignment and route/slug mapping, URL precedence, shell ownership,
role and direct-link denials, dirty-switch Stay/Leave and unchanged workflow
permissions. Context, landing and corresponding navigation must then be
authorized, validated and released together; no P3 slice implements them.

No implementation was performed.

This document defines the rollout strategy for Civic Shell Integration only.

P4 City Context remains unauthorized.