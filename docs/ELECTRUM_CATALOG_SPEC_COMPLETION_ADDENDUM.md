ELECTRUM_CATALOG_SPEC_COMPLETION_ADDENDUM.md

GOV-TH-001
Theme Authority Model
Decision
CITY_ADMIN


may:

create Theme drafts
edit Theme drafts
upload city Theme assets
modify city Theme tokens

for assigned cities only.

CEO
PLATFORM_ADMIN


may:

review drafts
approve drafts
publish Themes
revert Themes
apply global Theme changes
Explicitly Prohibited
CITY_ADMIN


may not:

publish Themes
approve Themes
bypass draft workflow
modify global Theme assets
Rationale

Theme workflow follows the same approval model as other city-controlled content:

CITY_ADMIN
↓
Draft

CEO / PLATFORM_ADMIN
↓
Publish

GOV-TH-002
Theme Publication Authority
Decision

Published Themes are authoritative.

Exactly one published Theme should be active per scope.

City Scope
city_design_system.published_theme


is authoritative.

Global Scope
global_brand_settings.theme_json
WHERE status = 'published'


is authoritative.

Draft Scope

Draft values are not authoritative for public rendering.

Rationale

Ensures DTO‑008 always resolves:

Published City
↓
Published Global
↓
Canonical Default

GOV-TH-003
Theme Asset Governance
Decision

Theme assets are governed independently from content assets.

Global Assets

Owned by:

CEO
PLATFORM_ADMIN


Examples:

Global logo
Global crest
Global favicon
City Assets

Owned by:

CITY_ADMIN draft

CEO/PLATFORM_ADMIN approval


Examples:

City logo
City crest
Explicitly Outside Theme
Story hero imagery

Place imagery

Artifact imagery

Panoramas


These belong to their respective content systems.

Rationale

Theme identity and content assets serve different purposes and should not share governance paths.

GOV-TH-004
Theme Contract Enforcement
Decision

The canonical Theme contract is enforced at write time.

New Writes

Must:

conform to the canonical DTO
pass canonical validation
reject unknown keys
Existing Records

May contain:

deprecated keys
legacy structures

Those values are:

Preserved
+
Quarantined


until an authorized cleanup effort occurs.

Explicitly Prohibited

The system must not:

Silently rewrite

Silently drop

Silently normalize


unexpected values.

Rationale

Ensures contract integrity while preserving evidence during transition.

