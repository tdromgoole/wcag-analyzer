# Access Lens — WCAG Analyzer

Load this extracted folder as an unpacked extension in Chrome or Edge. The folder root contains `manifest.json`. Open the extension toolbar action on a page you are authorized to inspect, then run a scan. Browsing-mode scans are a separate opt-in setting for explicitly granted sites.

Automated findings are a starting point. No detected violations does not establish WCAG conformance. Review the criterion checklist, scope limits, uncertain findings and manual instructions. Scan again after changing content or relevant application state. Historical locators describe the original DOM and may point elsewhere after changes.

Settings can remember a locally entered auditor first/last name. Attribution is self-declared, not authenticated identity. Scanning without a name records an unknown auditor. Earlier scan and review attribution does not change when the current profile changes.

Use Export JSON for browser downloads, or choose an evidence folder in Settings. Preserve full evidence and history, not just a current summary. Original findings and review attempts are kept separately; an interrupted action does not become a completed verification. Export/archive required evidence before clearing browser storage. No automatic retention cleanup or agency retention period is assumed.

Analysis runs locally and may transiently read DOM content or process screen pixels for supported measurements. Exported findings use approved technical fields, structural locators and page paths; query strings, fragments, credentials, page text, form values and application source/build metadata are excluded. Entered auditor names are the disclosed personal-information exception. There is no embedded AI service or scan-result upload endpoint.

Additional checks include passive candidates and separately started active tests. Active keyboard or tooltip observations require explicit preparation/start, may show a debugging banner and may run application event handlers. Keep the intended tab active, avoid competing input and use Stop to interrupt. Focus/scroll restoration cannot undo application changes. Operational completion is not a WCAG Pass.

Previous custom tooltip pairs can be suggested for the same page/state. Review both current elements and confirm again before preparing a test. Historical observations and approvals are not copied into a new scan. Compact evidence bundles open as read-only history.

If the extension is reloaded, refresh the page before reconnecting. Restore selected-folder permissions when saving is queued. Close competing debugger tools/tests before an active probe. When preservation is full or blocked, retain/export the existing evidence and resolve the stated storage/archive problem before retrying.
