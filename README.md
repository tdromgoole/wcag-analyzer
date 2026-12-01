# Access Lens

Access Lens helps you find and work through website accessibility issues in Chrome and Microsoft Edge. Review a page alongside your work, understand what each check found, and keep your findings and review history locally.

**Current version: 1.15.0** · [Release notes](CHANGELOG.md)

## Know what to do next

Three workspaces stay available at the top of the panel:

- **Review** brings together detected issues, items needing judgment, checks not yet evaluated, automated passes, and recorded reviews.
- **Test tools** helps you find the right check without searching through different screens.
- **Reports** brings together saved pages and remaining review work across a project.

Locate affected elements on the page and work through them one at a time. Criterion cards let you select and save a manual decision in place. The scan time stays visible, and the panel prompts you to scan again when the page changes.

## Keep findings and decisions together

Layout review cards show the automated findings, affected elements, manual instructions, and your decision together. Orientation, reflow, text resizing, and text spacing each have a card. A progress count and **Continue review** help you work through the pending layout checks.

Expand instructions or technical evidence when you need them. Incomplete measurements explain the next action, such as adjusting limits, retrying, or following the manual steps. Repeated cards, rows, and list items are grouped for easier review while individual observations remain available.

## Get help with difficult checks

Access Lens assists with layout, contrast, keyboard navigation, pointer behavior, skip links, dialogs, tooltips, and form feedback. Manual color comparisons give an immediate **Pass** or **Fail** for the selected color pair. Test limits can be adjusted for each layout check.

Automated findings and manual decisions are shown separately. A manual Pass does not clear an existing automated failure. Meaning, usability, screen-reader behavior, and complete tasks still need human review; Access Lens does not certify WCAG conformance.

## Scan while you browse

Optional browsing scans can analyze pages and save results in the background. Opening the panel shows the completed automatic scan for the unchanged page without scanning or saving it again. It preserves your page position; choose **Scan page** when you want a fresh scan.

## Keep your review history

Choose a save folder to retain reports and review evidence. Project reports bring saved pages, findings, and remaining work together. Compact evidence exports reduce repeated data while preserving the original findings and decisions. Earlier reviews remain in history when new scans require another look.

Analysis runs locally, with no built-in scan upload or AI service. Reports omit page text, HTML, and entered form values, but include page paths and technical findings. Auditor names are included if configured. Keep important evidence in your chosen folder before clearing extension data or uninstalling.

## Get started

1. Load `dist/access-lens` from your browser's Extensions page using **Developer mode → Load unpacked**.
2. Open a website and select the Access Lens toolbar button.
3. Choose a save folder in **Settings**, and enable browsing scans if wanted.
4. Work through **Issues** and **Needs review**; use **Not evaluated** to plan the remaining checks.
5. Save your manual decisions and use **Reports** to review project progress.

After an update, reload the extension and refresh the website. Follow each tool's instructions: some active tests temporarily change layout, focus, or page position.

## Source repository guides

- [Detailed usage](USAGE-REFERENCE.md)
- [Remaining usability upgrades](USABILITY-FOLLOW-UPS.md)
- [Build and package instructions](RELEASE-PREPARATION.md)
- [Testing laboratory](laboratory/README.md)
- [Screen-reader testing setup](NVDA-SETUP.md)
- [Evidence and privacy](EVIDENCE-CONTRACT.md)
