# P3.2B.3 Neighborhoods Protection Validation

Status: adapter implemented; automated checks pass. Browser and live-role
acceptance are **not verified** in this workspace.

## Adapter and Mutation Integration

- Create/edit track name, slug and description against their loaded form
  baseline, using one metadata domain and a separate lifecycle domain.
- The existing civic mutation hook retains its request, confirmation, error,
  permissions and lifecycle rules. An optional observer reports operation
  start, confirmed result and definitive/unknown failure to this adapter
  before a guarded successful-save redirect. Other callers omit the observer.
- Confirmed metadata advances the submitted baseline; a failed write preserves
  edits and an unknown outcome remains unconfirmed. Create stays locked after
  confirmed success to prevent a duplicate submission before redirect.
- Lifecycle operations retain their existing confirmation, permission flags
  and status refresh. A confirmed lifecycle action does not clear metadata.
- Providers are mounted only around Neighborhood create/edit pages. The list
  and public detail remain unchanged. No Neighborhood shell was added, as
  explicitly directed; shell navigation is **not applicable**.

For create, a blank slug is omitted as before and the database generates it.
The successful operation immediately redirects, so the create adapter's
submitted baseline is not a reloaded representation of that generated slug;
any subsequent edit loads the actual persisted record.

## Browser Validation

No browser executable or browser-automation tool was available. No row below
is a claim of a successful real-browser test.

| Scenario | Implemented / automated evidence | Browser result |
| --- | --- | --- |
| Dirty metadata, save, failed save | Adapter and real-hook unit tests | Not run |
| Lifecycle, dirty metadata retained | Real-hook adapter test covers approve/hide/restore | Not run |
| Cancel, Stay / Leave | Coordinator decision and dialog choices unit tested | Not run |
| Same-tab page and panorama link | Capture guard implemented | Not run |
| Programmatic successful-save redirect | Observer routes redirect through coordinator; hook tests cover confirmed outcome | Not run |
| Reload / close | Conditional native `beforeunload` listener implemented | Not run; browser-controlled |
| Back / forward | No custom App Router history interception | Not run; **not protected by this implementation** |
| Shell navigation | Neighborhood pages have no CivicShell | Not applicable |

Modified/new-tab links leave the current editor mounted. Browser unload
warnings are best-effort: browsers control their display and may suppress
them. Back/forward must not be claimed protected until a supported implementation
is separately authorized and verified in real browsers.

## Authorization Comparison

The existing server implementation and endpoints were not changed. Its
existing rules are:

| Role | Neighborhood mutation access | Live check |
| --- | --- | --- |
| CEO | Create/edit across cities; hide/restore when eligible; no approval | Not run |
| PLATFORM_ADMIN | Create/edit across cities; no lifecycle actions | Not run |
| Assigned CITY_ADMIN | Create/edit in assigned cities; approve/hide/restore according to existing state | Not run |
| Unassigned CITY_ADMIN | Denied by city scope | Not run |
| EDITOR | Denied by management-role check | Not run |
| Anonymous | Denied by admin-context check | Not run |

Existing mocked server tests exercise role/city rejection and lifecycle
operations; they are not a substitute for the requested live-role matrix.

## Regression Summary

- Targeted Neighborhood, protection, shared-hook, mutation/authorization,
  identity, shell and navigation tests: **85 passed**.
- Synthetic authentication/session integration matrix: **12 passed**.
- `npx tsc --noEmit --incremental false`: passed.
- `npm run build`: passed; existing warnings remain elsewhere.
- `git diff --check`: passed.

## Remaining Gates

Run the browser matrix and the live-role matrix before declaring P3.2B.3
fully validated or proceeding to a broader rollout. In particular, browser
Back/Forward remains an unresolved protection gap; no P4 readiness is claimed.
