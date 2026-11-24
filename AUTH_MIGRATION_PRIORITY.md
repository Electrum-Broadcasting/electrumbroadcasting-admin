# Authentication migration priority

## Decision: NORMAL PRIORITY

The defect is a demonstrated correctness issue, including a synthetic admin
500 and lost middleware cookies. It should not be dismissed. However, the
available evidence does not establish a production incident, frequency or
widespread impact. The user reports successful production operations, and a
normal admin refresh succeeds in the controlled test.

A medium-high-risk authentication migration is **not justified for immediate
execution on present evidence alone**. Normal priority means retain it for
ordinary prioritization and evidence review, not classify it as an emergency
or assert that the defect is harmless. It is not a decision to implement any
remediation or resume paused phases.

## Why not the other classifications?

- **CRITICAL:** no verified widespread or active production outage.
- **HIGH PRIORITY:** no established production impact or frequency sufficient
  to justify urgent execution of a cross-cutting authentication change.
- **DEFERRED indefinitely:** the local correctness defect and synthetic 500
  are real, and the absence of production evidence is not evidence of absence.

The priority assessment is conditional on the currently available evidence.
Verified user-visible production failures, frequency or severity could change
it. No production incidence can be inferred from successful examples alone.

See [AUTH_IMPACT_ESTIMATE.md](AUTH_IMPACT_ESTIMATE.md) and
[AUTH_RISK_CLASSIFICATION.md](AUTH_RISK_CLASSIFICATION.md).
