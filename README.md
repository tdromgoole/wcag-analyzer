# Access Lens

Access Lens helps you find and work through website accessibility issues in Chrome and Microsoft Edge. Start with an automatic scan, review findings on the page, and save your results locally.

**Current version: 2.1.0** · [What’s new](CHANGELOG.md)

## Scan first, then review

Opening Access Lens starts a scan and takes you directly to **Review**. Checks cover common accessibility issues and supported page behavior, including contrast, keyboard navigation, zoom, text spacing, orientation, and narrow-screen reflow.

A progress bar shows what is running. Results group completed, limited, and interrupted checks so you can see what still needs attention. Stop a scan or retry an individual check when needed.

Choose **Full scan** for checks that need the page focused. Choose **Background scan** to keep working in other tabs; checks that need focus are listed for a later Full scan.

## Work through findings

Review one finding at a time, highlight its location on the page, and record your decision. Element descriptions use HTML structure rather than captured page text. The optional Wizard offers a guided route through the review.

Checks that depend on media or input fields can be marked **N/A** when those elements are absent from the scanned page state. If a click reveals new content, use **Scan changed state** to check it. Follow-up observations help identify form feedback and newly opened dialogs.

Review helpers support the checks that need human judgment, including headings and labels, shortcuts, motion controls, page and process coverage, and browser/assistive-technology testing. You can also compare selected pages and record processes to revisit their steps.

## Keep reports and history locally

Save reports and review history to a folder you choose. Reopen saved findings, continue unfinished reviews, and export results for sharing. The first save creates a **readme.md** explaining the saved files and their fields; existing README files are preserved.

Analysis runs locally, with no built-in scan upload or AI service. Reports omit page text and entered form values, but include page addresses, structural evidence, review decisions, and optional reviewer names. Process replay asks for approval before each action.

## Get started

1. Load the built extension from your browser’s Extensions page. See [installation instructions](USAGE-REFERENCE.md#install).
2. Open a website and select the Access Lens toolbar button.
3. Work through **Review** and choose a save folder in **Settings**.

After an update, reload the extension and refresh the website.

Automated checks support accessibility reviews; they do not certify WCAG conformance. Human judgment, assistive-technology testing, and complete process reviews remain necessary.

Learn more: [Detailed usage](USAGE-REFERENCE.md) · [Build and testing](RELEASE-PREPARATION.md) · [Evidence and privacy](EVIDENCE-CONTRACT.md) · [Testing laboratory](laboratory/README.md)
