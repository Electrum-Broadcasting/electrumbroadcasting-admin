# P3.1B Identity Contract Decision

Status: architecture decision only, 2026-12-03. Based on the accepted
[P3.1A assessment](P3_1A_IDENTITY_DELIVERY_ASSESSMENT.md), the
[P3.1 baseline](P3_1_PLACES_BASELINE.md), the
[P3 plan](P3_CIVIC_SHELL_IMPLEMENTATION_PLAN.md), the
[unified-shell plan](UNIFIED_ADMIN_SHELL_IMPLEMENTATION_PLAN.md) and the
[city-context brief](docs/CITY_CONTEXT_DECISION_BRIEF.md). Nothing here is
implemented or authorized. The contract takes effect only when separately
reviewed and authorized. Evidence limits from P3.1A (synthetic harness only; no
production, real-Supabase refresh rotation, RLS or browser checks) still apply.

## Decision Summary

- Future civic shell integrations obtain identity **asynchronously from a
  read-only Route Handler, never during server render** (Option D, approved
  with conditions below).
- Civic pages keep their current model: browser session + RLS for reads and
  direct saves, guarded Route Handlers for mutations/lifecycle/relationships.
- Route Handlers remain the only authoritative identity and authorization
  source. The shell is presentation and never authorizes anything.
- AUTH-001 is **not** a prerequisite for the Places pilot, P3, P4 or P5.

## 1. Requirements

The contract must preserve, for `/{citySlug}/{places|events|moments|neighborhoods|artifacts|entities|eras|stories}`
pages and the public Place detail:

| Requirement | Required result | Preservable? |
| --- | --- | --- |
| URLs | No URL added, removed or renamed for any page | Yes. One *new* API URL is needed for the identity source; it is an addition, not a change, and needs its own authorization |
| Authorization outcomes | Route Handler/RPC/RLS results unchanged for every role | Yes |
| Route behavior | No new redirects, no new layouts that await identity | Yes |
| Anonymous | Page HTTP 200 as today; no shell chrome | Page yes. One additional identity request (expected 401) is observable |
| Expired session | Page HTTP 200 as today | Page yes. The identity request may refresh and now persist the cookie (today the refresh is lost); this is a session-state change |
| Revoked session | Page HTTP 200 as today | Page yes. The identity request may clear the session cookie, so later browser reads become anonymous. Place list/edit already do this through the access endpoint; create and other surfaces would newly do it |
| Lifecycle | Same actions, flags and confirmations | Yes |
| Mutation | Same endpoints, payloads and results | Yes |
| Public Place detail | Unchanged, no shell, no identity request | Yes |
| First-paint shell | Not achievable; chrome appears after hydration and identity response | **Not preservable**; accepted |
| Shell for every session | Chrome only for a verified active admin; anonymous/expired-unrefreshable/revoked/inactive see none | **Not preservable** relative to a universal-shell goal; accepted |

## 2. Shell Responsibilities

| Item | Decision |
| --- | --- |
| Administrative identity | Receives `email` and `role` (the existing `AdminShell` props) |
| Role labels | Derived by the shell from `role` (existing `ROLE_DISPLAY`) |
| Role-dependent navigation | Allowed as presentation only; no link implies permission |
| Permissions display | Not in P3. If shown later, labeled informational; the server decides |
| Current city (future, P4) | Taken from the URL city plus a later-added authorized-city list; never an authorization input |
| Page title | Supplied by the page via the existing shell-title mechanism, not by identity |

Required to be available to the shell: `email`, `role`, active status
(implicit in success). Later (P4, separately approved): authorized city
list and primary city slug.

Must never be required during render: any Supabase auth call, `getAdminContext`,
cookie writes, the identity response, or admin status. Page content must render
fully without them.

May load asynchronously: all of the above, including later city data. While
loading, after any failure, or for non-admins, the shell shows no admin chrome
and the page content remains visible and usable. The shell never redirects,
throws, or blocks page content, and never writes cookies from render.

## 3. Civic Page Responsibilities

All eight surfaces (Places, Events, Moments, Neighborhoods, Artifacts,
Entities, Eras, city-slug Stories):

- Continue as client pages using the browser session + RLS for reads and, where
  they already do so, direct saves (Events, Neighborhoods, Eras, Artifacts,
  Moments basics, city-slug Stories).
- Continue using the guarded Route Handlers they use today (Places,
  Entities, relationship and lifecycle calls).
