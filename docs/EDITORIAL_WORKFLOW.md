# EDITORIAL_WORKFLOW.md
# Electrum — Editorial Lifecycle Specification


---

## Table of Contents

1. [Overview](#1-overview)
2. [Roles and Permissions](#2-roles-and-permissions)
3. [Story Lifecycle States](#3-story-lifecycle-states)
4. [Stage 1 — Story Submission](#4-stage-1--story-submission)
5. [Stage 2 — Editor Review](#5-stage-2--editor-review)
6. [Stage 3 — Revision Request](#6-stage-3--revision-request)
7. [Stage 4 — Approval](#7-stage-4--approval)
8. [Stage 5 — Rejection and Unpublishable Criteria](#8-stage-5--rejection-and-unpublishable-criteria)
9. [Stage 6 — City Admin Handoff and Publication](#9-stage-6--city-admin-handoff-and-publication)
10. [Secondary Object Management (v4)](#10-secondary-object-management-v4)
11. [Field Reference by Actor](#11-field-reference-by-actor)
12. [Workflow Diagram](#12-workflow-diagram)
13. [Error States and Escalation](#13-error-states-and-escalation)

---

## 1. Overview

Electrum operates a two-tier editorial system. **Editors** own content quality — they review submissions, request revisions, approve, or reject stories. **City Admins** own final publication authority and operate within approved city budgets. CEO/PLATFORM_ADMIN set and allocate budgets; CEO authorizes payout batches.

**Core constraint:** Editors can never transition a story to `published`. Only City Admins
can execute the final publish action after an Editor has set `review_status = approved`.
---
## 2. Roles and Permissions

### 2.1 Editor

| Permitted Action                          | Fields Written                                                      |
|-------------------------------------------|---------------------------------------------------------------------|
| Begin review of a submitted story         | `review_status` → `in_review`                                       |
| Request revisions from contributor        | `review_status` → `revision_requested`, `revision_requested = true`, `revision_notes` |
| Approve a story                           | `review_status` → `approved`, `review_notes`, `reviewed_at`         |
| Reject a story                            | `review_status` → `rejected`, `review_notes`, `reviewed_at`         |
| Mark a story unpublishable                | `review_status` → `unpublishable`, `review_notes`, `reviewed_at`    |
| Clear a prior revision request            | `revision_requested = false`, `revision_notes` (cleared)            |

**Editors cannot:**
- Set `review_status = published`
- Create, modify, or delete `production_units`
- Create, modify, or delete `payout_batches` or `payout_batch_items`
- Modify `city_budget` or `sponsor_allocations`
- Reassign a story to another city

#### Story review audit contract

Every Story review transition is required to produce an immutable
`admin_action_logs` entry in the same transaction as the transition. Use
`entity_type = civic_stories` and `entity_id = civic_stories.id`.

| Transition | Action | Domain |
|---|---|---|
| Submission | `story_submitted` | `editorial` |
| Claim for review | `story_review_started` | `editorial` |
| Revision request | `story_revision_requested` | `editorial` |
| Resubmission | `story_revision_resubmitted` | `editorial` |
| Editorial approval | `story_editorially_approved` | `editorial` |
| Rejection | `story_rejected` | `editorial` |
| Unpublishable decision | `story_marked_unpublishable` | `editorial` |

These are required future audit events. Existing direct review writes are not
considered compliant merely because the workflow specifies the actions. City Admin
publication and CEO administrative visibility actions use the separate contract in
PUBLICATION_AND_PAYOUT.md and CEO_WORKFLOW.md; safety holds use the `safety` domain.

### 2.2 City Admin

Administrative Unpublish (CEO)
The CEO may perform an administrative unpublish for safety, override, or escalation reasons. This does not modify editorial publication fields (review_status, published_at, published_by).
This action:

hides the story from public view

freezes the story

logs the action

does not modify editorial review_status

does not modify production_units

does not modify payout batches

does not constitute editorial unpublishing

Editorial unpublish remains the sole authority of City Admins.

| Permitted Action                          | Notes                                                               |
|-------------------------------------------|---------------------------------------------------------------------|
| Publish an approved story                 | Only valid when `review_status = approved`                          |
| Unpublish a live story                    | Reverts to `review_status = approved` pending re-publish decision   |
| Create a `production_unit` through publication | Exactly one for the original story publication |
| Assemble `payout_batches`                | CEO authorizes payout batches                                       |
| Operate within `city_budget`             | Cannot set, change, or reallocate budget ceilings or allocations   |
| View available budget                    | No individual sponsor balances during publication                   |
| Override `review_status` (emergency)      | Audit log entry required; restricted to `rejected` or `unpublishable` overrides only |

---

## 3. Story Lifecycle States

`review_status` remains the canonical editorial workflow state. `is_published` remains the canonical public visibility state. No parallel `editorial_status` state machine is introduced. Draft and AI Editorial Ready are UI/recommendation labels, not new `review_status` values.

The editorial path is submitted → in_review → revision_requested → in_review (loop) → approved or rejected. CITY_ADMIN publication follows approval; it is not an Editor state transition. Publication Declined is a separate CITY_ADMIN decision and is not a new editorial status.

| `review_status`      | Set By      | Meaning                                                                 |
|----------------------|-------------|-------------------------------------------------------------------------|
| `submitted`          | System      | Contributor has submitted; no Editor has claimed it                     |
| `in_review`          | Editor      | An Editor has opened and is actively reviewing                          |
| `revision_requested` | Editor      | Editor has returned the story to the contributor with notes              |
| `approved`           | Editor      | Editor has passed the story; ready for City Admin to publish             |
| `rejected`           | Editor      | Editorial rejection; contributor is notified and may appeal               |
| `unpublishable`      | Editor      | Story cannot be published for structural/legal/policy reasons (see §8)  |
| `published`          | City Admin  | Story is live when `is_published = true` and all public eligibility gates pass |

---

## 4. Stage 1 — Story Submission

### 4.1 Contributor Actions
- Contributor creates a story record with all required metadata fields populated.
- System sets `review_status = submitted` and records `submitted_at`.
- `revision_requested` defaults to `false`; `revision_notes` is null.
- AI review follows submission and produces findings/recommendations without changing `review_status` or making the story public.

### 4.2 Assignment
- Stories enter the city's editorial queue ordered by `submitted_at` ascending.
- An Editor claims a story explicitly; claiming sets `review_status = in_review`.
- A story cannot be simultaneously claimed by two Editors. Claiming is atomic.

### 4.3 Submission Validation (system-enforced)
Submission is blocked if any of the following are true:
- Required metadata fields are empty (title, body, contributor ID, city ID).
- Story body is below the minimum word threshold configured in global Editorial Settings.
- Contributor account is suspended or unverified.

Editorial thresholds are platform-wide in v1. City-specific editorial thresholds and overrides are not supported.

---

## 5. Stage 2 — Editor Review

After AI review completes, the Editor considers the story, authorized source details, source verification states, Media Provenance, AI findings, and Contributor-submitted evidence. AI output is advisory; it neither approves nor rejects a story and does not determine truth.

Sources are reusable first-class entities linked to stories. Source ownership is identified by `contributor_id`; only the source creator, CITY_ADMIN, CEO, and PLATFORM_ADMIN may edit source metadata. EDITORs may review/comment but do not edit sources. Verification states are `pending`, `verified`, `private`, `unverifiable`, and `rejected`; private is not verified. The published story uses a stable source snapshot, so later source edits do not change its report.

### 5.1 Review Checklist (non-exhaustive; policy document governs)
Editors evaluate:
- Factual accuracy and sourcing
- Adherence to Electrum style guide
- Appropriate length and structure
- No conflict of interest with sponsor allocations active in the city
- Legal and policy compliance (see §8 for hard stops)

### 5.2 Fields Updated During Review

review_status = "in_review" // set on claim review_notes = <editor commentary> // incremental; replaces prior value on each save reviewed_at = <timestamp> // set on any terminal action (approved/rejected/unpublishable)

### 5.3 Review Time Limits
- **Standard queue:** Editor must take a terminal action within **5 business days** of claiming.
- **Expedited queue:** 48 hours (City Admin configurable per city).
- Overdue stories resurface in the queue and may be reassigned by the City Admin.

---

## 6. Stage 3 — Revision Request

### 6.1 Triggering a Revision

The Editor sets:
review_status = "revision_requested" revision_requested = true revision_notes = "<clear, actionable instructions for contributor>"

`reviewed_at` is **not** set at this stage — it is only written on terminal actions.

### 6.2 Revision Rules
- `revision_notes` is **required** and must be non-empty when `revision_requested = true`.
- The Editor must specify at minimum one of: factual correction, structural change, or
  policy compliance item.


### 6.3 Contributor Response
- Contributor updates the story body and/or metadata.
- Contributor re-submits, which sets `revision_requested = false` and `revision_notes` to null
  (system action on re-submit).
- `review_status` returns to `in_review`; the same Editor is notified.
- If the same Editor is unavailable, City Admin may reassign.

### 6.4 Revision Cycle Limit
On the 3rd returned revision without resolution:
- Editors and City Admins will manage revision cycle limits manually.

Revision Required is not appealable; the Contributor's path is revise and resubmit.

---

## 7. Stage 4 — Approval

### 7.1 Approval Criteria (all must be satisfied)
1. Story passes all review checklist items (§5.1).
2. No open revision requests (`revision_requested = false`).
3. Story body meets the platform-wide word minimum in Editorial Settings.
4. No active legal hold on the contributor or story.
5. Applicable editorial conflicts of interest are reviewed. Publication does not
   link sponsor allocations to individual stories.

### 7.2 Fields Written on Approval

review_status = "approved" review_notes = "<final editorial note — required>" reviewed_at = <UTC timestamp>

`revision_requested` and `revision_notes` must be `false` / null at time of approval;
system will reject the write otherwise.

### 7.3 Post-Approval
- Story enters the City Admin **publication queue** ordered by `reviewed_at` ascending.
- Editor's responsibility ends. No further Editor-writable fields change unless City Admin
  invokes an emergency override (§2.2).
- City Admin is notified (in-app + email digest) that a story is pending publication.

---

## 8. Stage 5 — Rejection and Unpublishable Criteria

### 8.1 Rejection (`review_status = rejected`)

Use rejection when the story **could theoretically be fixed** but the contributor has not
met standards after reasonable effort, or the topic is no longer timely.

**Rejection triggers:**
- Contributor failed to address revision notes after the maximum revision cycle.
- Story is factually inaccurate in a way the Editor cannot verify will be corrected.
- Story duplicates recently published content in the same city.
- Contributor withdrew consent post-submission.

**Fields written:**

review_status = "rejected" review_notes = "<reason for rejection — required; shown to contributor>" reviewed_at = <UTC timestamp>

A rejected story is an EDITOR editorial outcome and may be appealed. An appeal request does not itself change `review_status`; reconsideration remains within editorial decision authority. Rejected must not be used to represent CITY_ADMIN Publication Declined.

---

### 8.2 Unpublishable (`review_status = unpublishable`)

Use `unpublishable` when a story **cannot be published under any circumstances** due to
structural, legal, or safety reasons that are independent of content quality.

**Mandatory unpublishable criteria (hard stops):**

| Category              | Examples                                                              |
|-----------------------|-----------------------------------------------------------------------|
| Legal hold            | Active litigation referencing the story, subject, or contributor      |
| Safety risk           | Story exposes location or identity of a protected individual          |
| Privacy / data breach | Contains non-consented PII, health data, or minor identification      |
| Intellectual property | Plagiarism confirmed; unlicensed copyrighted material                 |
| Platform policy       | Content violates Electrum Terms of Service (hate, harassment, CSAM)  |

**Fields written:**

review_status = "unpublishable" review_notes = "<specific legal/policy/safety basis — required>" reviewed_at = <UTC timestamp>

An `unpublishable` story is **permanently closed** in the system. City Admin cannot
override to `published` directly; override is limited to `rejected` (see §2.2).
Unpublishable records are retained for audit purposes and cannot be hard-deleted by
any role.

---

## 9. Stage 6 — City Admin Handoff and Publication

### 9.1 Pre-Publication Checklist (City Admin)

Before publishing, City Admin confirms:
- [ ] `review_status = approved`
- [ ] `reviewed_at` is populated
- [ ] `review_notes` is non-empty
- [ ] `revision_requested = false`
- [ ] safety_hold = false
- [ ] No active legal hold (system flag)
- [ ] Available city budget is at least the selected tier's `gross_cost`
- [ ] No active safety hold; editorial approval does not override safety controls

### 9.2 Publication Action

City Admin executes the separate publication decision only after EDITOR approval. On original publication, the system sets `review_status = published`, `is_published = true`, and records `published_at` and `published_by`. It creates one production unit and exactly one Contributor and one Editor payout item, and increases spent amount by `gross_cost`. Publication performs no sponsor matching.

If City Admin chooses Publication Declined, the decision and required reason/notes are recorded separately from editorial review. The story is not published; `is_published` remains false and `review_status` remains the existing approved editorial outcome. Publication Declined may be appealed. An appeal request does not itself change visibility or editorial status.

No Editor fields are modified at publication time.

### 9.3 Publication: Production Unit

The original publication creates a `production_unit` for exactly one story; a story
may create at most one unit. It preserves the tier and gross, Contributor, and Editor
amounts. The Contributor item is payable to `story.contributor_id`, the Editor item
to `story.editor_id`; no additional payout item is permitted. A unit cannot be
created before publication or duplicated by retries or later visibility actions.

### 9.4 Unpublishing

City Admin may unpublish a live story:
- `review_status` reverts to `approved`.
- `published_at` and `published_by` are preserved in audit log.
- The production unit, tier, payout eligibility and items, and budget debit remain intact.
- Hide, unpublish, restore, and republish create no additional unit, payout item,
  budget effect, or financial event; restoring visibility is not a new financial publication.

---

## 10. Secondary Object Management 

Authority varies by object. CITY_ADMIN operates within approved budget and assembles
batches; CEO/PLATFORM_ADMIN administer budgets and CEO authorizes payout batches.

### 10.1 `city_budget`

- CEO/PLATFORM_ADMIN set total budget and allocated budget and maintain reserve.
- Available budget equals allocated budget minus spent amount; reserve equals total
  budget minus allocated budget.
- Publication requires available budget at least equal to `gross_cost`, and increases
  spent amount by `gross_cost`. CITY_ADMIN cannot change budget ceilings.

### 10.2 `sponsor_allocations`

- Sponsors fund city operations, not individual stories. CEO/PLATFORM_ADMIN administer
  budget allocation informed by sponsorship revenue.
- Publication does not select or match sponsors or consume individual sponsor
  balances. CITY_ADMIN cannot create, modify, delete, or change allocation rules.

### 10.3 `payout_batches`

- City Admin assembles batches; CEO authorizes or rejects them.
- A batch can include items from multiple production units. Retry approval by CEO
  or PLATFORM_ADMIN does not grant payout-batch authorization.

### 10.4 `payout_batch_items`

- Original publication creates exactly one Pending Contributor item and one Pending
  Editor item for the production unit. No additional item is permitted.
- CEO batch approval authorizes initial payment; Paid means successful payment and
  Failed means an unsuccessful attempt. CEO/PLATFORM_ADMIN may approve Failed →
  Authorized for a future batch. A unit stays Batched until both items are Paid.
- Visibility changes do not block or remove earned payout items.

---

## 11. Field Reference by Actor

### Editor-Writable Fields (story record)

| Field                | Type      | Set When                                          |
|----------------------|-----------|---------------------------------------------------|
| `review_status`      | enum      | On any review action                              |
| `review_notes`       | text      | Required on approve / reject / unpublishable      |
| `revision_requested` | boolean   | `true` on revision request; `false` on re-submit  |
| `revision_notes`     | text      | Required when `revision_requested = true`; null otherwise |
| `reviewed_at`        | timestamp | Set only on terminal actions (approve/reject/unpublishable) |

### City Admin-Writable Fields (story record)

| Field          | Type      | Set When                    |
|----------------|-----------|-----------------------------|
| `review_status`| enum      | Publication, unpublish, emergency override |
| `published_at` | timestamp | On publish                  |
| `published_by` | FK        | On publish                  |

### System-Written Fields (neither role writes directly)

| Field              | Written By System When                         |
|--------------------|------------------------------------------------|
| `submitted_at`     | Contributor submits                            |
| `revision_count`   | Incremented on each `revision_requested` write |
| `revision_limit_reached` | `revision_count` reaches configured max  |

---

## 12. Workflow Diagram

[Contributor] │ │ submit() ▼ ┌──────────────┐ │ submitted │◄──────────────────────────────────────────────┐ └──────┬───────┘ │ │ Editor.claim() │ ▼ │ ┌──────────────┐ │ │ in_review │◄─────────────────────────────┐ │ └──────┬───────┘ │ │ │ │ │ ┌───┴───┐ │ │ │ │ │ │ ▼ ▼ │ │ request approve ──────────────────► ┌──────────────┐ │ revision reject ──────────────────► │ approved │ │ unpublish ─────────────────► │ rejected │ │ │ │unpublishable │ │ │ └──────┬───────┘ │ ▼ │ │ ┌───────────────────────┐ │ CityAdmin │ │ revision_requested │──re-submit()──► │ .publish() │ └───────────────────────┘ ▼ │ ┌──────────────┐ │ │ published │─unpublish()─┘ └──────────────┘

---

## 13. Error States and Escalation

| Condition                              | Responsible Party | Resolution Path                                        |
|----------------------------------------|-------------------|--------------------------------------------------------|
| Story stuck in `in_review` > SLA limit | City Admin        | Reassign to another Editor via admin console            |
| Revision limit reached                 | Editor + City Admin | Editor must take terminal action; City Admin notified  |
| Payment attempt fails                  | CEO / PLATFORM_ADMIN | Approve retry as appropriate; unit stays Batched until both items are Paid |
| Available budget insufficient          | City Admin        | Defer publication or request a budget decision from CEO / PLATFORM_ADMIN |
| Emergency override of `unpublishable`  | City Admin        | Audit log written; legal review recommended            |
| Duplicate submission detected          | System → Editor   | Editor rejects duplicate; links canonical story ID     |
| Safety hold active                     | City Admin	     | Lift safety_hold or resolve safety concern before publishing |
---

*This document is authoritative for all Electrum editorial workflow implementations.
Changes must be reviewed by the Editorial Lead and City Admin Product Owner before merging.*
________________________________________
Key design decisions reflected in this draft:
•	Hard role boundary at published — the enum transition from approved → published is the only action gated exclusively to City Admin; every other status is Editor-writable, making the handoff clean and auditable.
•	reviewed_at written only on terminal actions — prevents a stale timestamp from appearing after revision cycles.
•	production_units gate on published status — billing records can't precede a live story, protecting payout_batch_items from dangling references.
•	revision_notes nulled on re-submit — prevents old instructions from lingering and confusing the next review pass.
•	unpublishable is permanent at the story level — City Admin override is bounded to rejected, never directly to published, maintaining the legal/safety intent of the flag.

