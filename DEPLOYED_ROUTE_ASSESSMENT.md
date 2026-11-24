# Deployed route assessment

## What repository evidence can establish

Next App Router `page.tsx` and `route.ts` files establish **source-level
routes**, subject to builds, deployment configuration, host routing,
authentication and runtime dependencies. Links and redirects establish intended
navigation, not successful production requests. “Reachable” below means
source-routed and potentially reachable under those conditions, not externally
verified.

[Architecture documentation](docs/ARCHITECTURE.md) describes the admin UI as
deployed via Vercel. It does not establish the active deployment's commit,
route manifest, host rules or traffic. The user reports successful production
admin, ingestion, content and workflow activity; individual URLs, versions,
sessions and dates were not independently verified. Therefore deployment of
each route family remains **unconfirmed**, even where use is reported at a
feature level.

| Family | Repository evidence of active routing / reachability | Deployment assessment |
| --- | --- | --- |
| Admin landing `/admin` | [`app/admin/page.tsx`](app/admin/page.tsx) routes users by admin role. | Intended admin entry; exact deployed revision and traffic unverified. |
| Dashboard `/admin/dashboard` | [Dashboard page](<app/admin/(protected)/dashboard/page.tsx>) and admin landing redirect exist. | Intended platform-admin route; deployment unverified. |
| CEO `/admin/CEO/*` | [CEO layout](app/admin/CEO/layout.tsx), [dashboard](app/admin/CEO/page.tsx), and [navigation](components/admin/AdminNav.tsx) identify role-guarded routes. | Intended CEO routes; deployment and per-route usage unverified. |
| Ingestion `/admin/ingestion`, `/api/admin/ingestion/*` | [Ingestion page](<app/admin/(protected)/ingestion/page.tsx>) and API handlers exist; navigation links the page. | User reports successful ingestion; exact route, revision and session conditions unverified. |
| City admin `/admin/city/:cityId/pages/*`, `/admin/cities/:id/*` | [City layout](<app/admin/city/[cityId]/layout.tsx>) checks access; actual route files exist for pages and settings. Some navigation links need not correspond to existing pages. | Source-routed where files exist; deployed coverage and usage unverified. |
| Settings `/admin/platform/settings`, city settings | Page and route files exist; [navigation](components/admin/AdminNav.tsx) links platform settings. | Intended admin function; exact routes and deployment unverified. |
| Civic editor `/:citySlug/{places,events,moments,neighborhoods,eras,artifacts,entities}/*` | Local page files and civic mutation hooks/routes exist; root layout is shared. Some workflow UI edits are currently uncommitted. | User reports successful workflow transitions, not which revision/routes. Do not equate current worktree with deployed UI. |
| Authentication `/login`, `/admin/login`, `/set-password`, `/auth/callback` | Corresponding local pages/handler exist; login and invitation code link or redirect between them. | Source-routed; deployed path coverage and use unverified. |
| Root `/`, local public and city pages | Local pages and root/public layouts exist. | Source-routed; presence does not prove production exposure or assign these routes to another repository. |

No deployment manifest or live route probe was used. The user's successful
operations are material counterevidence to a universal outage, but not proof
that these exact paths or the refresh edge case are unaffected.

The separate `electrumbroadcasting-city` repository is out of scope and was not
examined.
