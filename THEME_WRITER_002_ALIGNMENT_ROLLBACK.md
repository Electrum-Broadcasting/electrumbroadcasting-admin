# THEME-WRITER-002 Alignment Rollback

## Scope

This document covers rollback of the `/admin/city-themes` alignment only.
No database migration or Theme data transition was performed. Draft Themes
are disposable, and published Themes replaced with canonical defaults under
a future separately authorized transition do not need historical-value
restoration.

## Changed implementation files

- `app/admin/(protected)/city-themes/page.tsx`
- `app/admin/(protected)/city-themes/new/page.tsx`
- `app/admin/(protected)/city-themes/[id]/edit/page.tsx`
- `app/admin/(protected)/layout.tsx`
- `components/admin/city-themes/ThemeDiagnostics.tsx`
- `components/admin/themes/ThemeEditor.tsx`
- `components/admin/themes/ThemeForm.tsx`
- `lib/admin/actions.ts`
- `lib/admin/config.ts`

Tests and reports are listed in
[`THEME_WRITER_002_ALIGNMENT_IMPLEMENTATION_REPORT.md`](./THEME_WRITER_002_ALIGNMENT_IMPLEMENTATION_REPORT.md).

## Rollback steps

1. Stop rollout if route mapping, canonical validation, Theme Protection,
   or the role tests fail.
2. Keep `rejectGenericThemeMutation` in `lib/admin/actions.ts` active.
   Do not restore generic Theme create/update/delete actions as a fallback.
3. If the canonical editor is unavailable, keep the retained routes
   diagnostic/read-only or return an explicit maintenance error until the
   canonical path is restored.
4. Revert only route presentation/delegation changes introduced by this
   alignment, if necessary. Preserve the existing canonical Theme API,
   validator, Theme Protection code, role checks, and publication semantics.
5. Do not modify roles, RLS, authentication, Theme DTO/catalog, public
   fallback, or Theme data as part of rollback.
6. Verify with the focused test suite, type check, lint, and build. Confirm
   generic actions still cannot mutate `city_design_system`.

## Rollback success criteria

- `/admin/city-themes` remains available for read-only diagnostics.
- No generic raw JSON writer or direct-published write path is restored.
- The canonical Theme API and Theme Protection remain available to their
  existing authorized roles.
- No unauthorized Theme data writes or role-policy changes occurred.

Restoring previous draft data or historical published values is not a
rollback requirement. If the canonical writer cannot be restored safely,
leave Theme writes unavailable and escalate rather than re-enabling the
unvalidated generic writer.
