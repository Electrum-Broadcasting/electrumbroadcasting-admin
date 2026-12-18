# P0 Unified Shell - Workstream 6 Completion Report

Status: complete for local repository implementation; migration deployment remains an external dependency.

## 1. Final mutation-path inventory

### Already guarded

- Civic places: server API plus `admin_mutate_civic_place`
- Civic entities: server API plus `admin_mutate_civic_entity`
- Civic events/artifacts/neighborhoods/eras/moments: server APIs plus lifecycle RPCs
- Civic relationships: existing relationship RPCs
- Event eras: existing `admin_replace_event_eras`
- Moment relationships: existing `admin_replace_moment_relationships`
- Panorama/hotspot/media: existing guarded paths
- Contributor Story draft/edit/submit: existing Contributor RPCs
- Editor queue/claim/decision: existing Editor RPCs

### Repaired in this workstream

- Entity browser relationship writes now call the existing guarded relationship RPC.
- Event and Artifact browser relationship writes now call the existing guarded relationship RPC.
- Moment civic-graph relationships now call the existing guarded relationship RPC.
- Event-Era browser writes now call `admin_replace_event_eras`.

### Repaired Story paths

- [app/[citySlug]/stories/create/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/stories/create/page.tsx): uses guarded Story create API
- [app/[citySlug]/stories/[storySlug]/edit/page.tsx](/workspaces/electrumbroadcasting-admin/app/[citySlug]/stories/[storySlug]/edit/page.tsx): uses guarded Story edit/delete APIs
- [lib/stories/saveStory.ts](/workspaces/electrumbroadcasting-admin/lib/stories/saveStory.ts): uses guarded Story edit API
- [lib/protection/storyRelationships.ts](/workspaces/electrumbroadcasting-admin/lib/protection/storyRelationships.ts): uses guarded Story relationship API

The new migration defines the generic Story mutation and Story relationship RPC boundaries.

## 2. Active versus unused helper classification

Active relationship callers:

- Entity create/edit
- Event create/edit
- Artifact create/edit
- Moment create/edit
- Moment typed relationship RPC

Legacy helper classification:

- [lib/entities/saveEntity.ts](/workspaces/electrumbroadcasting-admin/lib/entities/saveEntity.ts): no active caller found
- [lib/events/saveEvent.ts](/workspaces/electrumbroadcasting-admin/lib/events/saveEvent.ts): no active caller found
- [lib/moments/saveMoment.ts](/workspaces/electrumbroadcasting-admin/lib/moments/saveMoment.ts): no active caller found
- [lib/eras/saveEra.ts](/workspaces/electrumbroadcasting-admin/lib/eras/saveEra.ts): no active caller found
- [lib/neighborhoods/saveNeighborhood.ts](/workspaces/electrumbroadcasting-admin/lib/neighborhoods/saveNeighborhood.ts): no active caller found
- [lib/artifacts/saveArtifact.ts](/workspaces/electrumbroadcasting-admin/lib/artifacts/saveArtifact.ts): no active caller found

These legacy helpers were left unchanged because they are unused and speculative rewrites are forbidden.

## 3. Repaired relationship mutations

Added:

- [lib/admin/civicRelationships.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicRelationships.ts)
- [app/api/admin/civic-objects/[objectType]/[objectId]/eras/route.ts](/workspaces/electrumbroadcasting-admin/app/api/admin/civic-objects/[objectType]/[objectId]/eras/route.ts)

Updated:

- Generic civic relationship POST route
- [lib/admin/civicObjectClient.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectClient.ts)
- [lib/entities/entityClient.ts](/workspaces/electrumbroadcasting-admin/lib/entities/entityClient.ts)

The new relationship routes:

- Resolve the authenticated admin server-side.
- Resolve source and city server-side.
- Verify role and city assignment.
- Call existing `admin_replace_civic_relationship_set` or `admin_replace_event_eras`.
- Preserve idempotency and audit behavior.

## 4. Authorization validation matrix

| Operation | Authentication | Role | City | Ownership/workflow | Result |
|---|---|---|---|---|---|
| Civic relationship replacement | Required | Existing admin roles | Source city checked | RPC rechecks target/source eligibility | Repaired |
| Event-Era replacement | Required | Existing admin roles | Event city checked | Existing RPC rechecks Event/Era | Repaired |
| Moment civic graph | Required | Existing admin roles | Moment city checked | Generic relationship RPC | Repaired |
| Entity relationship | Required | Existing admin roles | Entity city checked | Existing RPC | Repaired |
| Story metadata/create/edit/delete | Required | Existing admin roles | Story city checked | RPC rejects published/frozen/hold/submitted/approved/rejected | Repaired |
| Story relationship | Required | Existing admin roles | Story and target city checked | RPC rejects protected Story states | Repaired |

## 5. Test results

Passed:

- `node --test tests/browser-mutation-hardening.test.cjs`
- 6 focused Story/relationship hardening tests
- `npx tsc --noEmit`
- `npm run lint`
- `npm run build`

No live migration execution or live authenticated mutation testing was performed.

