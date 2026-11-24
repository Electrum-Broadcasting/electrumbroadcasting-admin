# Admin repository authentication scope

Phase B.0 inventory, 2026-11-23. Repository examined:
`Electrum-Broadcasting/electrumbroadcasting-admin`, HEAD
`fe4ec01e65b019554c9687ab1a9751f1cd3e66f5`. The separate
`electrumbroadcasting-city` repository was not accessed.

**IN SCOPE** means the file exists in this repository and is an application
entry point or an identified dependency. It does not authorize migrating the
file in Phase B. **LEGACY** below means an identified file exists here but no
active import/caller was found. **OUT OF SCOPE** is reserved for files known to
belong only to the separate city repository; no such concrete file was
identified or verified in this workspace.

## Render entry points identified in the review

Each row is **IN SCOPE**: it exists in this repository and its reason is shown.
The public-sounding names below are repository-local paths, not assertions about
the other repository's ownership or deployment.

| File | Reason |
| --- | --- |
| `app/layout.tsx` | Root layout calls `getBrandSettings`. |
| `app/page.tsx` | Home page calls `getBrandSettings`. |
| `app/(public)/layout.tsx` | Public-group layout calls `getBrandSettings`. |
| `app/(public)/about/page.tsx` | Calls `getPublicContent`. |
| `app/(public)/contact/page.tsx` | Calls `getPublicContent`. |
| `app/(public)/faq/page.tsx` | Calls `getPublicContent`. |
| `app/(public)/legal/accessibility/page.tsx` | Calls `getPublicContent`. |
| `app/(public)/legal/privacy/page.tsx` | Calls `getPublicContent`. |
| `app/(public)/legal/terms/page.tsx` | Calls `getPublicContent`. |
| `app/admin/layout.tsx` | Calls `getBrandSettings`. |
| `app/admin/(dashboard)/layout.tsx` | Calls `getAdminContext`. |
| `app/admin/(protected)/layout.tsx` | Calls `getAdminContext` for the shell. |
| `app/admin/(protected)/dashboard/page.tsx` | Calls guard, data helper and server client. |
| `app/admin/(protected)/ingestion/page.tsx` | Calls `getAdminContext`. |
| `app/admin/(protected)/stories/[id]/edit/page.tsx` | Calls context and server client. |
| `app/admin/(protected)/update-password/page.tsx` | Calls `getAdminContext`. |
| `app/admin/CEO/layout.tsx` | Calls the platform-admin guard. |
| `app/admin/CEO/page.tsx` | Calls context and server client. |
| `app/admin/CEO/cities/page.tsx` | Calls context and server client. |
| `app/admin/CEO/cities/[id]/page.tsx` | Calls context and server client. |
| `app/admin/CEO/cities/new/page.tsx` | Calls `getAdminContext`. |
| `app/admin/CEO/contributors/page.tsx` | Calls `getAdminContext`. |
| `app/admin/CEO/safety/page.tsx` | Calls context and server client. |
| `app/admin/CEO/safety/audit/page.tsx` | Calls context and server client. |
| `app/admin/CEO/safety/fraud/[id]/page.tsx` | Calls context and server client. |
| `app/admin/CEO/safety/moderation/page.tsx` | Calls context and server client. |
| `app/admin/CEO/safety/moderation/[id]/page.tsx` | Calls context and server client. |
| `app/admin/CEO/safety/reports/page.tsx` | Calls context and server client. |
| `app/admin/CEO/safety/reports/[id]/page.tsx` | Calls context and server client. |
| `app/admin/CEO/stories/page.tsx` | Calls context and server client. |
| `app/admin/CEO/themes/page.tsx` | Calls context and server client. |
| `app/admin/CEO/themes/[cityId]/page.tsx` | Calls context and server client. |
| `app/admin/CEO/users/page.tsx` | Calls guard and server client. |
| `app/admin/CEO/users/[id]/page.tsx` | Calls guard and server client. |
| `app/admin/CEO/users/[id]/delete/page.tsx` | Calls platform-admin guard. |
| `app/admin/CEO/users/new/page.tsx` | Calls context and server client. |
| `app/admin/cities/[id]/safety/page.tsx` | Calls mixed-context `resolveSafetyCity`. |
| `app/admin/city/[cityId]/layout.tsx` | Calls `getAdminContext`. |
| `app/admin/page.tsx` | Calls `getAdminContext`. |
| `app/admin/platform/settings/page.tsx` | Calls `getAdminContext`. |
| `app/admin/platform/system-logs/page.tsx` | Calls `getAdminContext`. |
| `app/set-password/page.tsx` | Calls server client's `getUser`. |
| `components/admin/TableModulePage.tsx` | Server component calls context and `listRows`. |
| `components/admin/EditRecordPage.tsx` | Server component calls `getRowById`. |
| `app/cities/page.tsx` | Local city route, affected indirectly by root layout. |
| `app/cities/[slug]/page.tsx` | Local city route, affected indirectly by root layout. |
| `app/[citySlug]/places/page.tsx` | Local civic route; root layout is a render dependency. |
| `app/[citySlug]/events/page.tsx` | Local civic route; root layout is a render dependency. |
| `app/[citySlug]/moments/page.tsx` | Local civic route; root layout is a render dependency. |
| `app/[citySlug]/neighborhoods/page.tsx` | Local civic route; root layout is a render dependency. |
| `app/[citySlug]/eras/page.tsx` | Local civic route; root layout is a render dependency. |
| `app/[citySlug]/artifacts/page.tsx` | Local civic route; root layout is a render dependency. |
| `app/[citySlug]/entities/page.tsx` | Local civic route; root layout is a render dependency. |

