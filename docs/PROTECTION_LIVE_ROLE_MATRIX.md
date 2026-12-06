# PROTECTION LIVE ROLE MATRIX

## Status

Completed on 2026-12-03.

This matrix validates that the Protection Architecture preserves existing role behavior and authority boundaries.

This is a role-parity validation exercise.

It is not a governance review.

It is not an authorization redesign.

It is not a City Context assessment.

The browser-validation findings are documented separately in:

- PROTECTION_BROWSER_VALIDATION_MATRIX.md

This document focuses on role behavior.

---

# Validation Conclusion

The protection rollout preserved the tested role and mutation boundaries.

No tested role gained:

- create authority
- edit authority
- lifecycle authority
- publication authority
- administrative authority

through the protection rollout.

The protection system behaved consistently for the tested CEO and CITY_ADMIN roles and did not alter role-based access decisions.

Protection introduces editor safety.

Protection does not grant permissions.

Existing authorization remains authoritative.

---

# Roles Evaluated

| Role | Status |
|----------|----------|
| CEO | Tested |
| PLATFORM_ADMIN | Partially Tested |
| Assigned CITY_ADMIN | Tested |
| Unassigned CITY_ADMIN | Tested |
| EDITOR | Tested |
| Anonymous | Tested |

---

# Findings

## CEO

Observed behavior matched expectations.

CEO retained:

- object viewing
- object creation
- object editing
- protection behavior
- administrative shell behavior

Protection warnings appeared as expected and did not interfere with established workflow.

No authorization change observed.

---

## PLATFORM_ADMIN

PLATFORM_ADMIN continued to access available administrative functionality.

Lifecycle availability remains inconsistent across object types.

This inconsistency predates the protection rollout.

The protection system did not introduce or modify it.

This remains a known governance item associated with:

```text
G2 - Civic Authority Enforcement
```

No new authority was introduced.

No authority was removed.

---

## Assigned CITY_ADMIN

Assigned CITY_ADMIN retained expected behavior.

Observed:

- edit access within assigned cities
- create access within assigned cities
- protection warnings
- shell participation where applicable

Protection behaved the same way as for CEO.

No authorization change observed.

---

## Unassigned CITY_ADMIN

An unassigned CITY_ADMIN could manually navigate to civic list pages for
cities outside their assignments.

Observed:

- civic lists remained viewable
- create and edit were unavailable through the tested unassigned-city surfaces

No evidence was found that protection expanded authority.

### Outstanding Characterization

This review did not establish whether the visible list data is:

```text
Public-only
```

or

```text
Contains unpublished or administrative-only records
```

Until the displayed data is characterized, this observation is not classified
as either safe or unauthorized.

---

## EDITOR

EDITOR dashboard access was denied.

Observed message:

```text
Editor Dashboard not accessible
```

This is consistent with the current project state.

The editor workflow remains incomplete pending:

- Editor Panel
- Review Queue
- Assignment workflows
- Story editorial workflow

No unexpected authority was observed.

No protection changes affected EDITOR behavior.

---

## Anonymous

Anonymous users retained public access behavior.

No administrative authority was observed.

No protection changes affected anonymous behavior.

---

# City Scope Findings

## CITY-SCOPE-001

### Invalid City Slug Handling

Observed behavior:

City-scoped list routes can render for city slugs that do not correspond to an existing city.

Examples:

```text
/nonexistent-city/places
/nonexistent-city/events
```

may still render a list surface.

### Current Impact

On the tested invalid-city surfaces, no create option was shown and no
mutation authority was demonstrated.

The issue is routing/context related rather than a protection failure.

### P4 Requirement

Before P4 City Context activation, a URL city must be resolved to a real
city before it can become Current City or drive city-scoped navigation.
An invalid city slug must produce an explicit not-found or invalid-context
result rather than a valid-looking city list.

---

# Authorization Findings

Protection did not alter:

- role assignment
- city assignment
- lifecycle permissions
- create permissions
- edit permissions
- publish permissions
- workflow permissions

Server-side authorization remains authoritative.

Protection remains a safety layer only.

---

# Governance Findings

### G2 Civic Authority Enforcement

PLATFORM_ADMIN lifecycle inconsistencies remain present.

This review does not establish whether current governance behavior is correct.

It only establishes that protection did not change it.

Future governance work remains tracked under:

```text
G2
```

---

# Role-Parity Assessment

| Area | Result |
|----------|----------|
| Existing access patterns preserved | PASS |
| Existing edit authority preserved | PASS |
| Existing denial behavior preserved | PASS |
| Existing role boundaries preserved | PASS |
| Protection prompts consistent across tested roles | PASS |
| Protection expanded authority | NO |
| Protection reduced authority | NO |

---

# Acceptance Assessment

The Live Role Matrix successfully validates role parity for the Protection Architecture.

Protection behavior:

- adds safety
- preserves authority
- preserves denials
- preserves workflow permissions

The matrix also exposed two pre-existing platform concerns:

1. CITY-SCOPE-001 Invalid city-slug handling.
2. G2 lifecycle-authority inconsistency.

Neither concern was introduced by the protection rollout.

Neither concern blocks acceptance of the Protection Architecture.

---

# Final Conclusion

The Protection Architecture preserves the tested authorization model.

No tested role gained new authority.

No tested role lost intended authority.

Role behavior remains governed by existing authorization systems rather than protection state.

The Protection Live Role Matrix is accepted as successful role-parity validation with bounded follow-up work.

## Follow-Up Items

### CITY-SCOPE-001

Invalid city-slug handling.

Track as:

```text
P4 Prerequisite
```

### G2

Civic authority alignment.

Track as:

```text
Governance Workstream
```

### Visibility Characterization

Determine whether unassigned CITY_ADMIN access to civic list routes exposes:

```text
Public content only

or

Public + administrative content
```

Until the displayed data is characterized, do not classify the observed
visibility as either safe or unauthorized.