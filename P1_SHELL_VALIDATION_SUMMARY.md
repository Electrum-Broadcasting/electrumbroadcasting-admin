# P1 Shell Validation Summary

## Outcome

P1 shell ownership consolidation is implemented for verified,
behavior-preserving targets. The five unauthenticated city settings pages
remain outside the shell, as recorded in the ownership matrix; adding a shell
to them would change their current page-render authentication behavior.

## Validation

- `npm run build` — passed; Next compiled, type-checked, generated all 94
  static pages, and emitted the existing admin route paths.
- `node --test tests/*.test.cjs` — passed: 115 tests, 0 failures. This includes
  the isolated real-Next authentication baseline across public, admin, city,
  and content routes for anonymous, valid, expired, invalid, and revoked
  sessions.
- `npm run lint -- --dir app/admin --dir components/admin` — passed with no
  errors. Existing warnings remain in untouched image and city-hook files.
- `git diff --check` — passed.
- Source ownership check — page-level shell wrappers were removed from the
  consolidated Story, CEO, and platform pages. The existing city layout remains
  the owner for `/admin/city/[cityId]/*`; the protected layout remains the
  owner for protected routes; the city safety page has one shell using its
  existing resolved authorization context.

## Behavior review

- URLs and route files were not moved or renamed.
- CEO routes retain `requirePlatformAdmin()` in the CEO layout. The CEO user
  pages no longer repeat the same guard at page level.
- Platform settings and logs retain the same CEO/PLATFORM_ADMIN role test and
  `/admin` redirect, now in the shared platform layout.
- Story protected layout, city assignment checks, and existing Story page
  logic remain unchanged.
- The city safety route retains its middleware and `resolveSafetyCity`
  checks; its shell reuses the already-resolved admin identity.
- Login, logout, public layouts, landing redirects, loading/error content, and
  workflow controls were not changed.
- No permissions, authentication mechanisms, governance rules, route URLs, or
  city-context behavior were changed.
- The implementation plan now records that only P1 is authorized; later phases
  remain unauthorized.

The automated auth-route tests and production build passed. No separate visual
browser review of responsive navigation was performed.
