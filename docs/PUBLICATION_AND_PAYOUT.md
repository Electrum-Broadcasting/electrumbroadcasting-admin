# PUBLICATION_AND_PAYOUT.md

Electrum Internal Specification. Compatibility: DATA_MODEL.md,
EDITORIAL_WORKFLOW.md, RATE_CARD.md.

## 1. Overview

This target workflow connects editorial approval, publication, production units,
budget consumption, and payout processing. The accepted policy in
[PUBLICATION_AND_PAYOUT_DECISIONS.md](PUBLICATION_AND_PAYOUT_DECISIONS.md)
prevails. This document does not establish that the current deployment implements
the target; see the [preflight report](../PUBLICATION_AND_PAYOUT_PREFLIGHT_REPORT.md).

## 2. Roles & Authorities

| Role | Authority |
|---|---|
| Contributor | Receives the Contributor payout; cannot publish. |
| EDITOR | Reviews and approves stories and receives the Editor payout; cannot publish. |
| CITY_ADMIN | Publishes approved stories, selects tiers, operates within available budget, and assembles payout batches; cannot set budgets, manage sponsor allocations, or authorize disbursement. |
| CEO | Sets and allocates budget, maintains reserve, authorizes payout batches, approves retries and financial corrections/exceptions, and governs visibility; cannot publish stories. |
| PLATFORM_ADMIN | Sets and allocates budget, maintains reserve, approves retries and financial corrections/exceptions, and governs visibility; cannot publish stories or authorize payout batches by virtue of retry authority. |

Financial exception workflows are out of scope for v1.

## 3. Publication Lifecycle

### 3.1 Preconditions for Publication

- The story has `review_status = approved`, an active city, and no legal or safety hold.
- CITY_ADMIN selects a tier and available city budget is at least its `gross_cost`.
- The story has not already generated its original financial publication.

### 3.2 Publication Action

The original CITY_ADMIN publication performs the financial effects atomically:

1. Records publication, including `review_status = published`, `is_published = true`,
   `published_at`, and `published_by`.
2. Creates exactly one production unit for the story and captures the selected tier,
   `gross_cost`, `contributor_payout`, and `editor_payout`.
3. Increments the city's spent amount by `gross_cost`.
4. Creates exactly one Pending Contributor payout item for `story.contributor_id`
   and one Pending Editor payout item for `story.editor_id`, with amounts equal to
   their respective captured payouts.
5. Records the publication and tier events, including `story.published`.

Publication does not match sponsors or apply a story-level sponsor credit. Repeated,
interrupted, or concurrent requests must not duplicate units, items, or budget effects.

### 3.3 Visibility and Unpublishing

Published stories are visible subject to safety and governance controls. CITY_ADMIN
editorial unpublish can return `review_status` to approved; CEO/PLATFORM_ADMIN
administrative visibility actions are distinct from editorial publication. Hide,
unpublish, restore, republish, and other visibility or administrative actions do
not create a unit, payout item, budget effect, or financial event, and do not void,
suspend, remove, or block earned compensation. Restoring visibility is not a second
financial publication. Audit the visibility action separately.

#### Visibility Restoration Invariant

A Story may restore visibility only if `published_at` and `published_by` are
non-null and a Production Unit already exists linked to that Story. Restoration
must not create a Production Unit or payout items, debit city budget, create a
financial event, or modify `published_at` or `published_by`.

## 4. Production Economy

### 4.1 Production Unit

A production unit is the financial record created by original publication. Each unit
belongs to exactly one story; each story may create at most one unit. No retry,
restore, visibility action, republish, or administrative action can create another.
Publication batches may contain multiple units.

### 4.2 Financial Record and Lifecycle

The unit preserves `gross_cost`, `contributor_payout`, and `editor_payout` at
publication; these values are the historical financial record and do not change
when rates change. The unit states are Created (publication occurred), Batched
(included in an approved payout batch), and Settled (all associated items are Paid).
Transitions only move forward; Settled is final. A unit remains Batched while any
item is unpaid, including failed items awaiting retry.

The earlier preflight observed legacy `net_city_cost` and `sponsor_credit` fields and
did not establish a deployed story foreign key. These observations are not the target
cost model or proof of the required linkage.

### 4.3 Cost Calculation

`Publication Cost = gross_cost = contributor_payout + editor_payout`.
The selected tier determines the values from the configured rate card.

### 4.4 Sponsorship

Sponsors fund city operations, not individual stories. CEO/PLATFORM_ADMIN
administratively allocate budget informed by city sponsorship revenue. Publication
consumes available city budget only and performs no sponsor matching or individual
balance consumption.

## 5. Payout Batching

### 5.1 Batch Creation

