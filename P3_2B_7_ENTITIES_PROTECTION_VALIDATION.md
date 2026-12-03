# P3.2B.7 Entities Protection Validation

Status: adapter implemented; automated checks pass. Browser and live-role
validation remain outstanding. Back/Forward interception is not implemented.

## Actual Persistence and Domains

- **Metadata:** name, slug, entity type, roles, summary, description, birth
  year, death year, timeline year, tags and Era. Native number controls report
  `badInput` where available under contract Exception 001.
- **Media references:** thumbnail, hero image, hero 360 and additional media
  URLs. Metadata and media references are sent in the same dedicated Entity
  create/PATCH mutation and both baselines advance only on confirmation of
  that combined mutation. No independent media-reference save was added.
- **Uploads:** thumbnail, hero image, hero 360 and additional media storage
  writes have separate operation domains. Upload confirmation records storage
  success, not attachment; the resulting media URL remains dirty until the
  Entity mutation confirms it. These legacy fields are preserved; panoramas
  remain separate and no panorama architecture is changed.
- **Relationships:** outgoing Event, Artifact and Story selections, including
  any existing outgoing graph links retained by the selector. They use the
  existing separate delete-and-insert replacement.
- **Lifecycle:** approve, hide and restore remain independent operations.

Confirmed writes and unresolved work produce the partial-saved flag.
Unconfirmed outcomes take aggregate-status precedence and remain unsafe to
leave. Metadata, media and relationship baselines are independent, but
metadata and media are confirmed together because that is the actual API
boundary. Upload success and attachment confirmation are not conflated.

Storage or relationship replacement errors are conservatively unconfirmed.
The affected operation is not automatically retried, and new writes are
blocked until the operator verifies and reloads. The upload path is displayed
for verification while the editor remains open. On an uncertain create,
verify whether the record exists and open its edit page instead of creating
again. This changes previous manual retry availability and upload failure
handling; no storage or relationship write semantics are changed.

The existing dedicated API, request layer and action flags are unchanged.
Responses for edits and lifecycle actions must identify the expected Entity
before the adapter confirms a write. No Entity shell was added, and list,
public detail, URLs and panorama behavior remain unchanged.

## Browser Validation

No browser executable was found; real-browser validation was not run.

| Scenario | Automated / implementation evidence | Browser result |
| --- | --- | --- |
| Four upload types, in-flight, success and unknown | Component tests with simulated storage | Not run |
| Metadata, media, relationship and lifecycle isolation | Adapter and dedicated Entity form/API tests | Not run |
| Cancel, Stay/Leave, save redirect | Shared coordinator/guard; Entity redirect uses guard | Not run |
| Same-tab page and panorama links | Existing in-boundary anchor guard | Not run |
| Reload / close | Conditional native `beforeunload` | Not run; browser-controlled, best-effort |
| Back / forward | No custom App Router history interception | Not run; not reliably protected |
| Shell navigation | Entity pages have no shell integration | Not applicable |

Modified/new-tab links leave the editor mounted. Browser controls native
unload warnings. Native number controls may hide rejected raw text under
Exception 001.

## Authorization Comparison

No authentication, authorization, server mutation, lifecycle, RLS or
middleware code was changed. Existing dedicated Entity API rules:

| Role | Entity mutation access | Live check |
| --- | --- | --- |
| CEO | Create/edit across cities; hide/restore when eligible; no approval | Not run |
| PLATFORM_ADMIN | Create/edit across cities; no lifecycle actions | Not run |
| Assigned CITY_ADMIN | Create/edit in assigned cities; lifecycle actions subject to state | Not run |
| Unassigned CITY_ADMIN | Denied by city scope | Not run |
| EDITOR | Denied by management-role check | Not run |
| Anonymous | Denied by admin-context check | Not run |

Mocked dedicated API tests exercise authorization and lifecycle rules, not
live-role parity. Storage and relationship operations remain subject to their
existing database/storage policies. Protection blocks writes while an outcome
is unconfirmed; server permissions are unchanged.

## Regression Summary

- Entity upload/adapter, dedicated API/client, other civic adapters, shared
  infrastructure, mutation, identity, shell, navigation and authentication
  tests: **123 passed**.
- `npm run build`: passed with existing warnings.
- `npx tsc --noEmit --incremental false`: passed.
- `git diff --check`: passed.

The automated checks validate representative dedicated API, upload and graph
paths. Real browser, live roles and all production failure modes remain
unverified; independent media-reference persistence is not claimed.
