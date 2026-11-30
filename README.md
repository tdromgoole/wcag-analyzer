# Access Lens

Access Lens helps you find and work through accessibility issues on websites in Chrome and Microsoft Edge. It combines automated checks with guided manual reviews, highlights the element you are working on, and keeps reports on your computer.

**Current version: 1.13.0** · [What's changed](CHANGELOG.md)

## Focus on what needs attention

The compact side panel keeps the website visible while you review it. Three queues organize the work:

- **Issues:** detected failures and recorded manual failures that need attention.
- **Manual:** checks that need human judgment, unresolved measurements, and review of the page's scope.
- **Reviewed:** fresh, completed criterion decisions.

Choose a task to see what needs attention and what to do next. Locate the affected element on the page, move between elements, or use **Focus page** to collapse the panel into a small navigation toolbar. Selectors and detailed diagnostics are available under **Developer details**.

## What you can do

- Find common accessibility problems and inspect their location on the page.
- Work through guided checks for WCAG 2.2 Level A and AA.
- Investigate text contrast, keyboard focus, small controls, page reflow, hover and focus states, tooltips, and modal dialogs.
- Record review decisions, rescan after fixes, and compare results over time.
- Save reports, retain review history, and review information across scanned pages.
- Optionally enable automatic browsing scans for websites you choose.

Automated checks cover only part of accessibility. An unresolved measurement is not a confirmed failure, and a passing automated check does not approve an entire WCAG requirement. Human testing is still needed; Access Lens does not certify WCAG conformance.

## Get started

1. Run `npm ci`, then `npm run build` in this project.
2. Open `chrome://extensions` or `edge://extensions` and enable **Developer mode**.
3. Select **Load unpacked** and choose the project's `dist/access-lens` folder.
4. Open the page you want to review and click the Access Lens toolbar button.
5. Start with **Issues**, then work through **Manual** checks. Rescan after making changes.

After updating the extension, reload it from the browser's Extensions page and refresh the website you are reviewing.

## Make Settings work for you

Settings is organized into five tabs:

- **Saving:** choose a report folder and configure automatic saving.
- **Scanning:** manage browsing scans, excluded pages, and scan preferences.
- **Testing:** configure keyboard testing and read guidance for active tests.
- **Evidence:** export or archive preserved reports, recover failed saves, and manage comparison history.
- **Auditor:** optionally add your name to future scans and review decisions.

Use **Export JSON** to keep a report, or choose a save folder in Settings. Some additional tests interact with page focus or the pointer; follow their preparation instructions and keep the page active while they run.

## Local reports and review history

Analysis runs locally. Access Lens has no built-in scan upload or AI service. Reports omit page text, form values, and HTML, but include page paths and technical findings. Optional auditor names are included when configured.

Review decisions stay associated with their original evidence. A new scan or additional testing can require earlier decisions to be reviewed again. Export or archive important evidence before clearing extension data or uninstalling.

## More information

- [Changelog](CHANGELOG.md)
- [Detailed usage reference](USAGE-REFERENCE.md)
- [Evidence format and privacy details](EVIDENCE-CONTRACT.md)
- [Local release packaging](RELEASE-PREPARATION.md)
- [Regression laboratory](laboratory/README.md)
- [NVDA testing setup](NVDA-SETUP.md)

For development, run `npm test` for the browser regression suite and `npm run package` to create a local extension ZIP. The laboratory and NVDA setup documents explain their separate testing scopes.
