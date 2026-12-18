# P0 Unified Shell - Workstream 0 Completion Report

Status: verification complete; no repairs implemented.

## 1. Requirements already satisfied

### Canonical identity

Canonical identity verification is complete and already recorded:

- 3/3 `admin_users` rows match `auth_uid = user_id`.
- All 3 `auth_uid` values correspond to `auth.users.id`.
- All 3 `user_id` values also correspond to `auth.users.id`.
- `auth_uid` is the recommended application canonical field.

This verification must not be repeated unless identity drift is suspected.

No identity reconciliation, migration, or production mutation was performed.

### Accepted City Context decisions

The implementation plan remains authoritative and accepted decisions are not reopened:

- URL city context is authoritative.
- Server-managed cookie context is preference only.
- CEO/PLATFORM_ADMIN may use Global.
- CITY_ADMIN/EDITOR use assigned cities.
- Contributors remain bound to their existing assigned city.
- Authorization remains server-side and independent of City Context.
- Existing publication, editorial, Theme, role, public, and contributor contracts remain unchanged.

## 2. Browser-direct mutation classification

### Already guarded

These families have server/API or service-role RPC authorization:

| Family | Existing path | Classification |
|---|---|---|
| Place | `/api/admin/civic-places`, [civicPlaceMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicPlaceMutations.ts) | Guarded by active admin role, city assignment, and `admin_mutate_civic_place` |
| Entity | `/api/admin/civic-entities`, [civicEntityMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicEntityMutations.ts) | Guarded by active role, city assignment, and `admin_mutate_civic_entity` |
| Event | `/api/admin/civic-objects/event`, [civicObjectMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectMutations.ts) | Guarded by active role, city assignment, lifecycle RPC, and audit |
| Artifact | `/api/admin/civic-objects/artifact`, [civicObjectMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectMutations.ts) | Guarded by active role, city assignment, lifecycle RPC, and audit |
| Neighborhood | `/api/admin/civic-objects/neighborhood`, [civicObjectMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectMutations.ts) | Guarded by active role, city assignment, lifecycle RPC, and audit |
| Era | `/api/admin/civic-objects/era`, [civicObjectMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectMutations.ts) | Guarded by active role, city assignment, lifecycle RPC, and audit |
| Moment metadata | `/api/admin/civic-objects/moment`, [civicObjectMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectMutations.ts) | Guarded by active role, city assignment, lifecycle RPC, and audit |
| Event eras | `admin_replace_event_eras` | Guarded relationship RPC, service-role only |
| Civic relationships | `admin_replace_civic_relationship_set` | Guarded relationship RPC, service-role only |
| Moment relationships | `admin_replace_moment_relationships` | Guarded relationship RPC, service-role only |
| Panorama/hotspot/media | Existing guarded API/RPC paths | Guarded as described in the repository migrations |
| Contributor Story draft/edit/submit | Editorial foundation RPCs | Guarded by authenticated contributor identity and `contributors.city_id` |
| Editor queue/claim/decision | Editorial foundation RPCs | Guarded by active Editor role and assigned city IDs |

The following create/edit pages already route metadata through the existing guarded API:

- Entity create/edit
- Event create/edit
- Artifact create/edit
- Neighborhood create/edit
- Era create/edit
- Moment create/edit
- Place create/edit

### Browser-direct mutation paths lacking adequate server routing

These paths write directly from browser code or legacy helpers:

