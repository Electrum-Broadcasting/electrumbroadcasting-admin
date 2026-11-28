# Reset Password Status Review

Reviewed 2026-11-24 against workspace revision `ad1053a`. This is a
source and isolated-runtime assessment, not an inspection of production
traffic, deployed revisions, external Supabase settings, or email templates.

## Conclusions

1. **Does Reset Password still exist?** Its legacy server-action source exists;
   a Reset Password page or route handler does not exist in this workspace.
2. **Can a user reach it?** Not as a functional page in the reviewed app:
   `/admin/reset-password` and `/reset-password` returned 404 in isolated
   runtime checks. The action has no repository caller.
3. **Is it part of an active authentication flow?** No in-repository flow
   invokes the legacy action. Both forgot-password links point to missing
   destinations; the invitation flow uses `/set-password` instead. External
   consumers and production traffic were not verified.
4. **Does Update Password replace it completely?** No. It is an authenticated
   password-change page, not an unauthenticated recovery flow, and its action
   has an incompatible legacy-session dependency and a CEO-specific target.
5. **Should Unified Shell navigation continue to reference it?** Recommend
   removing the broken `/admin/reset-password` sidebar reference in a
   separately authorized P2 change. Do not silently substitute Update Password
   or treat this as resolving the separate recovery and password-change gaps.
6. **Evidence:** The route, flow, reference, and isolated-runtime inventories
   below distinguish existing code from reachable, functioning behavior.

## Route Inventory

Next.js route groups such as `(auth)` and `(protected)` do not appear in the
URL. An `actions.ts` file alone does not create a page or route handler.

