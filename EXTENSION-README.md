# Access Lens

Access Lens helps you find and work through website accessibility issues in Chrome and Microsoft Edge. It brings automatic scans, guided reviews, and local reports together in one browser extension.

**Current version: 1.17.0** · [Release notes](CHANGELOG.md)

## Review with a clear next step

The Wizard guides you through scanning a page, understanding findings, completing manual checks, and saving your results. You can pause a review or open individual testing tools whenever you need them.

Automatic scans highlight common accessibility problems, including unnamed dialogs. Checks that need human judgment stay clearly marked for review.

Choose **Scan page** to also run portrait and landscape layouts, 320px reflow, 200% text resizing, text spacing, real 200% and 400% browser zoom, component and listener-based control discovery, hover/focus contrast, and bounded keyboard traversal. Keep the tab active; the progress panel lets you stop the scan. Page styles, viewport, zoom, focus and scroll are restored after measurements. Enable automated keyboard testing in Settings to include traversal. Hover/focus measurements cover up to 100 controls; configured element and observation limits still apply.

The Wizard lists completed, limited and unavailable automatic tests. Scan page also collects orientation CSS evidence, groups repeated/empty alternative-text patterns, inventories media tracks and timing/motion, checks link cues in normal/hover/focus states, tests declared tooltip associations and landmark skip links, and observes changes during keyboard traversal. Background browsing scans and opening the inspector remain passive. Pointer cancellation, form feedback, dialog flows and custom tooltip pairs require a selected interaction or state in Test tools. Automatic measurements do not record human Pass decisions.

The Wizard also offers **Run reflow scan** for a separate 320 CSS pixel test. Its summary reports overflow/clipping candidates and elements that disappear at the narrow width; **Review reflow findings** opens the saved observations. Locally scrollable tables and graphics can qualify for exceptions, and functionality still needs review.

## Test alongside the page

Explore keyboard navigation, contrast, layout, forms, dialogs, and other interactions. Locate affected elements, follow practical instructions, and record your decisions as you go.

**Selected-page comparison:** explicit scans compare navigation destinations, link naming, help placement, heading structure, page titles and language presence against other pages scanned on the same origin in the extension worker's current session. Differences are review candidates. Labels are compared in volatile memory; saved reports contain counts and flags. Comparisons reset when the worker or extension restarts and do not establish complete site coverage.

**Process journeys:** open **Test tools → Record and replay a process**. Start recording, use the page, and choose **Scan and record this state** for checkpoints. Recording stores structural targets and page paths, never form values or query/fragment values. Same-origin navigation resumes recording when the extension has site access. Stop recording, then begin approved replay: every activation requires an explicit checkbox; input and navigation steps remain under your control. Replay scans preserve their own evidence. Inspect the current control before approval because page structure and state can change. Ambiguous activation responses consume the approval rather than silently repeating an action. Closing the inspector, closing the selected tab, or leaving the recorded origin stops the process. Saved processes can be selected again or exported; up to 20 earlier processes and 100 steps per process are retained.

Declared tooltip tests cover up to 10 triggers, landmark skip-link tests up to 10 links, and active link-cue tests up to 100 links per scan. Larger inventories are marked limited. CSS from inaccessible stylesheets, caption accuracy, meaningful alternatives, script timers, flash thresholds, complete process branches and assistive-technology support remain unverified. The technology inventory makes those scope gaps explicit.

## Keep your findings

Save reports and review history to your chosen folder, compare findings across pages, and keep earlier evidence available. Clear save and recovery messages distinguish saved results from pending work.

Saved-site JSON, HTML and the Reports view retain expanded automatic-batch outcomes and content-free measurement summaries, including image patterns, media errors, orientation limits, selected-page differences and process checkpoints. Limited/unavailable tests remain visible after reopening reports. Older scans without batch metadata are shown as having no recorded expanded batch; completion counts never approve WCAG criteria.

Analysis runs locally, with no built-in scan upload or AI service. Reports omit page text and entered form values, but include page addresses, technical findings, and optional reviewer names.

## Get started

1. Load this folder from your browser's Extensions page using **Developer mode → Load unpacked**.
2. Open a website and select the Access Lens toolbar button.
3. Follow the Wizard and choose a save folder in **Settings**.

After an update, reload the extension and refresh the website.

Automated checks are a starting point. Human review and assistive-technology testing remain necessary; Access Lens does not certify WCAG conformance.

See [release notes](CHANGELOG.md) and [progress and remaining verification](USABILITY-FOLLOW-UPS.md) for more information.
