# THEME-WRITER-002 Alignment Implementation Plan

## Status and scope

**Planning only. No implementation, route change, redirect, retirement,
permission change, Theme data change, API change, or Protection change is
authorized or performed.**

The accepted disposition is **ALIGN**. Retain the `/admin/city-themes`
entry-point family, but eliminate its independent raw JSON write path.
Ordinary Theme writes must use the canonical DTO, existing publication
semantics, canonical server validation, and Theme Protection-compatible
editor workflow.

The plan does not assume that currently visible role controls prove deployed
authorization. Actual use, RLS/grants, external writers, and role-specific
write success remain unverified. If parity cannot be maintained without
changing permissions or publication authority, stop and request a separate
decision rather than silently changing access.

## 1. Capability Preservation Matrix

| Capability | Disposition | Planned behavior and gate |
| --- | --- | --- |
| Row inspection | **Preserve** | Keep a read-only diagnostic view of row ID, city ID, lifecycle state, and Theme validity. Do not expose new data to roles that cannot currently read it. Confirm whether users need full payloads or only validation/status summaries. |
| Row creation | **Replace** | Use the canonical per-city editor/API upsert for ordinary Theme creation. Do not create an unassociated or arbitrary JSON row through generic CRUD. Retain a separate exceptional row-repair process only if an owner establishes a need and separately authorizes it. |
| Row deletion | **Unknown** | The rich editor has no delete operation and no operational need was established. Do not silently remove a required cleanup capability; obtain owner and audit/use evidence. Any eventual cleanup must be a separately authorized operation, not an ordinary Theme editing control. |
| City reassignment | **Unknown; not part of ordinary editing** | Ordinary Theme editing is city-keyed and does not need row reassignment. Verify whether an authorized maintenance workflow depends on reassignment before removing it. Prevent accidental cross-city movement in the canonical editor. |
| Draft editing | **Replace** | Keep draft editing through the canonical `ThemeEditor` state and Save Draft operation. Preserve draft-only semantics and protect unsaved changes. |
| Published editing | **Replace** | Do not permit independent raw writes to `published_theme`. Use the existing Publish workflow and its authority checks; preserve publish semantics and city draft clearing. |
| Raw JSON inspection | **Preserve conditionally** | Provide read-only inspection or export only if actual operational need is confirmed. Clearly label it as stored data, not an editable alternate contract; apply existing visibility and access restrictions. |
| Raw JSON editing | **Retire from normal route** | No ordinary raw JSON editor. Any exceptional correction requires a separate, approved, audited recovery procedure and cannot become a second supported Theme DTO. |
| Direct draft write via generic action | **Replace** | All ordinary writes pass through the canonical Theme API/write boundary and its validation. |
| Direct published write via generic action | **Retire from normal route** | All publication uses the canonical publish workflow; no generic action may independently modify published JSON. |

The listed “Unknown” capabilities are not approved for silent removal.
Resolve their operational need before implementation. A final ALIGN state
must not leave generic actions capable of bypassing canonical validation.

## 2. Writer Alignment Strategy

### Recommended approach

Retain the route URLs as stable entry points, but repurpose their normal
Theme-editing function to the canonical per-city Theme editor. All writes
must delegate to the existing canonical city Theme API or a separately
approved equivalent that applies the same DTO validation, role checks,
publication semantics, audit behavior, and error settlement. Do not keep
generic `insertRow`, `updateRow`, or `removeRow` as alternate Theme JSON
writers.

The canonical write path must:

1. Validate the complete accepted Lovable DTO on the server, including
   unknown-key rejection and accepted hidden-field preservation.
2. Keep draft and published values separate. Draft save changes only draft;
   Publish uses the existing publication operation and clears city draft
   according to current semantics.
3. Keep Restore Defaults as an explicit draft operation, not an implicit
   normalization or load-time write.
4. Preserve explicit errors and uncertain-write behavior; do not introduce
   automatic retries or success-shaped fallback responses.
5. Ensure server-side generic actions cannot bypass the canonical write
   boundary, even if a user calls an action without the intended UI.

The current rich city page is under the CEO/platform surface; the generic
route exposes different role affordances. Reusing the editor must not
silently assume those permissions are equivalent. First verify effective
role/RLS behavior and confirm whether the canonical API can serve existing
authorized users without a permission change. If not, stop for separate
authorization rather than broadening or narrowing access.

## 3. Inspection Path Assessment

