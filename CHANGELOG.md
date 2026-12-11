# Changelog

## 2.4.2 — 2026-12-10

### One history file per page

- Store folder history as one append-only `access-lens-history/access-lens-<hash>.jsonl` file per page, with one verified snapshot per line. Each distinct save adds a line; identical re-saves add nothing, and existing lines are never changed or removed.
- Archive each successful folder save into its page history immediately after the merged report is written, in addition to explicit and capacity-triggered archival. If archiving fails, the report stays saved, the staged snapshot is kept locally, and Settings and the automatic-save badge report the problem.
- Keep one latest staged snapshot per scan. Earlier versions of the same scan remain as history lines and event summaries, so repeated review edits no longer fill local staging with near-duplicate copies.
- Full scans defer tooltip and control-discovery snapshots to the completed scan instead of storing an extra copy for each step. Standalone runs still preserve their source snapshot first.
- Read older `snapshot-<hash>.json` and `scan-<scanId>.json` archives alongside the new history files. They are not deleted or rewritten, but are no longer created.
- Recognize scans already moved into the page history when validating process recordings and replay checkpoints.

### Shared evidence folders

- Add a Git `merge=union` rule for page history files to the evidence merge template, so teammates' new lines are both kept. Current reports and hash-named archives still refuse automatic text merges.

### Release information and verification

- Update package, extension, inspector, scan-report and usability-session versions to 2.4.2. Refresh both READMEs, usage instructions, the saved-folder field guide, Settings text and evidence design documents for the new history layout. Add the accessibility-evidence-history keyword; categories are unchanged.
- Add regressions for per-save history lines, same-scan staging, archive failures after a successful save, and archive reads across new and legacy files. Update existing folder-save mocks for the history file.
- Reformat several large scripts and tests with Prettier. These formatting changes do not alter behavior.

## 2.4.1 — 2026-12-09

### Debugger setup before interactive scans

- Check debugger permission and verify a temporary attachment before starting a full scan. Detach the probe before running checks. Do not run page rules, interactive measurements, or save an empty scan when setup is unavailable.
- Show an accessible setup dialog with Chrome/Edge instructions when permission is missing, attachment is blocked, another active test is running, or readiness cannot be verified. Explain how to enable Access Lens, accept requested permissions, close conflicting debugging tools, and retry. Developer mode and keyboard-testing preferences are separate from debugger permission.
- Support explicit Retry and Cancel, Escape dismissal, keyboard focus, and narrow viewports. Preserve existing findings and reviewer evidence when a rescan is blocked. Cancelling does not silently run a reduced scan.
- Apply the same setup guard to retries of debugger-dependent measurements. Background scans and passive measurement retries remain available without debugger access.
- Add worker, UI and real-extension regressions for setup failures, successful retry, probe cleanup and preserved review state. Existing synthetic UI harnesses explicitly acknowledge the new worker readiness API; successful native measurements still use real browser APIs.
- Update package, extension, inspector, foreground/background reports and usability-session versions to 2.4.1. Refresh both product READMEs, usage instructions and release packaging guidance. Keep categories, keywords, evidence schemas and historical lab results unchanged.

## 2.4.0 — 2026-12-09

### Easier review navigation

- Clarify the five review categories as Detected failures, Needs a reviewer, Not yet evaluated, Automatic passes, and Recorded outcomes. Show the count unit beside each number and explain the selected queue visibly. Pending review work is not a count of detected failures, and automatic rule passes do not approve a whole criterion.
- Rename All views to Work area, explain what it switches, and place it near the primary workspace navigation. Keep the selector and workspace buttons synchronized.
- Show a task list beside the selected explanation on wide screens, with independent scrolling and keyboard selection. Retain the task selector on narrow screens, preserve the selected task, and keep the inspected page's layout unchanged.
- Keep the panel open while selecting tasks or navigating elements. Explicit page-location actions can reveal obscured content, and returning to review retains the selected task. Keep page highlights beneath the panel controls.
- Explain empty queues and provide a route back to pending work. Preserve the existing reviewer decisions, rescan behavior, internal category keys, and evidence formats.

### Native hover and focus contrast