Other HTML routes in this repository also inherit the root layout; listing a
representative city route does not establish that all route bodies use a server
auth client. Some civic pages use a browser client. No city-repository files
are included or assumed.

## Shared dependencies and writable entry points

All entries in this section are **IN SCOPE** because they exist here. They are
dependencies or writable entry points, not Phase B migration targets.

| File | Reason |
| --- | --- |
| `lib/settings/getBrandSettings.ts` | Render helper creates shared server client. |
| `lib/content/publicContent.ts` | Public render helper creates shared server client. |
| `lib/admin/context.ts` | Shared by renders, actions and route handlers. |
| `lib/admin/guards.ts` | Shared by rendering and writable contexts. |
| `lib/admin/data.ts` | Render reads and action writes use the shared client. |
| `lib/admin/safetyCity.ts` | Used by both a page and API routes. |
| `lib/admin/civicPlaceMutations.ts` | Writable civic routes and admin context. |
| `lib/admin/civicObjectMutations.ts` | Writable civic routes and admin context. |
| `lib/admin/civicEntityMutations.ts` | Writable civic routes and admin context. |
| `lib/admin/momentRelationships.ts` | Writable relationship operations use admin context. |
| `lib/admin/panoramas.ts` | Panorama operations use admin context. |
| `lib/supabase/server.ts` | Both current cookie-backed server clients. |
| `lib/supabase/client.ts` | Browser SSR client. |
| `middleware.ts` | Existing admin matcher and refresh. |
| `app/admin/(auth)/actions.ts` | Writable login and logout actions. |
| `app/auth/callback/route.ts` | Writable OTP callback. |
| `app/set-password/actions.ts` | Writable password action. |
| `app/admin/(auth)/reset-password/actions.ts` | Separate password reset action. |
| `app/admin/update-password/actions.ts` | Separate legacy-cookie password action; exists as application code. |
| `components/admin/cities/actions.ts` | Writable city actions use the action client. |
| `components/admin/CEO/stories/actions.ts` | Writable actions use admin context. |
| `app/admin/CEO/users/actions.ts` | Writable action uses platform-admin guard. |
| `app/admin/CEO/safety/fraud/[id]/review/route.ts` | Writable route uses context and server client. |
| `app/api/content/[id]/flag/route.ts` | Writable route uses both server client exports. |
| `app/api/public/content/route.ts` | Route handler uses the shared server client. |

Additional `/api/admin/*` route handlers identified in the architecture review
use these shared context, guard or client helpers. They remain writable
consumers and are not being migrated.

The following previously identified callers are also **IN SCOPE**: each is a
local Route Handler that directly or indirectly uses the shared client,
context, guard, or safety helper. Being in scope does not authorize an edit.

