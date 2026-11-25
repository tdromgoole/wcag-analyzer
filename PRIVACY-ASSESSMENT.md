# Phase 0 — Privacy and Security Assessment

**Date:** November 19, 2026  
**Status:** Newly generated evidence and local measurement paths assessed. Supported legacy normalization and unsupported nested-field rejection are implemented. Imported scalar authenticity and exhaustive adversarial semantic validation remain outside this verification.

**Implementation update:** Supported legacy exports now normalize before new staging, pending-queue use, portable export and archival. Verbatim image alternatives are removed from copies, URL secrets are stripped, technical failures/reviews/timestamps remain, and transformed staged IDs retain prior-ID linkage. Original files and archives are unchanged. Unsupported raw fields or roots stop processing without replacing the original staging record. General adversarial JSON schema validation remains separate from this bounded compatibility fix.

Follow-up validation passed all 122 regression tests. A read-only normalization run against the actual saved schema 2.0 report retained its violation-rule count and removed alternativeText fields. The extension build succeeded. No original scan file was rewritten by this verification.

## Data boundaries

**Auditor update:** Settings now stores an optional self-declared first/last name and local UUID. New scans and human review decisions carry independent attribution snapshots; unknown and legacy actors are not filled retroactively. This is an explicit personal-information exception to content-free technical evidence. The validator permits only the documented name/ID/type/authentication fields, never application-login identity. Clearing the local profile does not rewrite historical evidence or establish a retention/deletion policy.

| Boundary | Verified behavior | Remaining limit |
|---|---|---|
| DOM scanning | Reads text, attributes and form semantics transiently for analysis and inspector display | The literal requirement to never capture/read content is incompatible with existing analysis; persistence/export is the enforceable boundary |
| New scan JSON | Allowlisted structural targets, measurements, rule/check metadata and approved full page paths; schema 2.1 omits alternative text | Does not sanitize arbitrary third-party JSON merely because its privacy label says content-free |
| Local snapshots and portable events | New reports omit seeded page content, form values, alternative text, IDs/classes, custom element names, query/fragment values and injected application build metadata | Preserving preexisting legacy disk reports can retain their original content-bearing fields |
| Recovery and file saves | Use generated reports; local staging is explicit and bounded; confirmed history copies precede staging release | Legacy report intake still accepts older privacy modes |
| Contrast screenshots | Visible-tab capture and crop remain transient local pixel processing; bitmap is closed; exported evidence contains numerical diagnostics rather than screenshots | Browser APIs necessarily capture visible content transiently; this is not a promise that pixels are never read |
| Keyboard recovery | Stores structural traversal, timing and constrained review/status fields | Human assessment remains required; recording focus traversal is not authenticated identity |
| Extension diagnostics | Worker launch/restoration errors now log fixed messages without raw exceptions; known axe preload warnings become constrained flags | The extension does not suppress unrelated page/engine console output generally |
| Network | First-party source inspection found no telemetry/upload endpoint; fetch calls process screenshot data URLs locally. Controlled generated-evidence test observed zero HTTP requests during scanning/storage | This is a bounded test, not certification of every host page's network behavior or every vendor/browser code path |
| AI boundary | Package/source paths use local axe and extension code; no embedded AI service or application source/database remediation execution found | Work-application AI development workflow belongs to the separate integration dependency |

Full URL paths are approved by the user. Query strings, fragments and embedded credentials remain excluded from new evidence. Scanner/engine versions describe the evaluation tool; application build metadata from the DOM is excluded.

## Changes and validation

Removed raw exception objects from worker launch and browsing-restoration warnings. These are real extension-owned diagnostic paths; errors may contain page URLs or local details. The tests inject private sentinel errors and assert that only fixed diagnostic strings are logged.

Added `tests/privacy-boundaries.spec.js` to inspect the new scan, all stored IndexedDB values, portable history and event summaries after a controlled page containing private sentinels is scanned. All sentinels remain absent; approved pathname is retained. The test watches HTTP requests during the measurement/preservation window and observes none. Existing pixel-capture tests verify active-tab/document/bounds rejection, failure cleanup and local diagnostic behavior; keyboard tests verify constrained traversal and recovery.

Command: `npx playwright test tests/privacy-boundaries.spec.js tests/path-privacy.spec.js tests/extension-errors.spec.js tests/contrast-fallback.spec.js tests/contrast-automatic.spec.js tests/keyboard.spec.js`

**Result:** 25 tests passed.

## Open extension work

- [x] Normalize supported legacy alternatives/URLs and reject unsupported report fields before copying into new history/export artifacts. Original artifacts and meaningful supported failure/review evidence remain preserved.
- [x] Verify rejection through snapshot staging, pending queues, portable/compact exports and saved-file overwrite guards. Rejection leaves original staged records and disk files unchanged.
- Keep broader privacy completion items scoped: validating supported fields does not authenticate imported metadata or exhaustively constrain every allowed scalar.

Retention classification and work-application workflow coordination remain in [WORK-FOLLOW-UPS.md](WORK-FOLLOW-UPS.md). They do not require embedding AI or granting the extension source/database access.


## November 23 unknown nested-field reproduction

A read-only synthetic schema 2.1 report with summary.unexpectedDiagnostic passed normalization with that unknown string intact. Existing root/known-raw-field rejection and typed review validators do not provide a complete nested schema. This verifies a remaining intake gap; it does not demonstrate leakage from newly generated scans. No actual audit files were inspected or rewritten. General imported-evidence privacy verification remains open. Confirmed compatibility policy: reject the entire unsupported report with a clear error. Preserve original evidence in either case.


Implemented context-specific nested-field rejection before normalization and cached-coverage replacement. Unknown fields, unknown collection keys and unexpected nested containers stop intake with a fixed error. Original staged/pending records remain unchanged on failure; folder reads count rejected files as invalid/partial and overwrite guards stop before writing. Regression tests cover nested diagnostics, primitive/container confusion, cached coverage, original staging/queue preservation and resealed compact payloads. The supported legacy alternativeText transformation remains in place. This closes the reproduced unknown-field gap; it is not a claim that every allowed free-text scalar in a hostile report has authenticated scanner origin.


## Explicit custom tooltip pairing

The chooser lists only sanitized structural element paths from a bounded document/open-shadow inventory; hidden popup nodes can be selected without activating them. Path filtering stays local. No page text, names, IDs/classes, handler source or form values are added to exports. Active records/events add only constrained selectionSource provenance to existing trigger/popup paths and independently attributed observations. Selection confirmation is attribution, not authentication or a verified relationship. Legacy provenance remains absent. Existing native-input and preservation limits still apply.


## Historical custom-pair suggestions

The chooser projects only previously exported structural paths and source run identifiers/times for the exact page/state identity. It returns no source labels, page content or auditor names. Local projection hash-verifies copies and does not migrate staged records. Optional selected-folder archive search is explicit and read-only. Fresh confirmation and existing native-input bounds apply; previous observations and decisions are never imported into the current scan. No additional report field or telemetry is introduced.