- Fix the original-permission state-contrast measurement path by capturing real pixels through the debugger session already used to activate the selected control's states. Require the current token, phase, tab, document and bound control; retain active-tab, viewport and crop guards without broader production permissions.
- Reject stale or changed state captures and discard late pixels during cancellation before detaching the debugger. Keep screenshots and session tokens transient.
- Preserve bounded reasons for unresolved text and unsupported outline measurements through display, export and recovery. Mark the automatic stage limited when required measurements are unavailable; completion of a three-state attempt is not a contrast pass.
- Strengthen the native fixture pair to assert every phase on the intended control. The good case passes its text measurements; the bad case fails both hover and focus. Measure the shared outline independently, and retain unavailable screenshots, unsupported rendering and interrupted runs for review.
- Retain the original defect and raw results in the historical lab records. The source repository's `laboratory/STATE-CONTRAST-REPAIR.md` records the focused follow-up verification; the full check inventory has not been rerun or relabeled, and the other documented gaps remain open.

### Release information and verification

- Update package, extension, inspector, foreground/background report and usability-session versions to 2.4.0. Keep existing schema versions and historical evidence unchanged.
- Refresh both README editions as high-level introductions. Retain the existing categories and keywords; this release clarifies navigation and improves existing capabilities.
- Verify the native fixture pair, independent oracle, unavailable-capture behavior, state-session guards and affected contrast/evidence workflows. Pass the 32-test UI/workflow/state-contrast check and inspect wide and narrow layouts. These are focused local checks, not a full laboratory sweep or WCAG certification.

## 2.3.0 — 2026-12-09

### Clearer evidence of what the lab verifies

- Add a check-level inventory covering 196 engine, assisted, manual, inventory, keyboard, helper, and applicability checks, with implementation mappings and known-good/bad fixture links. Keep individual checks separate from the 55-criterion coverage index.
- Expand focused fixtures and run them through the normal scanner, report, and review workflows. Require evaluated, nonempty results on the intended target for automatic passes; skipped checks and empty findings do not qualify.
- Add a Markdown report and recorded results distinguishing verified automatic pairs, reviewer routing, evidence collection, decision recording, unexpected outcomes, and checks that could not run. Link the report and inventory from the lab dashboard.
- Verify Reflow at a measured 320 CSS-pixel viewport across wrapping content, horizontal overflow, and a required control clipped without a document scrollbar. Retain reviewer responsibility for the final criterion decision, and verify interruption and restoration behavior.
- Exercise native browser tools through the real unpacked extension and verify all 66 checklist IDs record synthetic reviewer decisions correctly. These checks verify the workflow, not performed human accessibility reviews.
- Preserve two engine coverage gaps and a reproduced native hover/focus contrast measurement defect. Retain the original native-dialog browser-boundary observation and the limits of inert flash-analysis specimens. No scanner fix is included for these findings.

### NVDA speech comparison groundwork

- Add explicit scenario comparisons using the full ordered speech capture before snippet reduction, together with fixture DOM and accessibility-tree evidence.
- Capture live-region state before and after activation, retain action boundaries for reading-order checks, and reuse the existing NVDA runner and lab fixtures.
- Flag missing or out-of-order announcements and retain ambiguous, incomplete, or unhealthy observations for manual review. Keep positive controls, capture deadlines, readiness checks, and reviewer-owned worksheets intact.
- Add browser/model checks for comparison behavior. Real NVDA verification of the new comparison remains pending; these checks are not real screen-reader evidence.

### Release information and verification

- Update package, extension, inspector, scan-report, and usability-session versions to 2.3.0. Existing evidence schemas and recorded 2.2.0 lab results retain their original versions.
- Simplify both README editions and add accessibility-regression-testing and nvda-testing keywords. Retain the five existing review categories.
- Record the pre-release check sweep: 216 tests passed and three failed, representing two unevaluated engine pairs and the native state-contrast defect. The report verifies 60 automatic pairs, two observed-state applicability checks, and separate assisted/reviewer outcomes; it does not claim every check passed.
- Record 254 original laboratory tests and 72 supporting workflow tests passing. Additional inventory/oracle checks passed, and the contrast integration failure reproduced in isolation. These are bounded local results, not WCAG certification or hosted release verification.
- Pass 36 focused 2.3.0 release checks covering archive contents, report saving, foreground/background review workflows, and browser/model NVDA comparisons. Real NVDA was not launched by these checks; the documented lab gaps and contrast defect remain open.

