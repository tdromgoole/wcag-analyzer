# Optional deeper control discovery

**Date:** November 22, 2026
**Status:** User approved optional deeper discovery on November 22; implemented as an explicit Additional checks action. Relevant implementation and validation are recorded below.

## Gap and feasibility

Phase 2.4 passive discovery recognizes native controls, declared roles, tab stops, editable regions, detectable click properties and pointer cursors. An otherwise plain element with only an addEventListener handler can be missed. Existing limitations remain explicit.

A local, read-only Chrome CDP experiment on synthetic markup found one click listener on a directly registered element. A delegated target had zero directly registered listeners; the document had the delegated listener. This establishes limited feasibility, not automatic identification of delegated controls or correct keyboard operation. No handler was invoked and no source metadata was saved.

Chrome exposes DOMDebugger through the extension debugger API. The extension already declares debugger permission for its explicitly enabled keyboard tests. See [Chrome debugger API](https://developer.chrome.com/docs/extensions/reference/api/debugger) and [DOMDebugger protocol](https://chromedevtools.github.io/devtools-protocol/tot/DOMDebugger/).

## Option A: optional deeper discovery

- Add an explicit user-started inspection action, separate from normal and browsing scans. Keep passive scanning as the default.
- Inspect a bounded set of current rendered elements for known interaction listener types, without invoking handlers or sending input. Reuse structural DOM locators.
- Return only allowlisted boolean interaction hints, counts, evaluated scope and limitations. Never persist handler descriptions, function bodies, script IDs, source filenames, line/column metadata, raw protocol responses or arbitrary listener names.
- Treat document/window delegation as unresolved scope evidence, not proof that every descendant is interactive.
- Coordinate exclusive debugger ownership with keyboard testing. Handle existing debugger/DevTools attachment, navigation, cancellation, time limits and cleanup explicitly. Do not interrupt a keyboard session to start discovery.
- Label resulting elements as candidates requiring human evaluation; never infer Pass, Fail or Not Applicable from listener presence/absence. Retain existing historical evidence and mark incomplete runs explicitly.
- Verify direct/delegated handlers, open shadow roots, bounded scope, privacy, freshness, contention and cleanup before enabling the action. Frames and inaccessible roots remain explicit gaps.

The browser's debugging UI and attachment restrictions apply. Physical input behavior and complete relevant-element enumeration remain unverified.

## Option B: retain passive discovery for now

Keep the existing explicit limitation for listener-only controls and continue other scanner/laboratory work. No debugger-based discovery or new export fields would be added.

**Recommendation:** Option A as a separate, optional action. It can improve candidate discovery while preserving ordinary scan behavior and honest coverage limits.

## Implemented behavior

Additional checks → Discover additional controls starts read-only inspection of up to 500 rendered elements (5,000 visited nodes), 100 retained candidates and a 15-second inspection window. Open shadow roots are traversed. Frames, closed roots, hidden states and delegated targets remain incomplete scope. Registered listener presence never proves activation, accessibility or conformance. Normal scans do not attach the debugger.

The worker preserves the initiating report before inspection and a new immutable report with the completed/limited/interrupted check afterward, even if the inspector closes or navigates away. Cancellation before inspection does not create a discovery record. A preservation failure is visible and does not update the current UI report. Normal explicit save/auto-save policy still controls the mutable current file. The additional technical check is additive within schema 2.1 supplementalChecks, with strict field/locator/source-scan validation. Compact bundles reconstruct it unchanged.

Debugger ownership remains reserved through cleanup. Discovery cannot overlap keyboard testing, including its pending detachment. Failed attachment does not detach another owner. Runtime references are released and the debugger detached after inspection.

Candidate hints are clickListener, pointerListener, touchListener and keyboardListener booleans. Run UUID, supporting scan UUID, timestamps, constrained status/reason, actor snapshot and scope flags are retained. The evidence ledger includes a compact control-discovery-evidence-preserved event for each preserved run variant. Historical reports are unchanged, and rescanning does not relabel older discovery as fresh.

## Verification

The full browser suite passed 309 tests before the last ledger/navigation refinements. All 52 final discovery/history/compact/keyboard checks passed afterward, including real Chrome CDP direct/open-shadow discovery, UI start/cancel, zero-candidate incomplete scope, privacy, compact event reconstruction, early navigation and exclusive cleanup. Build and whitespace checks passed. Native extension attachment/banner UI and Edge compatibility remain manual follow-ups; automated tests mock that extension API boundary.