The assessment establishes that the generic list/edit surfaces can inspect
row IDs, city IDs, and both Theme JSON columns. It does **not** establish that
administrators need full raw JSON, export, or debug functions; no access logs,
usage analytics, incident records, or operational-owner confirmation were
reviewed.

| Inspection need | Current evidence | Plan |
| --- | --- | --- |
| Theme status and validity | Rich editor has status/diff; generic route reads stored rows. | Preserve status and validation diagnostics in the retained route. |
| City/row relationship | Generic row view exposes IDs; rich editor is city-keyed. | Preserve read-only row/city identity and flag null, missing, or ambiguous city mappings. |
| Full JSON view/export | Available as raw form values today; actual need unknown. | Keep only if owners confirm need; read-only, access-equivalent, and no mutation controls. Export requires separate data-handling approval if it changes exposure. |
| Debugging malformed/legacy Theme | Assessment identifies legacy data, but no concrete usage evidence. | Prefer validation errors and read-only diagnostics. Exceptional repair remains separately controlled. |
| Relationship inspection | No unique relationship capability established beyond `city_id`. | Preserve relationship/status context; do not enable reassignment by default. |

**Conclusion:** read-only diagnostics are useful, but the necessity and
payload detail of raw inspection remain unknown. Raw JSON editing is not
required for ordinary canonical authoring and is not included in the aligned
editor.

## 4. Route Retention Strategy

**Recommendation: retain the route family with aligned behavior.** Do not
redirect or retire URLs as part of this plan.

| Existing route | Intended aligned behavior |
| --- | --- |
| `/admin/city-themes` | Retain as a Theme-oriented index/diagnostic entry point. Provide city identity, Theme status/validity, and an action into the canonical editor for users authorized for that workflow. |
| `/admin/city-themes/new` | Retain as a city-selection/start workflow that opens the canonical editor for a selected city. Creation occurs through the canonical city-keyed upsert; no free-form row or Theme JSON creation. |
| `/admin/city-themes/[id]/edit` | Retain as an entry point that resolves the current row ID to exactly one usable city ID, then presents the canonical editor for that city. If the mapping is absent, null, inaccessible, or ambiguous, show an explicit diagnostic/stop state; do not guess, mutate, or silently redirect to another city. |

Before implementing the mapping, verify whether old links, null-city rows,
or duplicate mappings exist. Do not treat route retention as authorization
to change the route's actual role gates or database access.

## 5. Access Preservation Plan

### Current source-level affordances

| Role | Generic UI affordance | Canonical editor/API evidence | Preservation requirement |
| --- | --- | --- | --- |
| CEO | Create, edit, delete controls. | CEO/platform editor and API permit Theme draft and publication workflows. | Preserve currently intended city Theme access and publication authority. |
| PLATFORM_ADMIN | Create, edit, delete controls. | CEO/platform editor and API permit Theme draft and publication workflows. | Preserve currently intended access and publication authority. |
| CITY_ADMIN | Create/edit controls; no generic delete control. | API permits assigned City Admin draft changes, but a dedicated rich editor surface was not found. | Do not remove intended assigned-city draft access; establish the actual workflow and equivalent canonical UI before cutover. |
| EDITOR | Edit control; no create/delete control. | Canonical Theme API does not list Editor as an allowed writer; effective generic writes depend on deployed RLS. | Confirm whether Editor access is intended and effective. Do not grant or revoke access based solely on a UI affordance. |

The generic protected layout requires an active admin context; generic actions
have no city-specific Theme role guard. Successful database reads/writes
depend on session identity and deployed policies. UI permission helpers are
not proof of authorization.

### Parity gates

1. Record currently intended role-to-capability policy with the system owner.
2. Verify deployed RLS/grants and effective city scoping for each role using
   approved test accounts.
3. Compare those results with the existing rich API's role checks.
4. Confirm route-level access and the policy for read-only inspection.
5. If equivalent behavior requires a permission/API policy change, stop for
   separate authorization. No role or publication-authority change is part
   of this alignment plan.

## 6. Theme Protection Integration Plan

Use the existing `ThemeEditor`, `ThemeState`, and accepted Theme Protection
integration; do not create a parallel protection adapter.

