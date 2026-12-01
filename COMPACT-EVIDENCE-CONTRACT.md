# Self-Contained Compact Evidence Bundles

**Version:** Bundle schemas 2.0 and 3.0, `reportType: compact-preserved-evidence`

**Updated:** November 30, 2026

Normal scan exports retain their existing schema. Legacy individual archives and full preserved-evidence exports remain supported. Compact bundles are an additional representation; existing archives are not rewritten.

## Structure

| Field | Meaning |
|---|---|
| `schemaVersion` | Bundle schema version, `2.0` or `3.0`; distinct from each original scan's schema |
| `reportType` | `compact-preserved-evidence` |
| `bundleId` | SHA-256 identity of the canonical bundle body excluding this field |
| `payloads` | Technical report payloads, each with `payloadId` and `report` |
| `snapshots` | Original snapshot references, preservation metadata and review-state projections |
| `events` | Preserved evidence events derived from the reconstructed original snapshots |

Every referenced payload is inside the same bundle. There are no external payload references. Tables are sorted deterministically when exported. Technical payload identity depends on its content, not only the scan ID: changed technical evidence produces a new payload even when scan continuation reuses the scan ID.

Each snapshot contains its original `id`, hashed page/state report `filename`, `recordedAt`, `payloadId`, `reviewState`, and optional `sourceSnapshotIds` provenance. `reviewState` retains the original presence and values of `manualChecks`, `wcagCoverage` and `findingVerifications`. A keyboard run's mutable assessment is stored as `keyboardAssessment`; its transcript remains in the technical payload.

Derived historical coverage is preserved rather than recalculated during expansion. Today’s status may still be calculated separately by reporting workflows. Missing properties and explicit nulls are not interchangeable during reconstruction.

## Reconstruction and integrity

1. Verify the canonical bundle hash and bounded table shapes.
2. Verify every technical payload hash and supported evidence normalization.
3. Copy the referenced technical payload for each snapshot.
4. Restore review-state properties and, when present, the keyboard assessment.
5. Recalculate the original snapshot identity from the reconstructed report and its filename. It must match the original snapshot ID.
6. Derive the preserved evidence events again and compare them with the bundle's event table.

Missing payloads, duplicate snapshot/payload IDs, unused payloads, unsupported state properties, changed report content, inconsistent events and unsafe evidence fields stop expansion. These checks establish internal evidence consistency, not authenticated auditor identity or proof of WCAG conformance.

Canonical hashes use UTF-8 JSON with recursively sorted object keys, preserved array order, and the JavaScript JSON number/string serialization used by the existing snapshot identity implementation. A future PHP verifier must reproduce this representation; ordinary JSON parsing alone does not verify hashes.

## PHP and SQL import boundary

PHP can parse one complete JSON file, validate/expand it and import reconstructed records into normalized tables. Payloads may be stored once by `payloadId`; snapshots retain their original IDs and `payloadId` references; events retain their original event IDs. The same snapshot can appear in multiple bundles, so bundle identity alone is not an import deduplication key.

Track bundle ingestion separately from source scan/review timestamps. Preserve recorded-at metadata and legacy source-ID provenance. Conflicting report content under an existing snapshot ID must be investigated rather than overwritten. No application-specific database schema, authorization integration or SQL importer is implemented here.

## Export, archival and compatibility

- Settings offers compact bundle download and verified compact archival, alongside the existing full JSON export and individual snapshot archival.
- Download requests retain local evidence; they do not confirm a completed backup.
- Compact archival writes `access-lens-history/bundle-<bundleId>.json`, then reads and fully verifies it before releasing only the unchanged included local staging entries.
- Conflicting nonempty bundle files are not replaced. Valid existing bundles can be reused. Failed writes, denied permission, failed verification and interrupted close operations retain staged evidence.
- Newly arriving snapshots are not released by an archive of earlier entries.
- On-demand historical finding selection reads both compact bundles and legacy `snapshot-<id>.json` files, verifies integrity and isolates the selected page/state.
- The Git attributes template disables text merging for both immutable archive formats.

## Limits

A compact bundle contains at most 100 snapshots and 100 technical payloads and is limited to 25 MiB. Oversized bundles fail visibly; the individual-snapshot archive and existing full export remain alternatives. Existing local staging limits, archive-search limits and unknown retention classification are unchanged. Deduplication occurs inside each bundle, not across separate bundles. No automatic evidence deletion or migration of old archive files is introduced.

## Read-only bundle inspection

User confirmed that opening a bundle in the extension is read-only historical evidence. Settings validates a user-selected JSON file (up to 25 MiB), reconstructs and checks it, and displays a snapshot summary. It does not stage restored scans, restore manual decisions, modify the auditor profile, write evidence files or mark current pages verified. Selecting an invalid file clears the earlier preview and reports validation failure. No restore/import action is provided. Database import remains a separately authorized application-side process; see REPORTING-DATA-MODEL.md.


## Schema 3.0: exact-value dictionary

Version 3.0 adds a `values` array and encodes exact repeated strings, arrays and objects inside technical `payloads[].report`. Review projections, snapshots and events retain their version-2 representation. The writer uses version 3 only when its complete compact JSON body is smaller than the equivalent version-2 body; otherwise it keeps version 2. Both versions remain readable. Normal page-report JSON and individual legacy archives are unchanged. This is lossless storage deduplication, independent of component-discovery suggestions or any representative-sampling decision.

A reference is an object containing exactly one key: `{"$evidenceRef": 0}`. Its nonnegative integer points to `values[0]`. Definitions may reference earlier definitions only; payloads may reference any defined value. References must be in range. Unused definitions, cyclic/forward references and reference objects with extra properties are rejected. If a literal object contains a reserved `$evidenceRef` or `$evidenceLiteral` key, it is escaped as `{"$evidenceLiteral": [["originalKey", encodedValue], ...]}`. The pairs must have unique string keys. Escaping reconstructs the literal object rather than interpreting its own keys as references.

Decode technical reports before validating their `payloadId`: that hash still identifies the complete original technical report. The bundle hash covers the encoded body and dictionary. After restoring review state, the original snapshot ID and derived events must still match. Equal stored values do not imply equal component meaning or shared review outcomes. Every unique locator, state, content-dependent finding, observation and decision remains reconstructable. Reconstructed snapshot objects are independent copies.

Readers limit encoded files to 25 MiB, dictionary size to 200,000 entries, decoding to 2,000,000 encoded nodes and reconstructed nesting depth to 64. Each decoded technical payload is bounded to 25 MiB. Technical-payload expansion and total reconstructed-snapshot expansion each have a 100 MiB budget. The snapshot expansion budget also applies to legacy bundles. Bounds are checked before cloning or serializing inflated reports; unsupported oversized expansions fail without releasing staged evidence. An external/PHP importer must implement this version’s decoding and limits rather than treating references as page-report data.

A synthetic 150-card scan (with one missing alternative in card 137) measured 6,561,257 bytes in a version-2 compact bundle versus 2,600,431 bytes in version 3: 60.37% smaller, with all original report fields, the defect and snapshot identities reconstructed exactly. This is a fixture measurement, not a guaranteed reduction for arbitrary reports. Measurements are retained in `benchmark-results/2026-11-30-compact-structures.json`.
