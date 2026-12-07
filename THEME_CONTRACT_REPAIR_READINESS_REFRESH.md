# Theme Contract Repair Readiness Refresh

## Scope and evidence

**Decision: BLOCKED for full Theme Contract Repair implementation
authorization.** [ELECTRUM_CATALOG_SPEC_COMPLETION](docs/ELECTRUM_CATALOG_SPEC_COMPLETION.md)
is now the authoritative Theme contract; the
[Owner Decision Document](docs/OWNER%20DECISION%20DOCUMENT.md) is historical
traceability only. The contract is specified, but the current Admin and
corrected Public implementations have not been verified against it. Existing
parity evidence predates this authority update and is not a conformance pass
against the newly authoritative specification.

This is a read-only reassessment of the
[Readiness Review](THEME_CONTRACT_REPAIR_READINESS_REVIEW.md) and
[Final Authorization Review](THEME_CONTRACT_REPAIR_FINAL_AUTHORIZATION_REVIEW.md)
against the latest authority and evidence: the catalog completion document,
the [completion addendum](docs/ELECTRUM_CATALOG_SPEC_COMPLETION_ADDENDUM.md),
the [Theme Contract Parity Verification](THEME_CONTRACT_PARITY_VERIFICATION.md),
and the existing Theme Protection/DTO-008/writer reports. The Owner Decision
Document is cited only for historical traceability. This review grants no
implementation, migration, or data-change authorization. The completion
document controls Theme contract conflicts; this refresh does not revise it.

The workspace already contains prior Theme Contract Repair changes and
uncommitted THEME-WRITER-002 alignment changes; their existence is not an
authorization from this review or proof of deployment. The
[repair rollback record](THEME_CONTRACT_REPAIR_ROLLBACK.md) and older
assessments describe historical states, not necessarily the latest writer
state. The Admin catalog at [`src/lib/lovable-theme.ts`](src/lib/lovable-theme.ts)
is now tracked in this checkout, superseding the older final review's
untracked-file observation. Tracking does not establish deployed parity.

Evidence for the public application is documentary: the
[public consumer review](docs/PUBLIC_THEME_CONSUMER_REVIEW.md) describes city
revision `ca1de61`; the later
[DTO-008 correction validation](docs/DTO_008_CORRECTION_VALIDATION.md)
reports the fallback correction and tests, but not a conformance run against
ELECTRUM_CATALOG_SPEC_COMPLETION. The corrected public source and deployed
revisions are not available in this workspace for a fresh comparison. No
live database, production role, public browser, deployed RLS, or runtime
verification was performed for this refresh.

## Blocker Reconciliation Matrix

Classifications distinguish implementation authorization from deployment and
data-write gates. “Resolved” does not mean every downstream validation has
been performed.

