# P3.2B.5 Events Protection Validation

Status: adapter implemented; automated checks pass. Browser and live-role
acceptance remain unverified. Back/Forward protection is not implemented.

## Domains and Persistence

- **Metadata:** name, slug, event type, description, start/end dates, tags and
  360 thumbnail URL. The native date controls also report `badInput` when the
  browser exposes it. Exception 002 accepts that rejected raw date text may
  not be observable.
- **Eras:** selected Era IDs and the date-derived automatic IDs are compared
  separately. Create retains its existing manual-only link behavior; edit
  retains its existing union of selected and date-derived IDs on save.
  Persisted `event_eras` rows do not record whether an ID was originally
  manual or automatic; loaded selections therefore include both and their
  historical provenance cannot be reconstructed.
- **Graph relationships:** existing outgoing Event relationship targets.
- **Upload and lifecycle:** thumbnail upload and lifecycle operations have
  separate operation states. A successful upload updates the metadata URL;
  it does not itself persist that URL in the Event record.

Each loaded draft domain has its own baseline. A confirmed save advances only
its domain. Metadata saved while Era or graph changes remain unresolved is
partially saved; an unconfirmed domain takes aggregate status precedence while
the partial-saved flag remains set. Lifecycle success does not clean drafts.

Edit still performs Era replacement followed by graph replacement using the
existing helpers. Create still creates metadata first and then saves the
existing selected link sets. The adapter records each confirmation separately.
Replacement errors are conservatively unconfirmed because delete/insert may
have partially committed. **Retry is blocked until verification and reload**,
as explicitly directed; no replacement is retried automatically. If a create
may have succeeded, locate the record and open its edit page rather than
creating it again. This differs from the previous Event retry availability and
does not change Moment's separately idempotent retry protocol.

Providers wrap Event create/edit only. No shell is added; the list, public
detail, route paths and server authorization are unchanged. The Event adapter
reuses the existing Era guard and provider behavior.

## Browser Validation

No browser executable was found; real-browser validation was not run.

| Scenario | Evidence | Browser result |
| --- | --- | --- |
| Metadata, Era and graph edits; partial save | Adapter and real shared-hook integration tests | Not run |
| Cancel, Stay/Leave, save redirect | Existing coordinator/guard tests; Event redirect uses guard | Not run |
| Same-tab page and panorama links | Existing in-boundary anchor guard | Not run |
| Reload / tab close | Conditional native `beforeunload` | Not run; browser-controlled, best-effort |
| Back / forward | No custom App Router history interception | Not run; not reliably protected |
| Shell navigation | Event pages have no shell integration | Not applicable |
| Native date validity | Simulated `badInput`; Exception 002 | Not run |

Modified/new-tab links leave the current editor mounted. The browser controls
native unload warnings. Exception 002 does not guarantee that all rejected
date text will be detected and does not replace browser testing.

## Authorization Comparison

No authorization, authentication, server mutation, lifecycle, RLS or
middleware code was changed. The mutation service's existing rules are:

| Role | Event mutation access | Live check |
| --- | --- | --- |
| CEO | Create/edit across cities; hide/restore when eligible; no approval | Not run |
| PLATFORM_ADMIN | Create/edit across cities; no lifecycle actions | Not run |
| Assigned CITY_ADMIN | Create/edit in assigned cities; lifecycle actions subject to existing state | Not run |
| Unassigned CITY_ADMIN | Denied by city scope | Not run |
| EDITOR | Denied by management-role check | Not run |
| Anonymous | Denied by admin-context check | Not run |

Mocked service tests exercise role/city checks and lifecycle calls; they are
not a substitute for live-role parity testing. Protection now blocks writes
while an outcome is unconfirmed; it does not change server permissions.

## Regression Summary

- Event, Era, Neighborhood, Place, infrastructure, shared civic mutation/client,
  identity, shell, navigation and authentication regression tests: **98 passed**.
- `npm run build`: passed with existing warnings.
- `npx tsc --noEmit --incremental false`: passed.
- `git diff --check`: passed.

The automated tests prove representative independent baseline, partial-save,
unconfirmed and retry-blocking paths. Browser behavior, live roles and all
production failure modes remain unverified; this is not full rollout validation.
