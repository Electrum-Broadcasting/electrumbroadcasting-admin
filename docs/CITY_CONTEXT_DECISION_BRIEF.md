# CITY_CONTEXT_DECISION_BRIEF
Electrum Administrative City Context Semantics
Status

## Proposed Decision

No implementation authorized.

This brief establishes the intended behavior of City Context before Unified Shell implementation begins.

## Executive Summary

City Context is primarily a:

Navigation Context
+
Data Context


It is not an authorization context.

Changing the current city should determine:

what city-scoped content is shown
what city-scoped navigation destinations open
what city draft theme is displayed
what default city new content belongs to

Changing the current city should never change:

permissions
roles
approval authority
publishing authority
city assignments

Authorization must remain server-side and independent of City Context.

### Core Principle
City Context is a convenience.

Permissions remain authoritative.


The selector exists to reduce navigation friction.

It is not a security boundary.

## Decision 1 What Does City Context Mean?

City Context represents:

The city currently being managed.


When:

Current City = Oakland


the system should assume:

User intends to manage Oakland content.


until a different city becomes active.

City Context Controls

City Context may influence:

dashboard metrics
civic object lists
object creation defaults
object editing destinations
theme drafts
contributor lists
media views
reporting views

City Context must not influence:

user permissions
workflow permissions
approval permissions
publication permissions
role assignments


## Decision 2 Role Behavior
### CEO Role Behavior

CEO may select:

Global
Any City

CEO primary_city is not required.

Because:

Current City

[ Global ▼ ]

is a perfectly valid landing state.

The dropdown should contain:

Global

Oakland
Seattle
Portland
Vancouver
...

CEO may:

Create Objects
Edit Objects
Approve Objects
Publish Objects
Manage Boundaries
Manage Ingestion
Manage Themes
Manage Cities

in any city, subject to existing workflow rules.

Examples:

Places
Events
Neighborhoods
Moments
Artifacts
Entities
Eras

Purpose:

Cross-system governance.

CEO effectively acts as:

CEO
+
Platform Administrator
+
City Administrator

when required.

This is especially important during growth when there may not yet be dedicated city teams.

CEO may publish objects. It is NOT true for Stories.

Stories

Stories are explicitly excluded.

Future Story Workflow governs:

Contributor
Editor
City Admin
CEO
Platform Admin

interactions.

CEO does not bypass the editorial workflow merely by virtue of being CEO.

Until the Editor and Contributor systems are completed, Story publishing remains governed separately from civic object publishing.

### PLATFORM_ADMIN Role Behavior

May select:

Global
Any City

Purpose:

Platform operations and administration.

PLATFORM_ADMIN has approval authority equivalent to CEO throughout the platform.

However PLATFORM_ADMIN may not:
Suspend CEO
Remove CEO
Demote CEO
Alter CEO authority

CEO remains the highest application authority.

### CITY_ADMIN Role Behavior

May select:

Only assigned cities.


No access to unassigned cities.

#### CITY_ADMIN With One City

Example:

Oakland


Selector may still display:

Current City: Oakland


but no switching options are required.

#### CITY_ADMIN With Multiple Cities

Example:

Oakland
Seattle
Portland

Primary City:
- Seattle

On login:

Current City

[ Seattle ▼ ]

Selector presents only assigned cities.

#### CITY_ADMIN With No Assigned City

This is considered a valid but exceptional state.

Creation remains permitted.

Navigation remains limited.

Administrative edits remain unavailable.

Do not display an empty city selector.

Do not imply application failure.

No Primary City

When creating or editing a CITY_ADMIN:

Display warning:

This City Admin has no Primary City assigned.

Current City cannot be initialized until a Primary City is selected.

No Assigned Cities

Display warning:

This City Admin has no assigned cities.

The user will not be able to manage city content until city assignments are configured.

No Primary City AND No Assigned Cities

Display combined warning:

This City Admin has no assigned cities and no Primary City.

The user will not be able to manage city content until city assignments are configured and a Primary City is selected.

## Decision 3 Meaning of Global