## 2.2.0 — 2026-12-07

### Clearer review and recovery

- Separate incomplete measurements from accessibility concerns, with recovery instructions, individual retries, and related test tools.
- Add practical verification steps and explicit whole-criterion decision scope to review cards. Keep recovery actions visible near the top of each task.
- Navigate repeated elements by structural group and open representative-sampling controls directly. Grouping never copies a decision to other elements.
- Remove candidate measurements from pending work only after all mapped criteria have current explicit reviewed outcomes; newer or changed evidence requires revalidation.
- Explain the units behind review counts and the remaining checklist work without combining rules, elements, tasks, and criteria into a completion percentage.

### Smoother rechecks and sampling

- Ignore unchanged attribute/text writes, identical text-node replacements, and values restored within the same observer delivery when detecting page changes.
- Explain actual page changes and potentially affected review targets. Content, appearance, behavior, viewport, and address changes still require a fresh page-state scan.
- Summarize new, remaining, and no-longer-detected findings after rescanning, show decisions needing revalidation, and restore the prior task and recorded element location where available. Disappearance alone never verifies a fix.
- Disable sampling controls while population discovery saves, preventing late refreshes from discarding new selections. Restore the controls after failure and allow discovery to be retried.

### Local usability evaluation

- Add optional local task timing, aggregate action counts, input-method selection, and outcome exports. Sessions do not upload data or include page addresses, page text, field values, or reviewer identities.
- Allow only supported task, input-method, and outcome values in session exports, including when page markup is modified.
- Add a real-user validation protocol for representative applications, keyboard-only use, screen readers, and physical devices. Actual workplace and human evaluation results remain pending.

### Release and CI reliability

- Update package, extension, inspector, scan-report, and usability-session versions to 2.2.0. Existing evidence schema versions remain unchanged.
- Simplify both product READMEs, retain the five review categories, and add the usability-testing keyword.
- Align regression fixtures with scan-first review, collapsed evidence panels, preserved earlier measurements, per-control result replacement, and save-folder README handling.
- Add real-folder README creation, hash-update, and failure-recovery checks to the CI scan suite. Report-only filesystem mocks remain separate from guide I/O coverage.
- Upgrade artifact uploads to the Node 24-based action while retaining zipped synthetic reports and the existing retention period.
- Pass 262 scan checks plus 11 real-folder guide checks using the CI configuration. These are local checks; the next hosted run still requires the updated changes to be pushed.

## 2.1.1 — 2026-12-07

### Consistent, compact review workspace

- Show the same five review queue counts in every view. Selecting a count opens the matching queue in Review.
- Replace the older numeric tiles with an evidence-category selector, distinguishing rule measurement gaps and informational inventories from the broader review queues.
- Group the All views menu into Review, Test tools & evidence, and Reports, with clearer destination names. Keep evidence filters beside their related controls.
- Move automatic-check summaries and retries below the active review task. Collapse scan mode and timestamps into scan details, and reduce page-change notices to a compact row.

### Rechecks and save-folder guides

- Replace blocked retries on changed pages with Scan changed state and recheck, which refreshes the page scan. Individual retries on unchanged pages retain unrelated results and report their outcome explicitly.
- Create the save-folder readme.md immediately when choosing a folder or restoring access, as well as during report, sitemap, and history saves.
- Compare the folder README with the bundled evidence guide using SHA-256. Replace differing files, including local edits and empty files; skip rewriting matching files. Preserve the existing filename’s capitalization.
- Retain queued reports when guide creation or updating fails, with a recovery message.

### Release information and verification

- Update package, extension, inspector, and foreground/background report tool versions to 2.1.1. Report schema versions remain unchanged.
- Refresh both product READMEs as high-level introductions and document the unified navigation. Existing accessibility keywords and the five review categories remain appropriate.
- Add regression coverage for shared counts across every dropdown view, compact task placement, changed-page rechecks, immediate guide creation, hash-based updates, and matching-file write avoidance.

## 2.1.0 — 2026-12-06

