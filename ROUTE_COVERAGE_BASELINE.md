# Middleware route coverage baseline

Current configuration: [`matcher: ["/admin/:path*"]`](middleware.ts).
The matcher is checked against the installed Next.js matcher parser by
[`auth-refresh.test.cjs`](tests/auth-refresh.test.cjs).

| Path | Middleware refresh | Notes |
| --- | --- | --- |
| `/admin` and `/admin/*` | Yes | Includes admin pages, Server Action requests posted to these paths, and route handlers under `/admin`. |
| `/admin/cities/:id/safety` | Yes | Additional `getUser` and role/status checks; replacement redirects and errors currently lose middleware refresh cookies. |
| `/` | No | Root layout and home page create refresh-capable server clients. |
| `/login`, `/set-password` | No | Root layout still renders; password page also calls `getUser`. |
| `/cities/*`, `/:citySlug/*` | No | Includes civic object routes; root layout still renders. |
| `/about` and other public content pages | No | Public layout and content helpers use the server client. |
| `/auth/callback` | No | Route Handler has its own writable server client. |
| `/api/*` | No | Route Handlers may use writable cookie clients or other clients. |
| `/_next/*` and other non-admin paths | No | Not matched by the current configuration. |

An `/admin` pathname match is not itself an authorization decision. See
[AUTH_BASELINE.md](AUTH_BASELINE.md) for reproduction and limitations.
