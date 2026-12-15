CONTRIBUTOR_UI_SPEC.md

Status: Draft v1

Purpose: Define Contributor-facing interfaces for story creation, source management, editorial review, revision cycles, and publication tracking.

1. Design Goals

The Contributor experience should:

encourage evidence-backed storytelling
teach platform standards
provide clear review feedback
support revision and improvement
never expose publication controls

Contributors are authors.

They are not editors or publishers.

2. Contributor Dashboard
Sections
My Stories
 
Drafts
 
Submitted
 
Revision Required
 
Editorial Ready (AI recommendation only)
 
Approved (EDITOR decision; awaiting CITY_ADMIN publication)
 
Rejected (EDITOR decision; appeal allowed)
 
Published
 
Publication Declined (CITY_ADMIN decision; appeal allowed)
Dashboard Summary

Display:

Stories In Progress
 
Stories Under Review
 
Stories Published
 
Review Credits Remaining
3. Story Lifecycle Visibility

Contributors may view:

Draft
 
Submitted
 
Revision Required
 
Editorial Ready (AI recommendation only)
 
Approved
 
Rejected
 
Published
 
Publication Declined

Editorial Ready is an AI recommendation, not an Editor decision or `review_status` value. Revision Required maps to the existing `revision_requested` state. Approved and Rejected are editorial outcomes; Publication Declined is a separate CITY_ADMIN outcome. Contributors may not directly change lifecycle status.

4. Story Editor

Primary tabs:

Content
 
Sources
 
Relationships
 
Panoramas
 
Review
5. Content Tab
Purpose

Story writing and organization.

Components
Title
 
Summary
 
Rich Text Body
 
Metadata
 
Tags
 
Story Category
Actions
Save Draft

available at all times.

6. Sources Tab
Purpose

Evidence management.

Source Library

Contributors can:

Create Source
 
Attach Existing Source
 
View Source
 
Remove Source Link
Source Types
Government Record
 
Academic Publication
 
Newspaper
 
Book
 
Archive
 
Interview
 
Photograph
 
Letter
 
Diary
 
Map
 
Other
Source Verification Display

Available statuses:

Pending
 
Verified
 
Private
 
Unverifiable
 
Rejected

Private is not a verified state. Private sources count toward Citations Submitted, not Sources Verified; their details are not public and the public report labels them `Private Source`.

Source ownership and edit permission:

- The source creator/owner is identified by `contributor_id`.
- A Contributor may edit only their own source metadata.
- CITY_ADMIN, CEO, and PLATFORM_ADMIN may edit source metadata.
- EDITORs may review/comment but may not edit source metadata.
- Reusing a source does not change its owner. Removing a story's source link does not delete the reusable source.
- A Contributor may view sources they own or use on their own story; private details are not included in public output.
7. Media Provenance Display

For image-based sources:

Original Source
 
Media Subtype

Transformation Type (required)
 
Historical Fidelity
 
Generated Content Present

Transformation Type values: Enhanced, Colorized, Expanded, Reconstructed. Media Provenance remains separate from the Editorial Transparency Report.

Published stories use a stable source snapshot. Later edits to reusable source metadata do not change a published story's source snapshot or transparency report.
8. Relationships Tab

Contributors may connect stories to:

Places
 
Events
 
Entities
 
Moments
 
Neighborhoods
 
Artifacts
9. Panoramas Tab

Contributors may:

Attach Panoramas
 
Select Hero Panorama
 
Select Inline Panoramas

Publication controls are not available.

10. Review Tab
Purpose

Editorial readiness.

Live Readiness Metrics

Available during drafting:

Word Count
 
Sources Added
 
Sources Verified
 
Source Diversity
 
Grammar Issues
 
Required Fields Complete
Not Available During Drafting

The following require submission:

Plagiarism Review
 
Assertion Mapping
 
Competing Interpretations
 
Editorial Recommendation
11. Review Credits

Display:

Reviews Remaining This Month

Example:

3 Reviews Remaining

If no credits remain:

Submission unavailable.

with explanatory messaging.

12. Submission Workflow

Button:

Submit For Editorial Review

Confirmation:

Review credit consumed.
 
Story submitted successfully.
13. Review Results

After review completion:

Editorial Recommendation
Editorial Ready (AI recommendation only)
 
Revision Required

Editor outcome: Approved, Revision Required, or Rejected

CITY_ADMIN outcome: Published or Publication Declined

The Contributor sees the Editorial Transparency Report for their own story. The public report is shown only after publication and contains only approved public fields.
Review Findings

Display:

Sources Verified
 
Assertions Identified
 
Supported
 
Disputed
 
Interpretive
 
Plagiarism Review
14. Revision Workflow

If revision requested:

Display:

Revision Notes
 
Required Changes
 
Editor Feedback

Contributor may:

Edit Story
 
Resubmit
15. Publication Visibility

Contributors may view:

Publication Status
 
Publication Date
 
Publication Decision

If publication is declined:

Display:

Publication Declined
 
Reason
 
Decision Notes

for that contributor only.

Publication Declined is not Editorial Rejected and does not change editorial `review_status`. An appeal is available for Rejected and Publication Declined. Revision Required provides Revise and Resubmit and no appeal action.

16. Contributor Acceptance Criteria
CAC-001

Contributors must be able to create, edit, save, and submit stories.

CAC-002

Contributors must be able to attach and reuse sources.

CAC-003

Contributors must not have publication permissions.

CAC-004

Contributors must be able to view editorial feedback.

CAC-005

Contributors must be able to revise and resubmit stories.

CAC-006

Contributors must be able to view review-credit balances.

CAC-007

Contributors must be able to view editorial outcomes.

CAC-008

Contributors must be able to view publication outcomes for their own stories.

CAC-009

Contributors must never see raw AI output.

CAC-010

Contributors must never see internal editorial notes.

CAC-011

Contributors must see media provenance information for image-based sources.

CAC-012

Contributor workflows must follow the authoritative lifecycle:

Contributor submission → AI recommendation → EDITOR decision (Approved, Revision Required, or Rejected) → CITY_ADMIN publication decision (Published or Publication Declined) → public visibility only when `review_status = published`, `is_published = true`, and existing safety/public eligibility requirements are satisfied.

`review_status` remains the canonical editorial workflow state; `is_published` remains the canonical public visibility state. Editorial Ready is not an approval or lifecycle state. Rejected and Publication Declined are distinct and appealable; Revision Required is handled only by revise-and-resubmit. Contributors cannot publish or change lifecycle state.