# Review navigation proposal

Status: approved by the user and implemented, December 9, 2026.

## Goal

Make fixing detected failures and recording reviewer checks feel like one review
workflow. Keep the selected finding, page-location action, explanation and fix
verification together. Improve navigation without changing scanner decisions,
review ownership, saved evidence, or existing state-contrast work.

## Current findings

`content.js` already has three workspace buttons and five review queues. The
queues distinguish detected failures, review candidates and measurement recovery,
unevaluated checks, automatic rule passes, and recorded outcomes. Their counts
have different units, explained mostly through titles and ARIA descriptions.
The broader view selector is labeled “All views” and sits below the main content.
The selected task is currently chosen from a dropdown above its explanation in a
320px panel. These are navigation and visibility issues, not missing scan logic.

## Proposed labels and count meanings

| Current queue | Proposed visible label | Visible count unit |
| --- | --- | --- |
| Issues | Detected failures | groups; includes recorded criterion failures |
| Needs review | Needs a reviewer | tasks; includes candidates, measurement recovery and stale decisions |
| Not evaluated | Not yet evaluated | checks; includes criteria and scope checks |
| Automated passed | Automatic passes | rules; never whole-criterion approval |
| Reviewed | Recorded outcomes | records; includes reviewer decisions and automatic N/A results |

Use plain visible descriptions for the active queue. In particular: “These tasks
need evaluation. This count is not a count of detected failures.” Do not present
recorded outcomes as universally passing or fully completed reviews.

Label the broader selector **Work area**, with a short visible explanation:
“Switch between review, test tools, evidence, and reports.” Keep the primary
workspace buttons, visibly identify the current workspace, and make selector and
buttons agree. Preserve existing internal values, targets and saved preferences.
Keep work-area navigation visually separate from filters within a review queue.

## Docked review layout

Use the existing injected side panel. On sufficiently wide viewports, show a
scrollable task list beside the selected task's explanation; selection remains
visible while reading or using Locate on page. Keep the page-focus/collapse action
and return to the same selected task. Choose a bounded panel width that leaves
the inspected page usable. At narrow widths, retain a single-column layout with
the task selector; show the same labels, counts and selected task. Do not change
the inspected page's DOM layout to make room for the panel.

Preserve keyboard selection, visible focus, queue selection, element navigation,
review decisions and selection after rescan. Keep developer evidence secondary.
Provide empty-queue explanations and a direct route to the next pending task.

## Files and validation

- `content.js`: navigation copy, visible count units, work-area context and
  responsive task-list/detail rendering. Reuse the existing task model and actions.
- `tests/review-design.spec.js`, `tests/review-workflow.spec.js`,
  `tests/scan-first-review.spec.js`: verify queue meanings, workspace synchronization,
  selection retention and existing review actions. Extend the relevant existing
  tests rather than create a second workflow.
- Verify the wide and 320px layouts, keyboard navigation, focus retention, empty
  states, and that no horizontal clipping hides required controls. Check that
  reviewer outcomes remain unchanged and measurement gaps stay reviewer-required.

Run focused Playwright tests with `--reporter list` to avoid changing historical
laboratory reports, followed by `git diff --check`. Inspect both layout sizes
visually before calling the UI work complete.

The implementation gate follows `DEVELOPMENT-PLAN.md`, Core Architectural
Requirement 5: “Developers must review and approve AI-generated changes before
execution.” The user approved this proposal before implementation began.

## Verification

Implemented in `content.js`, using the same queue keys, task model, reviewer
actions and saved evidence. Wide review layouts (at least 1200 CSS pixels) use a
panel bounded to half the viewport and at most 720px, with independently scrolling
task and detail panes. Narrow layouts retain the task selector. Selection alone
keeps the panel open; explicit page-location actions can reveal an obscured target.
Page highlights render beneath the panel rather than over its controls.

The focused review/design/workflow/assistant/scan-first and state-contrast run
passed all 32 tests. Coverage includes visible count units, work-area selection,
multi-task keyboard navigation and focus, independent pane scrolling, narrow
selection retention, unchanged page layout, review recording/recovery and rescan
selection retention. The design tests additionally verify the empty-outcome route
back to pending work. The screenshot review covered 1440×1000 and 320×720 layouts.

```powershell
npm.cmd test -- tests/review-design.spec.js tests/review-workflow.spec.js tests/scan-first-review.spec.js tests/review-assistants.spec.js tests/state-contrast.spec.js --reporter list --output test-results/review-navigation-final
git diff --check
```

Local visual artifacts: `test-results/review-navigation-wide.png` and
`test-results/review-navigation-narrow.png`. Historical lab reports and the
independent state-contrast work remain separate from this UI change.