### Scan first and keep working

- Opening Access Lens starts a scan and opens Review. The Wizard remains available as an optional guide.
- Clarified the difference between the 71 configured page rules and 16 additional automatic-check groups. Grouped automatic results into completed, limited, interrupted, and unavailable sections.
- Added a scan progress bar, named stages, cancellation, and individual retries for limited or interrupted checks.
- Added Background scan for page rules, inventories, and supported text-layout checks while working in other tabs. Focus-dependent checks are deferred to Full scan.
- Added structural observations of form feedback and changed page states, with Scan changed state for revealed content. Newly opened dialogs receive keyboard probes in Full mode; Background mode queues them for review. Follow-up observation can be paused.

### Clearer findings and supported reviews

- Made reflow and other layout candidates available directly in Review, with element-by-element navigation, measurements, and recorded decisions.
- Replaced long selectors in primary finding descriptions with HTML structure and page highlights. Locating elements preserves the current review task; technical evidence remains available separately.
- Automatically mark supported media and input-purpose checks N/A when the relevant elements are absent from the scanned state and the inspected scope supports that conclusion. Page changes invalidate these conclusions; rescan when content is added.
- Show criteria with automatic evidence under Needs review while preserving their remaining manual steps. Added CSS reading-order observations.
- Added helpers for page/state coverage, complete processes, browser/assistive-technology support, non-interference, page-set review, sensory instructions, character shortcuts, headings and labels, and motion actuation.
- Added a saved browser/assistive-technology matrix, bounded user-driven shortcut observation, and motion-listener inventories. Helpers preserve human decisions separately and do not capture page text, entered values, pressed characters, or sensor readings.

### Saving and release information

- The first report, sitemap, or preserved-history save creates readme.md in the selected evidence folder, explaining file formats, fields, statuses, measurements, and privacy boundaries.
- Preserve existing README files, including case variants and empty files. Coordinate concurrent first saves and retain queued reports when guide creation needs retrying.
- Updated extension, package, inspector, and report tool versions to 2.1.0. Existing report schema versions remain unchanged.
- Simplified both README editions and added background-scanning, assistive-technology-review, and reading-order keywords. Existing finding categories remain appropriate.
- Added regression coverage for scan-first review, progress and background behavior, follow-up observations, review helpers, and evidence-folder guides.

## 2.0.0 — 2026-12-05

### More checks in one scan

- Expanded **Scan page** into a guided batch covering portrait and landscape layouts, narrow-screen reflow, text resizing and spacing, actual 200% and 400% browser zoom, component discovery, hover/focus contrast, and optional keyboard traversal.
- Added progress, Stop and Escape controls, with restoration of temporary page styles, viewport, zoom, focus, and scroll. Opening the inspector and background browsing scans remain passive.
- Added image-alternative patterns, media-track and timing/motion inventories, orientation CSS observations, link-cue checks, declared tooltip interactions, landmark skip-link behavior, and changes observed during keyboard traversal. Limited and unavailable measurements remain visible for review.
- Added a separate **Run reflow scan** action with findings for overflow, clipping, and content hidden at narrow widths.

### Guided reviews and complete processes

- Added consistent Back and Next controls throughout the four-step Wizard.
- Added selected-page comparisons for navigation, naming, help placement, headings, titles, and language presence. Comparisons cover selected pages in the current session; they do not establish complete site coverage.
- Added process recording, scan checkpoints, saved-process selection and export, and replay with explicit approval for each activation. Entered form values are not recorded; approval is consumed before activation to prevent silent retries after an ambiguous response.

### Saving and reports

- Fixed report validation rejecting supported keyboard-access and focus-visibility review fields during saving.
- Preserved expanded-scan outcomes and measurement summaries in saved-site reports, HTML/JSON exports, and the Reports view. Incomplete batches and older scans without batch evidence remain clearly identified.
- Verified installed-extension save/reopen through real browser-managed filesystem storage, plus Stop-button responsiveness and measurement cleanup. Actual selected-folder and authenticated workplace checks remain pending.

### Release information and verification

