# EDITORIAL_MIGRATION_IMPACT_DECISIONS.md

Purpose:

Reconcile conflicts identified in
EDITORIAL_MIGRATION_IMPACT_ASSESSMENT.md
 
without modifying existing specifications.
 
This document serves as the authoritative bridge
between legacy publication architecture and the
new Editorial Review & Publication architecture.

## Editorial Status

No editorial_status field will be introduced
during v1.

review_status remains the canonical
editorial lifecycle field.

is_published remains the canonical
public visibility field.

## Role Conflict

EDITOR vs CITY_ADMIN

AI = Recommendation

EDITOR = Editorial Decision

CITY_ADMIN = Publication Decision

Such that:

Contributor
↓
AI Review
↓
EDITOR
(approve / revision / reject)
↓
CITY_ADMIN
(publish / decline publication)
↓
Published

This preserves the existing separation of duties already established elsewhere.

## Identity Contradictions

The assessment identified identity confusion:

profiles
 
contributors
 
admin_users
 
auth users

intermixed in the proposal.

### Canonical Identity Standards


story_reviews
→ admin_users.id

publication_decisions
→ admin_users.id

story_sources
→ contributor_id

No new editorial table may reference
profiles unless explicitly approved.

## Editorial Approval Is Not Publication

Publication remains the event that:

- creates production units
- creates payout eligibility
- affects city budgets
- consumes available city budget by `gross_cost` without story-level sponsor matching or credits

## Safety Workflow


Safety workflow remains independent
from editorial workflow.

No editorial action may remove,
override, or bypass an active safety hold.

### Contributor Sources

### Sources Are First-Class Objects

A source is its own entity. It is not owned by a story.

