# Local NVDA Laboratory Setup

## Speech comparison integration (awaiting real-NVDA verification)

The existing bounded status sequence now snapshots the scoped fixture DOM and
Chromium accessibility tree inside active capture, immediately before the trigger
and after the observation window. `support/status-window.js` passes the complete
ordered action speech to `support/speech-comparison.js` before its legacy regex
reduction. Results remain inconclusive unless both positive controls and all
post-capture native/NVDA readiness probes succeed.

Three additional tests in the same runner reuse `sequence/source-order.html`,
`sequence/visual-only.html`, and `sequence/independent-cards.html`. They capture
each external ArrowDown action separately with a deadline, retain action order
in memory, and compare the full action captures against explicit scenario
expectations and scoped DOM/AX evidence. The dependent sequence requires
Open → enter → send even if speech faithfully follows the bad fixture's DOM.
Independent card ordering remains a manual applicability question.

Attachments contain fixture snapshots, expected phrases, matching positions and
action IDs, never the raw desktop speech. Outcomes are `matched`,
`missing-announcement`, `out-of-order`, and `needs-review`. Repeated phrases,
missing snapshots, changed instructions, or unhealthy/incomplete capture require
review; existing setup/capture failures still fail the test. A matched synthetic
scenario does not certify a WCAG criterion. Reviewer worksheets, their validator,
and the dashboard import contract are unchanged.

Browser/model-only checks (do not start NVDA):

```powershell
npx playwright test tests/nvda-status-window.spec.js tests/nvda-speech-comparison.spec.js
```

These checks use actual lab DOM/AX snapshots and synthetic speech. Real Chrome
and Edge speech verification must be run separately using the existing NVDA
commands after reviewing the implementation.

**Updated:** November 23, 2026

**Status:** On November 23, all four real-NVDA Chrome tests passed across two runs using the selected rate 30: heading, live status, managed dialog, and a bounded negative status sequence with positive controls. Workplace human review and Edge verification remain open.

## Run the separate lane

Run `npm run test:nvda` on an unlocked interactive Windows desktop. Keep the desktop available while tests use native screen-reader keys. The command prepares the dedicated portable profile and runs headed, serial Playwright tests. Normal `npm test` and `npm run test:lab` remain browser-only.

Guidepup's fixture starts/stops NVDA, including cleanup after failures. The lane uses bundled eSpeak, disables the speech viewer/highlighter and checks loopback-only relay bindings before navigation. It does not change the user's ordinary NVDA profile or install NVDA system-wide.

The user selected eSpeak rate **30** for easier listening, lowered from 50 after the successful integration runs. November 23 successful fixture assertions used this setting; this does not replace a human assessment of listening comfort.

## Verified local environment

- Windows kernel `10.0.26300`; Chrome `157.0.8103.80`; Edge `158.0.4370.33`. Four synthetic assertions per browser passed on November 24; broader human review remains separate.
- NVDA product `2026.3`, binary `2026.3.0.58174`, asset `0.2.1-2026.3`.
- Pinned Guidepup `0.40.0`, Playwright integration `0.21.0`, setup package `0.29.3`.
- Portable asset: `%LOCALAPPDATA%\guidepup\nvda\all\0.2.1-2026.3\extracted`. Guidepup copies its settings to the adjacent `sessionUserConfig` directory.

## Fixes

1. **Startup:** The pinned release's 30-second readiness limit terminated a cold launch during initialization. A test-only, version-guarded shim allows 90 seconds without editing node_modules. Review this private compatibility hook when upgrading Guidepup. The overall test timeout is 240 seconds for bounded retries/cleanup.
2. **Foreground identity:** Playwright bringToFront alone does not reliably activate a Windows application, and the pinned Guidepup helper accepts any Chrome window. The local helper uses bounded native application switching and NVDA's spoken title to require the exact fixture window before page navigation.
3. **Reading position:** Focus the known Return link and leave NVDA focus mode before bounded heading navigation. Unrelated desktop speech is never included in errors or retained evidence.
4. **Relay:** The previously drafted scratchpad plugin is installed in the dedicated asset profile and exercised. Each test verifies only 127.0.0.1/::1 listeners and the relay owner's NVDA binary version.
5. **Dialogs:** Verify native Close, then reopen and check Escape with at most two presses. NVDA can consume the first Escape in an edit field to leave focus mode. Retain the actual count; no DOM/pointer fallback masks a keyboard failure.

## Actual assertions

| Case | Real-NVDA observation |
|---|---|
| images-described | Heading navigation speaks Image with a contextual alternative |
| dynamic-announced-status | Native activation announces Task completed while focus stays on the trigger |
| modal-managed-focus | Dialog name/role and Trail name field are spoken; native Close returns focus/speech to the trigger; bounded Escape closes the dialog |

The initial November 20 observations used fixture version 10. All three pilots passed again on fixture version 15 on November 23, along with the bounded negative status test. These are limited automated observations, not whole-criterion conformance or human usability review. The blank human-review template, workplace setup and Edge verification remain outstanding.

## Evidence

Playwright writes `test-results/nvda-run.json` and attachments under `test-results/nvda`. Successful assertions retain matching synthetic speech snippets, actual NVDA binary/asset versions, Chrome/Guidepup/Windows versions, fixture version, timestamp, relay scope and dialog observations. Raw desktop speech and personal window titles are omitted. Setup, focus and capture failures stay failed tests.

These are generated artifacts: copy required results before another command replaces test-results. This Playwright JSON is separate from the dashboard's laboratory-run import format.

Earlier November 19 attempts failed and were deferred. The user explicitly resumed testing on November 20; earlier failures remain historical setup failures.

