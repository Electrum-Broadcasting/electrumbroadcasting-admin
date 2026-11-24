# Authentication risk classification

**DEMONSTRATED** means observed in the local synthetic fixture, unless
otherwise stated. **PLAUSIBLE** means a credible consequence of an observed
failure or code path, but not reproduced as an end-user production outcome.
**SPECULATIVE** means the available evidence does not establish the necessary
causal chain or occurrence.

| Issue | Classification | Evidence and limits |
| --- | --- | --- |
| Render-time cookie mutation rejected on `/` | DEMONSTRATED | Expired synthetic cookie; HTTP 200 and no replacement cookie. Original local session state and stack were not captured. |
| Refreshed safety-response cookie lost on redirect or error | DEMONSTRATED | Synthetic refresh followed by safety redirect/500; not a measured production event. |
| Revoked-session admin HTTP 500 | DEMONSTRATED | Mocked `/admin` revocation; real Supabase and production behavior not established. |
| Normal admin refresh reaches render and response | DEMONSTRATED | Synthetic expired `/admin` case; does not cover all responses, cookie shapes or races. |
| Successful admin, ingestion, content, workflow and deployment operations | DEMONSTRATED as **user-reported activity** | The reports establish that operations succeeded, not route-level telemetry or a failure-free population. |
| Repeated refresh or stale browser session after a lost cookie | PLAUSIBLE | The replacement cookie is not delivered in the test; actual follow-up behavior and token rotation policy were not measured. |
| Unexpected reauthentication or intermittent admin access failure | PLAUSIBLE | Session refresh/removal failures can affect authenticated rendering; production frequency and scope are unknown. |
| Session loss | PLAUSIBLE | Lost updates or rejected writes can desynchronize state; actual persistent loss in production was not demonstrated. |
| Login loop | SPECULATIVE | No loop was reproduced; repeated redirects and browser behavior were not tested. |
| Contributor lockout | SPECULATIVE | No contributor-specific access failure or separate repository investigation was performed. |
| Widespread production outage | SPECULATIVE | Successful operations were reported; no incident-rate or population data exists here. |

See [AUTH_BASELINE.md](AUTH_BASELINE.md) and
[AUTH_REFRESH_DECISION_MEMO.md](AUTH_REFRESH_DECISION_MEMO.md) for reproduction
details and version-specific behavior.
