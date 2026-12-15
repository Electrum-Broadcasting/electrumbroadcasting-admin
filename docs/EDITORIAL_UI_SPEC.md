EDITORIAL_UI_SPEC.md

Status: Draft v1
Purpose: Define contributor, editor, CITY_ADMIN, and platform-administration interfaces required to support the evidence-first editorial system.

Authority:

EDITORIAL_REVIEW_AND_PUBLICATION.md
EDITORIAL_MIGRATION_IMPACT_DECISIONS.md
EDITORIAL_RECONCILIATION_ADDENDUM.md

This document defines UI behavior only.

It does not define:

database schema
SQL
RLS
migrations
RPC implementation
1. Design Principles
Evidence First

The interface should encourage evidence collection before publication.

Sources are treated as first-class editorial objects.

Review Before Publication

Publication is never a direct contributor action.

Every story moves through review and publication stages.

Transparency Over Scoring

The platform reports editorial findings.

The platform does not score authors.

The platform does not rank contributors.

The platform does not assign trust scores.

Human Authority

AI recommendations are advisory.

Human decisions remain authoritative.

2. Contributor Experience
Contributor Navigation
My Stories

Drafts

Submitted

Revision Required

Editorial Ready

Approved (EDITOR decision; awaiting CITY_ADMIN publication)

Rejected (EDITOR decision; appeal allowed)

Published

Publication Declined (CITY_ADMIN decision; appeal allowed)

Editorial Ready is an AI recommendation only and is not an editorial decision or a `review_status` value. Revision Required maps to `review_status = revision_requested`; it is handled by revise-and-resubmit and cannot be appealed.

Story Editor Layout

Primary tabs:

Content

Sources

Relationships

Panoramas

Review


Additional tabs may be added in future versions.

3. Content Tab
Purpose

Primary story authoring surface.

Components
Title
Story Title

Summary
Story Summary

Rich Text Editor

Supports:

Headings

Paragraphs

Links

Images

Quotes

Lists

Embedded Panoramas

Metadata
Category

Tags

Date Range

Related Objects

Save Behavior
Save Draft


available at all times.

Autosave is permitted.

Publication actions are not available here.

4. Sources Tab
Purpose

Manage evidence and references supporting the story.

Sources Panel

Displays:

Source Title

Source Type

Verification Status

Created By

Linked Stories Count

Add Source
+ Add Source


Supported source types:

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

Source Form

Fields:

Title

Author

Publication

URL

Publication Date

Source Type

Notes

Source Verification Indicator

Examples:

Verified

Pending

Private

Unverifiable

Rejected

Source Reuse

Sources may be reused across multiple stories.

Contributors may attach existing sources.

Sources are independent, reusable entities. Removing a source link from a story does not delete the source. A Contributor may view metadata for sources they own or use on their own story, but may edit only their own sources; authorized admins may also edit them. Private source details are not public. The published story's source snapshot is stable and later source edits do not change its report.

Verification states are Pending, Verified, Private, Unverifiable, and Rejected. Private is not Verified; private sources count toward Citations Submitted, not Sources Verified, and appear publicly only as `Private Source`.

Source Ownership

Only:

Source Creator

CITY_ADMIN

CEO

PLATFORM_ADMIN


may edit source metadata.

Editors may review but do not edit source metadata.

Media Provenance Section

Visible for image-based sources.

Displays:

Original Source

Media Subtype

Transformation Type (required)

Historical Fidelity

Generated Content Present

Transformation Type values: Enhanced, Colorized, Expanded, Reconstructed. Media Provenance remains separate from the Editorial Transparency Report.

Media Subtypes
Photo

Panorama

Drone

Screenshot

Scan

Map

Illustration

Reconstruction

5. Relationships Tab

Uses existing Electrum relationship workflows.

Supports:

Places

Entities

Events

Moments

Neighborhoods

Artifacts


No editorial-specific behavior.

6. Panoramas Tab

Uses existing panorama workflows.

Supports:

Hero Panorama

Inline Panoramas

Related Panoramas

Provenance Warning

If AI-generated expansion exists:

Display:

AI-Assisted Reconstruction Present


with a link to provenance information.

7. Review Tab
Purpose

Show Contributor readiness information before submission. Readiness and AI recommendation labels are advisory; they do not represent Editor approval, change `review_status`, or grant publication visibility.

8. Live Readiness Metrics

Available during drafting.

Readiness Panel

Examples:

Word Count

Sources Added

Sources Verified

Primary Sources

Source Diversity

Grammar Issues

Required Fields Complete

Readiness Status

Examples:

Ready For Submission

Additional Sources Needed

Metadata Incomplete

Not Evaluated During Drafting

These require full review:

Assertion Mapping

Plagiarism Review

Editorial Recommendation

