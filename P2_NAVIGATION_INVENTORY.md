# P2 Navigation Inventory

Pre-implementation inventory, 2026-11-28. This is a source and existing
baseline review, not a claim about a deployed revision or live data. The
protected shell requires an active admin; the CEO and platform layouts accept
CEO and PLATFORM_ADMIN, while the city layout also accepts CITY_ADMIN for an
assigned city. Database availability and record-dependent operations are not
established by route existence alone.

| Role and entry | Current destination | Existence and role reachability | P2 decision |
| --- | --- | --- | --- |
| CEO Dashboard | `/admin/CEO` | Page exists; CEO layout accepts CEO. | Retain. |
| CEO Cities, Users, Stories, Contributors, Themes | `/admin/CEO/cities`, `/admin/CEO/users`, `/admin/CEO/stories`, `/admin/CEO/contributors`, `/admin/CEO/themes` | Pages exist under the CEO layout; CEO accepted. | Retain. |
| CEO Safety | `/admin/CEO/safety` | Page exists and explicitly accepts CEO. | Retain global Safety unchanged. |
| CEO Ingestion | `/admin/ingestion` | Page explicitly accepts CEO. | Retain. |
| CEO System Logs, Settings | `/admin/platform/system-logs`, `/admin/platform/settings` | Pages exist; platform layout accepts CEO. | Retain. |
| PLATFORM_ADMIN Dashboard | `/admin` | Redirects to existing `/admin/dashboard`, which accepts platform admins. | Link directly to `/admin/dashboard`. |
| PLATFORM_ADMIN Reset Password | `/admin/reset-password` | No page; accepted reset review records isolated 404. | Remove, without replacement. |
| PLATFORM_ADMIN Ingestion | `/admin/ingestion` | Page explicitly accepts platform admins. | Retain. |
| PLATFORM_ADMIN Cities, City Themes, Places, Stories, Game Scores, Media Assets | `/admin/cities`, `/admin/city-themes`, `/admin/places`, `/admin/stories`, `/admin/game-scores`, `/admin/media-assets` | Pages and generic table renderer exist under protected layout; platform role accepted. | Retain sidebar and dashboard quick links. Media Assets is global, not the missing city Media Library. |
| PLATFORM_ADMIN Admin Users | `/admin/admin-users` | No list page; only an edit redirect exists. Sidebar and dashboard quick link are dead. | Remove both links; do not retarget user management. |
| CITY_ADMIN Dashboard | `/admin/city/{id}` | No page. Assigned-city `/admin/city/{id}/pages` exists and is the existing landing; it is Pages, not a dashboard. | Remove Dashboard; expose existing Pages only in the city Pages shell, which supplies the assigned city ID. |
| CITY_ADMIN Stories, Contributors, Media Library, City Theme | `/admin/city/{id}/stories`, `/contributors`, `/media`, `/theme` | None has a page. CEO contributors/themes are guarded global destinations, not verified city equivalents; generic Media Assets is not verified city-scoped. | Remove these links, without replacement. |
| CITY_ADMIN Safety | `/admin/city/{id}/safety` | No page. Existing `/admin/cities/{id}/safety` is a distinct guarded slug route, not a city-scoped replacement authorized by this phase. | Remove dead sidebar link; do not add a city Safety link. |
| CITY_ADMIN Ingestion | `/admin/ingestion` | Page explicitly accepts CITY_ADMIN. | Retain with or without a city ID. |
| EDITOR Dashboard, Review Queue, My Assignments | `/admin/editor`, `/admin/editor/review`, `/admin/editor/assignments` | No pages; `/admin` redirects EDITOR to login with access-unavailable error. | Remove dead sidebar links; do not change editor workflows. |
| Shell Change password | `/admin/update-password` | Protected page exists; accepted reset review identifies separate action limitations. | Retain unchanged: do not conflate reachable page with functional password recovery. |
| Shell Log out | Server action | Existing logout action, not a route link. | Retain unchanged. |

The role-aware navigation receives a city ID only where the existing shell
owner supplies one. The Safety page supplies a slug rather than the city
layout's ID, so the Pages link is restricted to the city Pages shell. P2 does
not infer a city, alter assignment, or add context.
Route and guard evidence: `AdminNav`, `AdminShell`, `adminTables`, the
protected/CEO/platform/city layouts, and the matching `page.tsx` files.
Nested application workflows and authentication links are outside this sidebar
inventory; the accepted reset review documents the separate broken forgot
password links, which P2 must not alter.