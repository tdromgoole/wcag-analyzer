# Self-Contained Compact Evidence Bundles

**Version:** Bundle schema 2.0, `reportType: compact-preserved-evidence`  
**Updated:** November 21, 2026

Normal scan exports retain their existing schema. Legacy individual archives and full preserved-evidence exports remain supported. Compact bundles are an additional representation; existing archives are not rewritten.

## Structure

| Field | Meaning |
|---|---|
| `schemaVersion` | Bundle schema version, currently `2.0`; distinct from each original scan's schema |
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
