# P1 Shell Rollback

## Scope

P1 changes only shell ownership and page-title presentation. No database
migrations, authentication client, middleware, permission rule, route URL, or
business workflow changed.

The route owner and its corresponding page-wrapper removal must be rolled back
as one unit. Do not restore only a layout or only a page wrapper.

## Rollback commit strategy

The P1 work has not been committed or deployed as a release. The worktree
already contained unrelated uncommitted P0.1 changes and untracked reports
before P1 began, so the current branch/worktree is not a clean release
baseline. Before release, capture the approved baseline SHA, P1 commit SHA,
deployment identifier, and configuration in the release record.

After P1 is isolated in its own reviewed commit, rollback by reverting that
entire P1 commit in a new commit, or by redeploying the exact pre-P1 application
artifact. Do not amend commits, reset the branch, or discard unrelated worktree
changes.

## Rollback steps

1. Stop promotion and record the deployed application artifact, configuration,
   and release identifier.
2. Redeploy the exact pre-P1 application artifact. If that artifact is
   unavailable, create a revert commit for the isolated P1 commit and deploy
   the revert.
3. Roll back the shell layout and its matching page-wrapper removals together.
   This includes the shared title registration component and the city safety
   page shell.
4. Confirm the original Story, CEO, and platform shell owners are restored;
   verify redirects, role checks, page titles, login/logout, and public routes.
5. Confirm no P1 deployment remains active. No database rollback or data
   repair is required.

## P1 implementation files

- `P1_SHELL_OWNERSHIP_MATRIX.md`
- `P1_SHELL_VALIDATION_SUMMARY.md`
- `UNIFIED_ADMIN_SHELL_IMPLEMENTATION_PLAN.md`
- `app/admin/(protected)/stories/new/page.tsx`
- `app/admin/(protected)/stories/[id]/edit/page.tsx`
- `app/admin/CEO/layout.tsx`
- `app/admin/CEO/page.tsx`
- `app/admin/CEO/cities/page.tsx`
- `app/admin/CEO/cities/new/page.tsx`
- `app/admin/CEO/cities/[id]/page.tsx`
- `app/admin/CEO/contributors/page.tsx`
- `app/admin/CEO/stories/page.tsx`
- `app/admin/CEO/themes/page.tsx`
- `app/admin/CEO/themes/[cityId]/page.tsx`
- `app/admin/CEO/users/page.tsx`
- `app/admin/CEO/users/new/page.tsx`
- `app/admin/CEO/users/[id]/page.tsx`
- `app/admin/CEO/users/[id]/delete/page.tsx`
- `app/admin/CEO/safety/page.tsx`
- `app/admin/CEO/safety/audit/page.tsx`
- `app/admin/CEO/safety/fraud/[id]/page.tsx`
- `app/admin/CEO/safety/moderation/page.tsx`
- `app/admin/CEO/safety/moderation/[id]/page.tsx`
- `app/admin/CEO/safety/reports/page.tsx`
- `app/admin/CEO/safety/reports/[id]/page.tsx`
- `app/admin/platform/layout.tsx`
- `app/admin/platform/settings/page.tsx`
- `app/admin/platform/system-logs/page.tsx`
- `app/admin/cities/[id]/safety/page.tsx`
- `components/admin/AdminShell.tsx`
- `components/admin/AdminShellTitle.tsx`