| URL or source | Inventory and behavior |
|---|---|
| `/admin/reset-password` | No `page` or `route` file. The only reset-specific source is [legacy reset action](<app/admin/(auth)/reset-password/actions.ts#L9>); it has no import or caller found in the repository. No reset route handler exists. |
| `/reset-password` | No page or route handler; linked from [the root login page](app/login/page.tsx#L68). |
| `/admin/forgot-password` and `/admin/(auth)/forgot-password` | No page or route handler. [Admin login](<app/admin/(auth)/login/page.tsx#L62>) links to the latter literal URL; the group name is not a URL segment. |
| `/admin/update-password` | [Page](<app/admin/(protected)/update-password/page.tsx>) and [client form](<app/admin/(protected)/update-password/UpdatePasswordPageClient.tsx>) exist. The page and its [protected layout](<app/admin/(protected)/layout.tsx>) require `getAdminContext`; its [action](app/admin/update-password/actions.ts#L9) is imported by the form. There is no separate route handler. |
| `/set-password` | [Page](app/set-password/page.tsx) and [action](app/set-password/actions.ts) exist. A valid Supabase user session is required to show and submit the form. |
| `/auth/callback` | [GET handler](app/auth/callback/route.ts) accepts only `token_hash` with `type=invite`, verifies it, and redirects to `/set-password`; invalid, missing, or other types go to `/login` with an invitation error. |
| `/login`, `/admin/login` | [Root login](app/login/page.tsx) and [admin login](<app/admin/(auth)/login/page.tsx>) both call the [same login action](<app/admin/(auth)/actions.ts>). |

The legacy reset action's error redirects literally include
`/admin/(auth)/reset-password`; its success redirect similarly uses
`/admin/(auth)/login`, not the actual `/admin/login` URL. The
[Next configuration](next.config.mjs) defines no rewrites or redirects.
[Middleware](middleware.ts) matches `/admin/:path*`, refreshes the Supabase
session, and has a separate authorization check only for city safety pages;
it does not create or redirect a reset route. `/reset-password`,
`/set-password`, and `/auth/callback` are outside that matcher. The
Update Password page's layout/context redirects unauthenticated or
unauthorized users to `/login`.

## Authentication Flow Map

| Flow | Entry and destination | Final password mechanism and status |
|---|---|---|
| Forgot Password | `/login` links to `/reset-password`; `/admin/login` links to the literal `/admin/(auth)/forgot-password`. Neither destination has a page. | No working in-repository submission or recovery mechanism is connected to these links. |
| Password Recovery | No in-repository recovery request, token-creation call, recovery page, or recovery-token handler was found. `/auth/callback` rejects `type=recovery`. | The unreferenced legacy reset action looks up an `admin_password_resets` record, compares a token, writes `admin_users.password_hash`, and marks the record used. It does **not** update Supabase Auth; current [login](<app/admin/(auth)/actions.ts#L47>) uses Supabase `signInWithPassword` as the password authority. The action selects `expires_at <= now`, not unexpired records, and redirects to literal group-name URLs. Its operation is not established by this review. |
| Invitation | [Create User form](components/admin/CEO/users/UserForm.tsx#L100) posts to [admin users API](app/api/admin/users/route.ts#L57), which calls `inviteUserByEmail` without an explicit redirect URL. If the externally configured email delivers an invitation token to `/auth/callback`, the handler verifies it and redirects to `/set-password`. | [Set Password action](app/set-password/actions.ts#L20) validates a matching password and policy, calls Supabase `auth.updateUser` for the session user, signs out, and redirects to `/login`. Email delivery and external template/redirect configuration were not checked. |
| First login after invitation | After setting a password, the user is directed to `/login`, then submits the [login action](<app/admin/(auth)/actions.ts#L21>). | Supabase checks the password; the app requires an active `admin_users` record and redirects to a safe admin destination. This flow does not call the legacy reset action. |
| Signed-in password change | [Shell header](components/admin/AdminShell.tsx#L60) links to `/admin/update-password`; the protected page renders for an active admin context. | The [action](app/admin/update-password/actions.ts#L9) additionally requires the legacy `admin_session` cookie, then uses `CEO_USER_ID` for `auth.admin.updateUserById` and updates that user's stored hash. It clears the legacy cookie and redirects to login on success. Normal login writes Supabase session cookies, not `admin_session`; therefore a normal session alone cannot complete this action. The action targets the configured CEO, not necessarily the displayed admin. |

`/set-password` checks for a valid session rather than explicitly checking
that it originated from an invitation; this observation does not establish a
supported recovery flow. There is no evidence that the two broken forgot links
lead there.

## Reference Inventory

Repository search covered `reset-password`, `update-password`, `password reset`,
`recovery`, `invite`, `set-password`, reset action/table names, and relevant
Supabase password and OTP APIs, across application code, tests, documentation,
and Supabase sources.

| Category | Findings |
|---|---|
| Navigation | [AdminNav](components/admin/AdminNav.tsx#L42) exposes `/admin/reset-password` for `PLATFORM_ADMIN`; [AdminShell](components/admin/AdminShell.tsx#L60) separately links to `/admin/update-password` for shell users. The two login pages contain the broken forgot links described above. |
| Actions and redirects | [Reset action](<app/admin/(auth)/reset-password/actions.ts>) is the only repository occurrence of its action name and reset table; no form, caller, or token issuance was found. Its redirects target literal route-group paths. [Update action](app/admin/update-password/actions.ts) redirects errors to its own page or login. [Set action](app/set-password/actions.ts) redirects validation errors to its page and success to login. |
| Emails and API | [User creation API](app/api/admin/users/route.ts#L120) asks Supabase to send an invitation; no reset URL is included in its response or in a repository email template. Supabase-hosted email templates, site URL, redirect allow-list and other services are outside the reviewed evidence. |
| Callback | [Callback handler](app/auth/callback/route.ts) references invite and `/set-password`, not Reset Password; recovery OTPs are not accepted by this handler. |
| Tests | [Auth unit tests](tests/auth-refresh.test.cjs#L201) cover invite callback redirects; [integration tests](tests/auth-refresh.integration.test.cjs#L234) exercise the invite callback and set-password action with synthetic Supabase. No repository test referencing the legacy reset action or reset page was found. |
| Documentation | [Shell plan](UNIFIED_ADMIN_SHELL_IMPLEMENTATION_PLAN.md#L165) already identifies the missing reset page and the separate update link. [Auth baseline](AUTH_BASELINE.md#L36), [auth scope report](ADMIN_AUTH_SCOPE_REPORT.md#L105), and [rollback reference](AUTH_ROLLBACK_REFERENCE.md#L17) describe the separate action files, not proof of an active recovery route. |

## Runtime Status Assessment

**Classification: DEAD as an in-repository Reset Password page/flow;
UNREFERENCED legacy action source.** The navigation reference is still
rendered for platform admins, but its destination is not a page. This is not a
claim that every possible deployed or external system has stopped using reset
links.

To check the actual local router without touching real accounts, the existing
[isolated Next/Supabase integration harness](tests/auth-refresh.integration.test.cjs)
was run with temporary, in-memory additions. It uses a copied workspace and
synthetic Supabase server. Results:

* `/admin/reset-password`, `/reset-password`, `/admin/forgot-password`,
  `/admin/(auth)/forgot-password`, and `/admin/(auth)/reset-password` each
  returned **404** both anonymously and with a synthetic active CEO session.
* `/admin/update-password` redirected an anonymous request to login and
  rendered with the synthetic active admin session.
* `/auth/callback?token_hash=synthetic&type=recovery` redirected to login.
* Submitting the Update Password form with a valid synthetic Supabase session
  and no legacy `admin_session` redirected to login without a password update.

Both augmented harness runs passed all 12 tests each. The additions existed
only in memory; no test or application files were changed. These checks do not
prove deployed routing, actual email configuration, real account behavior, or
historical usage.

## Update Password Assessment

**Does not replace Reset Password as a complete recovery feature.** Update
Password is a reachable, authenticated change-password page; Reset Password
was a token-oriented recovery action, and a user locked out of their account
cannot use the protected page. In addition, the page's Supabase-based
authorization and the action's separate legacy cookie requirement do not line
up with the current login flow. Even if that cookie exists, the action updates
the configured CEO identity rather than selecting the signed-in user. The
header link and page existence therefore do not establish a working,
general-purpose replacement.

## Navigation Recommendation

**Remove Navigation Reference**, subject to separate P2 authorization:
do not preserve the misleading `/admin/reset-password` sidebar link or
redirect it to Update Password as if that were equivalent. This recommendation
concerns only the broken sidebar reference, not deletion of legacy source,
login links, or authentication behavior.

Separately investigate the required recovery and signed-in password-change
experience, the legacy cookie and CEO targeting, and deployed Supabase email
and redirect settings before choosing or authorizing any replacement. The
missing forgot-password destinations remain a distinct user-facing gap.

## Scope Confirmation

No implementation was performed during this review.

This assessment determines the status of Reset Password only and does not authorize any navigation or authentication changes.
