# DTO-008 Correction Validation

## Result

**DTO-008 passes the source-level fallback and selection checks.** Resolution
now follows this order:

1. A valid city `published_theme`.
2. A valid global Theme row whose status is `published`.
3. A fresh canonical object from `createDefaultLovableTheme()`.

The public query does not select a city draft field. The global query filters
on `status = 'published'`; the resolver also rejects any non-published rows
returned to it. Draft global Themes are never selected. Duplicate city rows
and duplicate published global rows fail with explicit ambiguity errors
rather than an arbitrary selection. Database query errors remain errors and
do not masquerade as missing Themes.

`generateMetadata` and the root layout both use `loadCityPresentation`.
Theme and branding data loading is wrapped with React `cache` keyed by city
ID, so both calls share the same loaded data for the request even if their
separately resolved city objects differ in other fields.

## Implementation

* [theme.ts](src/lib/theme.ts) requests at most two city design rows and
  requests only global rows with `status = 'published'`, also capped at two
  for duplicate detection.
* [theme-resolution.ts](src/lib/theme-resolution.ts) implements city-first
  validation, published-only global selection, duplicate rejection and the
  canonical default-object fallback.
* [lovable-theme.test.mjs](scripts/lovable-theme.test.mjs) covers valid,
  missing, null, invalid and incomplete city Themes; published and draft
  global rows; zero rows; invalid/null global Theme; duplicate city/global
  rows; and city/global query errors.

## Validation

| Check | Result |
| --- | --- |
| `npm run test:theme` | Passed: 26 tests, 0 failures. |
| `npm run typecheck` | Passed. |
| `npm run lint` | Passed. |
| `git diff --check` | Passed. |

These are source and unit-test results. No live database, deployed revision,
RLS/role visibility or browser rendering was tested. No migration or Theme
data operation was run. Changes are limited to public loading/resolution,
fallback tests, the TypeScript import option required for direct Node tests
of the TypeScript resolver, and this validation document.

## Required Final Answers

1. **Does published city always win?** Yes, if the sole city row contains a
   valid published Theme; it returns before requesting global rows. Multiple
   city rows fail explicitly as ambiguous.
2. **Can draft global ever be selected?** No. The database query filters to
   `published`, and the resolver independently filters by status.
3. **What happens when no valid global Theme exists?** The resolver returns
   a fresh object from `createDefaultLovableTheme()`.
4. **Does DTO-008 now pass?** Yes, for the checked-in source behavior and
   tested selection/fallback cases. Deployed behavior remains unverified.

## Required Final Statement

DTO-008 correction complete.

Published city Theme always wins.

Draft Theme is never selected publicly.

Canonical Theme default object is the final fallback.

No Theme DTO changes were made.
