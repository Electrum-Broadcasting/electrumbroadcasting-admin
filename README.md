README.md — Electrum Broadcasting Platform
Electrum is a city‑based civic memory platform built on Next.js, Supabase, and a modular content architecture. It provides a public-facing experience for exploring cities, stories, events, eras, and places — and an admin-facing interface for managing all civic content.

This README provides a high-level overview of the project, its structure, development workflow, and core architectural principles.

1. Project Overview
Electrum consists of two applications:

1. Public UI — electrum-ui/
Next.js 14+ App Router

Client-side rendering

Uses anon Supabase key

Strict Row Level Security (RLS)

City-centric routing

Modular page system

Atlas globe visualization

2. Admin UI — electrum-admin/
+ Next.js
+ Server-side rendering allowed
+ Uses **two Supabase clients**:
+   • Trusted service-role client for privileged, identity-less operations
+   • Cookie-aware authenticated client for identity-dependent, RLS-aware operations
+ Admin UI does **not** rely solely on the service-role key.
+ Admin UI may bypass RLS only for trusted operations; identity-dependent RPCs must
+ use the cookie-aware client so RLS can evaluate the acting admin’s identity.

3. Supabase Backend
PostgreSQL database

Row Level Security (RLS)

PostgREST API

Storage buckets

SQL migrations

Functions and triggers

2. Repository Structure
Code
electrum-broadcasting/
│
├── electrum-ui/              # Public-facing Next.js app
│   ├── app/                  # App Router
│   ├── components/           # UI components
│   ├── lib/                  # Shared loaders & helpers
│   ├── providers/            # Supabase + client providers
│   └── public/               # Static assets
│
├── electrum-admin/           # Admin-facing Next.js app
│   ├── app/                  # App Router
│   ├── components/           # Admin UI components
│   ├── lib/                  # Admin loaders & helpers
│   └── public/               # Static assets
│
├── supabase/                 # Database migrations & config
│   ├── migrations/           # SQL migrations
│   ├── functions/            # SQL functions
│   └── policies/             # RLS policies
│
└── .github/                  # Copilot + Workspace instructions
    ├── AGENTS.md
    ├── CONTRIBUTING.md
    ├── ARCHITECTURE.md
    ├── DATA-MODEL.md
    ├── SUPABASE-RLS-GUIDE.md
    └── REPO-CLEANUP-PLAN.md
3. Development Setup
Prerequisites
Node.js 18+

pnpm or npm

Supabase CLI

Vercel CLI (optional)

Environment Variables
Public UI
Code
NEXT_PUBLIC_SUPABASE_URL=<your-url>
NEXT_PUBLIC_SUPABASE_ANON_KEY=<your-anon-key>
Admin UI
Code
SUPABASE_URL=<your-url>
SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>
CONTRIBUTOR_INVITE_CALLBACK_URL=https://<admin-host>/auth/callback
# Keep unset unless Contributor deletion is separately authorized.
CONTRIBUTOR_DELETE_ENABLED=false

Contributor invitations require this server-side URL to point to the admin app's
`/auth/callback` route. Use HTTPS, except for `http://localhost` in development.
Add the exact callback URL to the Supabase Auth redirect allow-list. The shared
Invite user email template must use a separate branch for Contributor metadata:

```html
{{ if eq .Data.account_type "contributor" }}
<a href="{{ .RedirectTo }}?token_hash={{ .TokenHash }}&amp;type=invite">Accept invitation</a>
{{ else }}
```

Keep the existing Admin invitation template content in the `else` branch and
close it with `{{ end }}`. This preserves existing Admin invitation behavior.
Deploy the environment variable and allow-list entry before enabling the
Contributor template branch. Confirm SMTP delivery and the Supabase Site URL
in the dashboard; the Site URL remains the fallback for other Auth flows.

The admin Contributor DELETE API returns `503` unless the server-only
`CONTRIBUTOR_DELETE_ENABLED` setting is exactly `true`. Keep it unset or false
until deletion is separately authorized. This guard protects only that
application route; it does not block direct service-role/database callers or
older deployments.

Contributor soft deletion uses the signed-in admin session to request a
60-second, single-use authorization, then passes it to the service-only delete
RPC in the `x-admin-delete-authorization` header. The database stores only its
hash and rechecks the admin, contributor, and reason when consuming it. Redact
this header and credentials from gateway, proxy, and application logs.
Before applying the reconciliation migration, establish independent deletion
controls covering older deployments, direct service-role calls, and database
access. Apply the migration first, confirm the PostgREST schema
cache has refreshed (or issue `NOTIFY pgrst, 'reload schema';` after commit),
then deploy the updated route. Keep deletion disabled until separately
authorized and gateway controls and redaction are verified.

For application rollback, disable contributor deletion before restoring an
older deployment. Keep the migrated database and its permissions; do not restore
legacy grants. Re-enable deletion only after a compatible route is restored.
4. Running the Apps
Public UI
Code
cd electrum-ui
pnpm install
pnpm dev
Admin UI
Code
cd electrum-admin
pnpm install
pnpm dev
Supabase
Code
supabase start
supabase migration up
5. Architectural Principles
Electrum follows strict architectural rules:

5.1. Public UI
Must use createBrowserClient

Must use anon key

Must respect RLS

Must use shared loaders

Must not use service role

Must not fetch Supabase data in server components

5.2. Admin UI
Must use createServerClient

Must use service role

May use server components

May bypass RLS

5.3. Slug Resolution
All public slug lookups must use:

loadCityBySlug

loadCityAndPage

loadTimeline

5.4. Providers
SupabaseProvider wraps public UI

ClientProviders loads branding + design system

5.5. API Routes
Timeline: /api/timeline?citySlug=<slug>

Navigation: /api/city/navigation/[city]

6. Data Model
Electrum’s schema includes:

City Tables
cities

city_brand_settings

city_design_system

Modular Page Tables
city_pages

city_page_sections

city_page_blocks

Civic Content Tables
civic_events

civic_eras

civic_stories

civic_places

civic_entities

civic_artifacts

civic_neighborhoods

civic_moments

Relationship Tables
entity_eras

civic_relationships

Full schema details are in DATA-MODEL.md.

7. RLS Model
Electrum uses strict RLS:

Public UI (anon role)
Anon must be able to SELECT all public tables.

Admin UI (service role)
Service role bypasses RLS.

Full RLS rules are in SUPABASE-RLS-GUIDE.md.

8. Workspace Integration
Workspace uses the .github documentation to:

normalize Supabase usage

fix slug loaders

repair RLS

align API routes

remove dead code

enforce naming conventions

refactor providers

clean up the entire repo

The cleanup plan is defined in REPO-CLEANUP-PLAN.md.

9. Contributing
See CONTRIBUTING.md for:

commit guidelines

PR requirements

naming conventions

architectural rules

RLS rules

loader rules

provider rules

10. License
Electrum Broadcasting — © 2026
License details TBD.