- Must not call server admin context, must not derive authorization or
  action availability from the shell, and must not hide or show actions based
  on shell state. Action availability stays with each surface's existing
  source (e.g. the Place access endpoint and action flags).
- Place surfaces: public detail stays outside the shell and never requests
  identity. List, create and edit may host the shell.
- Stories: city-slug Stories follow this contract only after the separate P3.4
  evaluation; their direct browser writes are RLS-only and out of scope here.
  Protected `/admin/stories` editors keep server-delivered shell identity.

## 4. Route Handler Responsibilities

- **Mutation, lifecycle, relationship and access-check APIs:** unchanged.
  `getAdminContextOrNull()`, role checks, `canAccessCity`, service RPC actor
  checks and RLS remain authoritative, including 401/403/404/500 outcomes.
  Access-check APIs continue to return action flags, not identity.
- **New identity source (to be separately authorized):** one read-only GET
  Route Handler, distinct from the Place access endpoint, resolving identity
  with the existing resolver in the writable Route Handler cookie context.
  - Success: `{ email, role }` only. No ids, `auth_uid`, `city_ids` or
    service data in P3.
  - Anonymous/unauthenticated: 401. No admin row, inactive or unsupported:
    403 (statuses consistent with existing admin APIs). Unexpected errors: 500
    with a generic message. `Cache-Control: no-store`.
  - No mutation, no authorization side effects, not callable by any
    server render, and its result must not be used as an authorization
    decision by any handler or page.
- **Never moves into shell presentation:** authorization, role gating of
  mutations, city-assignment checks, lifecycle eligibility, session
  validation, cookie writes.

## 5. Option Assessment

| Option | Behavior | Compatibility | Complexity | Migration impact | P4 impact | Risk | Decision |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **A.** Shell consumes browser-derived identity | Browser has no role/status/assignment (admin lookup is service-role) and browser identity is unvalidated | Pages unchanged | Low but incomplete | Needs another source for role | Cannot supply city authorization | Trusting client state for presentation; role source undefined | **Rejected** as authority. A local session-presence check may be used only as an optional hint to skip the request |
| **B.** Civic routes adopt admin context | Server `getAdminContext()` on city routes | Breaks anonymous (redirect), expired/revoked (500) and public behavior | Medium | High; fails parity | Pulls city content behind auth | High | **Rejected** |
| **C.** Hybrid | Server identity under `/admin`; different mechanism for city-slug | Preserves both contracts | Medium | Medium | Fine | Two mechanisms | **Accepted as the program outcome**: `/admin` layouts unchanged, city-slug uses D |
| **D.** Read-only Route Handler supplying shell identity | Async client-loaded identity; render never touches auth | Page responses unchanged by construction; one new URL | Medium | Medium; cookie-state side effects and post-hydration shell | Natural carrier for authorized cities | Medium; new surface, possible browser/handler refresh race (untested) | **Approved with conditions** (Section 7) |
| **E.** Try/catch identity failures | Swallow render-time errors, drop shell | Statuses preserved in synthetic test | Low | Shell visibility depends on session state; refresh still lost; double refresh | Weak | Masks AUTH-001 | **Rejected** |
| **F.** Require AUTH-001 before P3 | Fix refresh boundary first | Changes auth behavior (revoked/expired outcomes) | High | High | Enables server identity | High; out of scope | **Rejected as a prerequisite**; remains a separate program |

## 6. AUTH-001 Relationship

| Level | Required? | Rationale |
| --- | --- | --- |
| Places Pilot | **No** | Under the contract no render awaits auth, so AUTH-001's cookie-write failure on rendering is neither triggered nor altered |
| P3 | **No** | Every slice uses the same non-render identity source; the existing city-slug exposure is unchanged |
| P4 | **No** | City context is navigation/data context and not authorization; it is carried by the same endpoint (extended payload) and by `/admin` layouts that are already middleware-covered. Becomes required only if P4 is changed to need server-rendered identity on routes outside middleware |
| P5 (A and B) | **No** | Both live under `/admin` (middleware-covered). The existing revoked-`/admin` HTTP 500 defect is independent of this decision and is not fixed or worsened by it |

AUTH-001 stays deferred and tracked separately. Any future proposal to
server-render identity on city-slug routes (Options B/C server variant/E)
reopens it as a prerequisite.

## 7. Recommended Contract