```text
Story → uses → Source
not:
Story owns Source
Reuse
A single source record can support multiple stories. Source records are not duplicated.
Example: one Oakland Tribune article can support Story A, Story B, and Story C.
Stories link to sources through a join relationship (for example, story_sources).
Editing a shared source record updates it everywhere it is used.
A source can be removed from a story without deleting the source record.
Independent Existence
A source can exist without being attached to any story. Contributors can build a source library before or while writing.
Private Sources
Private sources are allowed. Example: an anonymous interview.
Rules:
A private source does not count as verified evidence.
The public Editorial Transparency Report labels it Private Source.
The report does not imply that verification or public transparency exists where it does not.
Supported Formats
Question	Answer
Can contributors upload PDFs as sources?	Yes.
Can images be sources?	Yes.
Can panoramas be a source type?	No.
Panoramas and Photographic Evidence
Panoramas are not a source type. They are a subtype of Photograph.
The source type list stays as defined in Section 5. Photograph carries a media subtype, for example:
Photo
Panorama
Drone
Screenshot
Scan
This avoids a growing list of near-duplicate source types.

## Review Credits

Current state:

3 reviews/month

appears in the editorial spec.

But:

billing model not finalized
deposits not finalized
refill rules not finalized

This doesn't block editorial implementation either.

It only blocks monetization implementation.

## Public Transparency Report

### Purpose

Define which Editorial Transparency Report fields each audience can see, and which of those are configurable.

Visibility rules apply to the report's content, not to the story itself.

### Audiences

| Audience | Description |
|---|---|
| Public | Any reader viewing a published story. |
| Contributor | The story's author, while drafting, in review, or after a decision. |
| Admin | Authorized editorial and platform staff (CITY_ADMIN, CEO, PLATFORM_ADMIN). |

### Principles

- Show process, findings, and review status. Do not show scores, rankings, or author ratings.
- Report on the story, not the author.
- Disclosure is counts and statuses only, with no judgment about the story's quality or truth.
- Visibility is a governance setting, not a technical one.

### Field Visibility Matrix

Defaults shown. "Toggle" means a global setting controls whether the default applies.

| Field | Public | Contributor | Admin | Toggle |
|---|---|---|---|---|
| Citations Submitted | Yes | Yes | Yes | `show_citation_counts` |
| Sources Verified | Yes | Yes | Yes | `show_source_verification` |
| Primary Sources | Yes | Yes | Yes | `show_source_verification` |
| Source Diversity | Yes | Yes | Yes | `show_source_diversity` |
| Assertions Identified | Yes | Yes | Yes | `show_assertion_counts` |
| Supported | Yes | Yes | Yes | `show_assertion_counts` |
| Disputed | Yes | Yes | Yes | `show_assertion_counts` |
| Interpretive | Yes | Yes | Yes | `show_assertion_counts` |
| Editorial Review (Pass / Fail) | Yes | Yes | Yes | Always public |
| Plagiarism Review (Pass / Warning / Fail) | Yes | Yes | Yes | `show_plagiarism_status` |
| AI Review Date | Yes | Yes | Yes | `show_review_date` |
| Human Editor Approval (status and timestamp) | Yes | Yes | Yes | Always public |

### Non-Public Items

| Item | Public | Contributor | Admin | Toggle |
|---|---|---|---|---|
| Unsupported Assertions (readiness metric) | No | Yes | Yes | Fixed |
| Grammar Status / Grammar Issues | No | Yes | Yes | Fixed |
| Plagiarism Risk (readiness indicator) | No | Yes | Yes | Fixed |
| Submission Eligibility results | No | Yes | Yes | Fixed |
| Internal Editorial Notes | No | No | Yes | `show_internal_notes` (default off) |
| Raw AI Output | No | No | Yes | `show_raw_ai_output` (default off) |
| Review credit balance | No | Yes (own only) | Yes | Fixed |
| Publication decision and reason | No | Yes (own stories) | Yes | Fixed |

### Configurable Toggles

| Toggle | Default | Effect |
|---|---|---|
| `show_citation_counts` | On | Shows Citations Submitted. |
| `show_source_verification` | On | Shows Sources Verified and Primary Sources. |
| `show_source_diversity` | On | Shows Source Diversity. |
| `show_assertion_counts` | On | Shows Assertions Identified, Supported, Disputed, and Interpretive. |
| `show_plagiarism_status` | On | Shows the Plagiarism Review status. |
| `show_review_date` | On | Shows AI Review Date. |

### Rules

- Toggles are **global** and apply to all published stories.
- Only **CEO** and **PLATFORM_ADMIN** can change them, on the Editorial Settings screen.
- Contributors and admins always see the full report for stories they are authorized to view, regardless of public toggles.
- Editorial Review and Human Editor Approval cannot be hidden. They are the core of the transparency promise.
- Each toggle change is recorded in an immutable audit log (who, when, old value, new value).
- Visibility is evaluated at **display time**, so changing a toggle updates existing published stories. Stored report data is never altered.
- Hiding a field must not hide the fact that a review occurred.

### Should "Not Identified" be shown publicly? 

No

Because:

Competing Interpretations:
Not Identified

sounds like:

We searched and found none.

which may not be true.

It may simply mean:

None were submitted.
 
None were reviewed.
 
None were detected.

Instead:

Competing Interpretations

appears only when present.


### Alternative Views List

None. Count only. 

Example:

Competing Interpretations
Present (3 identified)

rather than:

Interpretation A
Interpretation B
Interpretation C

### Grammar Timing

Grammar metrics remain available during drafting.

Assertion mapping, plagiarism review, source verification,
and editorial readiness remain part of the
post-submission review process.


## Competing Interpretations

If competing interpretations are identified,
the report displays:

Competing Interpretations
Present (N identified)

The report does not enumerate or summarize
those interpretations.

If none are identified, the field is omitted.

## Media Provenance

Historical source media retained after
AI enhancement, reconstruction,
expansion, colorization, or panorama creation
must preserve attribution to the original source.

Generated or reconstructed content must be
clearly disclosed through a Media Provenance
system separate from the Editorial
Transparency Report.

Media Provenance deserves a field:

Original Source

Transformation Type 
- Enhanced
 
- Colorized
 
- Expanded
 
- Reconstructed

Historical Fidelity
 

Generated Content Present


### Media Subtype Field

Use:

Fixed values

photo

panorama

drone

scan

screenshot

map

illustration

reconstruction


## Citation Counts

Does a private source count in Citations Submitted?

Yes.

Because:

Citations Submitted

answers:

"How many citations did the author submit?"

not:

"How many citations were verified?"

That's already covered by:

Sources Verified

So:

Example:

Public Sources: 8
Private Sources: 2

Report:

Citations Submitted
10
 
Sources Verified
8

The discrepancy itself tells the reader something.

Private sources count toward Citations Submitted
but do not count toward Sources Verified.

## Source Ownership

Current wording says:

Editing a shared source record updates it everywhere.

I would actually reverse course here.


My recommendation:

### Source Library Model

Source:

Reusable
 

but

Immutable after publication

or versioned.

Something like:

Source v1
 
Source v2

if edits occur.

Much safer.

If that's too ambitious for v1:

I would simply say:

Only the source creator or administrators
may edit a source record.

That avoids collaborative editing chaos.

My Recommendation
Sources may support multiple stories.
 
Only the source creator,
CITY_ADMIN,
CEO,
or PLATFORM_ADMIN
may modify a source.
 
Editors may comment on sources
but do not modify source metadata.

## Source Verification States


Right now we know:

Private Source
 
Verified Source
 
Unverified Source

But we don't know the full lifecycle.

I'd lock something like:

pending
 
verified
 
private
 
unverifiable
 
rejected

## Publication Decision Taxonomy

Existing:

Publish
 
Decline Publication
and



Reject
 
Revision Required
But I'd want one canonical matrix.

Something like:

Actor	Outcome
AI	Recommendation
EDITOR	Approved / Revision Required / Rejected
CITY_ADMIN	Published / Publication Declined
Safety	Safety Hold
That's actually one of the cleanest governance structures I've seen emerge from Electrum.

### Story Versioning

Once AI reviews exist:

Story v1
 
Review
 
Revision
 
Story v2
 
Review
 
Revision
 
Story v3
 
Publish

Question: 

Does the transparency report describe:

the submitted version

or

the published version?

Published version only.

## Source Snapshots

If Source A changes, does Story B's transparency report change?

No.

Published stories preserve their source snapshot.

## Editorial Settings Scope

Editorial Settings are platform-wide.

City-specific editorial policy is out of scope for v1.