| Path | Direct write | Adequacy |
|---|---|---|
| [app/[citySlug]/stories/create/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/stories/create/page.tsx) | Direct `insert` and `update` on `civic_stories` | **Ungarded for city assignment** |
| [app/[citySlug]/stories/[storySlug]/edit/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/stories/[storySlug]/edit/page.tsx) | Direct `update` on `civic_stories` | **Ungarded for city assignment** |
| [lib/stories/saveStory.ts](/workspaces/electrumbroadcasting-admin/lib/stories/saveStory.ts) | Direct story update by story ID | **Ungarded; used by protected admin Story create/edit wrappers** |
| [lib/protection/storyRelationships.ts](/workspaces/electrumbroadcasting-admin/lib/protection/storyRelationships.ts) | Direct delete/insert on `civic_relationships` | **Ungarded; relationship authorization exists, but browser bypasses it** |
| [lib/entities/entityClient.ts](/workspaces/electrumbroadcasting-admin/lib/entities/entityClient.ts) | Direct delete/insert for Entity relationships | **Ungarded browser write despite existing relationship RPC** |
| [lib/admin/civicObjectClient.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectClient.ts) | Direct delete/insert for civic relationships and legacy link tables | **Ungarded browser writes despite existing relationship and event-era RPCs** |
| [lib/events/saveEvent.ts](/workspaces/electrumbroadcasting-admin/lib/events/saveEvent.ts) | Direct event update and `event_eras` writes | **Legacy helper lacks server route; it is separate from the guarded event page path** |
| [lib/moments/saveMoment.ts](/workspaces/electrumbroadcasting-admin/lib/moments/saveMoment.ts) | Direct Moment insert/update and join-table writes | **Legacy helper lacks server route** |
| [lib/eras/saveEra.ts](/workspaces/electrumbroadcasting-admin/lib/eras/saveEra.ts) | Direct Era update | **Legacy helper lacks server route** |
| [lib/neighborhoods/saveNeighborhood.ts](/workspaces/electrumbroadcasting-admin/lib/neighborhoods/saveNeighborhood.ts) | Direct Neighborhood update | **Legacy helper lacks server route** |
| [lib/entities/saveEntity.ts](/workspaces/electrumbroadcasting-admin/lib/entities/saveEntity.ts) | Direct Entity update and relationship writes | **Legacy helper lacks server route** |
| [lib/artifacts/saveArtifact.ts](/workspaces/electrumbroadcasting-admin/lib/artifacts/saveArtifact.ts) | Server action upsert using `city_slug,slug` | **No evidence of a role/city assignment guard** |

The guarded create/edit pages should not be replaced. The direct paths above, or active callers of them, require bounded remediation.

## 3. Live RLS and grant verification

### Verified live

Live PostgREST verification was read-only and made no mutation:

- Service-role reads succeeded for all affected civic and relationship tables:
  - `civic_stories`
  - `civic_entities`
  - `civic_events`
  - `civic_artifacts`
  - `civic_moments`
  - `civic_neighborhoods`
  - `civic_eras`
  - `civic_places`
  - `civic_relationships`
  - `event_eras`
  - `moment_eras`
  - `moment_places`
  - `moment_neighborhoods`
  - `panoramas`
  - `hotspots`
  - `media_assets`
  - `civic_media_attachments`

- Anonymous reads of civic main tables returned `401 permission denied`:
  - Stories
  - Entities
  - Events
  - Artifacts
  - Moments
  - Neighborhoods
  - Eras
  - Places
  - Panoramas
  - Hotspots
  - Media assets
  - Media attachments

- Anonymous reads of `civic_relationships`, `event_eras`, `moment_eras`, `moment_places`, and `moment_neighborhoods` returned `200` through PostgREST. This proves current anonymous exposure for those zero-row/zero-visible-row probes, but it is not positive proof of authenticated mutation authority.

- Live anonymous calls were denied for the guarded RPCs:
  - `create_contributor_story_draft`
  - `admin_mutate_civic_entity`
  - `admin_mutate_civic_place`
  - `admin_replace_civic_relationship_set`

The live RPC probe used invalid fixture parameters but remained a real read-only authorization probe: the caller was denied before mutation execution.

### Repository-confirmed migration evidence

The migration set confirms:

- Civic mutation RPCs for entity/event/artifact/neighborhood/era/moment are revoked from `PUBLIC`, `anon`, and `authenticated`, and granted only to `service_role`.
- Place mutation RPC execution follows the same service-role-only pattern.
- Relationship replacement and event-era replacement RPCs are revoked from public/client roles and granted only to `service_role`.
- Place table INSERT/UPDATE/DELETE/TRUNCATE are revoked from `authenticated`.
- Editorial Story RPCs grant execute only to `authenticated`, with RPC-internal active role, ownership, AI, hold, freeze, and city checks.
- Story review history and write-token tables are RLS-protected and revoked from client roles.
- Media tables are revoked broadly and use column-limited public/admin RLS.

### Remaining live-grant uncertainty

Live authenticated-role testing was not available because no test credentials or disposable authenticated session are currently established.

Therefore, Workstream 0 cannot claim a live authenticated matrix for table grants. It can close with:

- live anonymous deny/exposure evidence,
- repository migration evidence,
- guarded unit tests,
- and explicit blocker classification for direct paths.