CITY_ADMIN manually assembles payout batches for the city; a batch can group items
from multiple production units. Items exist from publication, before batch inclusion.
The existing workflow describes manual batch creation, CEO notification, and no
automated schedules or windows.

### 5.2 CEO Authorization

CEO reviews and authorizes or rejects the batch. CEO alone authorizes payout batches.
CEO or PLATFORM_ADMIN may approve a failed-item retry, but retry approval does not
grant batch authorization.

### 5.3 Payment and Retry

Initially a Pending item becomes Authorized when included in a CEO-approved batch.
A successful payment makes it Paid; an unsuccessful attempt makes it Failed.
After CEO or PLATFORM_ADMIN approves retry, Failed may return to Authorized for a
future batch. Retry uses the existing item: no additional item or unit is created.
The unit remains Batched until both items are Paid, then becomes Settled.

Existing payout workflow documentation describes Stripe transfers, connected payee
accounts, and sufficient platform balance. Batch rejection, provider processing,
and retry execution must preserve the authority, item-count, and settlement rules;
they are not evidence that the deployed system already enforces them.

## 6. City Budget Enforcement

CEO/PLATFORM_ADMIN set total and allocated budgets and control reserve. CITY_ADMIN
cannot change budget ceilings or allocations.

- `available_budget_cents = allocated_budget_cents - spent_amount_cents`.
- `organizational_reserve_cents = total_budget_cents - allocated_budget_cents`.
- Publication requires `available_budget_cents >= gross_cost`.
- On publication, `spent_amount_cents` increases by `gross_cost`; total and
  allocated budgets do not change directly.

If budget is insufficient, publication is blocked and CITY_ADMIN receives a
shortfall error. Available budget and reserve are distinct; legacy field names or
computed columns must not be assumed to implement these definitions.

## 7. Sponsorship Revenue

Sponsor revenue contributes to city budget calculations through administrative
allocation. CITY_ADMIN cannot create, modify, delete, or change the rules for sponsor
allocations and sees available budget rather than individual sponsor balances during
publication. The administrative accounting mapping to existing records is not
verified; no story-level matching or sponsor counter is part of publication.

## 8. Payout and Failure Handling

The two role-based items originate at publication and remain eligible despite
visibility changes. Pending → Authorized → Paid or Failed describes initial
processing; an approved retry permits Failed → Authorized → future batch. Only Paid
items satisfy production-unit settlement. Batch outcomes must not cause a unit with
an unpaid item to become Settled.

## 9. Edge Cases & Audit

- Editorial approval does not itself publish or create financial effects.
- Duplicate publication requests must not duplicate any financial effects.
- A failed or unavailable payee does not permit a second payout item for that role.
- Values are in USD cents.
- Publication and editorial unpublication use `story_published` and
  `story_unpublished` in `admin_action_logs`; production and tier events use
  `production_unit_created` and `tier_selected`. Safety holds use the safety domain.
  Visibility actions are recorded separately and do not create financial events.

These are target audit requirements, not proof that existing mutation paths comply.
See DATA_MODEL.md §14.3 for observed gaps.

## 10. Glossary

| Term | Meaning |
|---|---|
| `production_unit` | Financial record of one story's original publication. |
| `payout_batch` | Group of payout items subject to CEO authorization. |
| `payout_batch_item` | One of exactly two role-based payables for a unit. |
| `city_budget` | City-period budget with allocated, spent, and available amounts. |
| `gross_cost` | Publication Cost and sum of Contributor and Editor payouts. |
| `sponsor_allocation` | Administrative city sponsorship allocation, not story credit. |
| `content_tier` | Classification used to select configured publication rates. |

## 11. Publication Queue

Editor-approved stories enter the city-scoped queue, ordered by `reviewed_at`, and
leave it on publication or safety hold. CITY_ADMIN sees the story, Contributor,
Editor, review time, tier, and available-budget indicator against estimated
`gross_cost`. CITY_ADMIN selects a tier before publication; the tier is recorded and
logged as `tier_selected`. Publication enforces the review, safety, and budget gates
and returns a specific error for a failed precondition. Queue and publication audit
requirements are described in DATA_MODEL.md §14.3.

An editorially unpublished story may re-enter the queue at its original
`reviewed_at` position. Visibility restoration must not be treated as a new
financial publication, even if the story is visible in the queue.

## 12. Budget & Sponsors

A city budget covers its fiscal period; draft budgets are not spendable, active
budgets support publication, and closed periods accept no new publication debits.
Publication checks and debits available budget as defined in §6. CEO/PLATFORM_ADMIN
administer city funding and reserve; sponsor allocations are not attached to
individual stories during publication.

Payout processing does not debit publication budget a second time. Publication
debits and payout authorization must be auditable; a visibility action must not
produce a sponsor-credit or other financial event.
