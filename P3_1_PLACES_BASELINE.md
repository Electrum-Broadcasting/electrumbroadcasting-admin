# P3.1 Places Pilot Baseline

Recorded before pilot implementation, 2026-11-28, workspace revision `39b1a32`.
This is a source inventory; production data, deployed artifacts and browser
behavior have not been verified by this document.

## Routes And Shell Ownership

| URL | Existing implementation | Existing shell/guard |
| --- | --- | --- |
| `/{citySlug}/places` | Client list reads city and Places; calls Place access API to decide whether to show Create/Edit. | Root layout only; no `AdminShell` or page-level admin redirect. |
| `/{citySlug}/places/create` | Client metadata form; submits `POST /api/admin/civic-places`. | Root layout only; no page-level admin redirect. |
| `/{citySlug}/places/{placeSlug}/edit` | Client Place/neighborhood reads, action lookup, metadata save and lifecycle controls. | Root layout only; no page-level admin redirect. |
| `/{citySlug}/places/{placeSlug}` | Client Place detail view. | Root layout only; no admin shell. Must remain unchanged. |

City-slug routes are outside the `/admin/:path*` middleware matcher. Browser
Supabase reads remain subject to current session/RLS behavior; lack of a page
redirect does not prove access to all data. The ingestion history and review
views link to the existing Place edit URL. Place edit links to the existing
panorama manager. List View/Edit, Create and Cancel return URLs must remain.

## Authorization And Lifecycle

The existing Place service requires an active CEO, PLATFORM_ADMIN or
CITY_ADMIN and verifies city assignment for CITY_ADMIN. Anonymous or inactive
identity is rejected by the mutation service; EDITOR is forbidden. The list
only enables Create/Edit when its city access request succeeds. Edit action
availability comes from the existing Place API; it must not be inferred from
shell visibility.

Create produces pending/unpublished Places. Current action flags permit
assigned CITY_ADMIN to approve pending/unpublished; CEO and assigned
CITY_ADMIN can hide eligible approved/published or pending/published records
and restore hidden/unpublished records to pending/unpublished. PLATFORM_ADMIN
can create/edit but is not granted these transitions. RPC checks and current
state remain authoritative. No G2 authority is assumed.

Form fields include name, slug, type, description, coordinates, built and
demolished years, and neighborhood. The create and edit pages navigate back to
the list after confirmed success; edit transitions prompt and return to the
list on success. No general dirty-edit framework is part of this pilot.

## Parity Gate

Preserve URLs, public detail, direct page and API outcomes for anonymous,
EDITOR, inactive, assigned/unassigned CITY_ADMIN, CEO and PLATFORM_ADMIN.
Adding a shell must not introduce a redirect or change Supabase auth refresh
behavior on city-slug routes. If this cannot be demonstrated with the existing
shell and deferred AUTH-001, the pilot must be blocked rather than changing
authentication, authorization or public access.