| Operation/input | Required Protection behavior |
| --- | --- |
| Draft field edits | Update the existing `draft-theme` domain and preserve unsaved edits on Stay. |
| Save Draft | Begin/confirm/fail the existing draft operation only after the canonical write result; do not confirm on an unverified response. |
| Publish | Use existing `draft-theme` and `publication` domains and the authorized publish API. Preserve partial/unconfirmed result classification and no automatic retry. |
| Restore Defaults | Keep as an explicit draft write; warn before replacing dirty work and reset raw-input baselines only after confirmed completion. |
| Raw JSON inspection | Read-only view is not an edit domain. Do not expose an Apply/Save control or mutate Protection baselines from inspection. |
| Removed raw JSON editing | Do not invent a new raw-JSON editor. If a separate emergency editor is later authorized, define its own Protection and audit requirements before release. |
| Navigation/reload | Preserve the accepted browser-tested warnings and documented limits. Do not claim Back/Forward or ambiguous re-entry is solved; THEME BLOCKER 001 remains separate. |

Protection remains client interaction protection, not server authorization.
Canonical server validation and API authorization are independently
required.

## 7. Validation Plan

### Unit and component tests

- Route ID resolves to exactly one city; null, missing, inaccessible, and
  ambiguous mappings stop with explicit errors.
- Canonical DTO accepts a complete catalog fixture and rejects nested colors,
  legacy typography, invalid color syntax, out-of-range values, and unknown
  keys according to the accepted validator contract.
- Hidden fields survive ordinary edits and writes unchanged.
- Generic server actions cannot independently insert/update/delete Theme JSON
  through the old writer path.
- Read-only inspection has no write controls and performs no mutations.
- Draft save, publish, Restore Defaults, partial failure, timeout, and
  uncertain-result behavior preserve Theme Protection state/no-auto-retry
  rules.

### Integration/API tests

- City save writes only draft; publish updates published and clears city
  draft per existing behavior.
- Role checks and city scoping match the approved access matrix for CEO,
  PLATFORM_ADMIN, CITY_ADMIN, and EDITOR.
- Invalid/unknown Theme fields fail at the server boundary, not just in the
  client.
- Audit and error outcomes are preserved; direct invocation of old server
  actions cannot bypass the aligned path.
- No Theme data writes occur from route load, diagnostic view, or validation.

### Browser and role tests

- Open retained list/new/edit URLs, including old row-ID bookmarks and
  invalid-row cases.
- Verify role-specific access, navigation warnings, Stay/Leave, Save Draft,
  Publish, Restore Defaults, validation errors, server failures, reload/tab
  close, and absence of automatic save/publish/retry.
- Confirm supported browser-history limitations are still reported rather
  than misrepresented as passes.
- Test CEO and PLATFORM_ADMIN; test CITY_ADMIN/EDITOR only against the
  explicitly approved access policy. Do not assume CITY_ADMIN has a currently
  available rich editor because the API accepts draft writes.

### Data and regression gates

- Draft themes are disposable. Existing published themes may be replaced
  with canonical defaults; preserving their current values is not a
  requirement.
- No preservation migration is required. This does not authorize a schema
  migration or production data write as part of this planning document.
- Keep route, load, and diagnostic tests non-mutating. Use isolated fixtures
  for write tests; verify explicitly that any separately authorized
  transition writes canonical defaults rather than depending on historical
  published values.
- Re-run canonical Theme, Theme Protection, route/action, TypeScript, lint,
  build, and diff checks.
- Do not claim the separate THEME-PERSIST-001 409 is resolved by these tests.

## 8. Rollback Plan

### Boundaries

- Roll back only route/UI delegation and writer-boundary changes introduced
  under separate implementation authorization.
- Draft themes are disposable, and existing published themes need not be
  restored if replaced with canonical defaults under separately authorized
  implementation. Historical Theme values are not a rollback prerequisite.
- Keep validation isolated from production data. Any production transition
  still requires explicit implementation authorization and an operational
  rollout decision; this plan does not authorize writes.
- Do not roll back or alter permissions, RLS, APIs, Theme Protection
  architecture, DTO, public DTO-008 behavior, or Theme data as an implicit
  part of route rollback.

### Procedure and success criteria

1. Stop rollout if role parity, route mapping, validation, or Protection tests
   fail.
2. Restore the prior route presentation only if doing so does not silently
   re-enable generic direct writes; otherwise keep writes blocked and return
   to an explicit maintenance/read-only state pending owner decision.
3. Revert only the authorized route/action changes; do not revert unrelated
   Theme editor or Protection work.
4. Verify the canonical API and existing supported rich editor remain
   available to their prior authorized roles.
5. Confirm no test-created Theme rows or unintended Theme JSON writes remain.
   An authorized transition to canonical defaults is intentional; do not
   restore historical values or clean up production data without separate
   approval.

