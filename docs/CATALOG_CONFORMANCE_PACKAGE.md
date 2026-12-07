# Catalog Conformance Package

## Status

**Specification generation is partial and readiness remains BLOCKED.** The artifacts below encode only accepted text and explicit values. Any unknown classification, mapping, default, or vector is labeled `UNRESOLVED` or `BLOCKED: MISSING OWNER DECISION`. These artifacts are not implementation instructions where marked partial or blocked.

## Generated Artifacts

| # | Artifact | Generation status | Traceability / note |
| ---: | --- | --- | --- |
| 1 | [theme-token-classification.csv](theme-token-classification.csv) | Partial | Explicit class statements recorded; source conflicts and unclassified fields remain marked unresolved. |
| 2 | [theme-contract.schema.json](theme-contract.schema.json) | Partial; not a usable canonical validator | Explicit root color path inventory only. Nested schemas, requiredness, and exact grammar are blocked. |
| 3 | [theme-defaults.json](theme-defaults.json) | Partial | Verbatim catalog color/radius/family values only; not a complete Theme object. |
| 4 | [theme-font-registry.json](theme-font-registry.json) | Partial | Active and alternative family names recorded; stable IDs/provider and alternative approval remain unresolved. |
| 5 | [theme-font-weights.json](theme-font-weights.json) | Partial | Owner-stated active weights encoded. Alternative budgets are marked unresolved for loaded/allowed status. |
| 6 | [theme-typography-schema.json](theme-typography-schema.json) | Blocked: missing owner decision | Paths and style IDs are inventoried without mappings or invented members. |
| 7 | [theme-radius-matrix.csv](theme-radius-matrix.csv) | Partial | Explicit `sm/md/lg` formulas and stored special radii recorded; `xl`-`4xl` remain unresolved. |
| 8 | [theme-motion-matrix.csv](theme-motion-matrix.csv) | Partial | TCC-007 is transcribed; its conflict with the catalog/Schema key set is explicitly unresolved. |
| 9 | [theme-asset-policy.json](theme-asset-policy.json) | Partial | TCC-008 trust boundary and classes recorded; exact hosts/buckets and signed URL policy are unresolved. |
| 10 | [theme-contrast-vectors.json](theme-contrast-vectors.json) | Partial | TCC-005 pairings and thresholds recorded; numerical vectors and fallback threshold conflict remain unresolved. |
| 11 | [oklch-gamut-vectors.json](oklch-gamut-vectors.json) | Partial | TCC-006 rules and named malformed examples recorded; numeric expected outputs and L-clamp conflict remain unresolved. |
| 12 | [theme-accessibility-mapping.md](theme-accessibility-mapping.md) | Partial | TCC-005 mappings only; public fallback threshold ambiguity documented. |
| 13 | [theme-public-conformance-fixtures.json](theme-public-conformance-fixtures.json) | Blocked: missing owner decision/source evidence | No complete canonical payload/default or corrected public source revision is available for a non-invented shared fixture. |
| 14 | [unknown-key-fixtures.json](unknown-key-fixtures.json) | Generated from TCC-009 | Exact example `randomField: value` and named deprecated paths/outcomes recorded; unspecified values stay unspecified. |

## Unresolved Items

- Per-token Stored/Derived/Runtime/Editability/Hidden classification where Catalog, Schema, and TCC-001/TCC-007 conflict or are silent.
- Exact canonical DTO requiredness, nested typography/motion/asset/dark members, and complete default object.
- Whether color parser inputs outside the stated canonical notation are rejected or normalized in each boundary; no conversion rule is inferred.
- Contrast fallback threshold for 3.0:1 pairings and priority where one color participates in multiple pairings.
- Gamut algorithm precision/rounding and precedence between preserving L and clamping out-of-range L.
- Stable font IDs, alternative family approval, provider/loading map, and loaded-versus-allowed distinction for alternatives.
- Full typography style ID to persisted-path crosswalk and style-block member schemas.
- Whether `xl` through `4xl` radius outputs remain, and their formulas if retained.
- Motion TCC-007 DTO mapping versus catalog/Schema motion keys and fixed/hidden classifications.
- Concrete asset hosts/buckets, signed URL policy, city ownership predicate, metadata verification, and favicon variants.
- Corrected Public revision/provider and shared expected outputs for normalized DTO, defaults, and rendering.

Every item above is left unresolved in the relevant artifact. No catalog/runtime conflict is settled by this package.

## Blocked Items

**BLOCKED: MISSING OWNER DECISION** applies to unresolved semantics, including token class conflicts, motion DTO mapping, radius `xl`-`4xl` membership, asset allowlist details, the gamut L-boundary rule, alternative-font approval, and contrast fallback threshold.

