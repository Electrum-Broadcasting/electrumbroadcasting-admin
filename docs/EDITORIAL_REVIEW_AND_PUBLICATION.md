# EDITORIAL_REVIEW_AND_PUBLICATION.md

**Status:** Draft v1
**Scope:** Sections 1–10 and 13–22 describe the v1 editorial architecture and compatibility requirements. Sections 11–12 are strategic roadmap items; schema and implementation decisions remain governed by the authoritative reconciliation documents.

---

## 1. Vision

### Purpose

Define Electrum's evidence-first editorial workflow.

Electrum prioritizes:

- transparency over authority
- evidence over opinion
- explainable publication decisions
- support for competing interpretations
- human editorial accountability

The purpose of AI review is not to determine truth.

The purpose of AI review is to assist contributors, editors, and readers by evaluating evidence quality, attribution, and editorial readiness.

---

## 2. Editorial Philosophy

### Guiding Principles

#### Evidence Is Visible

Readers should be able to understand how a story was reviewed.

#### Interpretation Is Permitted

Authors may advance:

- novel theories
- minority viewpoints
- competing interpretations

provided:

- evidence is disclosed
- sources are cited
- assertions are clearly distinguished from interpretation

#### AI Does Not Determine Truth

AI may identify:

- supported assertions
- disputed assertions
- uncited assertions

AI may not determine:

- historical truth
- publication worthiness

#### Humans Retain Publication Authority

Publication decisions remain human decisions.

---

## 3. Story Lifecycle

```text
Contributor draft
  ↓ submit
review_status = submitted / in_review
  ↓ AI recommendation (not a lifecycle state)
EDITOR decision: approved / revision_requested / rejected
  ↓ if approved
CITY_ADMIN decision: publish / Publication Declined
  ↓ if published
review_status = published AND is_published = true
  ↓
Public Story Page and Editorial Transparency Report
```

`review_status` remains the canonical editorial workflow state. `is_published` remains the canonical public visibility state. No `editorial_status` field or parallel lifecycle is introduced in v1. The existing public eligibility checks, including the applicable safety hold, continue to apply.

### Draft

Author actively editing story before submission. Draft is a UI/workflow label, not a new `review_status` value.

### Submitted

The existing workflow sets `review_status = submitted`; an Editor claiming it sets `review_status = in_review`.

### AI Editorial Review

Automated checks executed. Includes:

- Citation Review
- Source Verification
- Assertion Mapping
- Plagiarism Review
- Grammar Review

AI produces findings and a recommendation only. “Editorial Ready” is a display label for an AI recommendation; it is not an Editor approval, a `review_status` value, or permission to publish.

### Revision Required

The EDITOR records `review_status = revision_requested` and actionable revision notes. The Contributor revises and resubmits through the existing workflow. Revision Required is not appealable.

### Editorial Decision

The EDITOR records one of the existing editorial outcomes: `approved`, `revision_requested`, or `rejected`. Approved means editorial review passed and the story enters the CITY_ADMIN publication queue; it does not make the story public. Rejected is an editorial outcome and may be appealed.

### Publication Decision

CITY_ADMIN reviews the editorially approved story and records a separate publication outcome:

- **Published:** the final human action before public visibility; `review_status = published`, `is_published = true`, and publication metadata are set under existing platform rules.
- **Publication Declined:** a CITY_ADMIN publication outcome, distinct from EDITOR Rejected. It does not change `review_status`, publish the story, or alter the editorial decision. It may be appealed.

Appeals return to the authority responsible for the original decision. Existing CEO dispute escalation remains available and does not confer publication authority. A request to appeal does not itself change lifecycle or visibility.

### Published

Publication requires the existing safety and platform publication gates. Publication remains the financially significant event governed by `PUBLICATION_AND_PAYOUT.md`.

### Public Transparency Report

Shown only with an eligible published story and based on the published story/source snapshot. It does not expose unpublished content or internal review output.

---

## 4. Editorial Transparency Report

### Canonical Fields

| Field | Description |
|---|---|
| Citations Submitted | Number of citations provided by the Contributor, including private sources. |
| Sources Verified | Number of sources in the `verified` state; private sources are excluded. |
| Primary Sources | Number of primary-source references. |
| Source Diversity | Distribution of source categories. |
| Assertions Identified | Count displayed under the global assertion-count toggle; per-assertion evidence mapping is not required for v1. |
| Supported / Disputed / Interpretive | Counts displayed under the global assertion-count toggle; do not enumerate competing interpretations. |
| Editorial Review | Pass / Fail; always public when the published report is shown. |
| Plagiarism Review | Pass / Warning / Fail; public visibility follows the global setting. |
| AI Review Date | Timestamp; public visibility follows the global setting. |
| Human Editor Approval | Status and timestamp; always public when the published report is shown. |
| Competing Interpretations | Omitted when absent; otherwise `Present (N identified)`, without listing interpretations. |

