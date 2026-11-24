# Production impact estimate

## Assessment

| Question | Estimate | Confidence |
| --- | --- | --- |
| Are production users currently experiencing this defect? | **Unknown; not proven.** | **LOW confidence** in any estimate of current incidence. |
| Is the defect real under the controlled conditions? | **Yes.** | **HIGH confidence** in the local synthetic reproduction. |
| Is there a universal current production outage? | **Not established; reported successful operations contradict a universal failure of those operations.** | **LOW confidence** about the overall production population. |

**LOW confidence is not a claim of LOW likelihood.** The evidence does not
support assigning a meaningful low/medium/high probability or numerical
incident rate to current user impact.

## Evidence considered

- The user reports successful production administration, ingestion, content
  management, workflow transitions and deployments. This materially lowers
  the plausibility of an all-users/all-requests outage for those operations,
  but does not measure intermittent failures or establish session freshness.
- The [controlled tests](tests/auth-refresh.integration.test.cjs) demonstrate
  a render-time mutation, missing safety-response cookies and a synthetic
  revoked-admin 500. They do not use production Supabase, real users or
  production traffic.
- The repository matcher covers `/admin/*` and the normal synthetic admin
  refresh propagates; local non-admin render routes are not matched. Actual
  deployed route coverage, revision and use are unknown.

## Uncertainties

There are no reviewed production error counts, request denominators, session
ages, affected users, route manifest, deployed package versions, or real
Supabase token-rotation observations. Accordingly, the evidence cannot
determine a production incident rate, frequency, severity distribution or
whether any particular user is currently affected.

If nothing changes, the user-reported successful paths can continue to work and
the demonstrated conditional defect remains possible. The relative likelihood
of continued unaffected use versus intermittent user-visible failures cannot
be measured from the available evidence.