- Updated the extension, package, inspector, and report tool versions to **2.0.0** for the expanded review workflow. Existing report schema versions remain unchanged.
- Rewrote both README editions as high-level product introductions and moved detailed scan and test instructions into reference documentation. Added reflow, orientation, tooltip, page-comparison, and process keywords; existing review categories remain appropriate.
- Passed **794 local browser regressions**, a subsequent four-test installed-extension run with filesystem/Stop assertions, and **235 hosted Windows/Chrome scan regressions**. Added CI checks for pull requests and pushes to main, with a manual full-suite option and retained synthetic reports.
- Passed **16 focused release checks** after the 2.0.0 version update, covering packaging, inspector behavior, background scans, and report saving.
- Recorded updated synthetic scan/export/preservation timings. These do not measure complete interactive batches or representative workplace applications.
- Automated results do not approve WCAG criteria or certify conformance. Human review, assistive-technology evaluation, physical devices, and complete application processes remain necessary.

## 1.17.0 — 2026-12-03

### Automatic scan coverage

- Added accessible-name checks for dialogs and alert dialogs. Results retain the engine's best-practice classification rather than implying a WCAG criterion decision.
- Added explicit keyboard-access and focus-visibility review flags and tab-index measurements to interactive-element observations. Passive scans do not operate controls or approve keyboard behavior.
- Added 60 automatic-scan regression tests covering names, labels, image alternatives, language, contrast, titles, links, input purpose, target size, semantic relationships, ARIA states, zoom restrictions, refresh metadata, keyboard candidates, dialogs, text spacing, and media-review candidates. Most of these checks already ran automatically; this release adds direct pipeline coverage.

### Reliability and review boundaries

- Added regression coverage for hidden, inert, disabled, decorative, and presentational content; accessible-name precedence and fallback; multiple naming references; and references within open shadow roots.
- Verified frame exclusions, complex-contrast review outcomes, revealed controls on subsequent scans, and limited candidate enumeration without inferring complete coverage.
- Verified that initial failures create no successful report; retries recover; route/state changes discard in-progress results; overlapping requests avoid duplicate engine runs; and removed targets retain limited, unlocated findings.
- Verified preservation of earlier reports, queued results, repairs, and interrupted attempts. These are regression assertions of existing behavior, not new claims of complete accessibility coverage.

### Release information and verification

- Updated extension, package, inspector, and report versions to **1.17.0**.
- Simplified both README editions into a high-level introduction. Added automatic-scanning and dialog-accessibility keywords; existing review categories remain appropriate.
- Passed **74 targeted regressions** across automatic scanning, scan scope, and report saving, including queue and folder-retry coverage. This is a focused run, not a full-suite or assistive-technology certification.
- Human evaluation, complete tasks, contextual exceptions, and the previously documented workplace/device verification remain necessary.

## 1.16.0 — 2026-12-02

### Guided reviews

- Made the four-step **Wizard** the default: scan, review detected issues, work through individual manual checks, and review the summary before saving or exporting.
- Kept advanced workspaces available for direct access to review, testing tools, and reports. Return to the Wizard to resume; a new scan starts it again.
- Added progress across criteria, general checks, page states, and process/page-set reviews. Recorded decisions, automatic page-state skips, and unresolved work remain distinct.
- Added conservative media-check skips for an inspected page state, requiring a separate reviewer scope confirmation. Uncertain content remains unresolved; skipped checks show their reasons, can be reopened, and are invalidated by page changes. No manual decision is invented.

### More useful testing

- Brought criterion outcomes, instructions, evidence, and in-place decisions together for keyboard, pointer cancellation, bypass links, form feedback, tooltips, dialogs, and contrast review.
- Added persistent text-spacing and 200% text previews with explicit restoration, preserving unrelated page changes.
- Added actual 200% and 400% browser zoom with verification, per-tab isolation, restoration, timeout, and restart recovery. Browser zoom remains separate from font enlargement and viewport emulation.
- Added property-specific text-setting diagnostics and newly obscured center-point observations. Measurement limitations remain review candidates, not automatic WCAG failures.
- Added saved limits for passive checks, pointer/bypass candidate lists, feedback, and repeated-component populations. Full discovered populations remain uncapped by default; supported safety limits stay visible.
- Added reviewer-approved representative samples and component families across pages. Approvals retain their population, variants, selected members, scan, and reviewer provenance without suppressing findings or copying a Pass.