Competing Interpretations

Contributor's full Transparency Report (after review; not a public report until publication)

9. Submission Panel

Displays:

Remaining Review Credits


Example:

3 Reviews Remaining

Submit Story

Button:

Submit For Editorial Review

Submission Confirmation

Displays:

Review credit consumed.

Story submitted successfully.

10. Contributor Review Results

After review completion.

Displays:

Editorial Recommendation
Editorial Ready (AI recommendation only)

EDITOR decision: Approved, Revision Required, or Rejected

CITY_ADMIN outcome: Published or Publication Declined

Only the Editor makes the editorial decision. Publication Declined is not Rejected.

Review Findings

Examples:

Assertions Identified

Supported

Disputed

Interpretive

Sources Verified

Plagiarism Review

Grammar Review

Revision Request

Displays:

Revision Notes

Required Changes

Editor Comments

11. Contributor Story List

Columns:

Title

Status

Last Updated

Review Status

Publication Status

Filters
Draft

Submitted

Revision Required

Editorial Ready

Approved

Rejected

Published

Publication Declined

Draft is a pre-submission UI label; Editorial Ready is an AI recommendation; Approved/Rejected are Editor outcomes; Publication Declined is a separate CITY_ADMIN outcome. These display labels do not create lifecycle values.

12. Editor Dashboard
Purpose

Perform editorial review.

Navigation
Review Queue

Active Reviews

Revision Requests

Approved Stories

Rejected Stories

13. Review Queue

Displays:

Story

Contributor

Submission Date

Source Count

Review Status

Queue Actions
Open Story

Begin Review

Request Revision

Approve

Reject

14. Editor Review Screen

Layout:

Story Content

Sources

Media Provenance

AI Findings

Editorial Feedback

Decision Panel


Single-page workflow.

No context switching required.

The EDITOR does not receive the Editorial Transparency Report or its audience-specific fields. The screen may show AI findings and source/provenance information needed for editorial review.

15. AI Findings Panel

Displays:

Citations Submitted

Sources Verified

Assertions Identified

Supported

Disputed

Interpretive

Competing Interpretations

Display only if present:

Competing Interpretations

Present (N identified)


Alternative interpretations are not enumerated.

16. Editor Decision Panel

Actions:

Approve

Request Revision

Reject

Revision Request

Requires:

Revision Notes

Reject

Requires:

Reason

Notes

17. CITY_ADMIN Dashboard
Purpose

Publication authority console.

Navigation
Publication Queue

Published Stories

Publication Decisions

Audit History

18. Publication Queue

Displays:

Story

Contributor

Editor

Canonical `review_status` and Editor decision

AI Review Date

Actions
Publish

Decline Publication

19. Publication Decision Screen

Displays:

Story

Editorial Findings

Full Transparency Report for authorized Admin staff (public display only after publication)

Publication Effects Summary

Publish

Creates publication event.

Publication Effects Summary

Informational display only.

Includes:

Production Unit Creation

Payout Eligibility

Budget Impact

Sponsor Impact

20. Decline Publication

Requires:

Reason Category

Decision Notes

The outcome is labeled Publication Declined, remains separate from EDITOR Rejected, and may be appealed. Publication decline does not alter editorial `review_status` or make the story public.

Appeal visibility:

- Rejected: show Appeal Allowed.
- Publication Declined: show Appeal Allowed.
- Revision Required: show Revise and Resubmit; do not show an appeal action.

21. Public Story Experience

Published stories display:

Story

Media Provenance

Editorial Transparency Report

The report is available publicly only when the story satisfies the established publication and safety visibility gate. It describes the published story and source snapshot; unpublished stories never expose a public report.

22. Editorial Transparency Report

Public-facing report.

Public fields are governed by global Editorial Settings. Contributors see their own full report and authorized Admin staff (CITY_ADMIN, CEO, PLATFORM_ADMIN) see the full report independently of public toggles. EDITORs see review findings, not the audience-specific report.

Report Fields
Citations Submitted

Sources Verified

Primary Sources

Source Diversity

Assertions Identified

Supported

Disputed

Interpretive

Competing Interpretations

Editorial Review

Plagiarism Review

AI Review Date

Human Editor Approval

Private sources appear only as `Private Source`; their details are never public. They count toward Citations Submitted but not Sources Verified. Competing Interpretations is omitted when absent; when present it reads `Present (N identified)` and does not enumerate interpretations.

Report Rules

No:

Author Scores

Trust Scores

Contributor Rankings

Editorial Review and Human Editor Approval are always shown on the public report. Other public fields use the global toggles: Citation Counts, Source Verification, Source Diversity, Assertion Counts, Plagiarism Status, and AI Review Date. No toggle exposes internal notes, raw AI output, readiness-only metrics, author rankings, or private source details.

