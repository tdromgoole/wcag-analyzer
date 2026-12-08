# Validate a complete accessibility review

Use this protocol with a representative application and actual reviewers. The automated suite verifies implementation behavior; the sessions below establish whether people can complete their work. Real-application, physical-device and human screen-reader results are still pending.

## Prepare a session

Use an authorized application or a disposable test copy. Record the extension version, browser/version, input method, assistive technology/version where used, viewport and device in your approved evaluation notes. Keep application identifiers and participant details outside the exported timing file.

In **Scan & save details**, expand **Local review usability session**. Choose a task and input method, then select **Start session**. Complete one task, select **Finish session**, record whether it was completed independently, with help, or blocked, and export the results. Start a new session for each task.

Timing and aggregate action counts stay in the open inspector until exported. Closing or refreshing the page discards them. The session export has no page address, page text, form values, reviewer name or automatic upload. Existing accessibility reports remain separate and retain their documented metadata.

For a process that loads another document, record and export each page segment before navigating, and time the complete process separately in the evaluation notes. A session in the old document cannot keep counting after navigation.

## Tasks to observe

| Task | Reviewer action | What to observe |
| --- | --- | --- |
| Find and locate an issue | Open Review, choose an issue, locate it on the page and explain what is wrong. | Can the reviewer distinguish the finding group from its individual elements? Is the selected element visible? |
| Verify and record a review | Open a Needs review task, follow its verification steps and record the relevant criterion decision. | Can the reviewer distinguish a candidate from a failure and explain the scope of the decision? |
| Recover a measurement | Select a measurement-recovery task, use its instructions and retry or open the related tool. | Does the reviewer understand the limitation, know what to do next, and avoid treating an unavailable measurement as a failure or pass? |
| Review repeated content | Open the structural groups, navigate their members, and inspect representative-sampling controls if applicable. | Does grouping reduce repeated navigation? Can the reviewer identify exceptions without assuming every member has the same result? |
| Fix and recheck | Fix one finding in the test application, rescan, inspect the rescan summary and verify any finding no longer detected. | Is the review position restored where its recorded location remains? Are changed or missing targets understandable? |
| Recover from a failed save | In a disposable evidence folder, reproduce a denied-access or failed-write condition, then restore access and retry. | Is queued evidence distinguishable from a completed folder save? Can the reviewer recover without losing decisions? |
| Complete an application process | Review relevant states of one real process, including errors and a dialog or expanded control. | Are scope gaps, stale decisions and untested states visible? Can the reviewer explain the remaining work? |

Repeat the applicable tasks with keyboard-only users and screen-reader users. Verify focus order, labels, announcements, expanded details, finding navigation and recovery. Include a narrow panel and a representative large page. Record physical orientation and zoom checks on actual devices separately from desktop viewport tests.

## Interpret the export

Each file represents one task attempt, including its start/end times, elapsed milliseconds, user-selected outcome and input method. Counts describe actions while recording was active:

- `navigation`: workspace and review-queue button activations.
- `selection-changes`: view, review-task and evidence-category changes.
- `element-navigation` and `group-navigation`: member-navigation actions.
- `task-navigation` and `tool-opens`: Previous/Next finding actions and catalog-tool openings.
- `measurement-retries`: selected-measurement retry requests, including retries that require a new page scan.
- `scan-attempts`, `completed-scans` and `scan-duration-ms`: scan attempts, completed scans and their combined elapsed time.
- `page-change-notices`: transitions from current to changed evidence.
- `decision-save-attempts` and `decision-save-errors`: criterion-save actions and errors reported by that flow.
- `queued-saves`, `save-errors`, `folder-saves` and `report-download-requests`: report-save outcomes. A download request does not establish completion on disk.

Missing counts mean no such events were recorded. Counts overlap: a decision-save error can also be a report-save error. They should not be added into one total. Scan timings include the selected checks and restoration; they are not page-rule-only benchmarks. Background work, application changes and machine load can affect elapsed times.

## Compare and decide

Compare the same tasks and page states against the prior build using the same equipment. Alternate build order across participants where practical. Use success without help, time to completion, repeated navigation, recovery attempts and observed confusion together; a shorter time is not an improvement if the review becomes less accurate.

Record each obstacle with its task, input method, severity, reproduction steps and expected behavior. Reproduce it on a sanitized fixture before adding an automated regression. Keep actual task outcomes separate from synthetic regression results.

| Validation | Current status | Evidence to retain |
| --- | --- | --- |
| Implementation regressions | See the latest local test run | Test report and relevant screenshots |
| Representative application performance | Pending real sessions | Session exports plus approved environment notes |
| Keyboard-only usability | Pending human sessions | Task outcomes, assistance and observed obstacles |
| Human screen-reader usability | Pending human sessions | Task outcomes and observed speech/focus behavior |
| Physical-device coverage | Pending actual device testing | Device, state, task and outcome |

Do not mark a pending row complete from a passing browser regression or from an exported session without the corresponding human evaluation.
