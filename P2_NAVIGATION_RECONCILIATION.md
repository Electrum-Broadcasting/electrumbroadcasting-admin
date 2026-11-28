# P2 Navigation Reconciliation

Review date: 2026-11-28. This is a pre-deployment assessment of the existing
P2 changes, not authorization to implement this report's recommendations.
Route and guard observations are workspace evidence, not proof of deployed
behavior. `{id}` below is the city ID interpolated by the old sidebar.

## Categories And Recommendations

- **A - Dead Destination:** the specific obsolete or unimplemented link should
  remain removed; this does not preclude a separately authorized future feature.
- **B - Future Destination:** the capability is named in the approved intended
  navigation, but the removed URL is not a verified destination. Return is
  conditional on the applicable phases, governance gates and verification.
- **C - Out Of Scope:** the specific sidebar destination has no established
  commitment in the approved shell roadmap, or an explicit current decision
  excludes it. Reconsider only with separate product authorization. This does
  not declare related capabilities permanently abandoned.

| Removed item | Original route | Removal reason | Category | Deployment recommendation |
| --- | --- | --- | --- | --- |
| PLATFORM_ADMIN Reset Password | `/admin/reset-password` | No page; the accepted reset review found a dead route and no active in-repository recovery flow. Update Password is not a recovery equivalent. | A | **KEEP REMOVED.** No redirect or substitute. |
| PLATFORM_ADMIN Admin Users, sidebar and dashboard quick link | `/admin/admin-users` | No list page. `/admin/CEO/users` exists and its layout currently permits PLATFORM_ADMIN, but G1 gates expanded user-management exposure because CEO-target protections are not established across all write paths. | B | **DEFER TO FUTURE PHASE:** the brief includes Users in the platform sidebar; separately authorize G1, verify enforcement, then assess a verified entry. Do not equate P2 link removal with fixing the existing direct-access risk. |
| CITY_ADMIN Dashboard | `/admin/city/{id}` | No page. Existing `/admin/city/{id}/pages` is Pages, not a dashboard; P2 exposes it only where the existing city Pages shell supplies the ID. | B | **DEFER TO FUTURE PHASE:** the brief names Dashboard. P4 coordinates landing/context; P6 considers verified existing dashboard consumers. A missing equivalent requires separate authorization, not a promised new dashboard or revival of the retired City Management Dashboard. |
| CITY_ADMIN Stories | `/admin/city/{id}/stories` | No page. `/{citySlug}/stories` exists, but city mapping, role access and workflow equivalence were not verified for this sidebar. | B | **DEFER TO FUTURE PHASE:** preserve separate Story governance; integrate only after role, city and destination validation, with P3/P4 protections as applicable. |
| CITY_ADMIN Contributors | `/admin/city/{id}/contributors` | No page. `/admin/CEO/contributors` is cross-city and its CEO-area layout excludes CITY_ADMIN. | B | **DEFER TO FUTURE PHASE:** the brief names Contributors; P6 considers existing verified city-scoped consumers. Missing functionality requires separate approval. |
| CITY_ADMIN Media Library | `/admin/city/{id}/media` | No city route; generic `/admin/media-assets` was not verified as an equivalent city-scoped library. | C | **KEEP REMOVED.** The brief mentions media views and P6 considers verified city media consumers, but neither establishes a commitment to this standalone sidebar item or its route. Reassess separately if a product decision requires one. |
| CITY_ADMIN City Theme | `/admin/city/{id}/theme` | No page. CEO theme routes exist but their layout excludes CITY_ADMIN. | B | **DEFER TO FUTURE PHASE:** P5A follows P4 and dirty-edit protection, with assigned-city validation and draft/publish boundaries. Draft submission remains blocked until its mechanism is verified or separately authorized. |
| CITY_ADMIN Safety | `/admin/city/{id}/safety` | No page. `/admin/cities/{slug}/safety` is a distinct existing guarded route, but the current decision explicitly excludes city Safety navigation. | C | **KEEP REMOVED.** Safety remains global for navigation; do not restore or retarget this item. This is not a claim that the existing city Safety route is absent. |
| EDITOR Dashboard | `/admin/editor` | No page; the existing admin landing directs EDITOR to an access-unavailable login message. | C | **KEEP REMOVED.** No approved shell-phase commitment to this specific destination was found. |
| EDITOR Review Queue | `/admin/editor/review` | No page. | C | **KEEP REMOVED.** No approved shell-phase commitment to this specific destination was found. |
| EDITOR My Assignments | `/admin/editor/assignments` | No page. | C | **KEEP REMOVED.** No approved shell-phase commitment to this specific destination was found. |

