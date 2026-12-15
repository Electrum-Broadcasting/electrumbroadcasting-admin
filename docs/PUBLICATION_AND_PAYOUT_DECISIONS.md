# PUBLICATION_AND_PAYOUT_DECISIONS

This is the canonical record of the accepted publication and payout decisions.
It describes target policy, not verified deployed behavior. See
[PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md](../PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md)
for the earlier deployment observations and their limitations.

## Publication Authority

CITY_ADMIN is the sole story publication authority and selects the publication tier
after editorial approval. CEO and PLATFORM_ADMIN have governance and visibility
authority, not story publication authority. Hide, unpublish, restore visibility,
republish, and other administrative actions do not create a new financial publication,
production unit, payout item, budget effect, or financial event; earned compensation
is not voided by visibility changes.

The original publication is the sole event that creates a production unit, establishes
Contributor and Editor payout eligibility, creates their payout items, and debits city
budget. Story creation, submission, AI review, editorial approval, and revision cycles
create no financial event. Repeated, interrupted, or concurrent requests must not
duplicate these effects.

### Visibility Restoration Invariant

A Story may restore visibility only when its original publication is evidenced by
non-null `published_at` and `published_by` values and an existing Production Unit
linked to that Story. Restoration changes visibility only. It must not create a
Production Unit or payout items, debit city budget, create a financial event, or
modify the original `published_at` or `published_by` values. It does not repeat the
original financial publication.

## Budget Authority and Invariants

CEO and PLATFORM_ADMIN set total budget, set or reallocate the budget released for
city operations, and maintain organizational reserve. CITY_ADMIN selects a publication
tier and operates within the approved allocation; CITY_ADMIN cannot create, increase,
decrease, suspend, or reallocate budget ceilings.

- `total_budget_cents`: organizational budget assigned to the city.
- `allocated_budget_cents`: the portion released for city operations.
- `spent_amount_cents`: cumulative publication spending.
- `available_budget_cents = allocated_budget_cents - spent_amount_cents`.
- `organizational_reserve_cents = total_budget_cents - allocated_budget_cents`.

Publication Cost equals `gross_cost`. Publication requires available budget greater
than or equal to Publication Cost and increases spent amount by `gross_cost`. It does
not directly change total budget or the allocation. CEO/PLATFORM_ADMIN approve
financial corrections and exceptions; CITY_ADMIN may request them. Financial
exception workflows are out of scope for v1.

## Sponsorship Revenue

Sponsors fund city operations, not individual stories. Sponsorship revenue contributes
to city budget calculations through CEO/PLATFORM_ADMIN administrative allocation.
Publication does not match or select sponsors, consume individual sponsor balances,
or apply story-level sponsor credits. CITY_ADMIN sees available budget, not individual
sponsor balances during publication. Legacy `sponsor_credit` and `net_city_cost`
fields do not define the publication debit; their deployment treatment is unverified.

## Production Unit Philosophy

A production unit is the authoritative financial record created through CITY_ADMIN
publication for a story. Each unit belongs to exactly one story; a story may create
at most one unit. No unit may be associated with multiple stories. Publication
batches may contain many units without changing this cardinality.

Retries, visibility changes, restores, republishes, and administrative actions cannot
create another unit for the story. Publication creates exactly one Contributor payout
item and exactly one Editor payout item for that unit; no additional payout items are
permitted. The Contributor payee is `story.contributor_id`, and the Editor payee is
`story.editor_id`; their item amounts correspond to `contributor_payout` and
`editor_payout`, respectively.

### Production Unit Lifecycle

- **Created:** original publication occurred.
- **Batched:** included in an approved payout batch.
- **Settled:** all associated payout items are Paid.

Transitions are forward-only; Settled is final. A unit remains Batched while any
associated item is unpaid, including after a failure or during retry.

### Payout Item Lifecycle and Authority

- **Pending:** created at publication.
- **Authorized:** initially included in a CEO-approved batch.
- **Paid:** payment successfully completed.
- **Failed:** payment attempt unsuccessful.

CEO or PLATFORM_ADMIN may approve a retry, allowing a Failed item to return to
Authorized before inclusion in a future batch. Retry approval does not grant batch
authorization; CEO retains payout-batch authorization. Retrying does not create an
additional payout item or production unit.

### Rate Card Governance

Rates are configuration, not code. CEO and PLATFORM_ADMIN may adjust rates through
an administrative interface; CITY_ADMIN selects a tier but cannot change rates.
The following published v1 values are in USD cents:

| Tier | Gross cost | Contributor % | Editor % | Contributor payout | Editor payout |
|---|---:|---:|---:|---:|---:|
| standard | 5000 | 60% | 40% | 3000 | 2000 |
| feature | 12000 | 60% | 40% | 7200 | 4800 |
| investigation | 25000 | 65% | 35% | 16250 | 8750 |

`gross_cost = contributor_payout + editor_payout`. Publication freezes the tier and
preserves `gross_cost`, `contributor_payout`, and `editor_payout` on the production
unit. Those values constitute the historical financial record; later rate changes
do not alter historical production units.

### Future Asset Compensation

Asset-based compensation is outside the v1 publication compensation model.
Photographs, panoramas, drone imagery, interviews, research packages, and similar
assets may receive compensation through future production-unit extensions. No asset
compensation rules are defined in v1.

## Contributor and Editor Eligibility

Contributor and Editor eligibility both arise at publication under the same production
unit. AI review assists but does not replace human editorial authority. Later visibility
changes do not retroactively void earned compensation. Fraud, plagiarism, or policy
enforcement exceptions require explicit procedures; financial exception workflows
are out of scope for v1.
