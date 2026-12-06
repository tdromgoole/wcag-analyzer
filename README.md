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

## Scan regression tests

Run the scanner and evidence regression suite with:

```powershell
npm run test:scans
```

The suite starts the local fixture server and uses installed Chrome. It covers the expanded scan, native keyboard/hover/tooltip/skip-link interactions, layout and zoom restoration, image/media/orientation/timing inventories, page comparisons, approved process replay, cancellation, privacy, saved reports and exports. Individual scan cases include real loaded/failed caption tracks, running/paused animations, cross-origin CSS limits, shadow-root context and configured scan ceilings.

All of these specs also run with `npm test`. To select a particular case, use `npm run test:scans -- --grep "media scans"`. Browser observations do not replace human WCAG or assistive-technology evaluation.

The GitHub Actions workflow in `.github/workflows/scans.yml` runs the scan suite on pull requests and pushes to `main`, using Windows and Chrome. Its manual dispatch also offers the full project suite. It installs locked dependencies and test browsers, rejects focused tests, and retains synthetic HTML reports and failure traces as CI artifacts for 14 days. This artifact lifetime is separate from audit-evidence retention. The workflow becomes active when committed and pushed to GitHub.

Use `npm run test:ci` locally for the CI reporter configuration. Set `ACCESS_LENS_CI_SUITE=full` to select the full suite; the default is `scans`. Representative work applications, physical devices and actual human/screen-reader evaluations remain the workplace checks tracked in `WORK-FOLLOW-UPS.md`.

## Learn more

- [Detailed usage](USAGE-REFERENCE.md)
- [Build and package instructions](RELEASE-PREPARATION.md)
- [Testing laboratory](laboratory/README.md)
- [Screen-reader testing setup](NVDA-SETUP.md)
- [Evidence and privacy](EVIDENCE-CONTRACT.md)
- [Progress and remaining verification](USABILITY-FOLLOW-UPS.md)
