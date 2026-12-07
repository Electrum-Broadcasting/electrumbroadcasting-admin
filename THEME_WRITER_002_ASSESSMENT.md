# THEME-WRITER-002: City Theme Writer Assessment

## Decision and scope

**Disposition: Preserve temporarily; compatibility plan required.** The
generic writer cannot coexist unchanged with the target of one authoritative
Theme authoring path. Retirement, with redirects where safe, is the preferred
end state, but it is not yet demonstrated that Electrum can operate with only
the current rich editor without changing access or losing needed capabilities.
No retirement, redirect, access change, data operation, or implementation is
authorized by this assessment.

The assessment uses the current workspace, including the uncommitted Theme
Contract Repair changes. It does not certify deployment, live usage, actual
database policies, or public rendering. Theme Contract Repair is separately
tracked and remains blocked by this generic path; this assessment can proceed
while that blocker is open, but final disposition and execution must be
coordinated with the repair. The editor-side repair can be completed first;
full repair acceptance and writer disposition may need to occur together
because the remaining generic writer is itself a repair blocker.

Theme Protection, governance, City Context, and THEME-PERSIST-001 are separate
workstreams. This plan does not authorize changes to them or to permissions,
publication authority, storage, or existing Theme data.

## Inventory

| Area | Source-level finding |
| --- | --- |
| Entry points | The [list](app/admin/%28protected%29/city-themes/page.tsx), [new](app/admin/%28protected%29/city-themes/new/page.tsx), and [edit](app/admin/%28protected%29/city-themes/%5Bid%5D/edit/page.tsx) routes use generic table components. Platform Admin navigation and dashboard expose the module through [`AdminNav.tsx`](components/admin/AdminNav.tsx) and the [dashboard](app/admin/%28protected%29/dashboard/page.tsx). Direct links may also exist outside this repository. |
| Generic readers | [`TableModulePage.tsx`](components/admin/TableModulePage.tsx) lists up to 100 rows via [`data.ts`](lib/admin/data.ts); [`EditRecordPage.tsx`](components/admin/EditRecordPage.tsx) reads a row by its **row ID**. The table configuration exposes `city_id`, `draft_theme`, and `published_theme`. The dashboard also counts rows. |
| Other readers | The [rich city Theme list](app/admin/CEO/themes/page.tsx) and [editor page](app/admin/CEO/themes/%5BcityId%5D/page.tsx) read city Theme columns. The [public consumer verification](DTO_008_PUBLISHED_THEME_FALLBACK_VERIFICATION.md) reports, from a prior public-source review, that the public loader reads the published city column. Its deployed behavior and other external readers remain unverified. |
| Generic writer | [`config.ts`](lib/admin/config.ts), [`RecordForm.tsx`](components/admin/RecordForm.tsx), [`actions.ts`](lib/admin/actions.ts), and [`data.ts`](lib/admin/data.ts) implement create, update and delete. The form accepts raw JSON for draft and published values; the actions parse JSON but do not call the canonical Theme validator or rich Theme API. Delete removes a row. |
| Rich writer | The [rich editor](components/admin/themes/ThemeEditor.tsx) and [state](components/admin/themes/ThemeState.ts) use Theme Protection and validate before writing via the [city Theme API](app/api/admin/themes/%5BcityId%5D/route.ts). That API also validates non-null Theme objects and upserts by **city ID**. Save writes draft; publish writes published and clears draft. The global editor is a separate scope using the same rich editor with different persistence. |
| Other writers | No other direct city Theme column writer was found in the application source searched. Direct database clients, SQL functions, integrations, deployed versions, and other repositories were not exhaustively verified. A single UI alone would not prove a single enforced write boundary. |
| Actual users | **Unknown.** Navigation and role rules show potential access, not actual usage or purpose. No live access logs, analytics, user interviews, database audit records, or production activity were reviewed. |

## Access and permission boundaries

- The generic [protected layout](app/admin/%28protected%29/layout.tsx) requires
  an active admin context but does not restrict the route to a specific role.
  The list uses [`canCreate`, `canEdit`, and `canDelete`](lib/admin/permissions.ts)
  to show controls: create for CEO, Platform Admin, and City Admin; edit also
  for Editor; delete for CEO and Platform Admin. These are UI controls, not
  proof of successful database operations.
- Generic new/edit pages and generic actions have no city-specific role guard
  for this table. The actions use the session-aware Supabase client, so actual
  row visibility and writes depend on deployed database grants and RLS.
  [`supabase/rls.sql`](supabase/rls.sql) includes policies allowing CEO,
  Platform Admin, and City Admin writes, but it is not evidence that these
  are the deployed or only policies. Do not infer city scoping or publication
  authority from the UI.
- The [CEO layout](app/admin/CEO/layout.tsx) permits CEO and Platform Admin
  through `requirePlatformAdmin`; City Admin and Editor cannot use that rich
  page through this layout. The city Theme API separately permits an assigned
  City Admin to submit draft changes and reserves `published_theme` changes
  for CEO or Platform Admin. API eligibility does not itself provide those
  users an editor page, nor prove database permission.

