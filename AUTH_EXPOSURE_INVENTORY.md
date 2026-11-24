# Authentication exposure inventory

Assessment date: 2026-11-23. Scope is this admin repository. Exposure means
**potential for the render-time cookie-mutation defect**, not authorization
protection or measured traffic.

## Classification and evidence limits

- **HIGH, conditional:** a repository-routed page has a realistic direct render
  path to the refresh-capable client without middleware refresh. It meets the
  requested high-exposure definition only **if deployed and used with an
  affected session**. No individual deployed route is independently verified.
- **MEDIUM, conditional:** a routed page has the same render dependency but
  middleware normally refreshes first, or a more specific session/error path
  is required. Frequency is unknown; “conditional” does not mean proven rare.
- **LOW:** the specific render-time write is not normally performed in that
  entry point, or the identified helper has no known active caller. This is
  not a measured traffic or general authentication-risk classification.
- **OUT OF SCOPE:** the separately maintained `electrumbroadcasting-city`
  repository, which was not inspected.

All deployment and usage claims are subject to
[DEPLOYED_ROUTE_ASSESSMENT.md](DEPLOYED_ROUTE_ASSESSMENT.md).

## Route families

| Route / entry point | Exposure | Source evidence and conditions |
| --- | --- | --- |
| `/` | HIGH, conditional | [`app/layout.tsx`](app/layout.tsx) and [`app/page.tsx`](app/page.tsx) call [`getBrandSettings`](lib/settings/getBrandSettings.ts), which creates the [shared server client](lib/supabase/server.ts). Not matched by middleware. Expired-session cookie-write error reproduced locally with a synthetic session. |
| `/login` | HIGH, conditional | Local login page inherits the root layout; middleware does not match it. A refresh-requiring cookie can reach the same root-layout client. Login usage or deployed coverage is not measured. |
| `/set-password` | HIGH, conditional | Inherits root layout and its [page](app/set-password/page.tsx) directly calls the server client's `getUser`; middleware does not match. Invitation-path use and deployment are not measured. |
| `/(public)` pages, e.g. `/about` | HIGH, conditional | Root and [public layout](<app/(public)/layout.tsx>) use brand settings; content pages also call `getPublicContent`. These are paths in this repository, not claims about the separate city repository. |
| `/:citySlug/*` civic pages, including editors | HIGH, conditional | The repository's root layout is a render dependency even when a civic editor itself uses the [browser client](lib/supabase/client.ts). Paths are outside `/admin/*`; actual deployment and session-bearing visits are unknown. |
| `/cities/*` | HIGH, conditional | Local route files inherit root layout and are not matched. Their source existence does not prove a successful deployed response or actual use. |
| `/admin`, `/admin/dashboard`, `/admin/CEO/*`, `/admin/ingestion` | MEDIUM, conditional | Middleware covers the path and normal refresh propagation is demonstrated. Admin layouts and pages use the shared client; refresh or removal after middleware remains possible. Synthetic revoked `/admin` returns 500. |
| `/admin/city/:cityId/*`, `/admin/cities/:id/*`, `/admin/platform/settings` | MEDIUM, conditional | Matched admin paths include render-side context/brand dependencies. Safety responses can lose middleware cookies in synthetic tests. |
| `/auth/callback`, `/api/*`, admin Route Handlers and Server Actions | LOW for **this render-only mutation** | These are writable contexts, not Server Component renders. They may independently refresh or fail, and `/api/*` and `/auth/callback` are not middleware-matched. No claim is made that their overall auth risk or traffic is low. |
| [`lib/artifacts/saveArtifact.ts`](lib/artifacts/saveArtifact.ts), [`lib/supabase/public.ts`](lib/supabase/public.ts) | LOW | No repository caller found; not independently proven impossible to invoke externally. |
| `electrumbroadcasting-city` | OUT OF SCOPE | Separate repository; no files or deployment inspected. |

The [scope report](ADMIN_AUTH_SCOPE_REPORT.md) lists individual identified
render callers and shared helpers. The high/medium labels are conditional
architectural exposure, **not estimates of production incident frequency**.
