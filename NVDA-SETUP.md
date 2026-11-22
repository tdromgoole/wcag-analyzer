# Local NVDA Laboratory Setup

**Updated:** November 20, 2026

**Status:** User resumed local testing. Real NVDA heading, live-status and managed-dialog pilots passed in Chrome. Workplace human review and Edge verification remain open.

## Run the separate lane

Run `npm run test:nvda` on an unlocked interactive Windows desktop. Keep the desktop available while tests use native screen-reader keys. The command prepares the dedicated portable profile and runs headed, serial Playwright tests. Normal `npm test` and `npm run test:lab` remain browser-only.

Guidepup's fixture starts/stops NVDA, including cleanup after failures. The lane uses bundled eSpeak, disables the speech viewer/highlighter and checks loopback-only relay bindings before navigation. It does not change the user's ordinary NVDA profile or install NVDA system-wide.

The user selected eSpeak rate **30** for easier listening, lowered from 50 after the successful integration runs. It applies on the next test start; the slower rate has not yet been exercised in a real-NVDA run.

## Verified local environment

- Windows kernel `10.0.26300`; Chrome `157.0.8103.80`. Edge is not verified.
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

These are limited automated observations on fixture version 10, not whole-criterion conformance or human usability review. The blank human-review template is unchanged. Negative announcement regressions, remaining manual cases, workplace setup and Edge verification stay open.

## Evidence

Playwright writes `test-results/nvda-run.json` and attachments under `test-results/nvda`. Successful assertions retain matching synthetic speech snippets, actual NVDA binary/asset versions, Chrome/Guidepup/Windows versions, fixture version, timestamp, relay scope and dialog observations. Raw desktop speech and personal window titles are omitted. Setup, focus and capture failures stay failed tests.

These are generated artifacts: copy required results before another command replaces test-results. This Playwright JSON is separate from the dashboard's laboratory-run import format.

Earlier November 19 attempts failed and were deferred. The user explicitly resumed testing on November 20; earlier failures remain historical setup failures.

References: [Guidepup NVDA testing](https://www.guidepup.dev/docs/screen-reader-testing/testing-nvda), [NV Access browse/focus modes](https://download.nvaccess.org/documentation/en/userGuide.html#BrowseMode), and [workplace checklist](WORK-FOLLOW-UPS.md).
