# Access Lens

Find website accessibility issues, work through reviews, and keep your results locally. Access Lens runs in Chrome and Microsoft Edge.

**Current version: 2.1.1** · [What's new](CHANGELOG.md)

## See what needs attention

Open Access Lens to scan the current page and start reviewing. Every view shows the same five queues: **Issues**, **Needs review**, **Not evaluated**, **Automated passed**, and **Reviewed**. Select a queue to work through its findings, locate elements on the page, and record your decisions.

The compact workspace keeps your current task near the top. **Test tools** provides focused checks for contrast, keyboard use, enlarged text, page layout, and other accessibility needs. **Reports** brings saved results together. A guided audit is also available.

Review cards explain how to verify a finding and distinguish incomplete measurements from accessibility concerns. Navigate repeated elements by structural group, and open Review progress to see what remains and what each count means.

## Keep working as the page changes

Refresh the scan when interactions reveal new content. Retry an individual check on an unchanged page, or use **Scan changed state and recheck** to refresh findings for the updated page. Results show when measurements completed and when further review is needed.

After a rescan, see what is new, still detected, or no longer detected, and return to the previous recorded element location where available. Verify apparent fixes before recording them as resolved.

Use a Full scan for interactive checks, or choose Background scan in the scan details to keep working in other tabs.

## Save and continue later

Choose a save folder in **Settings** to keep reports and review history. Reopen unfinished reviews or export results for sharing. The **readme.md** guide in that folder is created when missing and replaced whenever it differs from the current extension guide.

Analysis runs locally, with no built-in scan upload or AI service. Saved reports omit page text and entered form values, while retaining page addresses, review decisions, and optional reviewer names.

## Get started

1. Follow the [installation instructions](USAGE-REFERENCE.md#install).
2. Open a website and select the Access Lens toolbar button.
3. Start in **Review** and choose a save folder in **Settings**.

After an update, reload the extension and refresh the website.

Automated results support accessibility reviews; they do not certify WCAG conformance. Human judgment, assistive-technology testing, and complete process reviews remain necessary.

Learn more: [Detailed usage](USAGE-REFERENCE.md) · [Build and testing](RELEASE-PREPARATION.md) · [Evidence and privacy](EVIDENCE-CONTRACT.md) · [Testing laboratory](laboratory/README.md)

For real-user evaluation, see the [review usability protocol](REVIEW-USABILITY-VALIDATION.md). Optional local sessions record task timing, action counts and outcomes without uploading data.
