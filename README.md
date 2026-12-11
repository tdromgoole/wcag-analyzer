# Access Lens

Find website accessibility issues, work through reviews, and keep your results locally. Access Lens runs in Chrome and Microsoft Edge.

**Current version: 2.4.2** · [What's new](CHANGELOG.md)

## Know what needs attention

Open Access Lens to scan a page and see what needs attention. Work through detected failures, checks that need a reviewer, and recorded outcomes in one review workflow. Each count says what it represents; pending checks are not a count of detected problems.

On wider screens, keep the task list beside the selected explanation. On smaller screens, choose a task from the compact selector. Locate the affected content, follow suggested review steps, and record your decision.

## Check fixes and keep moving

Rescan after changing a page to see what is new, still detected, or no longer detected. Check apparent fixes and revisit decisions when the page changes.

Use **Work area** to switch between review, test tools, evidence, and reports. **Test tools** helps you explore keyboard behavior, hover and focus contrast, page layout, and other interactions. Measurements that cannot finish stay visible for review. **Reports** brings saved work together, and the optional guided audit walks you through a review.

## Keep your work locally

Choose a folder in **Settings** to save reports and review history. Each save adds to a single history file for that page, so you can look back at earlier scans and decisions without anything being overwritten. Continue unfinished reviews, export results for sharing, and find an automatically maintained guide alongside your saved files.

Keeping your save folder in a shared repository? Apply the Git merge rules offered in **Settings**, and history files from teammates who saved the same page combine cleanly.

Analysis runs locally, with no built-in scan upload or AI service. Reports omit page text and entered form values, but include page addresses, review decisions, and optional reviewer names.

Optional usability sessions help you record how a review went, including task timing and outcomes.

## See what has been verified

The regression lab uses known examples to show what Access Lens actually verifies and what still needs a person. See the [check-by-check report](laboratory/CHECK-REGRESSION-REPORT.md), [remaining gaps](laboratory/CHECK-LAB-GAPS.md), and [focused hover/focus follow-up](laboratory/STATE-CONTRAST-REPAIR.md). Earlier results remain available; a new release does not replace them.

## Get started

1. Follow the [installation instructions](USAGE-REFERENCE.md#install).
2. Open a website and select the Access Lens toolbar button.
3. Start in **Review** and choose a save folder in **Settings**.

After an update, reload the extension and refresh the website.

If interactive testing needs debugger access, Access Lens pauses before starting
a full scan and shows setup instructions. Enable the requested access, return to
the page, and retry. You can cancel without losing an existing review.

Automated results support accessibility reviews; they do not certify WCAG conformance. Human judgment, assistive-technology testing, and complete process reviews remain necessary.

Learn more: [Detailed usage](USAGE-REFERENCE.md) · [Build and testing](RELEASE-PREPARATION.md) · [Real-user evaluation](REVIEW-USABILITY-VALIDATION.md)