| Earlier blocker or gate | Classification | Reassessment and evidence |
| --- | --- | --- |
| Theme contract authority and specification ambiguities | **Resolved at specification-authority level; implementation conformance remains active below** | [ELECTRUM_CATALOG_SPEC_COMPLETION](docs/ELECTRUM_CATALOG_SPEC_COMPLETION.md) is the authoritative Theme contract under the latest direction. The Owner Decision Document is historical only. Where older Theme Schema/alignment/reconciliation wording differs, this refresh applies the completion document as controlling contract authority; it does not claim the code or public consumer already conforms. |
| Missing written catalog and executable field inventory | **Resolved** | [Token catalog](docs/THEME_TOKEN_CATALOG.md) and tracked [Admin executable catalog](src/lib/lovable-theme.ts) are available. The earlier public review recorded matching catalog copies at its inspected revision. Current corrected public/deployed parity is a separate active gate below. |
| Stored vs derived classification | **Resolved by authoritative specification; implementation parity not verified** | ELECTRUM_CATALOG_SPEC_COMPLETION §1 classifies tokens and derivations. DTO-004A remains evidence of historical reviewed-source behavior only; it does not override the new target classifications or demonstrate that current code has been aligned. |
| DTO-008 published-only fallback defect | **Resolved** | The later [correction validation](docs/DTO_008_CORRECTION_VALIDATION.md) reports published city → published global → canonical default, draft exclusion, explicit ambiguity/errors and 26 passing source-level tests. Deployed behavior and RLS still require release validation. Earlier contrary observations describe pre-correction source. |
| Independent generic CRUD Theme writer | **Resolved** | Accepted ALIGN and the [implementation report](THEME_WRITER_002_ALIGNMENT_IMPLEMENTATION_REPORT.md) identify a shared editor/API and server-action guards. Source inspection confirms the retained pages use `ThemeForm` and [`actions.ts`](lib/admin/actions.ts) rejects generic Theme mutations. External/direct writers and deployed policies remain unverified; this is not proof of database-wide exclusivity. |
| Theme Protection acceptance for prior city/global editor surfaces | **Resolved** | The [Theme browser summary](docs/THEME%20PROTECTION%20BROWSER%20VALIDATION.md) records accepted CEO/Platform Admin coverage with limitations, superseding the old missing-evidence claim. Preserve and regression-test it. The newly aligned City Admin surface was not covered by that older summary. |
| THEME BLOCKER 001: settlement after abandonment/re-entry | **Separate Workstream** | Still open as a documented Protection limitation; not an independent prerequisite to this repair if existing behavior and no-auto-retry/uncertain-outcome semantics are preserved. Do not claim it fixed. |
| Admin/Public implementation conformance to the authoritative Theme contract | **Still Active — implementation blocker** | [Theme Contract Parity Verification](THEME_CONTRACT_PARITY_VERIFICATION.md) compared Admin validation with its local normalizer under earlier inputs; it did not test either implementation against ELECTRUM_CATALOG_SPEC_COMPLETION, nor run fixtures against corrected Public. The Admin code's existing percentage-OKLCH and schema paths are not proof of conformance to the completion document's decimal color rules, family-ID DTO, radius, motion, and asset contracts. Run a fresh conformance suite using the completion document as oracle. |
| Corrected Public source/version and conformance evidence | **Still Active — critical evidence missing** | DTO-008's report documents fallback source tests, not the full completion-spec contract. The corrected Public source/provider and pinned revision are unavailable here; no shared fixture/default/render result establishes that Public accepts and interprets the new contract. Obtain read-only source/version evidence and run the conformance suite before authorization. |
| Deployed public revision, RLS/role visibility, SSR/browser rendering and caches | **Deployment validation** | DTO-008 and Theme Protection reports are source/test or browser-surface evidence, not deployment certification. Verify the corrected public revision, data visibility, and actual output before rollout; these checks do not replace the active source-level contract blocker. |
| Font/style mappings, motion/focus values, dark and assets | **Specified by authoritative contract; implementation verification remains part of conformance blocker** | ELECTRUM_CATALOG_SPEC_COMPLETION provides its target mappings/rules. Historical Owner Decision Document and older reconciliation text do not supersede it. Any mismatch in current code is an implementation conformance issue, not an open contract choice for this refresh. |
| Legacy Theme data disposition / conversion | **Separate Workstream** | The [completion addendum](docs/ELECTRUM_CATALOG_SPEC_COMPLETION_ADDENDUM.md) says existing deprecated/legacy values are preserved and quarantined until an authorized cleanup; unexpected values must not be silently rewritten, dropped, or normalized. No data migration or Theme data changes are authorized here. Do not use the historical TCC-010 as current authority for replacing stored values. |
| THEME-PERSIST-001 authenticated 409 | **Separate Workstream** | The [root-cause analysis](THEME-PERSIST-001_ROOT_CAUSE_ANALYSIS.md) does not establish the underlying cause. It concerns a separate global persistence boundary; this review does not require its repair or claim it fixed. |
| Missing prototype, dashboard spec, source-set attestation, and older P3.3B reconciliation | **Not Blocking** | No evidence makes the prototype/dashboard artifacts necessary for the accepted bounded DTO decisions. Older Protection status can be reconciled as a documentation follow-up; it does not negate the newer acceptance summary. An exhaustive inventory claim still requires its own evidence. |
| Implementation/data authorization | **Not Blocking** | No authorization is presently granted. Authorization is the decision sought *after* readiness, not evidence that the repair itself is ready. Data operations require separate explicit authorization. |