Global means:

Cross-city administrative view.


Not:

No city selected.


Not:

Unlimited permissions.

Not:

Ignore permission checks.

Global Is Appropriate For

CEO Dashboard

Platform Dashboard

Users

System Logs

Safety

High-level metrics

Theme approvals

Contributor oversight

Global Is Not Appropriate For

Object editing.

Examples:

Edit Story
Edit Place
Edit Event
Edit Neighborhood
Edit Entity


must always remain city scoped.

## Decision 4 URL Behavior

URLs are authoritative.

Example:

Current City

Oakland


User opens:

/seattle/stories


Result:

Current City becomes Seattle


The URL wins.

Reasoning

URLs support:

bookmarks
browser history
deep links
shared links
predictable navigation

The selector should reflect the page.

The page should not be overridden by the selector.

### CITY-SCOPE-001: Invalid city-slug handling

**Status:** Open. **Required before P4 City Context activation.**

Some current city-scoped list pages can render an empty list when the city
lookup returns no city, including [Moments](../app/%5BcitySlug%5D/moments/page.tsx)
and [Places](../app/%5BcitySlug%5D/places/(shell)/page.tsx). The Moments
list can also render a create link using the original slug. A missing city
result can reflect a lookup failure as well as a nonexistent city; rendering
the list does not establish that the city exists.

**Risk:** A future selector or URL-derived context could display or accept
an invalid city scope if it treats the rendered route or raw slug as proof of
city existence.

**Observed impact:** On the tested invalid-city surfaces, no create option
was shown and no mutation authority was demonstrated.

**P4 prerequisite:** Resolve a URL city to a real city before it can become
Current City or drive city-scoped navigation. An invalid slug must produce
an explicit not-found or invalid-context result rather than a valid-looking
city list. An unsuccessful lookup must not become the active city; lookup
failures must be distinguished from confirmed absence. City existence is not
authorization: existing server-side role, assignment and permission checks
remain authoritative. Route behavior changes require separate authorization.

## Decision 5 Unsaved Changes

Unsaved edits take precedence over city switching.

Example:

Editing Oakland Story


User attempts:

Switch to Seattle


System displays:

You have unsaved changes.

Leave without saving?


Options:

Stay
Leave

### Auto-save

Do not auto-save.

Auto-save introduces workflow, audit, and ownership complications.

Apply To
Stories
Places
Events
Eras
Neighborhoods
Artifacts
Moments
Entities
Themes

## Decision 6 Ingestion Behavior

Ingestion should ultimately inherit the unified City Context. Current City becomes the default ingestion city.

Current behavior already allows CEO to select any city for ingestion successfully.

The goal is one authoritative city context.

When:

Current City = Oakland

then:

Boundary Preparation
Boundary Registration
Imports
Import Review

operate on Oakland.

City Context determines the default ingestion city.

Once ingestion workflow state exists, ingestion becomes bound to that city until the user explicitly switches or clears ingestion context.

Context switching inside ingestion

Once ingestion state exists:

active boundary
preparation
review
import batch
confirmation dialog

the city may not be silently changed.

Any city switch should require:

You have active ingestion work for Oakland.

Switching cities will clear ingestion context.

Continue?

### Safeguards
The shell context determines target city.

Operational confirmations validate user intent.

Examples:
Run Import for Oakland?

Prepare Oakland Boundary?

Register Oakland Boundary?

This preserves safety without maintaining two competing city selectors.

Global must remain invalid

Global may never be used as an ingestion city.

If CEO is in:

Current City = Global

and enters ingestion:

Require a city selection before any ingestion operation.

That preserves the meaning of Global.

### Future State

Separate ingestion city selectors should be removed once Unified Shell implementation is complete.

The shell's context becomes the authoritative ingestion context.

This eliminates competing city selections.

### Operational Safeguards

High-impact ingestion actions should still display explicit confirmation.

Examples:

Run Import for Oakland?
 
Prepare Oakland Boundary?
 
Register Oakland Boundary?

City Context determines target city.

Confirmation verifies intent.