Public display toggles are global and applied at display time. Contributors see their own full report and authorized Admin staff (CITY_ADMIN, CEO, PLATFORM_ADMIN) see the full report regardless of public toggles. Internal editorial notes, raw AI output, readiness-only metrics, author scores/rankings, and private source details are not public. Private sources are labeled `Private Source`; this does not assert verification.

The report is not a review workspace. EDITORs review story content, sources, provenance, AI findings, and feedback; the Editorial UI does not grant EDITORs the audience-specific transparency report.

---

## 5. Source Management

### Sources As First-Class Objects

Sources are reusable, first-class entities independent of stories. Stories link to sources; a source can exist without a story and can support multiple stories. Removing a story's source link does not delete the source.

### Source Types

The supported source types are:

- Government Record, Academic Publication, Newspaper, Book, Archive, Interview,
  Photograph, Letter, Diary, Map, and Other.
- Panoramas are a media subtype of Photograph, not a source type.

### Ownership and Verification

Source ownership is identified by `contributor_id`. The source creator, CITY_ADMIN, CEO, and PLATFORM_ADMIN may edit source metadata. EDITORs may review and comment, but may not edit source metadata. Sources are reusable; later edits do not change a published story's source snapshot.

Verification states are `pending`, `verified`, `private`, `unverifiable`, and `rejected`. `private` is not a verification result. A private source is allowed, counts toward Citations Submitted, does not count toward Sources Verified, and is labeled `Private Source` in the public report. Its source details are not public.

### Published Source Snapshot

The Editorial Transparency Report describes the published story version and its source snapshot. Subsequent edits to a reusable source do not alter the published report. Historical source media retains original-source attribution and discloses generated or reconstructed content through separate Media Provenance.

---

## 6. Contributor Experience

### Story Editor Tabs

#### Content

Rich text editor.

#### Sources

Source management interface. Contributor can:

- add sources
- edit sources they own
- attach reusable existing sources
- remove sources
- verify source completeness

The Contributor may view source metadata they own or use on their own story, but may not edit another Contributor's source. Private source details are not exposed publicly.

#### Relationships

Existing relationship system.

#### Panoramas

Existing panorama system.

#### Review

Editorial readiness dashboard.

---

## 7. Contributor Review Dashboard

### Editorial Readiness Metrics

Examples:

- Assertions Found
- Unsupported Assertions
- Sources Added
- Sources Verified
- Primary Sources
- Source Diversity
- Grammar Status
- Plagiarism Risk

### Submission Eligibility

Submission requirements are governed by platform-wide Editorial Settings. City-specific editorial thresholds are out of scope in v1. The global policy may include:

- minimum sources
- minimum word count
- source completeness
- required metadata

---

## 8. AI Review Architecture

### Provider

Initial provider: Microsoft Azure OpenAI.

### Administrative Configuration

Managed globally. Accessible only to:

- CEO
- PLATFORM_ADMIN

### Secret Storage

Examples:

- `AZURE_OPENAI_ENDPOINT`
- `AZURE_OPENAI_API_KEY`
- `AZURE_OPENAI_MODEL`

### Execution Flow

```text
Submit Story
      ↓
Review Queue
      ↓
Azure Review
      ↓
Recommendation and findings
      ↓
story_reviews
```

AI output is advisory and does not transition `review_status`, approve/reject a story, determine publication, or expose content publicly. Editorial-ready labels represent recommendations only.

---

## 9. Editorial Governance

### Decision Authority

- AI: recommendation only.
- EDITOR: editorial decision (`approved`, `revision_requested`, or `rejected`).
- CITY_ADMIN: separate publication decision (`Published` or `Publication Declined`).

Editorial approval and publication are distinct. Only CITY_ADMIN performs the final publish action and publication remains governed by existing safety, visibility, audit, and financial contracts.

### Future Roles

Potential future role: `MANAGING_EDITOR` or `PUBLICATION_EDITOR`.

### Explainable Publication Decisions

CITY_ADMIN publication decisions require:

- **Decision:** Published / Publication Declined
- **Reason:** Mandatory.
- **Comment:** Required when publication is declined.

Example reason categories:

- Out Of Scope
- Duplicate Topic
- Further Research Needed
- Editorial Priorities
- Other

### Immutable Audit Log

Publication decisions are permanently recorded without edits or deletion. `publication_decisions` represents CITY_ADMIN publication history; `story_reviews` represents AI/editorial review history. Both remain distinct from operational `admin_action_logs`.

---

## 10. Contributor Review Credits

### Goals