23. Editorial Settings

Access:

CEO

PLATFORM_ADMIN


only.

Editorial Settings are platform-wide in v1. No city-specific editorial thresholds or overrides are supported. CEO and PLATFORM_ADMIN may modify these settings.

Transparency Settings
Show Citation Counts

Show Source Verification

Show Source Diversity

Show Assertion Counts

Show Plagiarism Status

Show Review Date

Review Credit Settings
Monthly Free Reviews

Additional Review Policy

Review Monetization Settings

AI Settings
Provider

Model

Review Features

24. Audit Requirements

Changes to:

Editorial Settings

Transparency Settings

Publication Decisions


must be logged.

The operational audit entry and the editorial/publication decision history are separate records with complementary purposes; neither substitutes for the other.

25. Out Of Scope (v1)

Deferred:

Assertion Graph UI

Assertion-to-Source Mapping UI

Evidence Graph Visualization

Source Network Visualization

Competing Interpretation Browser

Advanced Editorial Analytics

Public Evidence Explorer


These roadmap items must not block implementation of the v1 editorial workflow.

26. Acceptance Criteria
Editorial Architecture
AC-001

The UI must preserve the authoritative workflow:

Contributor
→ AI Review
→ EDITOR Decision
→ CITY_ADMIN Publication Decision
→ Published

No interface may bypass this sequence.

AC-002

The UI must not introduce or display an editorial_status field.

The workflow must continue to use:

review_status

as the canonical editorial lifecycle field.

AC-003

The UI must treat:

is_published

as the canonical public visibility state.

No UI action may imply publication without the underlying publication event.

Contributor Story Editor
AC-004

The Story Editor must provide:

Content
 
Sources
 
Relationships
 
Panoramas
 
Review

tabs.

AC-005

Sources must be first-class reusable entities attachable/removable through story links. Source editing is limited to the source creator and CITY_ADMIN, CEO, or PLATFORM_ADMIN; Editors may review/comment but not edit. Published source snapshots remain stable after later source edits.

AC-006

Contributors must be able to submit stories for editorial review without requiring access to publication controls.

AC-007

Contributors must never see publication actions.

Examples:

Publish
 
Unpublish
 
Decline Publication
AC-008

Live readiness metrics must update during drafting.

Minimum supported metrics:

Word Count
 
Sources Added
 
Sources Verified
 
Source Diversity
 
Grammar Issues
Editorial Review
AC-009

An Editor reviewing a story must be able to view:

Content
 
Sources
 
Media Provenance
 
AI Findings

within a single review workflow.

The Editor must not receive the audience-specific Editorial Transparency Report.

AC-010

Editors must be able to perform only:

Approve
 
Request Revision
 
Reject

editorial actions.

Editors must not be able to publish.

AC-011

Revision requests require contributor-visible revision notes.

Publication
AC-012

CITY_ADMIN must be able to review:

Story
 
Editorial Findings
 
Transparency Report
 
Publication Effects Summary

before publication.

The CITY_ADMIN report is available for publication review; public report visibility remains limited to eligible published stories.

AC-013

CITY_ADMIN publication actions must be limited to:

Publish
 
Decline Publication
AC-014

Publication decline requires:

Reason Category
 
Decision Notes
AC-015

The publication interface must clearly distinguish:

Editorial Approval
 
vs
 
Publication
Transparency Reports
AC-016

Published stories must display an Editorial Transparency Report.

AC-017

The report must contain only approved public fields.

No author scoring system may exist.

AC-018

The report must not expose:

Raw AI Output
 
Internal Editorial Notes
 
Contributor Readiness Metrics

to the public.

AC-019

If Competing Interpretations are identified, the report displays:

Competing Interpretations
 
Present (N identified)

The report must not enumerate interpretations.

AC-020

If no competing interpretations are identified, the field must be omitted.

Media Provenance
AC-021

Historical images that have been enhanced, expanded, reconstructed, colorized, or converted into panoramas must retain attribution to the original source.

Media Provenance must include a required Transformation Type field.

AC-022

Media Provenance must be displayed separately from the Editorial Transparency Report.

AC-023

Generated or reconstructed content must be disclosed.

Governance
AC-024

Only:

CEO
 
PLATFORM_ADMIN

may modify Editorial Settings.

AC-025

Transparency settings must be global.

Per-story transparency exceptions are not supported in v1.

AC-026

All Editorial Settings changes must be audit logged.

AC-027

Safety holds must supersede editorial readiness.

No interface may permit publication of content with an active safety hold.

AC-028

The UI must preserve separation between:

Editorial Review
 
Publication Decisions
 
Moderation
 
Safety Actions

That section gives Workspace a concrete pass/fail checklist instead of relying on interpretation.