| Aspect | Contract |
| --- | --- |
| Identity source (authoritative) | Supabase session validated by `getUser()` + service-role `admin_users` row, resolved only in Route Handlers, server actions and `/admin` server layouts. Not in city-slug render |
| Shell identity source | The new read-only identity Route Handler; client-loaded; `{email, role}` |
| Page identity source | Browser session + RLS and existing guarded Route Handlers; no server render identity |
| Mutation identity source | Existing guarded Route Handlers and RPC actor checks, unchanged |
| Error behavior | Identity endpoint failure (401/403/5xx/network/timeout) → no shell chrome, no redirect, no thrown error, no user-visible failure; page unaffected |
| Expired session | Page 200. The endpoint may refresh and persist cookies; if it cannot, shell stays absent |
| Revoked session | Page 200. Endpoint returns 401 and may clear the session cookie; shell absent |
| Role behavior | `role` displayed and used for presentation-only navigation; EDITOR and unknown roles receive no admin navigation beyond what exists today |
| Authorization behavior | Unchanged and server-side; shell visibility ≠ permission; no page or handler consumes shell state |

Conditions attached to Option D approval (all to be satisfied before pilot
release):

1. The endpoint, its payload and statuses are separately authorized.
2. The shell loader is non-blocking, not invoked during SSR, and not mounted
   on the public Place detail.
3. Only one refresh actor per page where practical; the browser/handler
   refresh race is tested against the synthetic harness before release.
4. The session matrix (anonymous, valid, expired, invalid, revoked) is rerun
   on the Place list, create, edit and public detail: page responses must stay
   200 and content identical; endpoint outcomes are asserted separately
   (200/401/403 as specified), including slow and failing endpoint cases.
5. Role/assignment matrix, public-detail check and browser workflow checks
   from the baseline are rerun.
6. Rollback removes the shell mount and endpoint together; no data change.

## 8. Future Phase Impact

| Phase | Effect |
| --- | --- |
| P3.1 Places Pilot | Remains blocked until this decision is reviewed and the endpoint, loader and test extensions are authorized. Then unblocked on Option D; must follow Section 7 |
| P3.2 Shared Protection Pattern | Shared identity loader and no-block shell mount become part of the extracted pattern; blocked on P3.1 |
| P3.3 Civic Expansion | Each slice adopts the same loader; no per-slice identity logic; blocked on P3.2 |
| P3.4 Story Evaluation | Must additionally decide the RLS-only direct writes and keep `/admin/stories` on server identity; blocked on P3.3 |
| P4 City Context | Not blocked by AUTH-001. New prerequisite: the identity payload extension (authorized cities, primary city) must be separately approved; city context stays non-authorizing |
| P5A Theme | Under `/admin`; not affected by this contract; remains blocked behind P4 per existing plan |
| P5B Ingestion | Under `/admin`; not affected; remains blocked behind P4 |

New prerequisites: authorization of the identity endpoint and shell loader
contract; extension of the auth session-matrix tests to assert page parity
independently of endpoint outcomes. Blocked: P3.1 and everything after it
until authorization. No phase is unblocked by this document alone.

## Required Final Answers

1. **Identity source for future civic shell integrations:** a client-loaded,
   read-only Route Handler, never server render.
2. **Information the shell receives:** `email` and `role` (authorized cities
   and primary city later, for P4, if separately approved).
3. **Shell presentation without changing authorization:** yes, as long as
   identity is delivered asynchronously and nothing consumes it for
   authorization; page responses stay unchanged. First-paint shell and
   shell-for-all-sessions are not preserved, and session-state side effects of
   the identity request are documented in Section 1.
4. **Option D:** approved with the conditions in Section 7.
5. **AUTH-001 prerequisite to P3:** no.
6. **AUTH-001 prerequisite to P4:** no (only if P4 is redefined to need
   server-rendered identity outside middleware).
7. **Contract for P3.1 Places Pilot:** Section 7: unchanged pages, RLS and
   Route Handlers; async `{email, role}` shell identity from the new endpoint;
   shell absent on any failure; public detail untouched; matrices rerun.
8. **Affected phases:** P3.1, P3.2, P3.3, P3.4 and P4 directly; P5A and P5B only
   through their dependency on P4.

No implementation was performed.

This document defines the approved identity contract for future civic shell integration.

P3.1 Places Pilot remains blocked pending review and authorization of this decision.