- Prevent abuse.
- Encourage learning.
- Control AI costs.

### Free Allocation

The existing three-full-reviews-per-month value is an example, not a settled rate or monetization policy.

### Readiness Checks

Unlimited. Low-cost. Non-AI.

### Full Review

Triggered on submission under the configured review-credit rules. Review-credit accounting is distinct from publication, production units, city budgets, sponsor credits, and payout eligibility. The billing/deposit/refill model remains undecided and is not a v1 publication requirement.

### Future Monetization

Potential options:

- Additional Review Credits
- Contributor Subscription
- Refundable Editorial Deposit

No implementation decision yet.

---

## 11. AI-Assisted Seed Content *(Roadmap)*

### Launch Strategy

Allow content that is:

- AI-assisted
- Human-reviewed
- Evidence-supported

Discourage fully autonomous publication without human review.

### Disclosure

Future optional field: **AI Assisted** (Yes / No).

---

## 12. Future Directions *(Roadmap)*

### Assertion-Level Evidence Mapping

Link assertions directly to sources.

### Competing Interpretation Detection

Identify multiple evidence-supported viewpoints.

### Theory Classification

Detect Supported, Disputed, Interpretive, and Theoretical assertions without assigning truth.

### Evidence Navigation

Potential future filters:

- Highly Disputed Stories
- Primary Source Stories
- Competing Interpretations
- Original Theories
- High Source Diversity

### Evidence Table

story_assertions
assertion_sources

--- 


## 13. Editorial Data Model

The existing `civic_stories.review_status` remains the canonical editorial lifecycle. `is_published` remains the public visibility state. Editorial readiness is a recommendation, not a lifecycle value. The existing story record and its established fields remain authoritative for submission, revision, editorial decision, publication, and safety.

Editorial information is conceptually separated by purpose:

- `story_reviews` represents AI review findings/recommendations and editorial review history; human review actors use `admin_users.id`.
- `story_sources` represents reusable source entities and story-source use; ownership is attributed to the Contributor through `contributor_id`.
- `publication_decisions` represents CITY_ADMIN publication outcomes and is attributable to `admin_users.id`.
- `review_credits` represents review-credit accounting and is not publication compensation or payout eligibility.
- `editorial_settings` represents platform-wide settings in v1.

No schema, field list, identity reference, or migration is defined here. `story_assertions` and `assertion_sources` remain roadmap concepts, not v1 requirements.

## 14. Review Queue System


The Editor queue is derived from existing `review_status` workflow states, such as submitted, in_review, revision_requested, approved, and rejected. AI processing and Editorial Ready are recommendation/processing indicators, not new lifecycle states. Published is the CITY_ADMIN outcome represented by the existing publication state. Publication Declined is a separate recorded CITY_ADMIN outcome, not an editorial status.

### Dashboard Counts

Editors will want:

Stories Awaiting Review

Stories Awaiting Revision

Stories Approved and Awaiting CITY_ADMIN Publication
Published Today
Publication Declined Today


## 15. Contributor Backend Layout


### Contributor Story Editor
Content

Sources

Relationships

Panoramas

Review

### Contributor Story List

Authors need to see:

Draft

Submitted

Revision Required

Editorial Ready (AI recommendation only)

Approved (EDITOR decision; awaiting CITY_ADMIN publication)

Rejected (EDITOR decision; appeal allowed)

Published

Publication Declined (CITY_ADMIN decision; appeal allowed)

Revision Required uses the existing revise-and-resubmit workflow and cannot be appealed. Contributor-visible labels do not create or alter `review_status` values.

### Contributor Notifications

Examples:

AI Review Complete

Revision Requested

Story Published

Editorial Rejected

Publication Declined


## 16. Editor Backend Layout


### Editor Dashboard
Review Queue

Revision Requests

Approved Stories (handoff to CITY_ADMIN)

Rejected Stories

### Story Review Screen

Layout:

Story

Sources

Media Provenance

AI Findings

Editorial Decision


The EDITOR does not make publication decisions or receive the audience-specific Editorial Transparency Report. The review screen presents only the story, authorized source details, provenance, AI findings, and editorial feedback needed for the editorial decision.

## 17. CITY_ADMIN Publication Console


### Publication Queue

Show:

Story Title

Author

Submission Date

Canonical `review_status` and Editor decision

AI Review Status

AI recommendation (advisory only)

### Decision Panel
Publish

Publication Declined


If Decline:

Reason Required

Comment Required

Audit History

CITY_ADMIN should see prior publication decisions, publication history, and editorial history as read-only context. Publication Declined is distinct from EDITOR Rejected and cannot rewrite `review_status` or bypass an active safety hold.

## 18. Editorial Settings


### Access
CEO

PLATFORM_ADMIN


