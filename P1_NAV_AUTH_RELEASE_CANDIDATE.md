# P1 Nav/Auth Release Candidate

This document records the earlier Nav/Auth-only candidate and does not describe
later integration candidates based on it.

This candidate is based on production commit `896deeb76e4c439d1e6217cd86cb8c8c77d13ddf`.
It carries the tested Nav/Auth UI and city-context changes, focused tests, and a
default-off guard on the Contributor DELETE API route. It contains no pending
Admin RPC reconciliation migration or migration-dependent Contributor DELETE
route implementation.

## Boundaries

- `CONTRIBUTOR_DELETE_ENABLED` must remain unset or false. The API route returns
  503 unless the value is exactly `true`, before admin lookup or database access.
- This application guard does not disable direct service-role/database callers
  or historical deployments reachable outside the production alias.
- The provisioning rollback in `app/api/admin/contributors/route.ts` is
  intentionally unchanged. It deletes only the profile just inserted during
  the request when invitation or Auth-user linking fails, and attempts to
  remove the Auth user created in that same invitation flow.
- No production environment values, SQL, grants, or settings were changed.

## Validation

- Focused Nav/Auth, auth, city-context, and deletion-gate tests: **73 passed**,
  including 13 isolated authentication integration subtests.
- Role-based browser checks: **19 passed** for CEO, PLATFORM_ADMIN, assigned
  CITY_ADMIN, and unassigned CITY_ADMIN using synthetic identities and a
  loopback-only Supabase mock. They do not exercise production accounts/data.
- `npx tsc --noEmit`, `npm run lint`, `npm run build` with synthetic localhost
  Supabase settings, and `git diff --check`: **passed**. Lint reports existing
  repository warnings.
- Production Vercel metadata identifies the ready `electrumbroadcasting-admin`
  deployment and production alias. Production environment metadata does not
  contain `CONTRIBUTOR_DELETE_ENABLED`. The locally linked Supabase ref is
  `qrzmaawstnmwytshwpon`; Vercel hides the production Supabase URL value, so the
  deployed runtime's Supabase project cannot be independently confirmed here.

The application-level gate and the synthetic checks are not evidence that every
direct or historical Contributor deletion path is blocked. Verify those paths
and the deployed Supabase target before authorizing deployment.