### Reports and recovery

- Added contextual retry guidance for tool results, element-review saves, and folder reports, with clearer queued, saved, and download-requested states.
- Preserve independent sample approvals, scope confirmations, reopened checks, page-change invalidation, and supported measurements when same-scan saves merge.
- Keep applicability observations separate from human criterion decisions and retain their source and scope in exports.

### Release information and verification

- Updated extension, package, panel, and report versions to **1.16.0**. Added wizard, browser-zoom, text-spacing, and sampling keywords; existing review categories remain appropriate.
- Reworked both README editions as a high-level introduction centered on the guided workflow, testing, and local reports.
- Passed **701 automated regressions**, plus final focused native-extension/evidence checks. The new real-NVDA Wizard assertion passed in both Chrome and Edge; the generated report passed read-only evidence validation.
- Representative workplace application timings, actual user evaluations, physical-device checks, the approved browser/device matrix, and remaining laboratory human reviews are still pending. Automated results do not establish WCAG conformance.

## 1.15.0 — 2026-11-30

### Easier reviews

- Added persistent **Review**, **Test tools**, and **Reports** navigation, a searchable tool catalog, and relevant tool shortcuts in criterion reviews.
- Consolidated layout results into four cards: Orientation, Reflow, Resize text, and Text spacing. Each combines automated findings, affected-element links, manual steps, and a saved decision.
- Added in-place decision saving to layout cards and criterion cards in Review, with clear save errors, layout progress, and **Continue review** navigation.
- Show scan time and subsequent page changes while keeping most compact-panel space available for findings. Keep instructions and technical evidence expandable, and give limited measurements specific recovery actions.
- Keep automated findings and manual decisions distinct; a manual Pass never clears an automated failure.

### Smoother automatic scanning

- Reuse the current page's completed automatic scan when opening the inspector, without another scan or duplicate save. Wait for an active scan to finish before deciding whether another is needed.
- Invalidate reuse after relevant page, state, route, input, or viewport changes; ordinary scrolling and restored measurement styles do not invalidate the result.
- Preserve page position when opening the panel, including startup scans. Off-screen contrast sweeps remain available through an explicit **Scan page** or continuation action.

### More useful testing

- Show individual outcomes for all five layout measurements, including unavailable, limited, interrupted, and unrun stages. Interrupted reruns do not present older measurements as current results.
- Group repeated cards, div-based layouts, table rows, and list items inside the layout batch while retaining measured instances and content/state variants. Similarity does not copy review decisions.
- Added saved limits for each layout check: 100 observations and 5,000 inspected elements by default; 0 removes the selected limit. Larger chosen observation budgets survive export.
- Give manual contrast comparisons an immediate **Pass** or **Fail**, using the unrounded ratio against the applicable threshold. Distinguish these color-pair results from inconclusive automatic measurements.
- Added pointer-cancellation and bypass-link behavior tools that observe actual user interaction, retain technical evidence, and revalidate older decisions.
- Automatically triage recorded keyboard transcripts for focus visibility, off-screen targets, incomplete sampled coverage, and repeated focus, without inferring criterion conformance.

### Evidence and validation

- Added optional compact schema-3 bundles that share exact repeated technical values while reconstructing original reports, snapshot identities, and independent review decisions. Legacy bundles remain supported; ordinary scan JSON is unchanged.
- Measured 60.37% compact-bundle size reduction on the synthetic 150-card fixture with exact reconstruction; show compact sizes and shared-value counts in Settings.
- Expanded the laboratory with repeated cards, rows, optional content, long labels, narrow layouts, state changes, and defects beyond instance 100. Current fixture version is 27.
- Added regression coverage for inline saving, save failures, preserved automated failures, grouped results, configurable limits, scan reuse, page-position preservation, contrast decisions, and evidence reconstruction.

### Release information

- Updated extension, package, panel, and exported report versions to **1.15.0**; added guided-review, contrast, and keyboard-testing keywords. Existing review categories remain appropriate.
- Rewrote both README editions as user-facing overviews and recorded remaining upgrades in [Usability follow-ups](USABILITY-FOLLOW-UPS.md).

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
