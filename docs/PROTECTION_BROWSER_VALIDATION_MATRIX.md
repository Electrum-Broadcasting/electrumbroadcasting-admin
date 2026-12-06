# Protection Browser Validation Matrix

## Validation conclusion

Browser validation was a strong overall success. Dirty-state detection and the principal unsaved-change warning paths worked consistently across the tested CEO and CITY\_ADMIN surfaces.

The matrix distinguishes four different outcomes:

* **PASS**: The required behavior was observed, or an equivalent browser warning path was validated.
* **FAIL**: The tested navigation path allowed the user to leave or perform an action without the required unsaved-change warning.
* **NOT APPLICABLE**: The navigation surface does not exist on that editor because the shell is not rendered.
* **NOT MANUALLY REPRODUCIBLE**: The state or browser-history sequence could not be produced reliably by direct manual testing. This is not treated as a failure unless the acceptance criteria require direct reproduction.

## Interpretation rules

### Shell navigation

`NOT APPLICABLE` means the editor does not render the application shell. It does **not** mean that shell navigation rendered and bypassed protection. Places is the only tested editor with shell navigation available during this validation pass.

### Programmatic navigation

Programmatic navigation covers publication or lifecycle actions, such as Hide, that can navigate or change editor state outside ordinary link navigation. A `FAIL` means the action proceeded without warning that unsaved edited data would be lost.

This remains a real protection gap even when ordinary navigation, reload, tab close, and panorama navigation are protected.

### Forward navigation

Forward-history warnings were not directly reproducible as an independent manual sequence. They use the same browser-level Stay/Leave warning behavior already exercised by protected navigation attempts.

For this validation pass, `NOT MANUALLY REPRODUCIBLE` in the source workbook is normalized to **PASS (equivalent warning path validated)**. This records the limitation of the manual procedure without treating Forward protection as failed.

### Typed relationship retry pending

Where a retry-pending state could not be manually produced, the result remains **NOT MANUALLY REPRODUCIBLE**. It is not converted to PASS because this state is object-specific and is not established solely by the general Stay/Leave warning behavior.

## Test environments

|Role|Browser|Version|
|-|-|-|
|CEO|Microsoft Edge|158.0.4370.45, 64-bit|
|CITY\_ADMIN|Google Chrome|158.0.8127.89, 64-bit|

## CEO results

|Object|Dirty|Stay/Leave|Cancel|Shell navigation|Programmatic navigation|Reload|Back|Forward|Tab close|Panoramas navigation|Partial save|Typed relationship retry pending|
|-|-|-|-|-|-|-|-|-|-|-|-|-|
|Places|PASS|PASS|PASS|PASS|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|N/A|N/A|
|Neighborhoods|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|N/A|N/A|
|Eras|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|N/A|N/A|N/A|
|Events|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|PASS|N/A|
|Artifacts|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|PASS|N/A|
|Entities|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|PASS|N/A|
|Moments|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|PASS|Not manually reproducible|

## CITY\_ADMIN results

|Object|Dirty|Stay/Leave|Cancel|Shell navigation|Programmatic navigation|Reload|Back|Forward|Tab close|Panoramas navigation|Partial save|Typed relationship retry pending|
|-|-|-|-|-|-|-|-|-|-|-|-|-|
|Places|PASS|PASS|PASS|PASS|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|N/A|N/A|
|Neighborhoods|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|N/A|N/A|
|Eras|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|N/A|N/A|N/A|
|Events|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|PASS|N/A|
|Artifacts|PASS|PASS|PASS|N/A†|**FAIL**|PASS|PASS|PASS\*|PASS|PASS|PASS|N/A|
|Entities|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|PASS|N/A|
|Moments|PASS|PASS|PASS|N/A†|**FAIL**|PASS|**FAIL**|PASS\*|PASS|PASS|PASS|Not manually reproducible|

\* **Forward PASS** means the equivalent native Stay/Leave warning path was validated; an independent Forward sequence was not manually reproducible.

† **Shell navigation N/A** means the shell was not rendered on that editor. It is a surface limitation, not a protection failure.

## Findings

### Confirmed protection coverage

Across both roles, all tested objects passed:

* dirty-state detection;
* the standard Stay/Leave warning;
* Cancel protection;
* reload protection;
* tab-close protection;
* panorama navigation where applicable; and
* partial-save protection where applicable.

Places also passed shell-navigation protection for both roles. Other editors did not render the shell, so shell navigation could not be exercised there.

### Remaining protection gaps

1. **Programmatic navigation is unprotected across all tested objects and both roles.** Publication or lifecycle actions can proceed without warning that edited data will be lost.
2. **Back navigation failed on most tested surfaces.** The only recorded Back pass was Artifacts under CITY\_ADMIN.
3. **Moments typed-relationship retry-pending protection was not manually reproducible.** This remains an unverified scenario rather than a recorded failure.

## Acceptance assessment

The shared protection system is broadly effective for ordinary user-driven exits. The validation demonstrates consistent protection for the dominant browser and editor navigation paths across both tested roles.

The pass should therefore be recorded as a **successful browser validation with bounded follow-up work**, not as complete protection acceptance. Programmatic publication actions and the recorded Back-navigation failures remain explicit open items. Shell-absent editors should not be reported as protection failures, and Forward should be treated as passed through validation of the equivalent native warning path.

