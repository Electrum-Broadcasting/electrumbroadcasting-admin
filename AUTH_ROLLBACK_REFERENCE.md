# Authentication rollback reference

## Baseline

Repository HEAD when this baseline was recorded:
`5187fa1d54e9a94a5c2d6fe0d89506617b8bfcce`.
At that point the following authentication files had no uncommitted changes.
The working tree had separate, uncommitted workflow-presentation changes;
do not discard them when rolling back authentication.

| Area | Baseline files | Most recent commit affecting the principal file |
| --- | --- | --- |
| Middleware | [middleware.ts](middleware.ts) | `579a9ed72b11035b77b5a104a4b110bdda502e62` |
| Cookie-aware clients | [server.ts](lib/supabase/server.ts), [client.ts](lib/supabase/client.ts), [env.ts](lib/supabase/env.ts) | server.ts: `b667cb208fa7f6d6ca7a2a134142cf9d1d82143a` |
| Admin identity | [context.ts](lib/admin/context.ts) | `45e1b86f9964f1ab240e796e4c068668b1aec7a1` |
| Authorization guards | [guards.ts](lib/admin/guards.ts) | `2d4cdd5aab3e6b2e4bc0e36e0152cfc2a1a2a568` |
| Entry points | [login/logout](app/admin/(auth)/actions.ts), [callback](app/auth/callback/route.ts), [invitation password](app/set-password/actions.ts), [legacy reset](app/admin/(auth)/reset-password/actions.ts), [legacy update password](app/admin/update-password/actions.ts) | Use the baseline HEAD above. |

The per-file commits are history references, **not** standalone rollback
targets. They need not represent a mutually compatible application version.

## Rollback procedure for a future auth change

1. Before deployment, record its exact commit or deployment ID and verify
   whether it contains unrelated changes. Capture the deployment's runtime
   configuration separately; do not copy credentials into this document.
2. Compare the affected files with the baseline, for example:

   ```sh
   git diff 5187fa1d54e9a94a5c2d6fe0d89506617b8bfcce -- middleware.ts lib/supabase/server.ts lib/admin/context.ts lib/admin/guards.ts
   ```

3. If the deployed auth fix is isolated in its own commit, revert that commit
   with `git revert <auth-fix-commit>` and deploy the resulting revision. If it
   is mixed with unrelated work, prepare and review a targeted reverse patch;
   do not reset the branch or discard unrelated work.
4. Run the baseline authentication and civic regression tests documented in
   [AUTH_BASELINE.md](AUTH_BASELINE.md), and verify login, callback, admin
   access and logout in the appropriate non-production environment. Monitor
   authentication failures after deployment.

Rolling back restores the known render-time cookie defect; it is containment,
not a fix. No database or session-duration rollback is implied.
