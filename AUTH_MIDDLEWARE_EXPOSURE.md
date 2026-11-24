# Middleware exposure

[`middleware.ts`](middleware.ts) matches `/admin/:path*` and calls
`supabase.auth.getSession()` before continuing. These labels concern refresh
coverage and the render-time cookie defect; they do **not** describe access
control, which is enforced separately.

- **Protected:** matched by middleware; a normal successful refresh has been
  observed to propagate on `/admin` in a controlled test. This is not a
  guarantee for every covered route, response or session.
- **Partially protected:** matched, but an identified branch or mixed route
  family has a material exception.
- **Unprotected:** not matched; writable handlers are distinguished below.

| Route family | Classification | Evidence / qualification |
| --- | --- | --- |
| Admin pages `/admin/*`, dashboard, CEO, ingestion | Protected on normal path | Matcher covers them; a synthetic expired `/admin` request returned a cookie and the render used the refreshed token. A subsequent render-side refresh or removal remains possible, so this is not an absolute guarantee. |
| City admin `/admin/city/:cityId/*` and settings `/admin/platform/*` | Protected on normal path | Matched; only `/admin` itself was tested for normal refresh propagation, not every route in these families. |
| City settings `/admin/cities/:id/*` | Partially protected | Matched as a family, but includes the safety-route exception below. |
| `/admin/cities/:id/safety` | Partially protected | Matched, but synthetic redirect and 500 responses discard cookies written to the original middleware response. |
| `/admin/login` | Protected on normal path | It is under `/admin`; root-layout and auth behavior still apply. |
| `/login`, `/set-password`, `/` | Unprotected | Not matched; HTML rendering uses the root layout, and set-password also reads user state. |
| Civic `/:citySlug/*`, local public pages and `/cities/*` | Unprotected | Outside the matcher; local HTML routes inherit the root layout. Deployment not established. |
| `/auth/callback` | Unprotected by middleware | Its [Route Handler](app/auth/callback/route.ts) uses a writable client; absence of middleware does not itself imply an illegal render-time write. |
| `/api/*`, including civic and ingestion APIs | Unprotected by middleware | Route Handlers are writable contexts; their separate authentication and refresh outcomes must not be conflated with a Server Component cookie-write rejection. |

The controlled tests and their limits are recorded in
[AUTH_BASELINE.md](AUTH_BASELINE.md). No production route coverage or
middleware behavior was measured.