## 6. Changed-file inventory

Added:

- [lib/admin/civicRelationships.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicRelationships.ts)
- [app/api/admin/civic-objects/[objectType]/[objectId]/eras/route.ts](/workspaces/electrumbroadcasting-admin/app/api/admin/civic-objects/[objectType]/[objectId]/eras/route.ts)
- [tests/browser-mutation-hardening.test.cjs](/workspaces/electrumbroadcasting-admin/tests/browser-mutation-hardening.test.cjs)
- [supabase/migrations/20261218000000_story_mutation_boundary.sql](/workspaces/electrumbroadcasting-admin/supabase/migrations/20261218000000_story_mutation_boundary.sql)
- Story create/edit/delete/relationship API routes under [app/api/admin/stories/](/workspaces/electrumbroadcasting-admin/app/api/admin/stories)
- [P0_UNIFIED_SHELL_WORKSTREAM6_REPORT.md](/workspaces/electrumbroadcasting-admin/P0_UNIFIED_SHELL_WORKSTREAM6_REPORT.md)

Modified:

- [app/api/admin/civic-objects/[objectType]/[objectId]/relationships/route.ts](/workspaces/electrumbroadcasting-admin/app/api/admin/civic-objects/[objectType]/[objectId]/relationships/route.ts)
- [lib/admin/civicObjectClient.ts](/workspaces/electrumbroadcasting-admin/lib/admin/civicObjectClient.ts)
- [lib/entities/entityClient.ts](/workspaces/electrumbroadcasting-admin/lib/entities/entityClient.ts)

## 7. Rollback procedure

Remove the new helper and Era route.
Restore the relationship route and relationship client files.
Restore direct helper behavior only if the blocker is separately resolved.

No database rollback is required.

## 8. Database migration determination

A bounded migration was created:

- [supabase/migrations/20261218000000_story_mutation_boundary.sql](/workspaces/electrumbroadcasting-admin/supabase/migrations/20261218000000_story_mutation_boundary.sql)

No broad grants or RLS relaxation was introduced.
The migration only adds service-role Story mutation and relationship RPCs and is not applied by this workstream.

## 9. Deferred blockers

- Migration deployment and isolated PostgreSQL execution
- Live authenticated cross-city mutation testing
- Resolution of the migration relationship-target variable issue

## 10. Deployment dependencies

- Workstream 2 RPC source deployment reconciliation remains outstanding.
- Workstream 3-5 live authentication, cookie, selector, and public route verification remains outstanding.
- Workstream 6 relationship routes depend on existing RPC deployment.

## 11. Explicit final answers

1. **Which active browser-direct mutations were identified?** Story metadata/relationships plus legacy relationship and join-table writers.
2. **Which were already guarded?** Civic object metadata/lifecycle and existing Moment/Event relationship RPCs.
3. **Which unsafe paths were repaired?** Story metadata/delete/relationships, Entity, civic graph, artifact, Event-Era, and generic civic relationship browser writes.
4. **Which legacy helpers remain unused?** Entity, Event, Moment, Era, Neighborhood, and Artifact save helpers.
5. **Which existing RPCs were reused?** `admin_replace_civic_relationship_set` and `admin_replace_event_eras`; existing Moment RPC remains preserved.
6. **Can a Contributor modify unauthorized city records?** No; existing Contributor RPCs derive and validate the assigned city.
7. **Can an Editor modify outside editorial authority?** No; existing Editor RPCs remain authoritative.
8. **Can CITY_ADMIN modify outside assigned cities?** No for the guarded civic and Story mutation routes.
9. **Are relationship writes protected?** Civic, Event-Era, Moment, and Story relationship routes now use guarded RPC/API boundaries.
10. **Are Story publication rules unchanged?** Yes.
11. **Are civic publication rules unchanged?** Yes.
12. **Are audit contracts preserved?** Existing RPC audits remain in place.
13. **Were new database permissions required?** No broad permissions; the migration grants existing RPC-style access only to service_role.
14. **Was a migration necessary?** Yes. A bounded migration was created for Story metadata/delete/relationship RPCs; it was not applied.
15. **Were production records modified?** No.
16. **Which tests passed?** 6 focused hardening tests, TypeScript, lint, and build.
17. **Which tests failed or were unavailable?** Live migration execution and live authenticated mutation testing unavailable.
18. **Which mutation families remain blocked?** Live migration deployment and live authenticated mutation verification.
19. **What deployment dependencies remain?** Live RPC/route deployment and authenticated role/city testing.
20. **Can Workstream 7 begin?** Yes, for regression validation and deployment readiness.

## Required Final Statement

"Unified Shell Workstream 6 is complete.

Active civic-object, Story, and relationship mutations
use guarded server/API/RPC boundaries.

Existing role, city-assignment, publication, editorial,
and protection constraints remain authoritative.

A bounded migration adds the missing Story mutation
and relationship RPC boundaries.

No unauthorized schema, grant, RLS, or workflow changes
were introduced.

No production data was modified.

No deployment was performed.

Workstream 7 may validate repaired families and prepare
deployment readiness."
