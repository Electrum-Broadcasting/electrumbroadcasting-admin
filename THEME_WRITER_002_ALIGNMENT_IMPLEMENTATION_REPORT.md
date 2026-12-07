# THEME-WRITER-002 Alignment Implementation Report

## Result

**Alignment is implemented in this workspace.** The `/admin/city-themes`
route family remains available, its normal writes now use the canonical
Theme editor and API, and generic CRUD no longer accepts `city_design_system`
mutations.

No Theme data was written or migrated. Existing drafts remain disposable;
an implementation-authorized transition may replace published Themes with
canonical defaults, and no preservation migration is required. That
transition was not performed here.

## 1. Theme write-path inventory

| Path | Before alignment | Result |
| --- | --- | --- |
| Generic create (`insertRow`) | Could create a row with a city ID and arbitrary raw draft/published JSON. | Blocked by the `createRecordAction` server-side table guard. Create/start now occurs from a city-keyed canonical editor using the existing API upsert. |
| Generic edit (`updateRow`) | Could edit draft JSON, published JSON, and `city_id` by row ID. | Blocked by the `updateRecordAction` guard. The editor resolves row ID to exactly one city and delegates all writes to the canonical API. |
| Generic delete (`removeRow`) | Could delete a Theme row. | Blocked by the `deleteRecordAction` guard. No ordinary delete control is exposed. |
| Generic city reassignment | Could change `city_id` while editing the row. | Removed from the generic form. Ambiguous, missing, or invalid row-to-city mappings stop with a diagnostic; no city is guessed. |
| Save Draft / Restore Defaults | Canonical Theme editor writes the draft through `PATCH /api/admin/themes/[cityId]`. | Retained. Client validation, canonical server validation, and Theme Protection remain active. |
| Publish | Canonical editor sends published Theme and clears the city draft through the existing API. | Retained with existing API role checks and publication semantics. |

Repository search found no remaining in-repository database write to
`city_design_system` outside `app/api/admin/themes/[cityId]/route.ts`. Generic
admin server actions reject that table before calling their CRUD helpers.
External tools or deployments are not covered by this source inspection.

## 2. Canonical validation and Theme Protection

- The existing canonical `validateTheme` remains the client and API
  validator. The API validates submitted Theme objects before its upsert and
  preserves unknown-key rejection.
- The generic action boundary prevents a direct database CRUD bypass.
- The retained route uses `ThemeForm`/`ThemeEditor`, which uses the existing
  `ThemeState` and Theme Protection adapter.
- The protected admin shell is wrapped by the existing
  `ThemeProtectionBoundary`, so protection state can intercept shell
  navigation while the retained route's editor is active.
- Draft save, Restore Defaults, publish confirmation, and uncertain-write
  behavior continue to use the established Theme Protection implementation.
- No Theme DTO, catalog, API, or DTO-008 implementation was changed.

## 3. Diagnostics and route behavior

- `/admin/city-themes` is a read-only diagnostic index showing city/row
  identity, row ambiguity, and draft/published DTO validity without exposing
  editable raw JSON.
- `/admin/city-themes/new` selects a city and opens the city-keyed editor;
  creation uses the canonical upsert rather than arbitrary row insertion.
- `/admin/city-themes/[id]/edit` resolves the row to exactly one city before
  opening the editor. Missing, null, orphaned, or duplicate mappings stop
  with an explicit diagnostic.
- The route family was not retired or redirected.
- Raw JSON editing and independent direct-published writes are no longer
  available through the generic route.

## 4. Access-parity summary

No role policy, authentication code, API role check, or RLS policy was
changed.

| Role | Aligned route behavior |
| --- | --- |
| CEO | Retains Theme visibility, canonical draft editing, and publish access. |
| PLATFORM_ADMIN | Retains Theme visibility, canonical draft editing, and publish access. |
| CITY_ADMIN | Retains route visibility and assigned-city draft editing. Publish remains unavailable through the canonical API. |
| EDITOR | Retains diagnostic visibility for assigned cities; the editor is read-only because the canonical API does not authorize Editor writes. |

The canonical API's server-side role checks remain authoritative. Tests
verify the API-level City Admin draft, City Admin publish denial, Editor
write denial, and Platform Admin publish cases. Live production accounts and
deployed policy behavior were not available for browser/RLS verification.

## 5. Validation summary

- Focused Theme contract, Theme Protection, and writer-alignment tests:
  **18 passed**.
- `npm run build`: **passed**.
- `npx tsc --noEmit`: **passed** after Next.js generated route types.
- `npm run lint -- --no-cache`: **passed with existing repository warnings**
  in unrelated files; no new warning was reported for the changed Theme
  files.
- Source search confirmed the canonical Theme API is the only in-repository
  `city_design_system` write boundary.
- No live browser session, production role account, deployed RLS test, or
  database write was used.

## 6. Changed file inventory

- `app/admin/(protected)/city-themes/page.tsx`
- `app/admin/(protected)/city-themes/new/page.tsx`
- `app/admin/(protected)/city-themes/[id]/edit/page.tsx`
- `app/admin/(protected)/layout.tsx`
- `components/admin/city-themes/ThemeDiagnostics.tsx`
- `components/admin/themes/ThemeEditor.tsx`
- `components/admin/themes/ThemeForm.tsx`
- `lib/admin/actions.ts`
- `lib/admin/config.ts`
- `tests/theme-writer-alignment.test.cjs`
- `THEME_WRITER_002_ALIGNMENT_IMPLEMENTATION_REPORT.md`
- `THEME_WRITER_002_ALIGNMENT_ROLLBACK.md`

## 7. Scope confirmation

- No permissions, authentication, RLS policies, Theme data, or migrations
  were changed.
- No Theme DTO, catalog, DTO-008, governance, Story, or City Context changes
  were made.
- THEME-PERSIST-001 remains separate and unresolved by this work.
- Public runtime parity remains follow-up validation, not a precondition for
  this writer alignment.
- THEME-WRITER-002 no longer blocks Theme Contract Repair readiness. This
  implementation does not itself grant authorization for broader Theme
  Contract Repair; that overall readiness decision remains separate.
