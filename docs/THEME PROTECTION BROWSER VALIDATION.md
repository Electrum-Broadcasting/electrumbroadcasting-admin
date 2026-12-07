# THEME PROTECTION BROWSER VALIDATION

## Evidence Source

The detailed observations were recorded in:

THEME PROTECTION BROWSER VALIDATION MATRIX.xlsx

This document summarizes the acceptance evidence in repository-readable form.

## Surfaces Tested

- City Theme editor
- Global Theme editor

## Roles Tested

- CEO
- PLATFORM_ADMIN

CITY_ADMIN Theme validation is not applicable because no CITY_ADMIN Theme
editing surface currently exists.

## Protection Results

Validated:

- Dirty-state navigation warnings
- Stay preserves local work
- Leave permits navigation
- Shell navigation protection
- Global settings-section switching protection
- Logout protection
- Reload warning
- Tab-close warning
- No automatic save
- No automatic publish

## Not Manually Testable

- Raw JSON behavior, because no raw JSON editor was exposed on the tested surfaces
- Ambiguous outcome
- Re-entry after an unconfirmed outcome

Automated tests remain the evidence for supported non-browser cases.

## Known Limitations

- Browser Back/Forward behavior remains unsupported or inconsistent
- THEME BLOCKER 001 remains open for settlement after abandonment and re-entry

## Underlying Workflow Findings

The matrix exposed failures in Theme load, save, publish, restore, or association
workflows.

Those findings are not classified as protection failures where protection:

- preserved dirty state;
- issued navigation warnings;
- avoided automatic retry;
- avoided false settlement.

They remain tracked under the Theme persistence and contract-repair workstreams.

## Role-Parity Decision

Protection did not change governance, publication authority, authorization, or
authentication.

CITY_ADMIN browser validation is N/A until a CITY_ADMIN Theme surface exists.

## Acceptance

Theme Protection is accepted for the implemented City and Global Theme surfaces,
with documented browser-history and ambiguous-settlement limitations.