## Theme Protection Reassessment

**Does Theme Protection independently block repair? No.** The
[browser-validation summary](docs/THEME%20PROTECTION%20BROWSER%20VALIDATION.md)
accepts the implemented city and global editors for CEO and Platform Admin,
covering dirty navigation, Stay/Leave, shell and settings navigation, logout,
reload/tab-close warnings, and absence of automatic save/publish. It reports
Back/Forward limitations and does not manually validate raw JSON, ambiguous
outcomes, or re-entry after an unconfirmed outcome. THEME BLOCKER 001 remains
separate; the summary also reports underlying Theme workflow failures without
classifying them as Protection failures where Protection behaved correctly.

The summary's CITY_ADMIN “N/A” was true for the surfaces it tested, not a
current blanket conclusion: the aligned
[new](app/admin/%28protected%29/city-themes/new/page.tsx) and
[edit](app/admin/%28protected%29/city-themes/%5Bid%5D/edit/page.tsx) routes
now provide the protected editor to assigned City Admins. The
[writer implementation report](THEME_WRITER_002_ALIGNMENT_IMPLEMENTATION_REPORT.md)
reports API-level role tests, not browser or live-role/RLS tests for this new
surface. CEO/Platform Admin browser acceptance is established on the tested
surfaces; City Admin/Editor and aligned-route Protection behavior still need
role/browser validation before rollout. These are release validation gates,
not an independent blocker to drafting the contract repair authorization.
Existing Protection behavior must be preserved by any separately authorized
repair.

## Theme Writer Reassessment

**Does THEME-WRITER-002 still block repair? No, for the identified
in-repository generic writer.** The accepted
[final disposition](THEME_WRITER_002_FINAL_DISPOSITION.md) selects ALIGN.
The [implementation report](THEME_WRITER_002_ALIGNMENT_IMPLEMENTATION_REPORT.md)
reports the retained route family, diagnostics, canonical editor/API, generic
action guards, 18 focused passing tests, build, type-check and lint. The
current source confirms generic create/update/delete actions reject the
Theme table and the retained entry points render the shared editor. The
report does not claim live browser, production-role or deployed-RLS testing.

The old raw row edit/delete/reassignment affordances were removed; the
report describes Editor as diagnostic-only and assigned City Admin as
draft-capable. No role policy or API check is reported changed, but effective
pre/post access, actual operational usage and required maintenance
capabilities were not established by live evidence. Confirm them before
deployment rather than asserting exact behavioral parity. Direct database and
external integrations remain outside the source-level single-writer claim.
Those are rollout/operational checks, not a reason to disregard the completed
workspace disposition.

## Public Compatibility Reassessment

