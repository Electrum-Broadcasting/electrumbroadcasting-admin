# THEME-WRITER-002 Final Disposition

## Decision

**Selected disposition: ALIGN.**

The `/admin/city-themes` entry points should ultimately converge on the
canonical Theme validation and protected write boundary, while preserving the
existing route availability and intended access semantics. Raw Theme JSON
must not remain an independent write format. The route may retain read-only
inspection or diagnostic capability only if that need is confirmed and the
display does not create a second authoring contract.

This is a disposition decision only. No implementation, redirect, route
retirement, permission change, Theme data change, writer change, governance
change, or Protection change is authorized or performed.

**Current state remains unchanged:** the generic path continues to be a
separate writer and therefore blocks full Theme Contract Repair acceptance
until an access-preserving alignment is separately authorized and completed.

## Evidence and limits

This review uses the accepted
[`THEME_WRITER_002_ASSESSMENT.md`](THEME_WRITER_002_ASSESSMENT.md), the
current generic routes/actions and permission helpers, and the accepted
Theme Contract Repair final authorization review. It is source-level only.
Actual route usage, deployed database policies/RLS, successful role-specific
writes, and external/direct database writers were not verified.

The generic route uses table create/edit/delete actions for
`city_design_system`, exposing raw `draft_theme` and `published_theme` JSON.
Those actions parse JSON but do not invoke the canonical Theme validator,
rich Theme API, or Theme Protection. The rich Theme editor validates and
uses Protection, but is not capability- or access-equivalent to the generic
route.

## 1. Capability Necessity Matrix

“Required” means evidence shows the capability is necessary for an intended
operational workflow. No such usage evidence was available; classifications
below distinguish ordinary Theme workflow from potential diagnostic or
maintenance needs.

| Generic capability | Necessity | Evidence and consequence |
| --- | --- | --- |
| Row creation | **Not required for ordinary editing; operational need unknown** | The rich Theme API upserts by `city_id` during normal save/publish. Generic create can create anomalous rows or use a different key path; no evidence establishes a continuing need. |
| Row deletion | **Unknown** | The rich editor does not delete rows. Could be used for cleanup or repair, but no usage/audit evidence establishes necessity or safe replacement. |
| City reassignment | **Unknown; not required for ordinary Theme editing** | Generic edit exposes `city_id`; rich editor addresses a city directly. Reassignment risks attaching a Theme row to the wrong city and has no documented standard workflow. |
| Raw JSON inspection | **Useful; necessity unknown** | Could aid diagnosis of malformed/legacy data, but the rich editor is not a raw-row inspector. A read-only diagnostic path could meet this need without enabling writes. |
| Raw JSON editing | **Not established as required; incompatible with target contract as an independent writer** | It permits arbitrary and legacy shapes, bypasses validation and Protection, and can write published values directly. A separately governed emergency repair process may be useful, but should not be an ordinary independent Theme writer. |
| Direct draft write | **Required capability; generic mechanism is not required** | Draft authoring is part of the accepted workflow. It should use the canonical DTO and protected write boundary. |
| Direct published write | **Generic capability is legacy/unsafe; publication remains required through the authorized workflow** | Generic CRUD can edit `published_theme` independently of the rich publication flow. It bypasses the intended validation/Protection workflow and must not remain a parallel publication path. |
| Row ID inspection | **Useful; necessity unknown** | Generic list/edit addresses row IDs; the rich workflow addresses city IDs. Keep only if owners confirm the diagnostic/maintenance need and an access-safe read path is defined. |

## 2. Access Review

### Source-level access behavior

| Role | Generic route/UI affordance | Rich Theme editor/API evidence | What is actually required |
| --- | --- | --- | --- |
| CEO | Create, edit, delete controls are exposed by generic permission helpers. | CEO layout permits access; rich API permits draft and publication operations. | Actual operational requirement is unknown. |
| PLATFORM_ADMIN | Create, edit, delete controls are exposed. | CEO/platform surfaces and APIs permit the rich workflow. | Actual operational requirement is unknown. |
| CITY_ADMIN | Generic create/edit controls are exposed. Generic delete is not exposed. | The city Theme API accepts assigned City Admin draft changes, but the reviewed CEO editor page is not available through the CEO/platform layout; no dedicated City Admin rich Theme surface was identified. | Need for Theme editing is plausible from the generic affordance but not confirmed by usage or owner evidence. |
| EDITOR | Generic edit control is exposed; create/delete controls are not. | The rich Theme API does not list Editor as an allowed writer, and no Editor Theme surface was identified. | Whether Editors require Theme access is unknown and must not be inferred from a UI control. |

