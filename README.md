# Access Lens

Access Lens helps you find and work through website accessibility issues in Chrome and Microsoft Edge. It brings automatic scans, guided reviews, and local reports together in one browser extension.

**Current version: 1.17.0** · [Release notes](CHANGELOG.md)

## Review with a clear next step

The Wizard guides you through scanning a page, understanding findings, completing manual checks, and saving your results. You can pause a review, return to unfinished work, or open individual testing tools whenever you need them.

Automatic scans highlight common accessibility problems, including unnamed dialogs. Checks that need human judgment stay clearly marked for review.

## Test alongside the page

Explore keyboard navigation, contrast, layout, forms, dialogs, and other interactions without losing sight of the page. Locate affected elements, follow practical instructions, and record your decisions as you go.

## Keep your findings

Save reports and review history to your chosen folder. Review findings across pages while keeping earlier evidence available. Clear save and recovery messages help you track results that are saved or still pending.

Analysis runs locally, with no built-in scan upload or AI service. Reports omit page text and entered form values, but include page addresses, technical findings, and optional reviewer names.

## Get started

1. Load `dist/access-lens` from your browser's Extensions page using **Developer mode → Load unpacked**.
2. Open a website and select the Access Lens toolbar button.
3. Follow the Wizard and choose a save folder in **Settings**.

After an update, reload the extension and refresh the website.

Automated checks are a starting point. Human review and assistive-technology testing remain necessary; Access Lens does not certify WCAG conformance.

## Learn more

- [Detailed usage](USAGE-REFERENCE.md)
- [Build and package instructions](RELEASE-PREPARATION.md)
- [Testing laboratory](laboratory/README.md)
- [Screen-reader testing setup](NVDA-SETUP.md)
- [Evidence and privacy](EVIDENCE-CONTRACT.md)
- [Progress and remaining verification](USABILITY-FOLLOW-UPS.md)
