# P3.3B Theme Protection Rollback and Validation Record

## Status

Theme protection integration is implemented for the rich city and global
Theme editors. Full acceptance remains **blocked** by THEME BLOCKER 001 and
by browser and live-role validation that has not been run.

No Theme API, permission, governance, publication-authority, authentication,
authorization, or City Context changes were made. Generic City Themes CRUD
remains out of scope.

## THEME BLOCKER 001 — Theme Write Settlement

The current architecture can provide dirty tracking, partial-save reporting,
navigation protection, and outcome classification, but cannot prove settlement
of some ambiguous writes across abandonment/re-entry without receipts,
persistence, or API reconciliation.

Per the accepted decision, no receipts, persistence-layer reconciliation, or
API redesign were added. When a write result is ambiguous, the affected domain
is marked unconfirmed and repeat writes are blocked for that editor instance.
Leaving and re-entering cannot recover that in-memory settlement state; this
remains an architectural decision and prevents full Theme Protection
acceptance.

## THEME-LOAD-001 — Platform Settings Initial Load Failure

**Observed:** Opening `/admin/platform/settings` first displayed “Failed to
fetch system settings.” The user could subsequently navigate manually to
Brand & Theme Defaults.

**Classification:** Pre-existing or independently caused settings-load failure.
It is not established as a Theme Protection regression and is tracked
separately from the Theme Protection assessment.

**Impact:** Global Theme validation is incomplete until the settings surface
loads normally and the behavior is characterized.

## Implemented Coverage

### Source and load baselines

- City source key: `theme:city:<city-id>`.
- Global source key: `theme:global`.
- City editor protection mounts only after the city, city-theme query, and
  global published defaults have loaded without errors.
- Global protection registers only after both required global rows load.
- A city-theme query error renders the existing error surface rather than
  initializing an incomplete editor as clean.

### Domain mappings

| Source | Protection domain | Tracks |
| --- | --- | --- |
| City and global | `draft-theme` | Parsed draft values and observable number values/validity |
| City and global | `publication` | Initial stored draft/published boundary and confirmed publish |
| City and global | `raw-json` | Each array editor's raw text, parse error, and applied/reset baseline |
| Global | `logo-upload` | Upload operation and confirmed asset ID |
| Global | `logo-association` | Independent draft and published logo asset IDs |

Save Draft advances only the draft baseline. City Publish records the city
published theme and cleared draft. Global Publish records the updated draft and
published theme and confirms the logo association only after the API response
confirms success. Restore Defaults is a draft write; it warns before replacing
dirty Theme or raw JSON work and reconciles the raw JSON baseline only after a
confirmed write.

Invalid or unapplied array text remains a separate dirty domain after a draft
save. Number inputs retain their existing native controls and track their
observable value plus `validity.badInput` under Exception 001.

Global logo upload success does not confirm association. A confirmed upload
with an unsaved association is shown as partial work. Upload, save-logo, draft
save, and publish errors are classified separately; malformed/uncertain
responses, server failures, the global post-write audit failure, and a
publish-specific partial-row 409 do not trigger automatic retries.

## Navigation Coverage

| Path | Result |
| --- | --- |
| Same-tab links under the CEO/platform shell | Guarded with Stay/Leave confirmation |
| Brand & Theme Defaults settings-section switching | Guarded |
| Admin logout form | Guarded |
| Reload/tab close | `beforeunload` best effort; browser-dependent and not verified |
| Browser Back/Forward | Not intercepted; unsupported |
| Arbitrary programmatic router navigation | No global router interception; unsupported |

The implementation does not claim that browser Back/Forward or arbitrary
programmatic navigation is protected. These require additional integration
and validation before they can be accepted as covered.

## Changed Files

Implementation:

- `app/admin/CEO/layout.tsx`
- `app/admin/CEO/themes/[cityId]/page.tsx`
- `app/admin/platform/layout.tsx`
- `app/admin/platform/settings/SettingsLayout.tsx`
- `app/admin/platform/settings/sections/BrandSettingsSection.tsx`
- `components/admin/AdminShell.tsx`
- `components/admin/protection/ThemeProtection.tsx`
- `components/admin/themes/ThemeEditor.tsx`
- `components/admin/themes/ThemeState.ts`
- `lib/protection/themeAdapter.ts`
- `tests/theme-protection.test.cjs`

Rollback record:

- `P3_3B_THEME_PROTECTION_ROLLBACK.md`

No Theme API route or database schema was changed.

## Validation Summary

Passed:

- `npx tsc --noEmit`
- `npm run build` — completed successfully
- `node --test tests/theme-protection.test.cjs` — 7 focused adapter tests
- `node --test tests/protection-infrastructure.test.cjs` — 10 tests
- `git diff --check`

Targeted ESLint completed with no errors. It reports one existing
`@next/next/no-img-element` warning for the global logo preview.

Not run / not established:

- Production build and browser automation.
- Reload, tab-close, Back, and Forward browser behavior.
- CEO, PLATFORM_ADMIN, and CITY_ADMIN live-role parity.
- End-to-end Save Draft, Publish, Restore Defaults, upload, and audit-failure
  flows against a live backend.
- Settlement of ambiguous writes after abandonment/re-entry.

Code-level changes preserve the existing role and API checks, but live role
parity is not asserted without the role validation matrix.

## Rollback Sequence

1. Remove `ThemeProtectionBoundary` imports and wrappers from the CEO and
   platform layouts.
2. Remove the logout `data-protection-navigation` marker from `AdminShell`.
3. Restore the settings-section button to its original direct `setActive`
   behavior.
4. Remove the `themeProtection` integration and raw-input reporting from
   `ThemeEditor`; restore its original Theme-state action wiring.
5. Restore the original `ThemeState` persistence and save handling.
6. Restore the original global brand upload/save/publish handling in
   `BrandSettingsSection`.
7. Remove the city theme-row error handling added to the CEO Theme page if a
   strict code-only rollback is required.
8. Delete the implementation-only files `components/admin/protection/ThemeProtection.tsx`,
   `lib/protection/themeAdapter.ts`, and `tests/theme-protection.test.cjs`.
9. Keep this rollback record as the audit trail, or remove it only if the
   rollback decision explicitly includes removing the record.

Do not roll back or overwrite unrelated/pre-existing worktree changes. No
database, API, workflow, or migration rollback is required.

## Acceptance Decision

The protection adapter and editor integrations are present, but Theme
Protection is **not accepted as complete**. THEME BLOCKER 001 remains open,
and the browser and live-role validation gates above remain outstanding.