Rollback succeeds when prior authorized access is restored without reviving
an uncontrolled write bypass, and no unauthorized Theme data changes
occurred. Restoring disposable drafts or superseded published values is not
a success criterion. If the access and writer-safety conditions cannot both
be met, stop and escalate rather than choosing one silently.

## 9. Alignment Recommendation

### Implementation sequence

1. **Pre-implementation gate:** confirm actual route usage, ownership, role
   requirements, deployed RLS, and needs for row deletion/reassignment/raw
   inspection. Define the approved access matrix without changing it.
2. **Route model:** design retained list/new/edit behavior and deterministic
   row-ID-to-city-ID mapping/error handling.
3. **Write boundary:** specify how all route mutations delegate to the
   canonical validation and publish workflow; prove old generic server
   actions and other in-repository write paths cannot bypass it.
4. **Protection integration:** reuse the accepted editor/state/adapter and
   preserve existing uncertain-write semantics.
5. **Read-only diagnostics:** add only the inspection capability confirmed
   necessary, with no alternate editable Theme shape.
6. **Test and rollout:** satisfy unit, integration, browser, role, read-only
   non-mutation, canonical-default transition, build, and rollback gates
   before enabling aligned behavior.
7. **Acceptance:** update THEME-WRITER-002 assessment and the Theme Contract
   Repair final authorization review with verified outcomes. Public runtime
   parity is follow-up validation, not a precondition. Keep
   THEME-PERSIST-001 separate; its 409 is not resolved by this alignment.

### Dependencies

- Accepted alignment, reconciliation, catalog DTO, and DTO-008 behavior.
- Existing Theme Protection acceptance for City/Global editors; do not
  attempt to solve THEME BLOCKER 001 here.
- Owner-approved role/capability matrix and deployed RLS evidence.
- Draft themes are disposable; existing published themes may be replaced
  with canonical defaults. No preservation migration is required.
- Public runtime parity is follow-up validation, not an implementation
  precondition. THEME-PERSIST-001 remains a separate workstream.
- Separate implementation authorization. This plan is not that
  authorization.

**Does this plan itself unblock Theme Contract Repair? No.** It selects an
implementation strategy but the generic writer remains unchanged. Full
Theme Contract Repair remains blocked until ALIGN is separately authorized,
implemented, and verified. Public runtime parity is follow-up validation
rather than a precondition, and THEME-PERSIST-001 remains separate.

## Required Final Answers

1. **Which capabilities must be preserved?** Ordinary draft editing and
   authorized publication through the canonical protected workflow; route
   entry-point availability; existing intended read/access behavior. Preserve
   row inspection as read-only if owners confirm it is needed.
2. **Which capabilities can be retired?** Ordinary raw JSON editing and
   independent direct published writes. Row deletion/reassignment remain
   unknown until operational need is verified.
3. **Is raw JSON editing required?** Not established and not required for
   ordinary canonical Theme authoring.
4. **Is raw JSON inspection required?** Useful but unproven; retain a
   read-only diagnostic option only if actual need is confirmed.
5. **Can the route remain while using the canonical writer?** Yes, as a
   retained entry-point family with deterministic city mapping and canonical
   editor/write delegation, subject to role parity.
6. **How should Theme Protection integrate?** Reuse the current
   `ThemeEditor`/`ThemeState`/Theme Protection adapter; do not add a parallel
   protection model or treat it as server authorization.
7. **How is access preserved?** Verify actual role/RLS behavior first and
   preserve the approved matrix; stop if parity requires permission changes.
8. **What is the recommended implementation sequence?** Usage/access and
   capability verification → route mapping design → canonical server write
   delegation → Protection reuse → diagnostic read path → test/role/browser
   gates → acceptance reassessment.
9. **What is the rollback strategy?** Revert only authorized route/action
   changes, keep uncontrolled writes blocked, preserve permissions/APIs and
   restore prior authorized rich-editor access. Do not treat historical
   Theme data as a preservation requirement or perform unapproved cleanup.
10. **Does completion of this plan unblock Theme Contract Repair?** No. It is
    a plan only; ALIGN still requires separate authorization, implementation,
    and verification. Public runtime parity is follow-up validation, not a
    precondition; THEME-PERSIST-001 remains separate.
11. **Is a preservation migration required?** No. Draft themes are
    disposable, and existing published themes may be replaced with canonical
    defaults.

## Required Final Statement

No implementation was performed.

This document defines the implementation strategy for THEME-WRITER-002 alignment.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, Story behavior, Theme data, or City Context behavior was changed.