The generic protected layout requires an active admin context but does not
restrict this module to a specific role. The generic server actions have no
city-specific role guard for `city_design_system`; actual database access
depends on the session client and deployed grants/RLS. UI affordances are not
proof that an operation succeeds or is appropriately city-scoped.

### Required access conclusion

Who currently uses the route, which roles require which capabilities, and
which workflows depend on it are **unknown**. A safe ALIGN implementation
must preserve the currently intended authorization behavior without
silently expanding or reducing permissions. First establish actual policy
and usage; no permission change is authorized by this decision.

## 3. Operational Need Assessment

- **Is raw JSON editing still required?** Not established. It is not required
  for ordinary canonical Theme editing. It may be useful for exceptional
  diagnosis or recovery, but such use should be separately controlled and
  must not be treated as a second canonical authoring contract.
- **Can canonical Theme editing replace it?** For ordinary valid city Theme
  authoring, yes. It does not currently replace raw row inspection,
  reassignment, deletion, or all-field editing, and access parity is
  unresolved.
- **Can Theme Protection replace it?** Protection can guard edits made
  through the protected editor; it does not itself provide row management,
  diagnostics, or enforce writes made through generic server actions or
  direct database paths.
- **Can diagnostics replace raw editing?** A read-only diagnostic view could
  serve inspection and defect triage. No such replacement is implemented or
  authorized here. Any exceptional correction workflow requires its own
  authorization and audit boundary.
- **Can one authoritative Theme writer be used?** Yes as the target, if every
  supported write path converges on canonical validation, the accepted
  publication workflow, and Protection-compatible interaction while
  preserving intended access. Current evidence does not establish that
  condition today.

## 4. Disposition Comparison

| Option | Risk | Complexity | Governance / access impact | Protection impact | Contract impact | Support burden |
| --- | --- | --- | --- | --- | --- | --- |
| **RETIRE** | High until usage and capability needs are known | Medium | Could remove raw inspection, row management, and access available to roles not served by the rich editor. No retirement is authorized. | Removes this bypass only if all alternate writers are controlled; can leave users without a protected path. | Eliminates the generic contract bypass if complete. | Lower ongoing writer maintenance, but migration/cleanup support and old-link failures remain. |
| **REDIRECT** | High | High | Old row-ID route does not map reliably to a city-ID editor; role differences may deny or broaden access. | Could direct users to a protected surface, but only where role and capability parity is verified. | Does not itself constrain generic server actions or direct writes. | Ongoing mapping, missing-row, and access-failure handling. |
| **ALIGN** | Medium; must control all writes and preserve permissions | Medium-high | Can retain route entry points and access semantics, but capability parity and role authorization need explicit design. No permission change is implied or approved. | Best fit if all writes use the canonical protected workflow; server-side validation must still protect the write boundary. | Removes independent raw Theme write shape and converges on the accepted DTO. | Moderate; shared workflow and diagnostics must be maintained. |
| **PRESERVE** | High ongoing | Low immediate | Avoids immediate access/workflow disruption; retains unclear role and RLS behavior. | Leaves the known Protection bypass in place. | Leaves a second writer that can reintroduce noncanonical data and bypass publication flow. | Highest ongoing support burden from divergent writes and hard-to-reproduce state. |

## 5. Single-Writer Assessment

**Target: one authoritative Theme writer. Current state: not achieved.**

One writer is feasible only when all of the following are true:

1. Generic UI and server actions cannot independently write Theme JSON around
   canonical validation.
2. Draft and publication writes use the accepted lifecycle semantics and
   Protection-compatible user experience.
3. Existing role and city-scoping rules are preserved unless separately
   authorized; capability gaps are resolved without silently granting or
   removing access.
4. Any needed raw inspection is read-only or separately governed and cannot
   mutate canonical or published Theme data.
5. Other writers, including direct database clients and external
   integrations, are inventoried or explicitly recorded as unverified.

Simply hiding controls, redirecting a route, or validating only the form
does not prove a single write boundary. Generic server actions and direct
database paths must be considered in the eventual implementation plan.

## 6. Repair Impact Assessment

