# P3.2B.2 Places Protection Validation

Status: Places adapter and in-app/unload wiring are implemented. Automated
checks pass. Required real-browser and live-role validation was not available
in this workspace, so this report does not claim complete acceptance.

## Scope and Behavior

- Protection is mounted only around the existing city-slug Places list/create
  shell group and edit shell group. Public Place detail has no provider or
  adapter.
- Create and edit forms register a stable city/route-keyed source with a
  metadata domain. It tracks Name, Slug, Type, Description, Coordinates, Built
  Year, Demolished Year and Neighborhood. Neighborhood is part of the existing
  metadata mutation payload, not a separately persisted relationship domain.
- The baseline is the initial form state, normalized for values the existing
  endpoint normalizes. Returning to baseline clears dirty state. Confirmed
  mutations advance the metadata baseline only after the response contains the
  expected operation, city, Place ID and audit ID.
- Definitive non-5xx rejections retain edits as failed/dirty. Network errors,
  5xx responses and malformed success confirmations are unconfirmed; no
  automatic or same-session duplicate create is attempted.
- Lifecycle operations use an independent domain. Success does not mark
  metadata saved. If dirty metadata would be lost by the existing redirect, a
  combined confirmation is required before the lifecycle request; metadata is
  marked abandoned only after confirmed lifecycle success.
- Same-tab app-managed links, shell navigation, Cancel, save redirects and
  panorama links use the shared decision/prompt policy. Stay leaves form state
  untouched; confirmed Leave abandons only the editor instance.
- A native `beforeunload` listener exists only while the coordinator reports
  unsafe work. Browser wording and availability remain browser-controlled.
- No URL, API endpoint, server mutation, identity, authorization, permission,
  middleware, RLS or public-detail behavior was changed.

## Browser Validation

No browser executable or browser-automation tool was available in this
workspace. The following required manual checks therefore remain unverified:

| Scenario | Implementation status | Browser result |
| --- | --- | --- |
| Dirty create/edit fields and revert to baseline | Adapter and unit-tested | Not run |
| Shell navigation and same-tab page/deep links | Guarded through the Places `CivicShell` boundary | Not run |
| Cancel and programmatic save redirect | Guarded in the Places editor | Not run |
| Panorama link | Guarded as an app-managed same-tab link | Not run |
| Stay / Leave prompt behavior | Shared policy and adapter state tested; native dialog not exercised | Not run |
| Reload / close tab | Conditional native `beforeunload` listener implemented | Not run |
| Back / forward | No custom interception implemented; App Router history behavior remains unresolved | Not run |

Back/forward protection must not be described as supported until it is proven
in the supported browser/Next.js matrix. Do not use a history-push loop as a
workaround. This remains an acceptance gate before claiming full protection
coverage and before P4 context switching.

## Authorization Comparison

No authorization code or API route changed. Existing server checks remain the
authority: Place management requires an allowed admin role and city access;
edit/create/action availability is still supplied by the existing Place API.
Approve remains City Admin-only; Hide and Restore remain CEO/City Admin-only.
The adapter only observes local form and operation state and cannot grant
access.

| Role/session | Existing server behavior retained | Live validation |
| --- | --- | --- |
| CEO | Can create/edit across cities; cannot approve; can hide/restore when current Place status permits. | Not run |
| PLATFORM_ADMIN | Can create/edit across cities; cannot approve/hide/restore. | Not run |
| Assigned CITY_ADMIN | Can create/edit within assigned cities; can approve pending unpublished Places and hide/restore only in the existing states. | Not run |
| Unassigned CITY_ADMIN | Rejected by the existing city-access check. | Not run |
| EDITOR | Rejected by the existing Places admin-role check, even if assigned to the city. | Not run |
| Anonymous | Rejected by the existing admin-context requirement. | Not run |

The requested live matrix was not exercised because no authenticated role
sessions were available. Thus authorization parity is supported by the
unchanged server checks and existing identity/navigation regressions, not by
a new live-role run.

## Automated Validation

Focused tests cover Place field baselines/reverts, save success/failure/unknown
outcomes, create slug normalization, lifecycle separation, confirmation
validation and public-detail isolation. Existing shell, navigation, identity
and civic regression tests were also run.

Final command results:

- `node --test tests/places-protection.test.cjs tests/protection-infrastructure.test.cjs tests/civic-shell-identity.test.cjs tests/civic-object-client.test.cjs tests/p2-navigation.test.cjs tests/city-boundary.test.cjs` — 52 passed, 0 failed.
- `npx tsc --noEmit --incremental false` — passed after the production build completed.
- `npm run build` — passed; existing lint warnings remain outside the Places protection files.
- `git diff --check` — passed.

## Remaining Acceptance Gates

1. Exercise every listed browser scenario in supported browsers, including
   Back/Forward. Resolve or explicitly accept the App Router history limitation
   before representing that path as protected.
2. Run the requested live-role matrix and verify existing authorized and
   unauthorized outcomes are unchanged.
3. Review the browser and role results before broad rollout or P4.
