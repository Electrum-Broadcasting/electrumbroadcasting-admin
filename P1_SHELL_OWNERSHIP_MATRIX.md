# P1 Shell Ownership Matrix

Status: finalized before P1 code changes.

| Route family | Current owner | P1 owner | Files affected | Decision |
|---|---|---|---|---|
| `/admin/(protected)/*` Stories | `app/admin/(protected)/layout.tsx` and duplicate page-level `AdminShell` in create/edit | `app/admin/(protected)/layout.tsx` | `app/admin/(protected)/layout.tsx`; `stories/new/page.tsx`; `stories/[id]/edit/page.tsx` | Keep the protected layout shell and remove only the nested Story shells. Preserve Story page logic and per-page titles. |
| `/admin/CEO/*` | `app/admin/CEO/layout.tsx` provides the existing `requirePlatformAdmin` guard; individual pages render their own `AdminShell` | `app/admin/CEO/layout.tsx` | `app/admin/CEO/layout.tsx`; all non-redirect page files under `app/admin/CEO/` that currently render `AdminShell`; new shared title registration component | Make the existing guarded layout own the shell. Remove page-level shell wrappers; retain each page's title through title registration. The `admin-users` page remains a redirect. |
| `/admin/platform/*` | `settings/page.tsx` and `system-logs/page.tsx` render separate `AdminShell` instances; each page checks CEO/platform role | New `app/admin/platform/layout.tsx` | New platform layout; `settings/page.tsx`; `system-logs/page.tsx`; new shared title registration component | Move the unchanged CEO/platform guard to the layout and make it own one shell. Preserve both URLs and titles. |
| `/admin/city/[cityId]/*` | `app/admin/city/[cityId]/layout.tsx` owns the shell and assigned-city check | Existing city layout | No change | Already has one owner; leave authorization and content unchanged. |
| `/admin/cities/[id]/safety` | No shell; existing middleware and page resolve authentication and city authorization | The existing safety page using its already-resolved admin context | `app/admin/cities/[id]/safety/page.tsx` | Add one shell without adding/changing a guard or changing the route. |
| `/admin/cities/[id]/{brand,homepage,navigation,pages,profile}` | No shared shell; pages render without page-level authentication; their APIs enforce city access | No P1 shell owner | Five existing page files and their APIs reviewed; no changes | Leave outside the shell. Adding an authenticated shell would change current page-render behavior; API checks are not equivalent to the page's current access behavior. |
| `/admin` landing and redirect-only routes | Route-specific redirects; no shell | No shell | `app/admin/page.tsx`; redirect-only pages | Preserve redirects and keep them shell-free. |
| Login, public, and public city routes | Existing auth/public layouts or no admin shell | No admin shell | `app/(auth)/*`; `app/(public)/*`; `app/[citySlug]/*` | Keep public/auth presentation and URL behavior unchanged. |

`AdminShell` title registration is presentation-only: the owning layout renders
the shell once, while existing page-specific titles continue to supply the
header title without owning another shell.
