# Changelog

## 1.14.0 — 2026-11-30

### Clearer review work

- Split the review workspace into **Issues**, **Needs review**, **Not evaluated**, **Automated passed**, and **Reviewed** queues.
- Separate concrete review candidates from unevaluated checks and distinguish passing automated rules from completed human reviews.

### More automated assistance

- Added **Run layout test batch** for portrait, landscape, 320 CSS pixel reflow, 200% text resizing, and WCAG text spacing.
- Record clipping, overflow, and content hidden after orientation changes, with bounded measurements and viewport/style restoration. Orientation uses viewport emulation rather than physical device rotation.
- Added **Watch form and status feedback** to observe invalid fields, resolved or broken error/description references, visible text changes, and live-region semantics while the user operates the page.
- Feedback observation enters no values, submits no forms, and exports no message text or field values. Markup does not establish an actual screen-reader announcement or message quality.
- Preserve interrupted observations, support Escape/stop controls, disclose measurement limits, and require older related manual decisions to be revalidated.

### Larger project support

- Automatically archive staged evidence to the selected folder at 80 snapshots or 16 MB, with a capacity check before accepting snapshots that would exceed local limits.
- Read archives back and verify them before releasing local staging copies. Failed archival retains local evidence, with status information in Settings.
- Removed the site report’s 2,000-file and 100 MB aggregate read cutoffs. Files are read sequentially and collected incrementally; the 20 MB per-file limit and incomplete-coverage disclosures remain.
- Added 897-view archival and reporting regression coverage.

### Validation and documentation

- Recorded a passing 211-test laboratory run, 41 matched automated expectations, and separate synthetic scan/stress measurements. Human-only evaluations remain outstanding.
- Added layout, feedback, cancellation, shadow-root, evidence-preservation, and reporting regressions, including positive and negative laboratory fixtures and native Chrome viewport restoration.
- Updated extension, package, displayed, and report metadata to **1.14.0**; added audit/reporting keywords.
- Updated both README editions with a high-level overview of the review workflow, new testing tools, local evidence, and project reporting.

## 1.13.0 — 2026-11-29

### Easier reviews

- Replaced the inventory-first layout with a compact 320-pixel panel organized into **Issues**, **Manual**, and **Reviewed** queues.
- Added one-element-at-a-time highlighting, previous/next navigation, and a **Focus page** toolbar that keeps navigation available while the panel is collapsed.
- Added focused manual reviews that open one checklist item at a time. Fresh completed criterion decisions appear in Reviewed, and recorded manual failures also appear in Issues.
- Moved selectors, source snippets, and diagnostics into expandable details while keeping the full inspection tools available.
- Organized Settings into **Saving**, **Scanning**, **Testing**, **Evidence**, and **Auditor** tabs, with keyboard navigation and preserved unfinished edits.

### More useful automated evidence

- Added a separately started reflow test using a real 320-pixel viewport, with observations of horizontal overflow and possible clipping.
- Added hover and keyboard-focus contrast testing for selected controls, including supported focus-outline measurements.
- Added sampled focus-visibility observations to keyboard transcripts, distinguishing visible, covered, unavailable, and out-of-view results.
- Added a modal-dialog watcher that observes focus entry, bounded forward and reverse navigation, Escape dismissal, and focus return after the user opens a dialog.
- Added explanations of the engine's target-size and spacing measurements, with controls to locate nearby targets.
- These observations support human review; they do not automatically approve whole WCAG criteria or turn uncertain observations into confirmed failures.

### More accurate contrast and element inspection

- Corrected near-threshold button contrast calculations by using computed CSS colors when a solid background can be verified, while retaining screenshot diagnostics.
- Improved handling of supplementary calendar and clock icons when the visible date or time provides the same information. Meaningful or unsupported generated content still requires review.
- Made selected DOM elements easier to identify, with visible selectors and a highlight that remains available when page markers are disabled.
- Kept unresolved contrast measurements separate from confirmed contrast failures and made unfinished measurements available to continue from the review workspace.

### Documentation and release metadata

- Updated the extension, scan metadata, and package version to **1.13.0**.
- Updated descriptions and added relevant accessibility and browser-extension keywords.
- Rewrote the README as a product overview and getting-started guide, retaining the detailed usage notes in a separate reference.
- Added this changelog to the local extension package.

## 1.12.0 — Previous version

The existing release included local accessibility scans, detailed inspection inventories, contrast analysis, manual WCAG checklists, keyboard and tooltip testing, saved reports, review history, and site reporting. Detailed usage notes are retained in the repository's `USAGE-REFERENCE.md`.
