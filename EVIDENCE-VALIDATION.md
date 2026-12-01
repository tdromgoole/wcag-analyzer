# Read-only evidence validation

Run from the repository with Node and the installed development dependencies:

```powershell
npm run validate:evidence -- "C:\audit\report.json" "C:\audit\bundle.json"
```

The command reuses the extension's trusted field, typed-record, hash and compact reconstruction validators without launching a browser. It opens only explicitly named regular files, not directories or symbolic links. It does not import records, execute SQL, connect to an application, alter verification status or write normalized files.

Supported inputs:

- Page reports in supported schema 2.0/2.1, including documented legacy normalization.
- Preserved-snapshot envelopes in schema 1.0, with report hash checks and derived-event checks when events are supplied.
- Self-contained compact bundles in schemas 2.0/3.0 (including bounded exact-value dictionary expansion), including payload hashes, reconstructed original snapshot identities and derived events.

Output is one JSON summary with ordinal input indexes and validation/count information. File paths, page paths, auditor names and input prose are omitted. Errors use fixed messages. Inputs stay byte-for-byte unchanged, including rejected files. Exit status is 0 for an all-valid batch, 1 for a read/validation failure and 2 for missing/excessive arguments. Bounds are 100 inputs, 25 MiB per input and 100 MiB aggregate; the existing compact snapshot/payload bounds also apply.

For a page report, `normalizationRequired: true` means the supported canonical copy differs from the source. This does **not** certify that the original bytes are sanitized. Obtain an approved normalized export through the appropriate workflow while preserving original evidence; this validator does not rewrite it. Sealed snapshots/bundles must match their original supported identities and cannot silently normalize into a different sealed artifact.

Validation establishes supported structure and internal integrity, not authenticated authorship, truth of entered technical metadata, a retention decision, duplicate-free database ingestion or WCAG conformance. A self-consistent hash is not a signature. Future application imports still require approved authorization, transactional duplicate/conflict handling and source-evidence preservation. The standalone extension has no work-application or database dependency.

Regression coverage uses synthetic browser-created reports/archives and checks unchanged file bytes, repeated validation, hash/event tampering, unsupported fields, private-sentinel suppression, legacy normalization, oversized inputs and nonfile failures. Actual workplace audit files are not read by those tests.