Only. Editorial Settings are global/platform-wide in v1; city-specific thresholds and overrides are out of scope.

### Review Policy
Minimum Sources

Minimum Word Count

Require Source Verification

Require Grammar Pass

Require Plagiarism Pass

### Review Credits
Free Reviews Per Month

Review Credit Cost

Deposit Amount

### Transparency Report Settings
Global display toggles control Citation Counts, Source Verification, Source Diversity, Assertion Counts, Plagiarism Status, and AI Review Date. Editorial Review and Human Editor Approval remain public for an eligible published report. Public toggles do not expose internal notes, raw AI output, readiness-only metrics, author rankings, or private source details.

## 19. Appeals & Reconsideration

The appeal and resubmission paths are distinct:

| Recorded outcome | Authority | Contributor path |
|---|---|---|
| Rejected | EDITOR editorial decision | Appeal Allowed. |
| Publication Declined | CITY_ADMIN publication decision | Appeal Allowed. |
| Revision Required (`review_status = revision_requested`) | EDITOR editorial decision | Revise and Resubmit; appeal is not available. |

Rejected is not Publication Declined. A CITY_ADMIN publication decision is not an editorial decision, and an appeal request does not itself alter `review_status`, `is_published`, or publication metadata. Appeals return to the authority responsible for the original decision; existing CEO dispute escalation remains available without conferring publication authority.

The existing editorial workflow continues to govern its outcomes, revision process, and safety/policy handling. This section does not introduce a permanent-rejection status or a second lifecycle.

### Reconsideration Process
Contributor Response Options

After a decision:

Accept Decision

Request Clarification

Appeal Decision

Revise And Resubmit


availability depends on outcome type.

The permitted mapping is fixed: Rejected → Appeal Allowed; Publication Declined → Appeal Allowed; Revision Required → Revise and Resubmit, with no appeal.

### Decision Transparency

All decisions must record:

Decision Type

Reason Category

Decision Notes

Decision Maker

Decision Timestamp


Editorial review outcomes belong to editorial review history and existing `review_status`; CITY_ADMIN publication outcomes belong to `publication_decisions`. Both are distinct from operational `admin_action_logs`. Publication decision attribution uses `admin_users.id`; no `profiles` identity is introduced.


## 20. Editorial Analytics


The transparency infrastructure will generate incredible analytics.

### Platform Metrics
Stories Submitted

Publication Rate

Revision Rate

Average Source Count

Average Source Diversity

Average Assertions

### Contributor Metrics

Contributor metrics are private, not visible to the public. These stats are visible to Electrum administrative staff.

Stories Published

Editorial Rejections and Publication Declines (reported separately)

Average Revision Cycles

### City Metrics
Top Topics

Most Cited Sources

Most Referenced Archives

Coverage Gaps

## 21. Editorial Recommendations vs Editorial Decisions

AI produces recommendations; EDITOR makes editorial decisions; CITY_ADMIN makes publication decisions. “Editorial Ready” is an AI recommendation only and does not equal `review_status = approved`. AI recommendations do not change lifecycle or publication fields. EDITOR approval is not publication; only CITY_ADMIN may perform the final publish action.

## 22. Editorial Records and Roadmap

This section defines conceptual ownership only. It is not a schema proposal and does not authorize table or field changes.

- `story_reviews`: AI findings/recommendations and editorial review history; human reviewer identity uses `admin_users.id`.
- `story_sources`: reusable source entities linked to stories; ownership uses `contributor_id`.
- `publication_decisions`: CITY_ADMIN publication outcomes (`Published` or `Publication Declined`); decision-maker identity uses `admin_users.id`.
- `review_credits`: review-credit accounting, separate from publication compensation and payout eligibility.
- `editorial_settings`: global-only v1 Editorial Settings.
- `story_assertions` and `assertion_sources`: deferred roadmap items, not v1 implementation requirements.

The existing story record remains authoritative for `review_status`, `is_published`, `published_at`, `published_by`, revision fields, and safety fields. No `editorial_status`, `stories(id)` editorial relationship, or `profiles` reference is introduced by this specification.

### Source and Media Requirements

Sources are reusable first-class entities; verification states are `pending`, `verified`, `private`, `unverifiable`, and `rejected`. Private sources count toward Citations Submitted, not Sources Verified, and are labeled `Private Source` in the public report. Published stories use stable source snapshots, so later source edits do not change published reports.

Media Provenance is separate from the Editorial Transparency Report. Its fields are Original Source, Media Subtype, required Transformation Type, Historical Fidelity, and Generated Content Present. Transformation Type values are Enhanced, Colorized, Expanded, and Reconstructed. Media Subtype values remain photo, panorama, drone, scan, screenshot, map, illustration, and reconstruction.