## 4. Invalid-city handling verification

### Existing patterns

The repository has:

- Slug-to-ID lookup in public `[citySlug]` collection/detail pages.
- Slug-to-ID lookup in civic create/edit pages.
- Local `City not found` or `City not found.` UI states.
- Generic `"Not found"` / `"Story not found"` UI states.
- API error classes for city lookup that distinguish `404` and `lookup_failed` in [civicObjectMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectMutations.ts).
- Place mutation lookup that distinguishes lookup failure, city missing, and forbidden in [civicPlaceMutations.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicPlaceMutations.ts).

### Verified gaps

No shared resolver exists across public and administrative surfaces.

Confirmed gaps:

- [moments/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/moments/page.tsx) can render an empty list after city lookup failure or absence.
- [places/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/places/(shell)/page.tsx) can render an empty list after city lookup failure or absence.
- Collection/detail routes mostly return generic `"not found"` text rather than HTTP 404/403/401/5xx semantics.
- Database lookup errors are often collapsed into a missing city or loading-complete state.
- No invalid city is persisted by an existing cookie mechanism, but no cookie mechanism exists yet.
- There is no explicit 401 city-resolution UI across public routes.
- No existing hostname or Oakland fallback is found in public resolution code.

## 5. Mutation-path blockers

### Confirmed blockers

1. Story browser mutations remain unguarded by existing city assignment and role checks.
2. Legacy protected Story helper `saveStory` updates by story ID without a visible city/assignment guard.
3. Relationship browser writes delete/insert relationship tables directly instead of using the existing guarded RPCs.
4. Legacy Entity/Event/Moment/Era/Neighborhood helpers may still write directly even if they are not current active callers.
5. Artifact server-action upsert has no evidence of role/city server authorization.
6. Invalid city lookup does not have a shared typed resolver or HTTP outcome contract.

### Non-blockers

1. The identity fields are currently aligned; no destructive reconciliation is required.
2. Civic object metadata, lifecycle, place, relationship, and editorial RPC foundations already exist.
3. Contributor and Editor RPC authorization foundations already exist and are not to be changed.
4. Publication, Theme, and public contracts do not need schema or workflow changes.
5. The navigation fixture failure is isolated to an incomplete test mock.

## 6. Navigation fixture result

The existing `p2-navigation.test.cjs` failure remains exactly as previously identified:

- `app/admin/platform/layout.tsx` imports `ThemeProtectionBoundary`.
- The test mock set does not provide `@/components/admin/protection/ThemeProtection`.
- The failure occurs before the route guard assertion.

Fix required later:

```text
"@/components/admin/protection/ThemeProtection":
  { ThemeProtectionBoundary: ({ children }) => children }
```

The fixture is not evidence of a City Context role or navigation defect.

## 7. Targeted validation result

Targeted guarded-mutation and shell tests passed 30/31 assertions:

- Event create/edit/lifecycle: passed
- Artifact create/edit/lifecycle: passed
- Neighborhood create/edit/lifecycle: passed
- Era create/edit/lifecycle: passed
- Moment create/edit/lifecycle: passed
- Civic shell identity: passed
- Existing role navigation menus and active-link behavior: passed
- One `p2-navigation.test.cjs` fixture assertion remains failed due to the missing `ThemeProtectionBoundary` mock

Live configured database:

- Identity verified: 3/3 rows aligned.
- No production data or records were modified.

## 8. Workstream 0 formal closure determination

**Requirements newly verified:**

- Civic-object and Story mutation paths classified.
- Existing RPC/API guard coverage identified.
- Direct browser mutation blockers identified.
- Live anonymous RLS/grant deny and exposure evidence collected.
- Invalid-city handling gaps inventoried.
- Navigation fixture failure isolated.

**Remaining blockers:**

- Workstream 1 may begin once the mutation blocker scope is accepted as implementation work in bounded workstreams.
- Live authenticated table-grant matrix remains unavailable without an authenticated test session.
- Invalid-city UI requires a shared resolver foundation in Workstream 1.

**Formal closure:** Workstream 0 is closed for diagnosis purposes.

It is appropriate to recommend authorization to begin:

## Workstream 1 - City Resolver Foundation

Workstream 1 may proceed without reopening accepted decisions, and it may begin read-only foundation work before mutation remediation.

No repair or implementation was performed in this verification.