| Disposition | Theme Contract Repair | Theme Protection | Theme validation | Governance | Acceptance readiness |
| --- | --- | --- | --- | --- | --- |
| RETIRE | Removes the obvious second UI writer if retirement is complete. | Avoids its bypass but may strand roles without equivalent protected access. | Does not validate external/direct writers by itself. | Potential access/capability changes require evidence and approval. | Not ready until usage, access, and all writer coverage are established. |
| REDIRECT | Could route supported users to the canonical editor. | Uses Protection only for users who can access that editor. | Redirect alone does not close generic action/API bypasses. | High risk of changed access due row-ID/city-ID and role differences. | Not ready without mapping, role parity, and write-boundary controls. |
| **ALIGN** | Converges generic entry points on one canonical Theme workflow. | Can preserve Protection if all writes are mediated by that workflow. | Enforces accepted DTO at every relevant server write boundary. | Must preserve existing intended access; implementation requires separate authorization. | **Recommended target; current repair remains blocked until aligned and verified.** |
| PRESERVE | Leaves the repair bypass active. | Known protection gap remains. | Generic writes continue to bypass canonical validation. | Avoids immediate changes but preserves unknown access behavior. | Does not unblock full Theme Contract Repair. |

The existing Theme Protection acceptance for the rich City/Global editors is
not authorization to expand Protection or alter the generic route in this
review.

## 7. Final Disposition Decision

**ALIGN is the selected final target disposition.**

It is the only option that can retain the route as an operational entry point
while converging Theme writes on the accepted canonical DTO and protected
workflow. RETIRE and REDIRECT are rejected because actual users, access needs,
route mappings, and capability replacements are unknown; both risk changing
access or workflow. PRESERVE is rejected as the final target because it
perpetuates the known raw writer that bypasses validation and Protection.

This decision does not authorize implementation. The route remains as-is
until separate implementation authorization and access/capability
verification are completed.

## 8. Implementation Readiness Decision

**Can full Theme Contract Repair proceed before ALIGN is implemented?
No.**

Preparatory work may continue under separate authorization, but full repair
acceptance cannot be claimed while this generic path independently writes
draft or published Theme JSON. The approved target is ALIGN; until the
generic writer is aligned or otherwise technically prevented from bypassing
the canonical write boundary, it remains a blocker.

### Remaining work before implementation authorization

- Establish actual route use and operational owner requirements for each
  unique capability.
- Verify deployed role, city-scope, grants, and RLS behavior; document role
  parity requirements without changing permissions.
- Define how the generic list/edit entry points map to the canonical
  city-based editor without losing required inspection or maintenance
  capability.
- Define the server-side canonical validation and protected workflow boundary
  for every Theme write path; inventory external/direct writers as feasible.
- Obtain separate implementation authorization, including any route or
  server-action changes, and define tests/rollback.

## Required Final Answers

1. **Is raw JSON editing still required?** Not established; not required for
   ordinary canonical Theme editing. Exceptional diagnostic/recovery need is
   unknown and should not remain a parallel canonical writer.
2. **Is row creation still required?** Not for ordinary editing; the rich
   API upserts by city ID. Other maintenance need is unknown.
3. **Is row deletion still required?** Unknown; the rich editor does not
   provide it. Confirm whether an authorized cleanup need exists.
4. **Is city reassignment still required?** Not for ordinary editing; any
   administrative need is unverified.
5. **Can Electrum operate with one authoritative Theme writer?** Yes as a
   target, conditionally on aligning every supported write path and
   preserving intended access. It cannot safely claim that today.
6. **Which disposition is recommended?** **ALIGN.**
7. **Why were the other options rejected?** RETIRE and REDIRECT risk losing
   unknown capabilities or changing access; PRESERVE leaves the known
   validation/Protection bypass and cannot meet the single-writer goal.
8. **Does this disposition block Theme Contract Repair?** The current
   unaligned generic writer blocks full repair acceptance; the selected
   ALIGN target is intended to remove that blocker once implemented and
   verified.
9. **Can Theme Contract Repair proceed before this disposition is
   implemented?** No for full implementation/acceptance. Preparatory
   verification may proceed separately.
10. **What is the recommended next step?** Verify route usage, access, and
    unique capability requirements, then seek separate authorization to
    align the route and all relevant write boundaries without changing
    permissions implicitly.

## Required Final Statement

No implementation was performed.

This review determines the final disposition of THEME-WRITER-002.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, Theme data, Story behavior, or City Context behavior was changed.