Consequently, a redirect to the CEO editor could deny existing generic-route
users access. Whether that changes an intended authorization or editorial
workflow requires deployed-policy and stakeholder verification; it must not
be resolved by silently granting or removing permissions.

## Capability comparison

| Generic capability | Rich editor / consequence |
| --- | --- |
| List and inspect row IDs, city IDs, and both stored JSON fields; edit raw values. | Lists cities and provides a per-city editor, status and diff. It is not a raw row inspection or arbitrary JSON editor. |
| Create a row, choose or change `city_id`, and delete a row. | The API upserts for the selected city on save/publish; the editor does not expose reassignment or deletion. A row ID may not map to a usable city, including when `city_id` is null. |
| Write arbitrary parseable draft and published JSON independently, including legacy shapes; publish without the rich workflow. | Canonical inputs only; noncanonical loaded data blocks save/publish until explicitly resolved, such as Restore defaults. Publish clears the city draft. Arbitrary legacy writes and bypassing publication rules are not equivalent capabilities to preserve automatically. |
| Edit fields not exposed by the rich editor. | The current editor exposes catalog colors, typography families/style blocks, and base radius. Other canonical values may be preserved but are not generally editable; determine which are actually needed before disposition. |

Removing a route without writing to the database does not itself modify
existing rows, but removing delete, raw correction, reassignment, or access
can change operations. A later restore-defaults or publish action **does**
write data and can affect public output; no such action is authorized here.
Existing noncanonical and published values must not be silently discarded.

## Answers

1. **Who uses it and why?** Unknown. Platform Admins have a visible navigation
   link; other active admin roles may reach URLs subject to the boundaries
   above. Obtain usage evidence and operational owner input rather than
   inferring actual users.
2. **Unique capabilities?** Yes: raw draft/published editing, row creation,
   city reassignment, deletion, and direct row inspection are exposed. Their
   operational necessity and authorized use are unknown.
3. **Already available in the rich editor?** Only partly. Normal city Theme
   editing, draft save, publication, and creation by upsert are available
   for eligible users and valid data. Raw editing, all fields, row reassignment,
   and deletion are not equivalent.
4. **Would retirement change governance, authorization, or workflow?**
   Potentially. The routes and roles differ, and generic direct writes do not
   use the rich publication workflow. Verify intended policy and actual use;
   preserve existing authorized access and publication authority. No policy
   change is authorized by this assessment.
5. **Would retirement affect existing data?** A route-only retirement need
   not alter records, but could remove the means used to inspect or manage
   them. Existing legacy or invalid data may block rich editing; public
   effects and any data transition need separate verification and approval.
6. **Safe to redirect now?** Not established. The old edit URL contains a
   row ID, while the rich route takes a city ID; missing, null, inaccessible,
   or ambiguous mappings need explicit handling. The new and list routes do
   not identify a city. Role parity and operational capability gaps must also
   be resolved before any redirect.

## Compatibility plan and decision gates

The present answer to “Can Electrum operate with a single authoritative Theme
writer?” is **not yet established**. The unchanged generic path is
incompatible with canonical validation and Theme Protection: it neither
uses the protected editor workflow nor invokes the validator. It can write
published and legacy JSON independently of the rich API. Merely adding a
redirect to a page would not establish that the generic server actions,
direct database access, or other writers cannot still write.

1. **Usage and authority:** With appropriate authorization, review relevant
   route/access and audit evidence over an agreed period, including its
   limitations, and consult operational owners about users and purposes.
   Verify deployed grants/RLS, role and city scope, and publication authority;
   compare observed use with intended governance without changing either.
2. **Data and dependencies:** Inventory row IDs, city mappings, nullable or
   anomalous rows, legacy/invalid Themes, and consumers, including the
   deployed public reader and external writers. Use approved read-only
   methods; do not copy sensitive data into this report. Record what
   evidence is unavailable and whether stored values need independent
   remediation.
3. **Resolve capability gaps:** For each used capability, determine whether
   the protected canonical workflow already covers it, whether a separately
   approved operational alternative is needed, or whether owners agree it is
   unnecessary. Do not treat raw legacy writes as implicitly authorized
   future behavior. Any data changes, authorization changes, or additional
   functionality require their own approval.
4. **Choose final disposition:** If all authorized workflows can use one
   protected canonical writer without changing governance or publication
   authority, adopt a **retirement plan** for the generic writer and decide
   which URLs can safely redirect. Otherwise retain a **compatibility plan**
   and identify the missing functionality and approvals; do not claim the
   single-writer goal is met. Preserving the current path unchanged is only
   a temporary status, not a compatible final state. Replacement is an
   option only if it converges on the same authoritative workflow and
   validated write boundary, not a second independent editor.
5. **Before execution:** Obtain separate authorization and coordinate with
   repair completion and acceptance; specify safe old-URL handling,
   row-ID-to-city-ID mapping and failure
   behavior, role/access parity, navigation changes, and how all relevant
   write entry points are controlled without changing permissions. Include
   tests for authorized roles, publication authority, invalid payloads,
   missing mappings, legacy records, Protection behavior, direct writes,
   and unchanged stored/public data. Record rollout and rollback steps and
   validate in the target environment.

This assessment performed no live validation or changes to application
behavior, database records, schemas, policies, or permissions.
