STORY PROTECTION VALIDATION MATRIX
Status
Completed on 2026-12-06.

This matrix validates that Story Protection preserves existing Story permissions, workflows, publication authority, freeze authority, and editorial governance while preventing accidental loss of work.

The matrix evaluates Story Protection only.

It does not evaluate:

Story workflow correctness
Publication workflow completeness
Freeze workflow completeness
Contributor workflow completeness
Editor workflow completeness
Story data quality
Those remain separate workstreams.

Validation Scope
Protected Routes
City Story Create
/{citySlug}/stories/create
Status:

✅ Protected

City Story Edit
/{citySlug}/stories/{storySlug}/edit
Status:

✅ Protected

Protected Story Edit
/admin/stories/{id}/edit
Status:

✅ Protected

Protected Story Create
/admin/stories/new
Status:

⏳ Deferred

Excluded from Story Protection scope.

Domain Validation
Story Row Domain
Validated:

Title
Slug
Summary
Body
Neighborhood
Sponsor fields
Route-specific scalar fields
Status:

✅ Pass

Relationship Domain
Authority:

civic_relationships
Validated:

Independent dirty tracking
Independent baseline tracking
Separate save-state tracking
Status:

✅ Pass

Media Domain
Validated:

Upload tracking
Media-reference tracking
Partial-save handling
Status:

✅ Pass

Publish / Freeze Inputs
Validated:

Dirty-state tracking
Save-boundary tracking
Protection does not change:

publication authority
freeze authority
Status:

✅ Pass

Navigation Validation
Cancel
Status:

✅ Pass

List Navigation
Status:

✅ Pass

Shell Navigation
Status:

✅ Pass where shell ownership exists.

Not applicable where shell ownership is absent.

Panorama Navigation
Status:

✅ Pass

Where panorama-links exist.

N/A where absent.

Programmatic Redirects
Status:

✅ Pass

Reload
Status:

✅ Pass

Uses browser-native warning.

Tab Close
Status:

✅ Pass

Uses browser-native warning.

Browser Back
Status:

⚠ Not accepted

Behavior remains inconsistent and unsupported.

Tracked separately through Protection Program.

Browser Forward
Status:

⚠ Not accepted

Behavior remains inconsistent and unsupported.

Tracked separately through Protection Program.

Role Validation
CEO
Status:

✅ Pass

No authority changes observed.

Protection active.

PLATFORM_ADMIN
Status:

✅ Pass

No authority changes observed.

Protection active.

Assigned CITY_ADMIN
Status:

✅ Pass

No authority changes observed.

Protection active.

Unassigned CITY_ADMIN
Status:

✅ Pass

No edit authority observed.

No mutation authority observed.

Protection did not expand permissions.

EDITOR
Status:

✅ Pass

No new authority observed.

Protection did not alter role behavior.

Anonymous
Observed:

Create route visible
Edit route inaccessible
Protected admin routes redirect to login
No demonstrated mutation authority
Status:

✅ Pass

No authority expansion observed.

Open question:

Route visibility remains distinct from mutation authority and may be reviewed separately.

Known Non-Protection Findings
The following observations were encountered during validation but are not classified as Story Protection failures.

STORY-WORKFLOW-001
Publish path may create unusable Stories.

Separate workflow issue.

STORY-WORKFLOW-002
Protected Story Create remains incomplete.

Already deferred by approved implementation plan.

STORY-WORKFLOW-003
Legacy publication controls remain visible.

Workflow issue.

CITY-SCOPE-001
Route visibility and city-scope concerns remain tracked separately.

Not introduced by Story Protection.

Protection Acceptance Decision
Story Protection successfully:

protects Story work
preserves permissions
preserves governance
preserves publication authority
preserves freeze authority
preserves editorial authority
No permission expansion was observed.

No authority changes were observed.

The only remaining protection-specific limitation is:

Browser Back

Browser Forward
which remains tracked under the broader Protection Program.

Decision
Story Protection: ACCEPTED

with documented limitations and deferred workflow findings.