| File | Reason |
| --- | --- |
| `app/api/admin/cities/route.ts` | Shared server client. |
| `app/api/admin/cities/[id]/route.ts` | Shared server client. |
| `app/api/admin/cities/[id]/contributors/route.ts` | Shared server client. |
| `app/api/admin/cities/[id]/override-logs/route.ts` | Safety-city helper. |
| `app/api/admin/cities/[id]/stories/route.ts` | Safety-city helper. |
| `app/api/admin/assets/upload/route.ts` | Admin context. |
| `app/api/admin/contributors/route.ts` | Admin context. |
| `app/api/admin/contributors/[id]/route.ts` | Admin context. |
| `app/api/admin/ingestion/boundary-preparations/route.ts` | Admin context. |
| `app/api/admin/ingestion/boundary-preparations/[preparationId]/route.ts` | Admin context. |
| `app/api/admin/ingestion/operations/route.ts` | Admin context. |
| `app/api/admin/ingestion/osm/boundaries/route.ts` | Admin context. |
| `app/api/admin/ingestion/osm/runs/route.ts` | Admin context. |
| `app/api/admin/safety/fraud-rules/update/route.ts` | Shared server client. |
| `app/api/admin/safety/overrides/hide-story/route.ts` | Admin context. |
| `app/api/admin/safety/overrides/lock-contributor/route.ts` | Admin context and server client. |
| `app/api/admin/safety/overrides/set-fraud-level/route.ts` | Admin context and server client. |
| `app/api/admin/safety/overrides/set-fraud-score/route.ts` | Admin context and server client. |
| `app/api/admin/safety/overrides/unlock-contributor/route.ts` | Admin context and server client. |
| `app/api/admin/safety/reports/[id]/escalate/route.ts` | Admin context and server client. |
| `app/api/admin/safety/reports/[id]/freeze/route.ts` | Admin context and server client. |
| `app/api/admin/safety/reports/[id]/note/route.ts` | Admin context and server client. |
| `app/api/admin/safety/reports/[id]/resolve/route.ts` | Admin context and server client. |
| `app/api/admin/safety/reports/[id]/suspend/route.ts` | Admin context and server client. |
| `app/api/admin/settings/brand/route.ts` | Admin context and server client. |
| `app/api/admin/settings/content/route.ts` | Admin context and server client. |
| `app/api/admin/settings/features/route.ts` | Admin context and server client. |
| `app/api/admin/settings/permissions/route.ts` | Admin context and server client. |
| `app/api/admin/settings/safety/route.ts` | Admin context and server client. |
| `app/api/admin/settings/system/route.ts` | Admin context and server client. |
| `app/api/admin/stories/moderate/route.ts` | Admin context. |
| `app/api/admin/themes/[cityId]/route.ts` | Admin context and server client. |
| `app/api/admin/users/route.ts` | Admin context and guard. |
| `app/api/system-logs/route.ts` | Admin context. |
| `app/admin/platform/settings/sections/brand/accessibility/route.ts` | Admin context. |
| `app/admin/platform/settings/sections/brand/child-safety/route.ts` | Admin context. |
| `app/admin/platform/settings/sections/brand/logo/route.ts` | Admin context. |
| `app/admin/platform/settings/sections/brand/motion/route.ts` | Admin context. |
| `app/admin/platform/settings/sections/brand/palette/route.ts` | Admin context. |
| `app/admin/platform/settings/sections/brand/typography/route.ts` | Admin context. |

Other related local helpers identified in the review are **IN SCOPE**:
`lib/admin/actions.ts` (action guard and data writes),
`lib/admin/hotspots.ts` (panorama authorization),
`lib/admin/logging.ts` (admin logging),
`lib/admin/storyModeration.ts` (moderation operations), and
`lib/admin/user-management.ts` (admin-user operations). They are not render
client migration targets in Phase B.

## Legacy and out-of-scope findings

| File or area | Category | Reason |
| --- | --- | --- |
| `lib/artifacts/saveArtifact.ts` | LEGACY | Deprecated Server Component helper; repository search found no caller. |
| `lib/supabase/public.ts` | LEGACY | Plain anon client; repository search found no caller. |
| `app/admin/CEO/safety/moderation/[id]/approve.ts` | LEGACY | Not a Next `route.ts` and no import found; the sibling dynamic `route.ts` is the route entry. |
| `app/admin/CEO/safety/moderation/[id]/reject.ts` | LEGACY | Same reason. |
| `app/admin/CEO/safety/moderation/[id]/escalate.ts` | LEGACY | Same reason. |
| `electrumbroadcasting-city` files | OUT OF SCOPE | Separate repository; no concrete file paths were verified here. |

Legacy classifications are based on the current repository search, not proof
that external or dynamically generated consumers do not exist.

## Revised Phase B boundary

Only add an unused render client to `lib/supabase/server.ts`, focused tests,
and the requested reports. Do not change any listed callers, middleware,
routes, authorization, other repositories, or existing writable client
implementations. A later phase must independently evaluate which local public,
city and admin routes are deployed and should be migrated.
