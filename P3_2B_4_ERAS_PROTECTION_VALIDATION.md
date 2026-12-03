# P3.2B.4 Eras Protection Validation

Status: adapter implemented; automated checks pass. Real-browser and live-role
acceptance remain unverified. Exception 001 approves the native number-input
raw-text limitation; history protection remains incomplete.

## Adapter and Save Behavior

- Era create and edit track name, slug, description, start year and end year
  against their initial form baseline. The adapter registers stable metadata
  and lifecycle domains, updates them independently and unregisters on exit.
- Confirmed metadata saves advance the submitted baseline; definitive failures
  preserve edits and unknown outcomes remain unconfirmed. Create is locked
  after confirmation to prevent duplicate creation before navigation.
- The existing civic mutation hook, endpoints and year conversion remain in use.
  There are no new year-validation rules. Tests exercise empty, negative, large
  and reversed-range values; they do not prove every browser or server case.
- Approve, hide and restore use the existing lifecycle hook and permissions.
  Automated hook tests verify that lifecycle confirmation does not clean dirty
  metadata.
- Providers are mounted only on Era create/edit. The list, public detail,
  shell ownership, routes and URLs are unchanged.

## Numeric Input Limitation

The user chose to retain the existing `type="number"` inputs rather than
change their behavior to expose raw text. The adapter tracks the existing
numeric value and the browser-reported `validity.badInput` flag. When that flag
is reported, input remains dirty even if its sanitized numeric value matches
the baseline. Browsers can sanitize or reject raw text without exposing it or
setting that flag; exact strings such as `abc`, `202x`, or `-` therefore cannot
be guaranteed to trigger protection. This limitation is approved by
[Protection Contract Exception 001](P3_2A_DIRTY_STATE_PROTECTION_CONTRACT.md#exception-001-html-number-inputs).

## Browser Validation

No browser executable was found and no real-browser tests were run. The
automated event-handler tests simulate the browser's `badInput` signal; they
do not establish when browsers generate it.

| Scenario | Implemented / automated evidence | Browser result |
| --- | --- | --- |
| Edits, revert, save, failure, unknown | Adapter and shared-hook tests | Not run |
| Lifecycle with dirty metadata | Shared-hook tests cover approve/hide/restore | Not run |
| Cancel and Stay/Leave | Coordinator decisions and dialog choices unit tested | Not run |
| Same-tab in-boundary page links | Capture guard implemented | Not run |
| Successful-save redirect | Redirect uses coordinator; hook tests cover outcomes | Not run |
| Reload / tab close | Conditional native `beforeunload` listener | Not run; browser-controlled and best-effort |
| Back / forward | No custom App Router history interception | Not run; not reliably protected |
| External navigation | Native unload warning where the browser supports it | Not run; best-effort |
| Shell navigation | No Era shell integration | Not applicable |

Modified/new-tab links leave the current editor mounted. Browser controls
warning display and wording. Back/forward protection remains an unresolved
contract gap; rejected raw numeric text is subject to Exception 001.

## Authorization Comparison

No authorization, authentication, server mutation, lifecycle, middleware or
public detail code was changed. The existing server rules are summarized below;
the role matrix was not exercised with live sessions.

| Role | Existing mutation access | Live check |
| --- | --- | --- |
| CEO | Create/edit across cities; hide/restore when eligible; no approval | Not run |
| PLATFORM_ADMIN | Create/edit across cities; no lifecycle actions | Not run |
| Assigned CITY_ADMIN | Create/edit in assigned cities; lifecycle actions according to existing state | Not run |
| Unassigned CITY_ADMIN | Denied by city scope | Not run |
| EDITOR | Denied by management-role check | Not run |
| Anonymous | Denied by admin-context check | Not run |

Mocked server tests exercise role/city rejection and lifecycle calls; they are
not a substitute for live-role parity testing.

## Regression Summary

- Era, Neighborhood, Place, infrastructure, shared civic mutation/client,
  identity, shell, navigation and authentication regression tests: **92 passed**.
- `npm run build`: passed with existing warnings.
- `npx tsc --noEmit --incremental false`: passed.
- `git diff --check`: passed.

## Remaining Gates

Run the browser and live-role matrices before claiming acceptance. Resolve or
explicitly accept the Back/Forward limitation against the authoritative contract
before treating protection as fully validated or using it to justify further
expansion. Exception 001 does not substitute for browser validation.