## Decision 7 City Theme Behavior

City Theme is city scoped.

Current City determines:

Theme Draft Being Edited

CITY_ADMIN

May:

Edit Draft
Save Draft
Submit Draft


May not:

Approve
Publish

### CEO

May:

View Draft Civic Objects
Approve Civic Objects
Reject Civic Objects
Publish Civic Objects 

### PLATFORM_ADMIN

Same approval authority as CEO subject to the governance limitation that PLATFORM_ADMIN cannot alter CEO authority.

### Global Theme

Lives separately.

Not part of City Context.

Location:

Settings
→ Brand & Theme Defaults

## Decision 8 Safety Rules

The following actions must never trust City Context alone:

### Authorization

Must always rely on:

Role
Assignment
Permissions

### Publishing

Must always rely on:

Workflow authorization
Server validation

### Approvals

Must always rely on:

Workflow permissions
Server validation

### User Management

Must always rely on:

Role hierarchy
Server validation

### Ingestion

Must always rely on:

Explicit city validation

### Recommended User Experience
Header
Current City

[ Oakland ▼ ]

1. CEO
Current City

[ Global ▼ ]


or

Current City

[ Oakland ▼ ]

2. PLATFORM_ADMIN
Current City

[ Global ▼ ]


or

Current City

[ Oakland ▼ ]

3. CITY_ADMIN
Current City

[ Oakland ▼ ]

should initialize from:

primary_city

Primary City becomes:

Default Administrative Context

while assigned cities remain:

Available Contexts

Assigned cities define what a CITY_ADMIN may access.

Primary City defines which assigned city becomes active by default.

4. Unassigned CITY_ADMIN

A valid CITY_ADMIN configuration should include:

- one or more assigned cities
- one primary_city

The system allows incomplete configurations, but warns administrators when either is missing.

a. Recommended warning during Create/Edit User:

This City Admin has no Primary City selected.

Current City will be unavailable until a Primary City is assigned.

And if BOTH are missing:

This City Admin has no assigned cities and no Primary City.

The user will not be able to manage city content until city assignments are configured.

b. Recommended during CITY_ADMIN login:

Your account is active, but no cities are currently assigned.

Please contact a Platform Administrator.

### Direct Navigation

#### CEO
Dashboard
Cities
Users
Stories
Places
Neighborhoods
Events
Moments
Artifacts
Entities
Eras

Ingestion

Contributors

Themes

System Logs
Safety

Settings

#### PLATFORM_ADMIN Sidebar
Dashboard
Users
Stories
Places
Neighborhoods
Events
Moments
Artifacts
Entities
Eras

Ingestion

Contributors

Themes

System Logs
Safety

Settings


#### CITY_ADMIN Sidebar:

Dashboard

Stories
Places
Neighborhoods
Events
Moments
Artifacts
Entities
Eras

Ingestion

Contributors

City Theme

Settings


All city-aware destinations inherit the current city.

---


## Final Answers
### What does City Context mean?

The city currently being managed for navigation and data presentation.

### What should happen when a user changes cities?

Administrative context changes.

Subsequent navigation and city-scoped views update accordingly.

### What should happen when URL and selector disagree?

The URL wins.

Selector updates to match.

### What should happen when unsaved edits exist?

Warn the user.

Require explicit confirmation.

### Should Ingestion inherit City Context?

Yes.

Ingestion should ultimately use the unified city context.

Operational confirmations remain required.

### What should Global mean?

Cross-city administrative oversight.

Not unlimited permissions.

Not city editing.

### Which actions must never trust City Context alone?
Authorization
Approval
Publishing
User management
Ingestion operations

### Additional Governance Rule

PLATFORM_ADMIN approval authority equals CEO approval authority across platform operations.

However:

PLATFORM_ADMIN may not suspend, remove,
demote, or otherwise alter CEO authority.

---

The next logical step is implementation planning and execution for:

P1 Unified Shell

using the decisions above as the authoritative behavioral contract.

No implementation was performed during this phase. This brief defines City Context behavior and decision points only.