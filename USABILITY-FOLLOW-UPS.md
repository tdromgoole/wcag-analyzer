# Remaining usability upgrades

Updated November 30, 2026 · Release 1.15.0

This is a backlog, not a statement that the features below have been implemented. Version 1.15.0 delivers unified layout cards, in-place layout and criterion decisions, visible scan freshness, layout recovery actions, collapsed technical details, and a four-check layout review flow.

## Next priorities

- [ ] **Extend unified cards to the other tools.** Keyboard, pointer cancellation, bypass links, form feedback, tooltips, dialogs, and contrast still have tool-specific result views. Bring their outcome, evidence, instructions, and appropriate recording controls together without hiding active results.
- [ ] **Make a guided wizard the default workflow.** Reuse a current automatic scan or run a new one, review detected issues, work through applicable manual checks one at a time, then review the summary and save/export. Keep the current workspaces available as an advanced view. Continue review and progress currently cover only the four layout criteria; the wizard remains unimplemented.
- [ ] **Filter the wizard by page applicability.** Automatically skip a check as Not applicable to this page state only when the scan can reliably establish that it does not apply. For example, skip captions checks when no relevant media is present and the inspected scope supports that conclusion. Record the reason and decision source separately from human review; never invent a manual confirmation.
- [ ] **Resolve uncertain applicability without hiding work.** Embedded players, content loaded later, uninspected frames, and incomplete scans must leave applicability unresolved rather than silently skipping checks. Ask a concise scope question where useful. Include Show skipped checks so users can inspect reasons and reopen a check; reconsider automatic skips after relevant page changes.
- [ ] **Track progress across the whole audit.** Cover detected issues, applicable criteria, page states, complete processes, and final save/export. Distinguish recorded decisions, automatic applicability skips, and unresolved work from actual coverage and conformance. Keep page-set and process reviews visible when a single-page scan cannot determine their applicability.
- [ ] **Keep manual test settings active for inspection.** The layout batch applies and restores settings automatically. Provide an integrated preview/restore workflow so reviewers can inspect text spacing and enlargement while active, rather than depending on an external bookmarklet or setup instructions.
- [ ] **Offer configurable limits beyond layout tests.** Per-check observation and element limits currently apply to the five layout measurements. Extend supported user-defined budgets to other bounded tools with clear scope disclosures.

## Further automation and clarity

- [ ] **Test actual browser zoom.** The automated resize-text probe changes font sizes; it does not automate real 200% browser zoom. Add browser-zoom verification and retain the distinction between zoom, text-only resizing, and reflow.
- [ ] **Improve text-setting diagnostics.** Identify the affected elements and specific properties that could not be applied, and distinguish unsupported elements from page-enforced restrictions. A failed measurement method alone must not be reported as a WCAG failure.
- [ ] **Expand overlap and usability checks.** Current geometric measurements cannot establish readable order, useful content, working controls, or all overlap problems. Add reliable evidence where possible while retaining contextual human review.
- [ ] **Use consistent recovery and recording patterns across every tool.** Layout now offers contextual actions and criterion cards support in-place saves. Apply that pattern to remaining tool errors, individual-element reviews, and saved-report workflows.
- [ ] **Broaden screen-reader automation and verification.** NVDA integration and prior scoped automated assertions already exist. Expand useful announcement/navigation checks and perform the remaining real human reviews; DOM semantics and keyboard transcripts do not establish what a screen reader announces.

## Repeated content and larger projects

- [ ] Add explicit reviewer-approved sampling and cross-page component-family management. Current grouping does not approve representative samples, skip equivalent instances, or copy a Pass to another item.
- [ ] Validate the workflow and save latency against a representative real application. Synthetic large-project and repeated-content tests do not establish production performance.

## Verification still required

- [ ] Evaluate the updated workflow with actual keyboard-only and screen-reader users, including narrow-panel layouts, recovery from failed saves, and the clarity of pending versus recorded decisions.
- [ ] Complete the agreed browser/device matrix and physical orientation/zoom checks. Desktop viewport emulation does not verify physical-device rotation.
- [ ] Complete remaining laboratory human reviews and workplace-dependent checks. See WORK-FOLLOW-UPS.md in the source repository; its earlier entries retain their historical dates and counts.

Public store preparation and external application, retention, or reporting decisions remain in WORK-FOLLOW-UPS.md and RELEASE-PREPARATION.md in the source repository. No store publication or new external integration is included in this release.