| Concern | Classification | Evidence and consequence |
| --- | --- | --- |
| Corrected DTO-008 selection and fallback | **Resolved at source/test level; deployment validation remains** | The correction report records city-published → global-published → canonical-default selection, draft exclusion, duplicate/query error behavior, and 26 passing tests. Confirm the corrected revision is deployed and visible under actual RLS; DTO-008 implementation remains outside this repair. |
| Canonical payload and shared validation compatibility | **Implementation blocker** | Prior [Theme Contract Parity Verification](THEME_CONTRACT_PARITY_VERIFICATION.md) measured local Admin differences under earlier contract inputs; it is not a test of the now-authoritative completion spec. Run shared fixtures against the exact decimal OKLCH rules, registry-ID typography DTO, radius and motion rules, asset policy, unknown-key handling, and defaults in ELECTRUM_CATALOG_SPEC_COMPLETION. |
| Public SSR, token mapping, fonts, motion, assets, fallbacks and rendering | **Implementation blocker** | The completion specification requires SSR-established tokens, semantic-token use, approved font mapping/loading, motion behavior, asset fallback, and runtime handling of invalid values. The historical Public review reports gaps in several of these areas; no corrected Public source/runtime run against the completion spec is available. These are now target-contract conformance requirements, not optional follow-up features. |
| Legacy/partial Theme values and public runtime behavior | **Implementation/deployment validation** | The completion spec defines defensive public handling, while the [addendum](docs/ELECTRUM_CATALOG_SPEC_COMPLETION_ADDENDUM.md) requires existing unexpected values to be preserved/quarantined and forbids silent normalization. Verify source behavior and then actual deployed behavior without changing stored data in this review. |
| Corrected public source/catalog and relevant SQL/default path | **Still Active — critical evidence missing** | DTO-008's correction report does not pin the corrected public commit/hash or show full conformance to the completion spec. The parity report also could not inspect the actual SQL predicate/seed path or establish whether it participates in current reads/writes. Obtain read-only source/version evidence and identify relevant write/read constraints for the conformance run. |
| Deployment, RLS/role visibility, SSR/first paint and caches | **Deployment validation** | Source/test reports are not proof of deployed versions, role visibility or rendered behavior. Verify release sequencing and rollback against the actual target environment; these checks do not replace the source-level parity blocker. |
| Typography, motion, dark-mode activation and Theme asset rendering | **Part of the active implementation conformance blocker** | ELECTRUM_CATALOG_SPEC_COMPLETION specifies typography, motion, and asset behavior; compare those requirements against current Admin/Public implementations in the shared conformance run. |

**Is public compatibility still a blocker? Yes.** DTO-008 fallback behavior
is corrected and source-tested, but the corrected Public source has not been
verified against the authoritative completion spec. The remaining check is
broader than fallback: run shared Admin/Public fixtures and validate the
specified parsing, DTO paths, defaults, font/radius/motion/asset behavior,
unknown-key handling, SSR token placement, and rendered fallback behavior
against pinned source revisions. Deployment/RLS/browser evidence remains a
separate rollout gate.

## THEME-PERSIST-001 Classification

**Non-blocking; separate workstream.** The unresolved global-brand 409
concerns a status-filtered update/visibility boundary, not a demonstrated
consequence of the Theme DTO. Contract repair must not claim to resolve it or
modify that failing persistence behavior under this review. If the eventual
repair needs to change that boundary, stop and obtain a separate decision;
successful implementation would not establish end-to-end global persistence
until that independent issue is resolved and validated.

## Data Transition Reassessment

The [completion addendum](docs/ELECTRUM_CATALOG_SPEC_COMPLETION_ADDENDUM.md)
requires existing deprecated or unexpected Theme values to be preserved and
quarantined until separately authorized cleanup; new canonical writes reject
unknown keys. Therefore no data cleanup or migration is part of this
readiness refresh. A schema migration is not authorized or established as a
requirement here.

The completion specification's runtime fallback rules do not authorize
rewriting or replacing stored rows. Any future cleanup or conversion requires
separate scope and authorization, and must preserve/quarantine source data
as stated in the addendum. Implementation authorization and data-change
authorization remain distinct.

## Authorization Boundary Confirmation

