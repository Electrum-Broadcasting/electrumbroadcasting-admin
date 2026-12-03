# P3.2B.6 Artifacts Protection Validation

Status: adapter implemented; automated checks pass. Browser and live-role
acceptance remain unverified. Back/Forward protection is not implemented.

## Domains and Actual Persistence

- **Metadata:** title, slug, description, artifact type, year and tags.
  Browser-reported invalid year input remains dirty under native-number
  Exception 001; rejected raw text is not guaranteed observable.
- **Media:** hero image URL, hero 360 URL and the ordered additional media
  URL list. These fields are tracked separately from metadata.
- **Relationships:** outgoing Event, Entity and Story selections.
- **Lifecycle:** approve, hide and restore operations.

The current create/edit pages send metadata and media URLs in the **same**
create or edit mutation. Their protection baselines therefore advance
together after that mutation is confirmed; neither is represented as
independently persisted by that operation. Relationships use the existing
separate replacement. The user explicitly chose to preserve this behavior
rather than add an independent media workflow.

The current pages do not mount an upload or attachment workflow. The separate
`ArtifactMediaForm` component is not used by these pages. Upload success,
attachment success and independent media saves are therefore not applicable
and were not tested or claimed. This phase validates independent dirty
tracking and separate relationship persistence, **not independent media
persistence**.

Confirmed writes advance only the domains they actually include. A saved
relationship with dirty metadata or media, or a confirmed combined save with
unresolved relationships, is partially saved. When a result is unknown, the
aggregate status is unconfirmed while the partial-saved flag remains set
where applicable. Lifecycle success does not clean drafts.

Relationship replacement uses the existing delete-and-insert helper.
Replacement errors are conservatively unconfirmed because the write may have
partially committed. Automatic retries are not performed; retry is blocked
until verification and reload. This changes previous manual retry availability
as required by the protection contract. If a create may have succeeded, locate
the record and open its edit page rather than creating it again.

Providers wrap Artifact create/edit only. No shell is added; the list, public
detail, route paths and server authorization remain unchanged. The adapter
reuses the existing Era guard and relationship comparison helper.

## Browser Validation

No browser executable was found; real-browser validation was not run.

| Scenario | Evidence | Browser result |
| --- | --- | --- |
| Metadata, media and relationship edits; partial save | Adapter and real shared-hook integration tests | Not run |
| Cancel, Stay/Leave, save redirect | Existing coordinator/guard tests; Artifact redirect uses guard | Not run |
| Same-tab page and panorama links | Existing in-boundary anchor guard | Not run |
| Reload / tab close | Conditional native `beforeunload` | Not run; browser-controlled, best-effort |
| Back / forward | No custom App Router history interception | Not run; not reliably protected |
| Shell navigation | Artifact pages have no shell integration | Not applicable |
| Upload and attachment | Not present on these routes | Not applicable |

Modified/new-tab links leave the editor mounted. Browser controls native unload
warnings. Exception 001 does not guarantee every rejected numeric input is
detected.

## Authorization Comparison

No authentication, authorization, server mutation, lifecycle, RLS or
middleware code was changed. The mutation service's existing rules are:

| Role | Artifact mutation access | Live check |
| --- | --- | --- |
| CEO | Create/edit across cities; hide/restore when eligible; no approval | Not run |
| PLATFORM_ADMIN | Create/edit across cities; no lifecycle actions | Not run |
| Assigned CITY_ADMIN | Create/edit in assigned cities; lifecycle actions subject to existing state | Not run |
| Unassigned CITY_ADMIN | Denied by city scope | Not run |
| EDITOR | Denied by management-role check | Not run |
| Anonymous | Denied by admin-context check | Not run |

Mocked service tests exercise role/city checks and lifecycle calls; they do
not replace live-role testing. Protection blocks writes while an outcome is
unconfirmed; it does not change server permissions. Relationship writes remain
subject to their existing database policies.

## Regression Summary

- Artifact, Event, Era, Neighborhood, Place, infrastructure, shared civic
  client/mutation, identity, shell, navigation and authentication tests:
  **104 passed**.
- `npm run build`: passed with existing warnings.
- `npx tsc --noEmit --incremental false`: passed.
- `git diff --check`: passed.

Automated tests cover independent dirty state, combined-save success/failure,
partial state, lifecycle isolation and ambiguous relationship retry blocking.
Real browser and live roles remain unverified.