The brief acknowledges future completion of Editor and Contributor systems and
separate Story workflows. That is not evidence that these exact three editor
pages, labels, or routes have been approved for the unified shell roadmap.
Category C is therefore a classification of the specific navigation entries,
not a rejection of editorial functionality.

## Roadmap Alignment

The removals are technically justified as present-day navigation: none of the
original URLs has a corresponding page. Treating the CITY_ADMIN Dashboard,
Stories, Contributors and City Theme as permanently unsupported would conflict
with the approved [city-context brief](docs/CITY_CONTEXT_DECISION_BRIEF.md),
whose CITY_ADMIN sidebar lists all four. Their temporary omission until real,
authorized destinations are available is consistent with the
[implementation plan](UNIFIED_ADMIN_SHELL_IMPLEMENTATION_PLAN.md). The brief
also lists Users for PLATFORM_ADMIN; its re-exposure is subject to G1.

P3 covers civic shell integration and dirty-edit protection, including Story
and Theme surfaces; P4 covers city context, mapping, landing and coordinated
navigation; P5A covers city Theme; and P6 considers remaining **existing,
verified** consumers. These are planning references, not implementation
authorizations. P6 does not promise to create a missing dashboard,
contributor feature or standalone Media Library. Story approval and publishing
remain under separate editorial governance. G1 and G2 require separate
authorization; neither may be presumed complete.

Reset Password and the city Safety link are correctly absent under the explicit
decisions for this review. City Media Library and the three editor links are
also correctly absent from P2, subject to future product decisions; their
removal is not a judgment that all media or editorial work is out of scope.
The specific removed URLs should not be restored merely to reflect roadmap
intent. No item is recommended for **RESTORE NOW**.

## Deployment Recommendation

The navigation choices may ship as a **scoped P2 repair**, without restoring
any removed item, once the release owner accepts the explicitly temporary
omissions and completes the P2 release gates. This is a conditional
recommendation, not an unconditional production go-ahead: the existing
[validation summary](P2_NAVIGATION_VALIDATION_SUMMARY.md) reports no browser
review across viewports or end-to-end live-role workflow verification. The
plan requires changed-link and active-state testing by role and scope,
including direct links and denial, and a named release baseline. Complete
those checks and the release review before deployment; do not use production
writes as test fixtures.

The accepted [reset review](RESET_PASSWORD_STATUS_REVIEW.md) also records
broken forgot-password links and Update Password action limitations outside
P2. Consequently P2 cannot substantiate a claim that every link in the
whole application is valid. Those authentication issues are not a reason to
silently change authentication in this review, nor should P2 be represented
as resolving them. No production deployment or real-account check was made.

## Proposed Corrective Actions

1. Retain the current P2 navigation pending the required release checks; do
   not restore any removed item before deployment.
2. Track Dashboard, Stories, Contributors and City Theme as approved intended
   CITY_ADMIN destinations, and platform Users as intended but G1-gated.
   Future work must establish a real route, scope, role checks and tests before
   presenting each link; missing features require separate authorization.
3. Keep the Media Library and specific editor sidebar entries uncommitted
   pending separate product decisions. Preserve the explicit global Safety and
   Reset Password decisions.
4. Record the release baseline and run the missing browser, role, direct-link
   and denial checks in a suitable isolated environment before release.

No implementation was performed during this corrective review.

This report evaluates the alignment between P2 Navigation Repair and approved future roadmap intent.