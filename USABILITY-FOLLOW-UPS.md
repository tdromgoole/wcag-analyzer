# Remaining usability upgrades

Updated December 2, 2026 · Release 1.16.0

Engineering work from this note is implemented in 1.16.0. Checked items describe bounded shipped behavior, not WCAG certification. The owner confirmed on December 2 that representative-application, physical-device and human-review evidence is available only at work; those verification items remain explicitly pending.

## Completed engineering

- [x] **Extend unified cards to the other tools.** Keyboard, pointer cancellation, bypass links, form feedback, tooltips, dialogs, state contrast and contrast review now include criterion outcomes, instructions, evidence/scope and in-place recording. Active observations remain visible; a manual Pass never clears detected failures.
- [x] **Make a guided wizard the default workflow.** The default four-stage Wizard reuses a completed scan or runs a new one, presents detected issues, reviews individual criteria and general/scope checks, and ends with summary/save/export. Advanced workspaces remain available. A new scan resets navigation; leaving pending work records no decision.
- [x] **Filter the wizard by page applicability.** The scan records a separate no-media observation only for a complete inert-looking DOM without media, executable scripts, opaque/custom roots, graphics, animation or generated content. Because DOM absence cannot rule out removed scripts or closed roots, the reviewer must separately confirm the inspected media scope before five media checks can be skipped for that observed state. Automatic source/reason and human scope confirmation are preserved separately; criterion coverage and manual decisions are unchanged. Other criteria remain reviewable.
- [x] **Resolve uncertain applicability without hiding work.** Scripted/opaque content, later states, frames and limits remain unresolved. The Wizard asks about relevant scope, exposes Show skipped checks with reasons and Reopen, preserves reopened checks for the scan, and suspends all skips on page changes with an exported invalidation marker. Fresh scans reconsider applicability; old scope confirmations do not transfer.
- [x] **Track progress across the whole audit.** Shows recorded current-evidence decisions, automatic page-state skips, unresolved work, detected issue elements, review candidates, known pages and recorded states. General, full-page/state, complete-process and page-set checks remain explicit; summary links to scope checks and saved reporting. Save/export status distinguishes queued evidence, folder saves and requested downloads. Counts do not establish complete coverage or conformance.
- [x] **Keep manual test settings active for inspection.** Additional checks provides persistent text-spacing and 200% text previews with Restore. Starting another text probe, rescanning, closing or leaving the page restores owned settings. Unrelated live style changes are retained. Batch measurement still restores settings automatically.
- [x] **Offer configurable limits beyond layout tests.** Persisted observation/element budgets cover passive checks, pointer and bypass candidate choosers, feedback and repeated populations, with bounded watcher time limits. Zero removes observation/element caps. Complete discovered repeated populations remain uncapped by default. Existing debugger/transcript safety ceilings remain disclosed and are not silently removed.

## Completed automation and clarity

- [x] **Test actual browser zoom.** Added actual per-tab 200%/400% browser zoom, read-back verification, bounded DOM observations, explicit restore, one-minute timeout and worker-restart recovery. Another tab on the same origin is unaffected. User-changed zoom takes precedence. Native Chrome extension tests verify zoom/restoration; this remains separate from font enlargement, viewport emulation and physical-device checks.
- [x] **Improve text-setting diagnostics.** Diagnostics retain structural target, requested property, expected and observed pixel values, and whether the page replaced the setting or the computed result was unverified. Missing/unsupported measurements stay limited evidence and never become a WCAG failure.
- [x] **Expand overlap and usability checks.** Text probes now retain newly obscured center points alongside clipping/overflow evidence. Preexisting obstruction is not counted as newly caused. This bounded evidence supports manual inspection; it cannot establish every overlap, reading order, meaning or working task. Preview controls keep the state available for usability inspection.
- [x] **Use consistent recovery and recording patterns across every tool.** Active-tool cards share review controls and scope/recovery guidance. Element reviews provide a local Retry saving action; folder-report failures link to Settings and Refresh. Queued saves stay distinct from failed and completed saves. Independent same-scan measurements, scope confirmations, reopened checks and sample approvals survive save merging.
- [x] **Broaden screen-reader automation and verification.** Added a real-NVDA wizard assertion covering native activation, stage-heading focus and the named manual-check selector, complementing the existing heading/status/dialog assertions. The new check passed in both Chrome and Edge; sanitized evidence is retained in `screen-reader-tests/evidence/2026-12-02-wizard-chrome.json` and `2026-12-02-wizard-edge.json` in the source repository. Real human reviews remain in the pending verification section below; DOM/transcript checks never substitute for actual speech or human assessment.

## Repeated content and larger projects

- [x] Add explicit reviewer-approved sampling and cross-page component-family management. Reviewers discover an observed population, select at least one representative per observed variant and explicitly approve it. Families link manually selected groups across pages of the same site, retain scan/state/actor provenance, expose dated history and export the cross-page index. Partial populations cannot be approved; earlier/other scans are marked for revalidation. Sampling never suppresses individual findings, copies a Pass or claims full criterion coverage.
- [ ] Validate the workflow and save latency against a representative real application. Synthetic large-project and repeated-content tests do not establish production performance.

## Verification still required at work

- [ ] Evaluate the updated workflow with actual keyboard-only and screen-reader users, including narrow-panel layouts, recovery from failed saves, and the clarity of pending versus recorded decisions.
- [ ] Complete the agreed browser/device matrix and physical orientation/zoom checks. Desktop viewport emulation does not verify physical-device rotation.
- [ ] Complete remaining laboratory human reviews and workplace-dependent checks. See WORK-FOLLOW-UPS.md in the source repository; its earlier entries retain their historical dates and counts.

The agreed physical browser/device matrix is still awaiting actual workplace facts; no specific mobile hardware or verified real-application timings are assumed.

## Local verification — December 2, 2026

All 701 automated regressions passed. Native Chrome extension checks cover real zoom/restoration, cross-page sample approvals and applicability invalidation. Twelve focused native/evidence checks passed again after clarifying the machine-observation status. Real-NVDA Wizard assertions passed separately in Chrome and Edge. The read-only evidence preflight accepted the generated schema 2.1 export with no normalization required. The local build and package use the 33-file runtime allowlist; none of these checks completes the workplace-only reviews above.

Public store preparation and external application, retention, or reporting decisions remain in WORK-FOLLOW-UPS.md and RELEASE-PREPARATION.md in the source repository. No store publication or new external integration is included in this release.
