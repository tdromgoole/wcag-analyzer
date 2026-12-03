# Access Lens

Access Lens helps you find, understand, and work through website accessibility issues in Chrome and Microsoft Edge. It combines automated checks with guided human review, practical testing tools, and reports you keep locally.

**Current version: 1.16.0** · [Release notes](CHANGELOG.md) · [Progress and remaining verification](USABILITY-FOLLOW-UPS.md)

## A guided path through your review

The Wizard walks you through four steps:

1. Scan the page or use its current scan.
2. Review detected issues and locate affected elements.
3. Work through manual checks one at a time.
4. Review what remains, then save or export your findings.

You can leave checks pending and return to them later. Progress distinguishes your recorded decisions, checks skipped for the inspected page state, and work that still needs attention. Uncertain applicability stays visible for review.

Prefer to choose your own path? Advanced workspaces give you direct access to **Review**, **Test tools**, and **Reports**. Return to the Wizard whenever you want guided steps again.

## See the page as you test

Inspect layout, contrast, keyboard navigation, pointer behavior, dialogs, tooltips, and form feedback alongside the page. Review cards bring findings, instructions, affected elements, and your decisions together.

Keep enlarged text or text-spacing adjustments active while you inspect the page, then restore them. Check actual browser zoom at 200% or 400%. Adjust supported test limits when a page needs a closer look, and follow the recovery guidance when a check or save cannot finish.

For repeated content, choose and approve representative samples and organize related components across pages. Sampling keeps individual findings and decisions available; it does not transfer a Pass to other items.

## Keep a clear record

Save findings and review history to your chosen folder, export reports, and review saved pages across a project. Earlier evidence remains available when a new scan calls for another look. Save status makes pending work and requested downloads visible.

Analysis runs locally, with no built-in scan upload or AI service. Reports omit page text and entered form values, but include page addresses and technical findings. Optional auditor names are included when configured. Keep important evidence before clearing extension data or uninstalling.

Automated checks support an accessibility review; human judgment is still needed for meaning, usability, assistive technology, and complete tasks. Access Lens does not certify WCAG conformance.

## Get started

1. Load the built extension from your browser's Extensions page using **Developer mode → Load unpacked**, and select the `dist/access-lens` folder.
2. Open a website and select the Access Lens toolbar button.
3. Choose a save folder in **Settings** if you want to keep reports there.
4. Follow the Wizard, or open an advanced workspace for a specific task.

After an update, reload the extension and refresh the website.

## More information

- [Detailed usage](USAGE-REFERENCE.md)
- [Build and package instructions](RELEASE-PREPARATION.md)
- [Testing laboratory](laboratory/README.md)
- [Screen-reader testing setup](NVDA-SETUP.md)
- [Evidence and privacy](EVIDENCE-CONTRACT.md)