This review excludes governance changes, authorization and permissions,
authentication, City Context, Story, DTO-008 implementation, THEME-PERSIST-001,
Theme Protection redesign, migrations and Theme data changes. It treats
ELECTRUM_CATALOG_SPEC_COMPLETION as the authoritative Theme contract but
does not authorize implementation or changes to that contract. The Owner
Decision Document is retained for historical traceability only. Story
Protection is accepted independently and creates no Theme Contract Repair
dependency. No new dependency on changing an excluded domain was demonstrated.
Cross-consumer verification requires access to evidence and fixtures, not
permission to modify the public application or DTO-008. If verification
shows a public change, policy change, persistence-boundary change or data
operation is necessary, it requires separate scope and authorization; it
must not be silently absorbed into Theme Contract Repair.

## Final Readiness Decision

**BLOCKED.** One implementation-authorization blocker remains: no fresh
Admin/Public conformance verification has been completed against the now
authoritative ELECTRUM_CATALOG_SPEC_COMPLETION:

1. Pin the Admin and corrected Public source revisions, plus the SQL/default
   paths that participate in Theme reads/writes.
2. Execute shared fixtures derived from the authoritative completion spec
   across Admin validation/defaults and the corrected Public normalizer,
   resolver and renderer. Record accept/reject, normalized DTO, fallback,
   asset/font/motion behavior and expected rendered output; identify all
   mismatches without silently changing the contract.

Actual deployment, browser/role and any authorized data-operation checks
remain necessary before rollout or writes. They are not substitutes for the
active source-level conformance blocker. Any required work in an excluded
domain or any data operation needs separate scope and authorization. This
review does not establish that all specified Public behavior is implemented,
nor that THEME-PERSIST-001 is resolved.

### Required answers

1. **Fully resolved original blockers:** Theme contract authority is now
   assigned to ELECTRUM_CATALOG_SPEC_COMPLETION; DTO-008 fallback has a
   source/test correction; THEME-WRITER-002's in-repository generic writer is
   aligned; and Theme Protection is accepted for the browser-tested surfaces.
   These decisions/reports do not prove implementation conformance.
2. **Still active:** fresh Admin/Public conformance verification against the
   completion specification, including pinned corrected Public code and the
   current Admin validator/defaults.
3. **Separate workstreams:** THEME-PERSIST-001, THEME BLOCKER 001, and any
   separately authorized cleanup of preserved/quarantined legacy data.
4. **Theme Protection blocks repair?** No, provided accepted behavior is
   preserved. Newly aligned route and role browser validation remains a
   deployment gate.
5. **THEME-WRITER-002 blocks repair?** No. Its in-repository generic write
   bypass is aligned; external writers and deployed access parity remain
   unverified rollout/operational checks.
6. **THEME-PERSIST-001 blocks repair?** No, while its persistence boundary
   stays separate.
7. **Critical source material still missing?** Yes: pinned corrected Public
   source/provider and the exact deployed revision are unavailable for a
   fresh completion-spec conformance run. Relevant SQL/default boundary
   evidence and deployment/RLS evidence are also not established.
8. **Public compatibility blocks repair?** Yes. DTO-008 fallback is
   source-tested, but full conformance to the authoritative completion spec
   is unverified.
9. **Is repair READY?** No: **BLOCKED** for full implementation authorization.
10. **What exactly remains?** Pin Admin/Public/SQL source versions, run
   shared tests derived from ELECTRUM_CATALOG_SPEC_COMPLETION, document
   mismatches and re-review readiness. Deployment and any data-write gates
   remain separate.
11. **Recommended next step?** Run a fresh Admin/Public conformance review
   against the authoritative completion specification.

## Next-Step Recommendation

**Should we run a fresh conformance verification?** Yes. Pin the current
Admin and corrected Public sources and relevant SQL/default paths, then run
shared fixtures against ELECTRUM_CATALOG_SPEC_COMPLETION. Reassess readiness
from the results without implementation or data changes.

## Required Final Statement

No implementation was performed.

This review reassesses Theme Contract Repair readiness using the latest completed work and determines whether implementation authorization can proceed.

No Theme behavior, Theme Protection behavior, governance behavior, authorization behavior, authentication behavior, public UI behavior, Story behavior, Theme data, or City Context behavior was changed.