References: [Guidepup NVDA testing](https://www.guidepup.dev/docs/screen-reader-testing/testing-nvda), [NV Access browse/focus modes](https://download.nvaccess.org/documentation/en/userGuide.html#BrowseMode), and [workplace checklist](WORK-FOLLOW-UPS.md).

## Prepared negative status regression — November 23

The optional lane now lists four tests. The new negative status test first runs an announced positive fixture, observes the unannounced fixture, then repeats the positive control. Each action keeps Guidepup capture active around external Playwright keyboard activation and at least five seconds of page/focus/status sampling; a twenty-second capture deadline prevents an indefinitely pending capture from becoming an absence result. Native NVDA focus/title probes and positive speech are required before/after observations.

The pinned client batches speech during captured actions; polling an idle spoken-phrase log is not a valid continuous observation. The helper uses the supported nvda.capture API and never nests queued NVDA commands inside it. Its eight model-only unit tests validate timing, delayed speech, focus/page/update failures, inactive capture, timeout and removal of unrelated speech. These tests are not real NVDA evidence.

To run only the prepared regression on an available unlocked desktop:

```powershell
npm run test:nvda -- --grep "negative status observation"
```

This starts the dedicated NVDA profile at the user-selected rate 30 and uses native desktop focus/keyboard probes. Early November 23 attempts stopped at native foreground readiness. After targeted focus support and an approved manual-focus setup, the negative sequence passed: both positive controls spoke and the negative case did not speak the expected status within its recorded window. Failure/setup evidence must not be relabelled as a passing negative result. Absence is bounded to the recorded capture window, not a general claim that speech can never occur. Human review entries, Edge verification and whole-criterion assessment remain outstanding.

## November 23 native foreground blocker

Real-NVDA attempts reached startup but failed the exact fixture foreground check before collecting a status window. Chrome document.hasFocus() remained true while the native foreground window did not match. A PID-and-title probe found exactly one window belonging to the launched test browser; Windows denied AppActivate/SetForegroundWindow activation. Do not classify this as a successful absence-of-announcement result.

Replaced broad application cycling with bounded activation of the exact launched browser PID and fixture title, obtained through the browser CDP process list. Both native foreground identity and NVDA spoken title must still agree. Diagnostics contain boolean flags only; unrelated desktop titles/speech are not retained. The native helper runs inline through the existing hidden PowerShell invocation without changing machine execution policy. Native test attempts and diagnostics were copied under ignored test-results/nvda-*.json before later runs.

An explicit manual-focus mode is prepared for an unlocked interactive desktop:

```powershell
$env:ACCESS_LENS_NVDA_MANUAL_FOCUS = "1"
npm run test:nvda -- --grep "negative status observation"
```

After automatic focus attempts fail, the test waits up to sixty seconds for the user to click the laboratory Chrome window. It still verifies the exact browser process/title and actual NVDA speech; manualFocusUsed is recorded in the observation. The mode was enabled for the successful runs after the user agreed to focus the test window. In the negative sequence, all three observations recorded manualFocusUsed=false: the bounded fallback wait was not entered. The user was still asked to focus Chrome, so this is not claimed as unattended execution. Successful final cleanup left no NVDA process or relay listener.

## November 23 successful verification

The bounded negative regression passed in 48.4 seconds. The announced controls before and after it captured Task completed; the unannounced fixture did not during a 5,006.9 ms post-activation observation (6,288.3 ms total capture call). Twenty-one focus samples and post-capture native/NVDA focus probes passed for that negative window. It is not a statement about speech outside the recorded window.

The three existing pilots then passed independently in 38.1 seconds: heading navigation, positive native NVDA activation/status speech, and managed dialog entry/native close/return focus/bounded Escape. All used requested eSpeak rate 30, NVDA 2026.3, Chrome 157.0.8103.80, Guidepup 0.40.0 and fixture version 15. This was one test followed by three tests, not a single four-test run.

A [sanitized historical verification record](screen-reader-tests/evidence/2026-11-23-nvda.json) preserves the four tests, allowed synthetic speech snippets, timings, environment, setup context and source-report hashes. Generated source reports remain under ignored test-results; they may be replaced by later tests. The summary does not include raw desktop speech and is not authenticated human compliance evidence. Earlier readiness failures remain recorded as failures; human review entries were not changed.


## November 24 verification

The existing real-NVDA lane passed all four tests together in 89.3 seconds against fixture version 25: heading, positive native status activation, managed dialog focus/return, and bounded negative status with speaking controls before/after. The profile remained eSpeak/en rate 30. Manual-focus mode was disabled and no user focus request was made. Exact process/title and NVDA spoken-title guards passed. Cleanup left zero NVDA processes and relay listeners.

The sanitized historical record is screen-reader-tests/evidence/2026-11-24-nvda.json, with the original source-report hash and allowed evidence attachments. Only those four assertions were exercised; this does not verify the new media, device/browser matrix, Edge or the 123 human template entries. The November 23 record remains unchanged.


### Separate Edge project — November 24

Use `npm run test:nvda` for Chrome and `npm run test:nvda:edge` for Edge. Each command prepares the same dedicated loopback profile and runs four serial tests with exact launched-process/title and spoken-title guards. The default Chrome command explicitly selects nvda-chrome; adding Edge does not silently double it. Direct use of the configuration without a project filter selects both configured projects.

The Edge run passed all four tests in 87.5 seconds against Edge 158.0.4370.33, NVDA 2026.3, Guidepup 0.40.0 and fixture version 25, at eSpeak/en rate 30. No manual-focus request was made and cleanup left zero NVDA processes/relay listeners. The separate sanitized record is screen-reader-tests/evidence/2026-11-24-nvda-edge.json. Chrome and Edge results remain distinct; human speech/usability/media evaluations are still unperformed.
