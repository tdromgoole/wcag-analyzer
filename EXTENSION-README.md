# Access Lens

Access Lens helps you find, understand, and work through website accessibility issues in Chrome and Microsoft Edge. Review a page alongside your work, run additional checks, and keep findings and review history on your computer.

**Current version: 1.14.0** · [What’s changed](CHANGELOG.md)

## See what needs your attention

The review panel separates your work into five queues:

- **Issues:** detected problems and recorded review failures.
- **Needs review:** specific candidates, uncertain measurements, and decisions that need another look.
- **Not evaluated:** checks without a recorded evaluation.
- **Automated passed:** individual automated checks that passed.
- **Reviewed:** current, completed human review decisions.

Choose a task, highlight the affected element, and move through the page one item at a time. Use **Focus page** to collapse the panel while keeping review navigation available.

## Do more with automated assistance

Access Lens combines automated checks with guided reviews for WCAG 2.2 Level A and AA. It helps you investigate contrast, keyboard navigation, focus, tooltips, dialogs, form feedback, and page layout.

Two additional tools reduce repetitive checking:

- **Run layout test batch** checks portrait and landscape layouts, narrow-screen reflow, enlarged text, and text spacing. It restores the page’s viewport and styles after testing.
- **Watch form and status feedback** records error-message references and status-update markup while you use the page normally. It does not enter information or submit forms for you.

Results identify what was measured and what still needs judgment. Passing an automated check does not approve an entire WCAG requirement. Screen-reader announcements, message quality, complete tasks, and other contextual requirements still need review. Access Lens does not certify WCAG conformance.

## Keep a project’s review history together

Choose a save folder to keep reports and preserved evidence together. Evidence is automatically archived and verified before local staging fills up. A failed archive retains its local evidence for recovery.

Site reports bring together saved pages and states, showing findings, review progress, and coverage gaps. Reports read saved files one at a time without the previous total file-count or byte cutoff. Individual oversized or unreadable files are still disclosed as missing coverage.

Earlier findings and review attempts remain part of the evidence history. New scans and measurements can require previous decisions to be reviewed again.

## Get started

1. Open your browser’s Extensions page and enable **Developer mode**.
2. Select **Load unpacked** and choose this extracted folder, which contains `manifest.json`.
3. Open a website you are authorized to review and select the Access Lens toolbar button.
4. Start with **Issues** and **Needs review**, then use **Not evaluated** to plan remaining checks.
5. Open **Additional checks** for layout tests and feedback observation. Choose a save folder in Settings to retain project evidence.

After an update, reload the extension and refresh the website. Some active tests temporarily change focus, layout, or pointer position. Follow the instructions shown, keep the intended tab active, and use the provided stop controls when needed.

## Local analysis and reports

Analysis runs locally, with no built-in scan upload or AI service. Exported findings omit page text, HTML, and entered form values. Reports include page paths and technical findings; optional auditor names are included when configured.

Export or archive important evidence before clearing extension data or uninstalling. If saving or archival is blocked, restore folder access and resolve the reported problem before retrying.

See [the changelog](CHANGELOG.md) for changes in this release.