**BLOCKED: MISSING SPECIFICATION EVIDENCE** applies to the complete DTO schema/default object, typography style schemas, font/provider manifest, exact numerical contrast/gamut vectors, and corrected Public source/revision required to run shared fixtures.

Providing documentation in a different format alone will not clear substantive mapping conflicts. Tables/JSON/fixtures are suitable containers only after their contents are determined by an accepted decision.

## Source References

- [Catalog Conformance Decision](CATALOG_CONFORMANCE_DECISION.md)
- [Owner Decision Document](OWNER%20DECISION%20DOCUMENT.md)
- [Theme Token Catalog](THEME_TOKEN_CATALOG.md)
- [Theme Schema](THEME_SCHEMA.md)
- [Theme Contract Alignment](../THEME_CONTRACT_ALIGNMENT.md)
- [Theme Contract Reconciliation](../THEME_CONTRACT_RECONCILIATION.md)
- [Catalog Conformance Clarification Review](CATALOG_CONFORMANCE_CLARIFICATION_REVIEW.md)
- [Theme Contract Parity Verification](../THEME_CONTRACT_PARITY_VERIFICATION.md)
- [DTO-004A Stored vs Derived Verification](../DTO-004A_STORED_VS_DERIVED_VERIFICATION.md)
- [DTO-008 Correction Validation](DTO_008_CORRECTION_VALIDATION.md)

## Traceability Matrix

| Requirement / decision | Artifact(s) | Source | Status |
| --- | --- | --- | --- |
| TCC-001 token classification | 1 | Owner TCC-001; Catalog sections 2, 9, 10, 14; Theme Schema | Unresolved; explicit conflicts retained |
| Decimal OKLCH and channel constraints | 2, 3, 10, 11 | Catalog Conformance Decision; Owner TCC-004/TCC-006; Theme Catalog | Partial; exact grammar and cross-source notation conflict remain |
| Alpha | 2, 10, 11 | Owner TCC-004 | Decision encoded; fixtures partial |
| Contrast | 10, 12 | Owner TCC-005 | Pairing policy encoded; threshold conflict and numeric vectors unresolved |
| Gamut | 11 | Owner TCC-006 | Policy cases encoded; precision and L conflict unresolved |
| Typography family/weight/style | 4, 5, 6 | Owner TCC-002/TCC-003; Theme Catalog; Theme Schema | Names/active weights encoded; registry IDs and DTO map incomplete |
| Radius | 3, 7 | Theme Catalog; Theme Schema; Catalog Conformance Decision | Explicit formulas encoded; extra derived tokens unresolved |
| Motion | 8 | Owner TCC-007 only; conflicting Catalog/Schema cited as unresolved | TCC-007 transcribed; no crosswalk inferred |
| Assets | 9 | Owner TCC-008 | Broad policy encoded; exact allowlist/ownership checks unresolved |
| Unknown keys | 2, 14 | Owner TCC-009 | Policy and explicit examples encoded; nested schema not complete |
| Public behavior and shared compatibility | 13 | Catalog rendering section; DTO-008; parity verification | Blocked pending complete fixture inputs and pinned corrected Public source |
| Data transition | 3 and package boundary | Owner TCC-010 | Non-preservation policy recorded; no data action authorized |

## Required Final Answers

1. **Which artifacts were fully generated?** Artifact 14 (`unknown-key-fixtures.json`) is fully generated from TCC-009. Artifact 8 transcribes TCC-007 fully as a standalone table, but remains partial as a reconciled Theme motion specification.
2. **Which artifacts are partially generated?** Artifacts 1-5, 7-12 are partial for the exact reasons stated in the status table.
3. **Which artifacts are blocked?** Artifact 6 is blocked on the typography DTO crosswalk/member schema; artifact 13 is blocked on complete canonical fixtures and pinned corrected Public source. The full canonical schema (artifact 2) is also blocked despite its partial path inventory.
4. **Which exact decisions remain unresolved?** The items in Unresolved Items and the per-artifact `unresolved` fields, particularly token classifications, motion, additional radii, asset allowlist, contrast fallback, and gamut lightness handling.
5. **Did any artifact require assumption?** No. Any unavailable value or mapping is represented as unresolved or omitted with an explicit block note.
6. **Were any assumptions made?** No assumptions were used to fill specifications. The explicit `UNRESOLVED` entries preserve missing evidence and conflicts.
7. **Is the package sufficient for Theme Contract Repair authorization?** No. It is an evidence inventory package, not a complete executable contract; owner decisions, missing artifacts/evidence, successful parity checks, and a separate readiness review are still required.

## Required Final Statement

No implementation was performed.

All generated artifacts were derived strictly from accepted decisions.

No new design decisions were introduced.

Any unresolved items are explicitly identified rather than inferred.
