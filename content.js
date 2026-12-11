(() => {
  if (globalThis.__accessLens) {
    globalThis.__accessLens();
    return;
  }
  const extensionContext = Boolean(globalThis.chrome?.runtime?.id);
  const host = document.createElement("div");
  host.id = "access-lens-extension";
  host.style.cssText =
    "all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;";
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = `<style>
    :host{color-scheme:light} *{box-sizing:border-box} button,input{font:inherit} button{cursor:pointer} button:focus-visible,input:focus-visible,a:focus-visible{outline:3px solid #146cce;outline-offset:3px}
    aside{pointer-events:auto;position:absolute;inset:0 auto 0 0;width:380px;max-width:100vw;background:#f3f5f8;color:#1b293e;font:14px/1.5 system-ui,sans-serif;box-shadow:5px 0 30px #101e3433;display:flex;flex-direction:column;border-right:1px solid #cbd3df}
    header{background:#172b48;color:white;padding:22px} .brand{font-size:24px;font-weight:750;letter-spacing:-1px} .eyebrow{font-size:10px;text-transform:uppercase;letter-spacing:2px;color:#a8c8ee} .top{display:flex;align-items:center;justify-content:space-between} .close{border:0;background:transparent;color:white;font-size:25px} header p{margin:6px 0 0;color:#c8d7eb;font-size:12px}
    .actions{display:flex;gap:8px;padding:16px 18px 10px} button.primary{background:#255caa;color:white;border:0} .actions button{padding:9px 12px;border:1px solid #c7d0df;border-radius:7px;background:white;color:#233b5d;font-weight:650} button:disabled{opacity:.5;cursor:wait}
    .meta{padding:0 20px 12px;font-size:11px;color:#53647b;overflow-wrap:anywhere} .stats{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;padding:0 18px 14px} .stat{border:1px solid #d9e0e9;border-radius:8px;background:white;text-align:left;padding:10px;color:#31435d} .stat strong{font-size:25px;display:block} .stat[aria-pressed=true]{outline:2px solid #255caa} .stat[data-kind=violations] strong{color:#b42335}.stat[data-kind=incomplete] strong{color:#956100}.stat[data-kind=passes] strong{color:#257253}
    .toolbar{display:flex;justify-content:space-between;padding:12px 20px;border-block:1px solid #dce2eb;background:white} .toolbar label{display:flex;align-items:center;gap:7px} .results{overflow:auto;flex:1;padding:16px 18px} .rule{background:white;border:1px solid #dae1eb;border-radius:8px;margin-bottom:10px;padding:12px} summary{cursor:pointer;font-weight:650} .tag{display:inline-block;font-size:10px;padding:2px 6px;background:#edf1f7;border-radius:4px;margin:7px 4px 4px 0} .rule p{font-size:12px;color:#53647b} a{color:#19549e} .node{width:100%;text-align:left;border:1px solid #dce2eb;background:#f8faff;border-radius:5px;padding:8px;margin-top:6px;color:#243b5a;overflow-wrap:anywhere;font-size:12px} .node.selected{outline:2px solid #255caa} code{display:block;white-space:pre-wrap;font:11px/1.5 monospace;max-height:80px;overflow:auto;margin-top:6px} footer{padding:12px 18px;background:white;border-top:1px solid #dae1eb;font-size:11px;color:#596b82}.status{padding:16px;background:white;border-radius:8px} .marker{pointer-events:auto;position:absolute;width:27px;height:27px;border:2px solid white;border-radius:7px;background:#b42335;color:white;box-shadow:0 1px 6px #0006;font:bold 12px system-ui;transform:translate(-50%,-50%)} .marker.review{background:#946100}.highlight{position:absolute;border:3px solid #2465bd;background:#2465bd19;pointer-events:none;border-radius:3px}
  </style><aside aria-label="Access Lens accessibility analyzer"><header><div class="top"><div><div class="eyebrow">Accessibility inspector</div><div class="brand">◉ Access Lens <span id="buildVersion" style="font-size:10px;font-weight:400">v2.4.2</span></div></div><button class="close" aria-label="Close analyzer">×</button></div><p>A clearer view of a more accessible web.</p></header><div class="actions"><button class="primary" id="scan">Scan page</button><button id="export" disabled>↓ Export JSON</button></div><div class="meta" id="meta"></div><div class="stats"></div><div class="toolbar"><strong id="viewTitle">Findings</strong><label><input id="markers" type="checkbox" checked> Page markers</label></div><div class="results" aria-live="polite"></div><footer>Automated checks are a starting point. Manual testing is required to evaluate WCAG conformance.</footer></aside><div id="overlay"></div>`;
  document.documentElement.append(host);
  const $ = (s) => root.querySelector(s);
  const collapse = document.createElement("button");
  collapse.className = "close";
  collapse.textContent = "-";
  collapse.setAttribute("aria-label", "Collapse sidebar");
  collapse.setAttribute("aria-expanded", "true");
  $(".close").before(collapse);
  const expand = document.createElement("button");
  expand.textContent = "Access Lens";
  expand.hidden = true;
  expand.style.cssText =
    "pointer-events:auto;position:absolute;top:12px;left:12px;padding:10px;background:#172b48;color:white;border:0;border-radius:6px";
  expand.setAttribute("aria-label", "Expand sidebar");
  root.append(expand);
  collapse.onclick = () => {
    $("aside").style.display = "none";
    expand.hidden = false;
    collapse.setAttribute("aria-expanded", "false");
    expand.focus();
    position();
  };
  expand.onclick = () => {
    $("aside").style.display = "";
    expand.hidden = true;
    collapse.setAttribute("aria-expanded", "true");
    collapse.focus();
    position();
  };
  const settingsButton = document.createElement("button");
  settingsButton.textContent = "Settings";
  settingsButton.id = "settings";
  $(".actions").append(settingsButton);
  const scanMode = document.createElement("select");
  scanMode.id = "scanMode";
  scanMode.setAttribute("aria-label", "Scan mode");
  for (const [value, text] of [
    ["full", "Full scan"],
    ["background", "Background scan"],
  ]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    scanMode.append(option);
  }
  scanMode.title =
    "Background scan lets you work in other tabs. Keyboard, hover/focus, viewport, zoom and capture checks need a full scan.";
  $(".actions").append(scanMode);
  const scanProgressPanel = document.createElement("div");
  scanProgressPanel.id = "scanProgressPanel";
  scanProgressPanel.hidden = true;
  scanProgressPanel.style.cssText =
    "visibility:visible;pointer-events:auto;position:fixed;top:12px;right:12px;max-width:300px;padding:12px;background:#172b48;color:white;border-radius:6px;font:13px/1.5 system-ui";
  const scanProgressLabel = document.createElement("p");
  scanProgressLabel.id = "scanProgressLabel";
  scanProgressLabel.setAttribute("role", "status");
  const scanProgress = document.createElement("progress");
  scanProgress.id = "scanProgress";
  scanProgress.setAttribute("aria-labelledby", "scanProgressLabel");
  scanProgress.style.cssText =
    "display:block;width:100%;height:16px;accent-color:#9fc3ff";
  const scanProgressHelp = document.createElement("p");
  const stopProgress = document.createElement("button");
  stopProgress.type = "button";
  stopProgress.textContent = "Stop scan";
  stopProgress.onclick = () => cancelScan();
  scanProgressPanel.append(
    scanProgressLabel,
    scanProgress,
    scanProgressHelp,
    stopProgress,
  );
  root.append(scanProgressPanel);
  function updateScanProgress(text, completed, total) {
    scanProgressLabel.textContent = text;
    if (Number.isFinite(total)) {
      scanProgress.max = total;
      scanProgress.value = completed;
      scanProgress.setAttribute(
        "aria-valuetext",
        `${completed} of ${total} stages processed`,
      );
    } else {
      scanProgress.removeAttribute("value");
      scanProgress.removeAttribute("aria-valuetext");
    }
  }
  const cancelScanButton = document.createElement("button");
  cancelScanButton.id = "cancelScan";
  cancelScanButton.textContent = "Cancel scan";
  cancelScanButton.hidden = true;
  $(".actions").append(cancelScanButton);
  $(".actions").style.flexWrap = "wrap";
  const scanNotice = document.createElement("p");
  scanNotice.id = "scanNotice";
  scanNotice.className = "meta";
  scanNotice.hidden = true;
  scanNotice.setAttribute("role", "status");
  $(".toolbar").after(scanNotice);
  const pauseButton = document.createElement("button");
  pauseButton.id = "pauseBrowsing";
  pauseButton.textContent = "Pause browsing scans";
  pauseButton.onclick = async () => {
    try {
      const result = await accessLensFeatures.sendRuntime({
        type: "access-lens-pause-toggle",
      });
      if (result.error) throw new Error();
      pauseButton.textContent = result.paused
        ? "Resume browsing scans"
        : "Pause browsing scans";
    } catch {
      saveStatus.textContent =
        "Open Settings to pause or resume browsing scans.";
    }
  };
  $(".actions").append(pauseButton);
  const saveStatus = document.createElement("div");
  saveStatus.className = "meta";
  saveStatus.id = "saveStatus";
  saveStatus.setAttribute("role", "status");
  $(".meta").after(saveStatus);
  const saveDetail = document.createElement("div");
  saveDetail.className = "meta";
  const retry = document.createElement("button");
  retry.textContent = "Retry save";
  retry.hidden = true;
  retry.style.cssText =
    "align-self:flex-start;margin:0 20px 12px;padding:7px 12px;border:1px solid #c7d0df;border-radius:6px;background:white;color:#233b5d";
  retry.onclick = () => saveReport();
  saveStatus.after(saveDetail, retry);
  const stateLabel = document.createElement("label");
  stateLabel.className = "meta";
  stateLabel.textContent = "Page state slot ";
  const stateSlot = document.createElement("select");
  stateSlot.id = "stateSlot";
  for (let i = 0; i < 10; i++) {
    const option = document.createElement("option");
    option.value = i;
    option.textContent = i === 0 ? "Automatic" : `State ${i}`;
    stateSlot.append(option);
  }
  stateLabel.append(stateSlot);
  $(".stats").before(stateLabel);
  stateSlot.onchange = () => scan();
  const workflowStatus = document.createElement("div");
  workflowStatus.className = "meta";
  stateLabel.after(workflowStatus);
  const historyConflictNotice = document.createElement("p");
  historyConflictNotice.id = "historyConflictNotice";
  historyConflictNotice.className = "meta";
  historyConflictNotice.hidden = true;
  historyConflictNotice.setAttribute("role", "status");
  const scanDetails = document.createElement("details");
  scanDetails.id = "scanDetails";
  const scanSummary = document.createElement("summary");
  const scanStatus = document.createElement("span");
  scanStatus.setAttribute("role", "status");
  scanSummary.append(
    scanStatus,
    document.createTextNode("Scan & save details"),
  );
  scanDetails.append(scanSummary);
  $(".stats").before(scanDetails);
  scanDetails.append(
    $("#meta"),
    saveStatus,
    saveDetail,
    stateLabel,
    workflowStatus,
    historyConflictNotice,
    pauseButton,
  );
  retry.style.cssText =
    "margin:0 12px 6px;padding:5px 9px;align-self:flex-start;border:1px solid #c7d0df;border-radius:5px;background:white;color:#233b5d;font-size:12px";
  scanDetails.after(retry);
  const scanFreshness = document.createElement("p");
  scanFreshness.id = "scanFreshness";
  scanFreshness.className = "meta";
  scanFreshness.hidden = true;
  scanFreshness.setAttribute("role", "status");
  retry.after(scanFreshness);
  const followupSetting = document.createElement("label");
  followupSetting.className = "meta";
  const followupEnabled = document.createElement("input");
  followupEnabled.type = "checkbox";
  followupEnabled.id = "followupEnabled";
  followupEnabled.checked = true;
  followupSetting.append(
    followupEnabled,
    document.createTextNode(
      " Observe page interactions; Full scan mode tests opened dialogs with Tab and Escape",
    ),
  );
  scanDetails.append(followupSetting);
  const followupPanel = document.createElement("section");
  followupPanel.id = "followupCheckQueue";
  followupPanel.className = "meta";
  followupPanel.hidden = true;
  scanFreshness.after(followupPanel);
  scanDetails.append(scanMode, scanFreshness);

  const reviewSaveNotice = document.createElement("p");
  reviewSaveNotice.id = "reviewSaveNotice";
  reviewSaveNotice.className = "meta";
  reviewSaveNotice.hidden = true;
  reviewSaveNotice.setAttribute("role", "status");
  scanFreshness.after(reviewSaveNotice);
  let reviewConflict = null,
    resolvingReview = false;
  const resolveReviewButton = document.createElement("button");
  resolveReviewButton.id = "resolveReviewConflict";
  resolveReviewButton.textContent = "Resolve review conflict";
  resolveReviewButton.hidden = true;
  resolveReviewButton.style.cssText = retry.style.cssText;
  retry.after(resolveReviewButton);
  resolveReviewButton.onclick = openReviewConflict;
  const statusObserver = new MutationObserver(() => {
    const message = saveStatus.textContent;
    const wizardSave = root.getElementById("wizardSaveStatus");
    if (wizardSave)
      wizardSave.textContent = message || "No save outcome recorded.";
    const conflicts = !historyConflictNotice.hidden;
    scanStatus.textContent = conflicts
      ? "Review conflicts · "
      : /Could not/.test(message)
        ? "Save failed · "
        : /queued/i.test(message)
          ? "Queued · "
          : /saved/i.test(message)
            ? "Saved · "
            : /download/i.test(message)
              ? "Download requested · "
              : "";
    scanSummary.title =
      message + (conflicts ? " " + historyConflictNotice.textContent : "");
    scanDetails.dataset.attention = String(
      conflicts || /Could not|queued/i.test(message),
    );
  });
  statusObserver.observe(saveStatus, {
    childList: true,
    subtree: true,
    characterData: true,
  });
  statusObserver.observe(historyConflictNotice, {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: ["hidden"],
  });
  $(".eyebrow").remove();
  $("header p").remove();
  $("footer").textContent = "Automated checks still need manual review.";
  const sessions = new Map();
  let scanPolicy = { staleDays: 7 },
    manualAttempt;
  let sitemapContext,
    sitemapData = { nodes: {} },
    sitemapError = "";
  let savedSiteReportResult = null,
    siteReportLoading = false,
    siteReportError = "";
  async function loadSavedSiteReport() {
    siteReportLoading = true;
    siteReportError = "";
    savedSiteReportResult = null;
    if (!disposed && view === "Site report") render();
    try {
      if (!extensionContext)
        throw new Error(
          "Choose a save folder in the installed extension’s Settings to read site reports.",
        );
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-site-report",
        address: location.origin,
      });
      if (response?.error) throw new Error(response.error);
      if (
        response?.reportType !== "site-review" ||
        response.sitePath !== location.origin
      )
        throw new Error(
          "Folder report unavailable. Choose a save folder in Settings, then refresh the report.",
        );
      savedSiteReportResult = response;
    } catch (error) {
      siteReportError = error.message;
    } finally {
      siteReportLoading = false;
      if (!disposed && view === "Site report") render();
    }
  }
  async function refreshSitemap(record = false, clear = false) {
    try {
      sitemapContext = await accessLensWorkflow.sitemap();
      const update = { nodes: sitemapContext.nodes };
      if (record && exportReport)
        Object.assign(update, {
          page: sitemapContext.current,
          state: exportReport.pageState.key,
          violations: exportReport.results.violations.reduce(
            (sum, rule) => sum + rule.nodes.length,
            0,
          ),
          review: exportReport.results.incomplete.reduce(
            (sum, rule) => sum + rule.nodes.length,
            0,
          ),
          manualFailures:
            Object.values(activeSession?.checklist || {}).filter(
              (check) =>
                check.status === "fail" ||
                check.elementReviews?.some(
                  (review) =>
                    review.scanId === exportReport.scanId &&
                    review.status === "fail",
                ),
            ).length +
            (exportReport.keyboardTest?.assessment?.status === "fail" ? 1 : 0),
          ...(await accessLensFeatures.scanMetadata(
            exportReport,
            scanPolicy.staleDays,
          )),
        });
      if (globalThis.chrome?.runtime?.id) {
        const response = await accessLensFeatures.sendRuntime({
          type: "access-lens-sitemap",
          site: sitemapContext.site,
          update,
          clear,
        });
        if (!response?.nodes || response.error) throw new Error();
        sitemapData = response;
      } else {
        if (clear) sitemapData = { nodes: {} };
        for (const node of update.nodes)
          sitemapData.nodes[node.id] = {
            ...node,
            dateAdded:
              sitemapData.nodes[node.id]?.dateAdded || new Date().toISOString(),
            states: sitemapData.nodes[node.id]?.states || {},
          };
        if (record)
          sitemapData.nodes[update.page].states[update.state] = {
            violations: update.violations,
            review: update.review,
            manualFailures: update.manualFailures,
            scannedAt: exportReport.scannedAt,
            rules: update.rules,
            patterns: update.patterns,
            limited: update.limited,
            manualStale: update.manualStale,
            wcagPending: update.wcagPending,
          };
      }
      const page = sitemapData.nodes[update.page];
      if (
        record &&
        page &&
        Object.values(page.states).every(
          (state) =>
            !state.violations &&
            !state.review &&
            !state.manualFailures &&
            !state.manualStale &&
            !(state.wcagPending ?? 60) &&
            !state.limited,
        )
      )
        page.complianceAt = exportReport.scannedAt;
      sitemapError = "";
    } catch {
      sitemapError =
        "Could not load or update the sitemap. Retry Refresh sitemap.";
    }
  }
  let activeSession,
    comparison = null,
    currentBaseline;
  function freshKeyboardRequired() {
    const run = exportReport?.keyboardTest;
    const boundaries = [
      activeSession?.keyboardRunConflict?.startedAt,
      run?.freshTraversalAfter,
      ...(activeSession?.reviewConflicts || [])
        .filter((item) => item.kind === "keyboard-run")
        .map((item) => item.startedAt),
    ]
      .map(Date.parse)
      .filter(Number.isFinite);
    return (
      boundaries.length &&
      !(
        run?.status === "completed" &&
        Date.parse(run.startedAt) > Math.max(...boundaries)
      )
    );
  }
  function refreshHistoryConflicts() {
    const active = (activeSession?.reviewConflicts || []).filter((conflict) => {
      const time = Math.max(
        ...conflict.decisions
          .map((record) => Date.parse(record.checkedAt))
          .filter(Number.isFinite),
        Date.parse(conflict.startedAt) || 0,
      );
      let record;
      if (conflict.kind === "criterion")
        record = exportReport?.manualChecks?.[conflict.checkId];
      if (conflict.kind === "element")
        record =
          conflict.scanId === exportReport?.scanId
            ? exportReport.manualChecks?.[
                conflict.checkId
              ]?.elementReviews?.find(
                (item) =>
                  item.scanId === conflict.scanId &&
                  JSON.stringify(item.target) ===
                    JSON.stringify(conflict.target),
              )
            : exportReport?.manualChecks?.[conflict.checkId];
      if (conflict.kind === "finding-verification")
        record = exportReport?.findingVerifications?.find(
          (item) => item.findingId === conflict.findingId,
        );
      if (conflict.kind === "keyboard-assessment") {
        if (
          Date.parse(exportReport?.keyboardTest?.startedAt) >
          Date.parse(conflict.startedAt)
        )
          return false;
        record =
          exportReport?.keyboardTest?.id === conflict.runId ||
          conflict.legacySubject
            ? exportReport?.keyboardTest?.assessment
            : null;
      }
      if (conflict.kind === "keyboard-run")
        return !(
          exportReport?.keyboardTest?.status === "completed" &&
          Date.parse(exportReport.keyboardTest.startedAt) > time
        );
      return !(Date.parse(record?.checkedAt) > time);
    });
    const omitted = activeSession?.reviewConflictsTruncated
      ? Math.max(
          1,
          (activeSession.reviewConflictCount || 0) -
            (activeSession.reviewConflicts?.length || 0),
        )
      : 0;
    historyConflictNotice.hidden =
      !active.length && !omitted && !freshKeyboardRequired();
    historyConflictNotice.textContent =
      active.length || omitted
        ? `${active.length + omitted} prior review conflict(s) require fresh or refreshed review; no approval was inferred. ${active
            .slice(0, 3)
            .map(
              (conflict) =>
                `${conflict.checkId || conflict.kind}: ${[...new Set(conflict.decisions.map((record) => record.status))].join(" / ")}`,
            )
            .join(
              "; ",
            )}. ${omitted ? `${omitted} additional prior conflicts are not listed; reopen the inspector after reviewing to recompute the remaining conflicts. ` : ""}Original decisions remain in evidence history.`
        : "";
    if (freshKeyboardRequired())
      historyConflictNotice.textContent +=
        " Complete a fresh keyboard traversal; selecting or reassessing earlier transcripts cannot resolve the ambiguity.";
  }
  async function remember() {
    refreshHistoryConflicts();
    if (!activeSession || !exportReport) return;
    activeSession.baseline = currentBaseline;
    sessions.set(exportFilename, activeSession);
    if (globalThis.chrome?.runtime?.id) {
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-history",
        filename: exportFilename,
        next: {
          baseline: currentBaseline,
          checklist: activeSession.checklist,
          ...(activeSession.findingVerifications
            ? { findingVerifications: activeSession.findingVerifications }
            : {}),
        },
      });
      if (response?.error) throw new Error("History unavailable");
    }
  }
  settingsButton.onclick = async () => {
    try {
      await accessLensFeatures.sendRuntime({ type: "access-lens-settings" });
    } catch {
      saveStatus.textContent =
        "Could not open Settings. Reload the extension and page.";
    }
  };
  let exportReport = null;
  let exportFilename = null;
  let report = null,
    category = "violations",
    selected = null,
    disposed = false,
    frame,
    view = "Review";
  let wizardStep = 0,
    wizardCheck = 0,
    wizardScanId = "";
  const wizardReopened = new Set();
  let reviewQueue = "issues",
    reviewKey = "",
    reviewElement = 0,
    guidedCriterion = "";
  let rescanFeedback = null,
    usabilitySession = null;
  const usabilityTasks = new Set([
    "find-issue",
    "review-candidate",
    "fix-recheck",
    "recover-save",
    "complete-process",
  ]);
  const usabilityModes = new Set([
    "Keyboard and pointer",
    "Keyboard only",
    "Screen reader",
  ]);
  const usabilityOutcomes = new Set([
    "not-recorded",
    "completed",
    "assisted",
    "blocked",
  ]);
  const usabilityValue = (control, allowed) =>
    allowed.has(control.value) ? control.value : "not-recorded";
  function measureReviewEvent(name) {
    if (usabilitySession && !usabilitySession.finishedAt)
      usabilitySession.counts[name] = (usabilitySession.counts[name] || 0) + 1;
  }
  const usabilityPanel = document.createElement("details");
  usabilityPanel.id = "usabilitySession";
  const usabilitySummary = document.createElement("summary");
  usabilitySummary.textContent = "Local review usability session";
  usabilityPanel.append(usabilitySummary);
  const usabilityHelp = document.createElement("p");
  usabilityHelp.textContent =
    "Optional task timing and action counts, held in this panel until exported or closed. No page address, page text, field values or reviewer name is recorded. Nothing is uploaded.";
  usabilityPanel.append(usabilityHelp);
  const usabilityTask = document.createElement("select");
  usabilityTask.id = "usabilityTask";
  usabilityTask.setAttribute("aria-label", "Usability task");
  for (const [value, label] of [
    ["find-issue", "Find and locate an issue"],
    ["review-candidate", "Verify and record a review"],
    ["fix-recheck", "Fix and recheck a finding"],
    ["recover-save", "Recover from a failed save"],
    ["complete-process", "Review an application process"],
  ]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    usabilityTask.append(option);
  }
  const usabilityMode = document.createElement("select");
  usabilityMode.id = "usabilityMode";
  usabilityMode.setAttribute("aria-label", "Input method");
  for (const value of [
    "Keyboard and pointer",
    "Keyboard only",
    "Screen reader",
  ]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = value;
    usabilityMode.append(option);
  }
  const usabilityOutcome = document.createElement("select");
  usabilityOutcome.id = "usabilityOutcome";
  usabilityOutcome.setAttribute("aria-label", "Usability task outcome");
  for (const [value, label] of [
    ["not-recorded", "Outcome not recorded"],
    ["completed", "Completed independently"],
    ["assisted", "Completed with help"],
    ["blocked", "Could not complete"],
  ]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    usabilityOutcome.append(option);
  }
  const usabilityStart = document.createElement("button");
  usabilityStart.id = "startUsability";
  usabilityStart.type = "button";
  usabilityStart.textContent = "Start session";
  const usabilityExport = document.createElement("button");
  usabilityExport.id = "exportUsability";
  usabilityExport.type = "button";
  usabilityExport.textContent = "Export session results";
  usabilityExport.disabled = true;
  const usabilityStatus = document.createElement("p");
  usabilityStatus.id = "usabilitySessionStatus";
  usabilityStatus.setAttribute("role", "status");
  usabilityStart.onclick = () => {
    if (usabilitySession && !usabilitySession.finishedAt) {
      usabilitySession.finishedAt = new Date().toISOString();
      usabilitySession.durationMs = Math.round(
        performance.now() - usabilitySession.clock,
      );
      delete usabilitySession.clock;
      usabilityStart.textContent = "Start another session";
      usabilityExport.disabled = false;
      usabilityTask.disabled = usabilityMode.disabled = false;
      usabilityStatus.textContent = `Session finished: ${(usabilitySession.durationMs / 1000).toFixed(1)} seconds. Select the outcome before exporting.`;
      return;
    }
    usabilitySession = {
      schemaVersion: "1.0",
      toolVersion: "2.4.2",
      startedAt: new Date().toISOString(),
      clock: performance.now(),
      task: usabilityValue(usabilityTask, usabilityTasks),
      inputMethod: usabilityValue(usabilityMode, usabilityModes),
      counts: {},
    };
    usabilityOutcome.value = "not-recorded";
    usabilityStart.textContent = "Finish session";
    usabilityExport.disabled = true;
    usabilityTask.disabled = usabilityMode.disabled = true;
    usabilityStatus.textContent =
      "Timing this task locally. Finish when the task is complete or blocked.";
  };
  usabilityExport.onclick = () => {
    if (!usabilitySession?.finishedAt) return;
    const file = {
      ...usabilitySession,
      outcome: usabilityValue(usabilityOutcome, usabilityOutcomes),
      limitations: [
        "User-recorded task outcome and local action counts; not an accessibility certification or representative performance benchmark.",
      ],
    };
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(file, null, 2)], { type: "application/json" }),
      ),
      link = document.createElement("a");
    link.href = url;
    link.download = "access-lens-usability-session.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  usabilityPanel.append(
    usabilityTask,
    usabilityMode,
    usabilityStart,
    usabilityOutcome,
    usabilityExport,
    usabilityStatus,
  );
  scanDetails.append(usabilityPanel);
  root.addEventListener(
    "click",
    (event) => {
      const button = event.target.closest?.("button");
      if (!button || button.closest("#usabilitySession")) return;
      if (button.matches("[data-queue],[data-workspace]"))
        measureReviewEvent("navigation");
      if (button.matches("[data-review-group]"))
        measureReviewEvent("group-navigation");
      if (button.matches("[data-task-navigation]"))
        measureReviewEvent("task-navigation");
      if (button.matches("[data-open-tool]")) measureReviewEvent("tool-opens");
      if (button.matches("[data-save-review]"))
        measureReviewEvent("decision-save-attempts");
      if (
        button.matches(
          '[aria-label="Next element"],[aria-label="Previous element"]',
        )
      )
        measureReviewEvent("element-navigation");
    },
    true,
  );
  root.addEventListener(
    "change",
    (event) => {
      if (
        ["reviewTask", "viewSelect", "evidenceCategory"].includes(
          event.target.id,
        )
      )
        measureReviewEvent("selection-changes");
    },
    true,
  );
  let scanController = null,
    completedStateSlot = "0";
  function cancelScan() {
    if (!scanController) return;
    scanController.abort();
    cancelScanButton.disabled = true;
    scanNotice.hidden = false;
    scanNotice.textContent =
      "Cancellation requested. Finishing the current measurement step and restoring the page…";
  }
  cancelScanButton.onclick = cancelScan;
  let attentionOnly = true,
    attentionElements = new Set(),
    attentionRuleCache = new WeakMap();
  async function auditorAttribution() {
    if (globalThis.chrome?.runtime?.id) {
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-attribution",
      });
      if (response?.error)
        throw new Error(
          "Auditor settings could not be read. Open Settings and retry.",
        );
      return accessLensAttribution(response?.attribution);
    }
    return (await globalThis.accessLensSettings?.auditor?.()) || null;
  }
  const hiddenGroups = new Set();
  const labels = {
    violations: "Issues",
    incomplete: "Needs review",
    passes: "Passed checks",
    inapplicable: "Not applicable",
  };
  const escape = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const extraStyle = document.createElement("style");
  extraStyle.textContent = `.stats{grid-template-columns:repeat(4,1fr);gap:5px}.stat{font-size:11px;padding:7px}.stat strong{font-size:23px}.tabs{display:flex;margin:0 18px;border-bottom:1px solid #ccd5e2}.tabs button{flex:1;border:0;background:transparent;padding:10px 2px;color:#455774;font-size:11px}.tabs button[aria-pressed=true]{background:white;color:#184d96;border-bottom:3px solid #255caa}.icons{display:flex;flex-wrap:wrap;gap:7px;margin:10px 0}.icon{width:27px;height:27px;border:2px solid white;outline:1px solid #c9d2df;border-radius:6px;background:#275b9a;color:white;font:bold 11px system-ui;cursor:pointer}.icon.selected{outline:3px solid #111}.features .icon{background:#356c49}.aria .icon{background:#68488c}.rule h3{font-size:14px;margin:0}.inspection-note{font-size:12px;color:#52657d;margin-bottom:12px}.element-detail{overflow-wrap:anywhere;background:#edf2f8;border-radius:6px;padding:10px;margin:10px 0}.group-toggle{display:inline-flex;gap:7px;align-items:center}.marker.features{background:#356c49}.marker.structure{background:#275b9a}.marker.aria{background:#68488c}`;
  root.append(extraStyle);
  const tabs = document.createElement("div");
  tabs.className = "tabs";
  tabs.setAttribute("aria-label", "Inspection views");
  const viewLabel = document.createElement("label");
  viewLabel.textContent = "View";
  viewLabel.htmlFor = "viewSelect";
  const viewSelect = document.createElement("select");
  viewSelect.id = "viewSelect";
  for (const [group, views] of [
    ["Review", ["Review", "Manual", "Wizard", "Changes"]],
    [
      "Test tools & evidence",
      [
        "Test tools",
        "Details",
        "Reference",
        "Order",
        "Structure",
        "Contrast",
        "Keyboard test",
        "Additional checks",
      ],
    ],
    ["Reports", ["Site report", "Sitemap"]],
  ]) {
    const options = document.createElement("optgroup");
    options.label = group;
    const labels = {
      Manual: "WCAG criterion checklist",
      Wizard: "Guided audit",
      Details: "Rule & inventory evidence",
      Reference: "Rule reference",
      Order: "Keyboard order evidence",
      Structure: "Page structure evidence",
      Contrast: "Contrast evidence",
      Changes: "Verify prior fixes",
      "Additional checks": "Additional tests & evidence",
      Sitemap: "Scanned pages",
      "Site report": "Site report",
    };
    for (const name of views) {
      const option = document.createElement("option");
      option.value = name;
      option.textContent = labels[name] || name;
      options.append(option);
    }
    viewSelect.append(options);
  }
  viewSelect.onchange = async () => {
    view = viewSelect.value;
    guidedCriterion = "";
    selected = null;
    if (["Sitemap", "Site report"].includes(view)) await refreshSitemap();
    if (!disposed) {
      if (view === "Site report") await loadSavedSiteReport();
      else render();
    }
  };
  tabs.append(viewLabel, viewSelect);
  const filterLabel = document.createElement("label");
  filterLabel.textContent = "Results";
  filterLabel.htmlFor = "findingFilter";
  const findingFilter = document.createElement("select");
  findingFilter.id = "findingFilter";
  for (const [value, text] of [
    ["attention", "Needs Attention"],
    ["all", "Show All"],
  ]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = text;
    findingFilter.append(option);
  }
  findingFilter.onchange = () => {
    attentionOnly = findingFilter.value === "attention";
    selected = null;
    render();
  };
  tabs.append(filterLabel, findingFilter);
  const evidenceCategory = document.createElement("select");
  evidenceCategory.id = "evidenceCategory";
  evidenceCategory.setAttribute("aria-label", "Evidence category");
  for (const [value, label] of [
    ["violations", "Rule failures"],
    ["incomplete", "Rule measurement gaps"],
    ["features", "Feature inventory"],
    ["alerts", "Inventory review candidates"],
    ["structure", "Structure inventory"],
    ["aria", "ARIA inventory"],
    ["passes", "Passed rule evidence"],
  ]) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    evidenceCategory.append(option);
  }
  evidenceCategory.onchange = () => {
    category = evidenceCategory.value;
    view = "Details";
    selected = null;
    render();
  };
  $(".toolbar").prepend(evidenceCategory);
  $(".toolbar").append(filterLabel, findingFilter);
  extraStyle.textContent +=
    ".tabs{flex-wrap:wrap}.tabs button{flex:1 0 23%}.actions{flex-wrap:wrap}.manual-item{display:block;margin-bottom:16px}.manual-item select{display:block;margin:6px 0}";
  extraStyle.textContent +=
    "aside{overflow-y:auto}aside>*{flex-shrink:0}.results{flex:1 0 240px}.meta:empty{display:none}";
  extraStyle.textContent +=
    ".manual-item{padding:12px;border:1px solid #dce2eb;border-radius:6px;background:white}.criterion-evidence{font-size:11px;color:#52657d} #wcagCoverageSummary{font-weight:650} .sitemap{padding-left:12px;overflow-wrap:anywhere}.sitemap ul{padding-left:16px}.sitemap li{margin:12px 0;list-style:none}.sitemap small{display:block;color:#52657d;font-size:11px}.sitemap details{font-size:11px}.sitemap-status{display:inline-block;text-align:center;min-width:20px;font-weight:800}.sitemap-status.issues{color:#b42335}.sitemap-status.clean{color:#257253}.sitemap-status.review{color:#956100}.sitemap-status.unknown{color:#53647b}";
  extraStyle.textContent += `header{padding:7px 12px}.brand{font-size:18px}.close{font-size:23px;line-height:24px}.actions{padding:8px 12px 6px;gap:6px;flex-wrap:nowrap}.actions button{padding:6px 9px;font-size:12px}.stats{gap:4px;padding:6px 12px 8px}.stat{padding:4px 7px;font-size:11px;white-space:nowrap}.stat strong{font-size:17px;display:inline;margin-right:5px}.tabs{margin:0;padding:6px 12px;gap:8px;align-items:center;flex-wrap:nowrap;border-top:1px solid #dce2eb}.tabs label{font-size:12px}.tabs select{flex:1;min-width:0;padding:5px;font:12px system-ui;border:1px solid #c7d0df;border-radius:5px;background:white;color:#233b5d}.toolbar{padding:6px 12px;font-size:12px}.results{flex:1 1 0;min-height:120px;padding:10px 12px}footer{padding:5px 12px;font-size:10px}#scanDetails{margin:0 12px;font-size:11px;max-height:30vh;overflow:auto}#scanDetails>summary{padding:4px 0;color:#53647b}#scanDetails[data-attention=true]>summary{color:#956100}#scanDetails .meta{padding:5px 0;font-size:11px}#scanDetails #pauseBrowsing{font-size:12px;padding:5px 8px;margin:4px 0 8px;border:1px solid #c7d0df;border-radius:5px;background:white;color:#233b5d}.view-help{font-size:11px;margin:0 0 8px;color:#53647b}.view-help summary{font-weight:500}.view-help p{margin:6px 0}.rule{margin-bottom:8px;padding:10px}`;
  $(".toolbar").before(tabs);
  viewLabel.textContent = "Work area";
  const workAreaHelp = document.createElement("p");
  workAreaHelp.id = "workAreaHelp";
  workAreaHelp.textContent =
    "Switch between review, test tools, evidence, and reports.";
  viewSelect.setAttribute("aria-describedby", "workAreaHelp");
  tabs.append(workAreaHelp);
  const reviewNav = document.createElement("nav");
  reviewNav.className = "review-nav";
  reviewNav.setAttribute("aria-label", "Review queues");
  tabs.before(reviewNav);
  const workspaceNav = document.createElement("nav");
  workspaceNav.className = "workspace-nav";
  workspaceNav.setAttribute("aria-label", "Workspace");
  $(".actions").after(workspaceNav);
  workspaceNav.after(tabs);
  for (const [name, label] of [
    ["Review", "Review"],
    ["Test tools", "Test tools"],
    ["Site report", "Reports"],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.workspace = name;
    button.textContent = label;
    button.onclick = () => navigateWorkspace(name);
    workspaceNav.append(button);
  }

  const pageBar = document.createElement("div");
  pageBar.id = "pageReviewBar";
  pageBar.hidden = true;
  root.append(pageBar);
  const originalCollapse = collapse.onclick,
    originalExpand = expand.onclick;
  collapse.textContent = "↙";
  collapse.title = "Focus page";
  collapse.onclick = () => {
    originalCollapse();
    updatePageBar();
    if (!pageBar.hidden)
      pageBar.querySelector("button:not(:disabled)")?.focus();
  };
  expand.onclick = () => {
    originalExpand();
    pageBar.hidden = true;
  };
  extraStyle.textContent += `
    aside{width:320px;background:#f5f7fb;font-size:13px;overflow:hidden}header{padding:12px;background:#fff;color:#18263a;border-bottom:1px solid #dce3ed}.brand{font-size:18px;letter-spacing:-.6px}.close{color:#33465f}.actions{padding:10px;gap:5px}.actions button{padding:6px;font-size:11px}#scan{background:#255bc2;color:#fff;border-color:#255bc2}#scanDetails{margin:0 10px}aside[data-review=true] .stats,aside[data-review=true] .toolbar,aside[data-review=true] #findingFilter,aside[data-review=true] label[for=findingFilter]{display:none}.tabs{order:8;border-top:1px solid #dce3ed;padding:8px 10px;background:#fff}.tabs select{max-width:250px}.review-nav{display:flex;flex-wrap:wrap;padding:4px 10px 0;gap:4px;border-bottom:1px solid #dce3ed}.review-nav button{flex:1 1 85px;border:0;border-bottom:3px solid transparent;padding:5px 3px;background:transparent;color:#52647d;font-size:12px}.review-nav button[aria-pressed=true]{color:#184d96;border-bottom-color:#255bc2;font-weight:700}.results{padding:12px 10px;min-height:0;overscroll-behavior:contain}footer{order:9}.review-summary{color:#52647d;font-size:12px;margin:0 0 10px}.review-picker{width:100%;padding:9px;border:1px solid #c7d0df;border-radius:6px;background:white;color:#18263a;font:inherit;margin-bottom:12px}.review-card{padding:14px;background:#fff;border:1px solid #dce3ed;border-radius:10px}.review-card h2{font-size:17px;line-height:1.35;margin:8px 0 12px}.review-card h3{font-size:12px;margin:16px 0 4px}.review-card p{font-size:12px;overflow-wrap:anywhere}.review-status{display:inline-block;background:#fff0f3;color:#a3293d;border-radius:4px;padding:3px 6px;font-size:11px;font-weight:700}.review-status.manual{background:#fff5df;color:#7b5100}.review-status.reviewed{background:#eaf6ef;color:#21674c}.review-card button,.review-shortcuts button,#pageReviewBar button{border:1px solid #c7d0df;background:#fff;color:#233b5d;border-radius:6px;padding:7px 9px;font:inherit}.review-card button.primary{background:#255bc2;color:white;border-color:#255bc2}.element-navigation{display:flex;align-items:center;justify-content:space-between;gap:6px;margin:10px 0}.element-navigation span{font-size:12px;font-weight:650}.review-card details{font-size:12px;border-top:1px solid #dce3ed;padding-top:10px;margin-top:14px}.review-card code{max-height:150px}.review-actions{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px}.review-shortcuts{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;font-size:11px}#pageReviewBar{pointer-events:auto;position:absolute;top:12px;left:12px;max-width:calc(100vw - 24px);padding:8px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;background:#172b48;color:white;box-shadow:0 3px 16px #101e3440;border-radius:8px;font:12px/1.4 system-ui}#pageReviewBar[hidden]{display:none}#pageReviewBar span{padding:0 4px}select:focus-visible,summary:focus-visible{outline:3px solid #146cce;outline-offset:2px}
  `;
  extraStyle.textContent +=
    ".manual-item select{width:100%;padding:8px;border:1px solid #c7d0df;border-radius:6px;background:white;color:#233b5d;font:inherit}.results>button{padding:7px 9px;border:1px solid #c7d0df;border-radius:6px;background:white;color:#233b5d;font:inherit;margin-bottom:8px}";
  let toolSearch = "";
  let layoutBatchPresentation = null;
  const layoutInstructionsOpen = new Map();
  const layoutStages = [
    ["orientation-portrait", "Portrait layout"],
    ["orientation-landscape", "Landscape layout"],
    ["reflow", "Reflow at 320px"],
    ["text-resize", "Text at 200%"],
    ["text-spacing", "Text spacing"],
  ];
  const layoutLimits = Object.fromEntries(
    layoutStages.map(([id]) => [
      id,
      { observationLimit: 100, elementLimit: 5000 },
    ]),
  );
  let layoutLimitsEdited = false;
  const layoutPreferencesReady = accessLensFeatures
    .sendRuntime({ type: "access-lens-layout-limits" })
    .then((response) => {
      if (layoutLimitsEdited) return;
      for (const [id] of layoutStages)
        for (const key of ["observationLimit", "elementLimit"]) {
          const value = response?.limits?.[id]?.[key];
          if (Number.isSafeInteger(value) && value >= 0)
            layoutLimits[id][key] = value;
        }
    })
    .catch(() => {});
  let checkLimitsEdited = false;
  const checkPreferencesReady = accessLensFeatures
    .sendRuntime({ type: "access-lens-check-limits" })
    .then((response) => {
      if (!checkLimitsEdited && globalThis.accessLensChecks)
        accessLensChecks.budgets = response?.limits || {};
    })
    .catch(() => {});
  const toolCatalog = [
    {
      id: "journey",
      name: "Record and replay a process",
      group: "Review and reporting",
      description:
        "Record a selected process without form values, scan its states, and approve each action before replay.",
      view: "Additional checks",
      anchor: "processJourney",
      criteria: [],
    },
    {
      id: "alternative-patterns",
      name: "Grouped image alternatives",
      group: "Content and media",
      description:
        "Review repeated adjacent alternatives and empty-alt images by pattern.",
      view: "Additional checks",
      anchor: "evidence-alternative-patterns",
      evidence: true,
      criteria: ["1.1.1"],
    },
    {
      id: "orientation-rules",
      name: "Orientation CSS evidence",
      group: "Layout and appearance",
      description:
        "Inspect orientation rules, hiding/rotation indicators and unreadable stylesheet limits.",
      view: "Additional checks",
      anchor: "evidence-orientation-rules",
      evidence: true,
      criteria: ["1.3.4"],
    },
    {
      id: "reading-order",
      name: "CSS reading-order observations",
      group: "Layout and appearance",
      description:
        "Find flex/grid content with CSS order changes and compare visual, DOM and keyboard sequence.",
      view: "Additional checks",
      anchor: "evidence-reading-order",
      evidence: true,
      criteria: ["1.3.2", "2.4.3"],
    },
    {
      id: "media-readiness",
      name: "Media tracks and controls",
      group: "Content and media",
      description:
        "Review caption/description track presence, loading and playback controls.",
      view: "Additional checks",
      anchor: "evidence-media-readiness",
      evidence: true,
      criteria: ["1.2.1", "1.2.2", "1.2.3", "1.2.4", "1.2.5", "1.4.2"],
    },
    {
      id: "timing-motion",
      name: "Timing and motion inventory",
      group: "Content and media",
      description:
        "Review observable animations, meta refresh and pause-control candidates.",
      view: "Additional checks",
      anchor: "evidence-timing-motion",
      evidence: true,
      criteria: ["2.2.1", "2.2.2", "2.3.1"],
    },
    {
      id: "link-cues",
      name: "Active link distinction",
      group: "Layout and appearance",
      description:
        "Compare link cues and surrounding-text contrast in normal, hover and focus states.",
      view: "Additional checks",
      anchor: "evidence-link-cues",
      evidence: true,
      criteria: ["1.4.1"],
    },
    {
      id: "keyboard-changes",
      name: "Changes during keyboard navigation",
      group: "Interaction and feedback",
      description:
        "Review focus, fragment, dialog, content and live-region changes observed while tabbing.",
      view: "Additional checks",
      anchor: "evidence-keyboard-changes",
      evidence: true,
      criteria: ["3.2.1", "4.1.3"],
    },
    {
      id: "page-set-comparison",
      name: "Compare selected pages",
      group: "Review and reporting",
      description:
        "Compare navigation, naming, help and heading patterns across pages explicitly scanned in this session.",
      view: "Additional checks",
      anchor: "evidence-page-set-comparison",
      evidence: true,
      criteria: ["2.4.2", "2.4.5", "3.2.3", "3.2.4", "3.2.6"],
    },
    {
      id: "scope-evidence",
      name: "Scope and technology inventory",
      group: "Review and reporting",
      description:
        "Review observed frames, shadow roots, media, forms and custom widgets alongside remaining scope gaps.",
      view: "Additional checks",
      anchor: "evidence-scope-evidence",
      evidence: true,
      criteria: [],
    },
    {
      id: "layout",
      name: "Layout test batch",
      group: "Layout and appearance",
      description:
        "Check orientation, narrow layouts, enlarged text and spacing, with repeated cards, rows and controls grouped in the results.",
      view: "Additional checks",
      anchor: "runLayoutBatch",
      criteria: ["1.3.4", "1.4.4", "1.4.10", "1.4.12"],
    },
    {
      id: "browser-zoom",
      name: "Real browser zoom",
      group: "Layout and appearance",
      description:
        "Inspect actual 200% and 400% browser zoom, then restore the original settings.",
      view: "Additional checks",
      anchor: "browserZoomPreview",
      criteria: ["1.4.4", "1.4.10"],
    },
    {
      id: "sampling",
      name: "Component sampling and families",
      group: "Review and reporting",
      description:
        "Explicitly approve observed populations and representative samples, and link groups across pages.",
      view: "Additional checks",
      anchor: "componentSampling",
      criteria: [],
    },
    {
      id: "contrast",
      name: "Contrast review",
      group: "Layout and appearance",
      description:
        "Inspect text contrast findings and unresolved measurements.",
      view: "Contrast",
      criteria: ["1.4.3"],
    },
    {
      id: "state-contrast",
      name: "Hover and focus contrast",
      group: "Layout and appearance",
      description:
        "Choose a control and measure its hover, focus and supported outline contrast.",
      view: "Additional checks",
      anchor: "stateContrastTarget",
      criteria: ["1.4.3", "1.4.11", "2.4.7"],
    },
    {
      id: "spacing",
      name: "Text spacing",
      group: "Layout and appearance",
      description: "Run the text-spacing measurement on its own.",
      view: "Additional checks",
      anchor: "runTextSpacing",
      criteria: ["1.4.12"],
    },
    {
      id: "reflow",
      name: "Reflow at 320px",
      group: "Layout and appearance",
      description: "Measure narrow-screen overflow and clipping on its own.",
      view: "Additional checks",
      anchor: "runReflow",
      criteria: ["1.4.10"],
    },
    {
      id: "keyboard",
      name: "Keyboard traversal",
      group: "Interaction and feedback",
      description:
        "Record real Tab navigation and automatically group focus observations.",
      view: "Keyboard test",
      anchor: "runKeyboard",
      criteria: ["2.1.1", "2.1.2", "2.4.3", "2.4.7", "2.4.11"],
    },
    {
      id: "pointer",
      name: "Pointer cancellation",
      group: "Interaction and feedback",
      description:
        "Choose a control and observe what changes before and after release.",
      view: "Additional checks",
      anchor: "pointerTarget",
      criteria: ["2.5.2"],
    },
    {
      id: "bypass",
      name: "Bypass-link behavior",
      group: "Interaction and feedback",
      description:
        "Choose a same-page link and observe activation and the next Tab.",
      view: "Additional checks",
      anchor: "bypassTarget",
      criteria: ["2.4.1", "2.4.3"],
    },
    {
      id: "feedback",
      name: "Form and status feedback",
      group: "Interaction and feedback",
      description:
        "Observe form error references and status updates as you use the page.",
      view: "Additional checks",
      anchor: "watchFeedback",
      criteria: ["3.3.1", "3.3.2", "3.3.3", "4.1.3"],
    },
    {
      id: "dialog",
      name: "Modal dialog behavior",
      group: "Interaction and feedback",
      description:
        "Open a dialog and measure focus entry, traversal, Escape and return.",
      view: "Additional checks",
      anchor: "watchDialog",
      criteria: ["2.1.2", "2.4.3", "4.1.2"],
    },
    {
      id: "tooltip",
      name: "Hover and focus content",
      group: "Interaction and feedback",
      description:
        "Choose a tooltip or popup trigger and prepare its active test.",
      view: "Additional checks",
      anchor: "runTooltip",
      criteria: ["1.4.13"],
    },
    {
      id: "discovery",
      name: "Discover interactive controls",
      group: "Interaction and feedback",
      description: "Find additional listener-based controls for review.",
      view: "Additional checks",
      anchor: "runControlDiscovery",
      criteria: ["2.1.1", "2.5.1", "2.5.7"],
    },
    {
      id: "manual",
      name: "Full checklist and scope",
      group: "Review and reporting",
      description: "Record criterion decisions and project scope reviews.",
      view: "Manual",
      criteria: [],
    },
    {
      id: "changes",
      name: "Verify prior fixes",
      group: "Review and reporting",
      description: "Compare earlier findings with the current scan.",
      view: "Changes",
      criteria: [],
    },
    {
      id: "site",
      name: "Saved site report",
      group: "Review and reporting",
      description: "Review saved pages, findings and remaining coverage gaps.",
      view: "Site report",
      criteria: [],
    },
    {
      id: "sitemap",
      name: "Page coverage",
      group: "Review and reporting",
      description: "Explore recorded pages and page states.",
      view: "Sitemap",
      criteria: [],
    },
    {
      id: "evidence",
      name: "All additional measurements and evidence",
      group: "Review and reporting",
      description:
        "Browse all measurements, run controls and their recorded observations.",
      view: "Additional checks",
      criteria: [],
    },
  ];
  for (const [id, guide] of Object.entries(
    accessLensWorkflow.reviewGuides || {},
  ))
    toolCatalog.push({
      id: "review-" + id,
      name: guide.title,
      group: "Guided evidence helpers",
      description:
        (accessLensWorkflow.checklist.find((item) => item[0] === id)?.[1] ||
          id) +
        ". Collect structural evidence and record a reviewer decision without capturing page text or field values.",
      view: "Review",
      reviewCriterion: id,
      criteria: id.startsWith("scope-") ? [] : [id],
    });
  async function navigateWorkspace(name) {
    view = name;
    guidedCriterion = "";
    selected = null;
    if (!expand.hidden) expand.onclick();
    if (["Site report", "Sitemap"].includes(name)) await refreshSitemap();
    if (disposed) return;
    if (name === "Site report") await loadSavedSiteReport();
    else render();
  }
  async function openCatalogTool(tool) {
    if (tool.reviewCriterion) {
      const queues = reviewTasks(),
        key = "criterion:" + tool.reviewCriterion,
        scopeKey = "scope:" + tool.reviewCriterion;
      const queue = Object.keys(queues).find((queue) =>
        queues[queue].some((task) => task.key === key || task.key === scopeKey),
      );
      if (queue) {
        reviewQueue = queue;
        reviewKey = queues[queue].find(
          (task) => task.key === key || task.key === scopeKey,
        ).key;
        view = "Review";
        render();
        const helper = root.querySelector(
          `[data-review-assistant="${tool.reviewCriterion}"]`,
        );
        helper?.scrollIntoView({ block: "start" });
        helper?.focus({ preventScroll: true });
        return;
      }
    }
    await navigateWorkspace(tool.view);
    if (disposed) return;
    const control =
      (tool.id === "layout" && root.getElementById("layoutBatchResults")) ||
      (tool.anchor && root.getElementById(tool.anchor));
    if (control?.id === "layoutBatchResults") focusLayoutResults();
    else if (control) {
      if (tool.evidence && control.tagName === "DETAILS") control.open = true;
      control.scrollIntoView({ block: "center" });
      control.focus({ preventScroll: true });
    } else if (tool.anchor) {
      const note = document.createElement("p");
      note.setAttribute("role", "status");
      note.textContent =
        tool.evidence && globalThis.accessLensAutomation
          ? "Choose Scan page to collect this automatic evidence, then open this tool again. Comparisons need scans of more than one selected page."
          : "This tool is unavailable in the current session. Reload the latest extension and refresh the page to load its supporting tools.";
      $(".results").prepend(note);
    }
  }
  function appendCriterionTools(container, id) {
    const tools = toolCatalog.filter(
      (tool) => tool.criteria.includes(id) && tool.reviewCriterion !== id,
    );
    if (!tools.length) return;
    const section = document.createElement("section");
    section.className = "criterion-tools";
    section.setAttribute("aria-label", "Tools for this criterion");
    const heading = document.createElement("h3");
    heading.textContent = "Tools for this check";
    section.append(heading);
    for (const tool of tools) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.openTool = tool.id;
      button.textContent = tool.name;
      button.onclick = () => openCatalogTool(tool);
      section.append(button);
    }
    container.append(section);
  }
  function renderToolCatalog(results) {
    const heading = document.createElement("h2");
    heading.textContent = "Test tools";
    results.append(heading);
    const intro = document.createElement("p");
    intro.textContent =
      "Find a test here, or open a suggested tool directly from a review task. Opening a tool shows its controls and instructions; it does not start a test.";
    results.append(intro);
    const label = document.createElement("label");
    label.htmlFor = "toolSearch";
    label.textContent = "Find a tool";
    const input = document.createElement("input");
    input.type = "search";
    input.id = "toolSearch";
    input.placeholder = "Search by task or WCAG number";
    input.value = toolSearch;
    results.append(label, input);
    const count = document.createElement("p");
    count.id = "toolSearchStatus";
    count.setAttribute("role", "status");
    results.append(count);
    const list = document.createElement("div");
    list.id = "toolCatalog";
    results.append(list);
    const update = () => {
      toolSearch = input.value;
      const query = toolSearch.trim().toLowerCase();
      list.replaceChildren();
      const matches = toolCatalog.filter((tool) =>
        [tool.name, tool.description, ...tool.criteria]
          .join(" ")
          .toLowerCase()
          .includes(query),
      );
      count.textContent = `${matches.length} tools available${query ? " matching your search" : ""}.`;
      for (const group of [...new Set(matches.map((tool) => tool.group))]) {
        const section = document.createElement("section"),
          title = document.createElement("h3");
        title.textContent = group;
        section.append(title);
        for (const tool of matches.filter((tool) => tool.group === group)) {
          const card = document.createElement("article");
          card.className = "tool-card";
          card.dataset.tool = tool.id;
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = tool.name;
          button.dataset.openTool = tool.id;
          button.onclick = () => openCatalogTool(tool);
          const description = document.createElement("p");
          description.textContent = tool.description;
          card.append(button, description);
          if (tool.criteria.length) {
            const criteria = document.createElement("small");
            criteria.textContent = "WCAG " + tool.criteria.join(", ");
            card.append(criteria);
          }
          section.append(card);
        }
        list.append(section);
      }
      if (!matches.length) {
        const empty = document.createElement("p");
        empty.textContent =
          "No matching tools. Try a task such as keyboard, pointer, form, or layout.";
        list.append(empty);
      }
    };
    input.oninput = update;
    update();
  }
  extraStyle.textContent +=
    "header{padding:8px 12px}.actions{padding:6px 10px}.review-nav{padding-top:2px}.review-nav button{padding-block:4px}#scanFreshness,#reviewSaveNotice{margin:0;padding:3px 10px;line-height:1.45}#scanNotice{margin:4px 10px;padding:0}";
  extraStyle.textContent +=
    "#followupCheckQueue{margin:0;padding:4px 10px;display:flex;align-items:center;flex-wrap:wrap;gap:6px}#followupCheckQueue[hidden]{display:none}#followupCheckQueue p{margin:0}#followupCheckQueue button{font:11px system-ui;padding:4px 6px;border:1px solid #c7d0df;border-radius:4px;background:white;color:#233b5d}#scanMode{margin:4px 0}#automaticCheckSummary{margin-top:12px;font-size:12px}#automaticCheckSummary>summary{padding:6px 0;color:#52647d}.review-picker{margin-bottom:8px;padding:7px}.results{padding-top:8px}";
  extraStyle.textContent +=
    ".stats{display:none!important}.toolbar{gap:6px;flex-wrap:wrap}.toolbar #viewTitle{display:none}#evidenceCategory,#findingFilter{min-width:0;max-width:100%;flex:1;padding:5px;border:1px solid #c7d0df;border-radius:5px;background:white;color:#233b5d;font:12px system-ui}.toolbar label{font-size:11px}.toolbar label[for=findingFilter]{flex-basis:45px}.toolbar #findingFilter{flex-basis:180px}.tabs select{max-width:none}";
  extraStyle.textContent += ".toolbar [hidden]{display:none!important}";
  extraStyle.textContent +=
    "#evidenceCategory{flex-basis:100%}.toolbar #findingFilter{flex-basis:140px}.toolbar label[for=findingFilter]{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}";
  extraStyle.textContent +=
    "#usabilitySession{font-size:12px;margin:8px 0}#usabilitySession select{display:block;width:100%;margin:6px 0;padding:5px;min-width:0;font:inherit}#usabilitySession button,#rescanOutcome button{padding:6px;border:1px solid #c7d0df;border-radius:5px;background:white;color:#233b5d;font:inherit;margin:3px 3px 3px 0}#reviewProgress,#rescanOutcome{font-size:12px;margin:8px 0;color:#31435d}#reviewProgress p,#rescanOutcome p{font-size:12px}#pageChangeReasons[open]{flex-basis:100%}#pageChangeReasons summary{font-weight:500}#reviewRepeatedGroups button{display:block;margin:6px 0}.review-card[data-outcome=measurement-incomplete] .review-status{background:#edf2f8;color:#31435d}";
  extraStyle.textContent +=
    "#auditWizard button{margin:3px;max-width:100%;white-space:normal}#auditWizard label{display:block;margin:8px 0}#wizardCheck{display:block;max-width:100%;width:100%;margin:6px 0}.review-card{min-width:0;overflow-wrap:anywhere}.review-card select{max-width:100%}.review-card fieldset{min-width:0}.tool-review-cards{display:grid;gap:8px;margin:8px 0}.tool-review-cards .review-status{color:#263d58;background:#edf2f8}";
  extraStyle.textContent +=
    ".workspace-nav{display:flex;gap:5px;padding:4px 10px;background:white;border-bottom:1px solid #dce3ed}.workspace-nav button{flex:1;min-width:0;padding:7px 4px;font:600 12px system-ui;color:#344861;background:#fff;border:1px solid #c7d0df;border-radius:6px}.workspace-nav button[aria-pressed=true]{background:#e8effc;color:#184d96;border-color:#255bc2}.review-nav[hidden]{display:none}.tool-card{border:1px solid #dce3ed;border-radius:8px;background:white;padding:12px;margin:8px 0}.tool-card button,.criterion-tools button{border:1px solid #c7d0df;border-radius:6px;background:white;color:#184d96;padding:7px 9px;font:600 12px system-ui;text-align:left}.tool-card p{font-size:12px;margin:7px 0}.tool-card small{color:#52647d}.criterion-tools{border-top:1px solid #dce3ed;padding-top:8px;margin-top:12px}.criterion-tools h3{font-size:12px;margin:0 0 6px}.criterion-tools button{display:block;margin:5px 0;max-width:100%}#toolSearch{display:block;width:100%;border:1px solid #c7d0df;border-radius:6px;padding:9px;margin:6px 0;font:inherit}.results:has(#toolCatalog) h2{font-size:18px;margin-top:0}";
  extraStyle.textContent += `
    aside{z-index:1}#pageReviewBar{z-index:2}.tabs{order:0;flex-wrap:wrap;gap:5px 8px}.tabs select{max-width:none}#workAreaHelp{flex-basis:100%;margin:0;font-size:11px;color:#52647d;line-height:1.4}
    .review-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));padding:6px 10px;gap:4px}.review-nav button{display:flex;flex-direction:column;align-items:flex-start;min-width:0;text-align:left;padding:6px;border:1px solid #dce3ed;border-radius:5px;font-size:12px;line-height:1.3}.review-nav button[aria-pressed=true]{background:#e8effc;border-color:#255bc2}.queue-count{font-size:11px;font-weight:400;margin-top:3px}
    .review-workspace,.review-task-pane,.review-detail{min-width:0}.review-task-list{display:none}.review-task-pane>label{display:block;font-size:12px;margin-bottom:4px}.review-picker{max-width:100%}.review-summary{line-height:1.5}.review-detail>.review-shortcuts{margin-bottom:10px}
    @media(min-width:1200px){
      aside[data-review-layout=true]{width:min(720px,50vw)}aside[data-review-layout=true] .review-nav{grid-template-columns:repeat(5,minmax(0,1fr))}
      aside[data-review-layout=true] .results{display:flex;flex-direction:column;overflow:hidden;min-height:0}aside[data-review-layout=true] .results>.review-summary{flex-shrink:0;margin-bottom:8px}
      .review-workspace{display:grid;grid-template-columns:minmax(175px,34%) minmax(0,1fr);gap:10px;flex:1;min-height:0}.review-task-pane,.review-detail{overflow:auto;overscroll-behavior:contain;padding:3px}.review-task-pane{border-right:1px solid #dce3ed;padding-right:10px}
      .review-task-list{display:block;margin-top:6px}.review-task-list ul{list-style:none;margin:0;padding:0}.review-task-list li{margin:0 0 5px}.review-task-list button{display:block;width:100%;text-align:left;border:1px solid #dce3ed;border-radius:6px;padding:9px;background:white;color:#233b5d;font:12px/1.5 system-ui;overflow-wrap:anywhere}.review-task-list button[aria-current=true]{background:#e8effc;border-color:#255bc2;box-shadow:inset 3px 0 #255bc2}.review-task-list small{display:block;color:#52647d;margin-top:4px}.review-card{padding:12px}.review-detail{scrollbar-gutter:stable}
    }
  `;
  extraStyle.textContent +=
    ".workspace-nav{padding-block:3px}.workspace-nav button{padding-block:5px}";
  extraStyle.textContent +=
    ".inline-review{padding:10px 0}.inline-review label{display:block;font-weight:650}.inline-review select{display:block;width:100%;margin:5px 0;padding:7px;color:#18263a;background:white;border:1px solid #c7d0df;border-radius:5px}.inline-review-status:empty{display:none}.layout-review-card{border:1px solid #c7d0df;border-radius:8px;padding:12px;margin:12px 0;background:white;min-width:0}.layout-review-card h3{font-size:16px}.layout-review-card [data-manual-status]{font-weight:650}.layout-next-step{padding:8px;background:#fff5df;color:#624600}.layout-review-card .layout-result-row{border:0;padding:0}.layout-review-card p{overflow-wrap:anywhere}";
  extraStyle.textContent +=
    ".layout-results{background:#fff;border:2px solid #8da9d8;border-radius:8px;padding:12px;margin:0 0 16px}.layout-results:focus{outline:3px solid #146cce;outline-offset:2px}.layout-results h2{font-size:18px;margin:0 0 8px}.layout-results h3{font-size:14px;margin:0 0 5px}.layout-results p{font-size:12px}.layout-result-row{padding:10px 0;border-top:1px solid #dce3ed}.layout-stage-outcome{font-weight:650;margin:5px 0}.layout-result-row small{display:block;color:#52647d;font-size:11px;overflow-wrap:anywhere}.layout-results button{border:1px solid #c7d0df;border-radius:5px;background:#f5f8ff;color:#184d96;padding:7px;margin-top:7px;font:12px system-ui}.layout-results details{margin:8px 0}";
  extraStyle.textContent +=
    ".review-assistant{border:1px solid #c7d0df;border-radius:6px;padding:10px;margin:10px 0}.review-assistant button{max-width:100%;margin:4px 3px 4px 0;white-space:normal}.review-assistant table{width:100%;font-size:11px;border-collapse:collapse;table-layout:fixed}.review-assistant th:first-child{width:25%}.review-assistant th:nth-child(2){width:40%}.review-assistant th,.review-assistant td{border:1px solid #c7d0df;padding:4px;overflow-wrap:anywhere}.review-assistant label{display:block;margin:5px 0}.review-assistant ol{padding-left:20px}";
  extraStyle.textContent +=
    ".results>*{min-width:0;max-width:100%}.results select{display:block;min-width:0;max-width:100%;width:100%;box-sizing:border-box}.results label,.layout-results{overflow-wrap:anywhere}.layout-results{min-width:0;max-width:100%}.results code{max-width:100%}";
  // Labels use only the structural locator, never page text or attribute values.
  function structuralLabel(target) {
    // Engine locators can contain IDs or classes. Derive a content-free path
    // from the live element so those values never become the visible name.
    let element = resolve(target);
    if (element) {
      const groups = [];
      let segments = [];
      while (element) {
        const parent = element.parentElement;
        const position = parent
          ? Array.prototype.indexOf.call(parent.children, element) + 1
          : 1;
        segments.unshift(`${element.localName}:nth-child(${position})`);
        if (parent) element = parent;
        else {
          groups.unshift(segments.join(" > "));
          segments = [];
          element = element.getRootNode().host || null;
        }
      }
      target = groups;
    }
    return (target || [])
      .flat(20)
      .map((part) => {
        const segments = String(part)
          .split(" > ")
          .map((segment) => {
            const match = /^([a-z][a-z0-9-]*)(?::nth-child\((\d+)\))?$/i.exec(
              segment.trim(),
            );
            return match
              ? {
                  tag: match[1],
                  label:
                    match[1] + (match[2] ? " (child " + match[2] + ")" : ""),
                }
              : { tag: "", label: "element" };
          })
          .filter((segment) => !["html", "body"].includes(segment.tag));
        if (!segments.length) return "Document";
        if (segments.length <= 4)
          return segments.map((segment) => segment.label).join(" → ");
        const landmark = segments
          .slice(0, -3)
          .findLast((segment) =>
            [
              "main",
              "header",
              "footer",
              "nav",
              "aside",
              "section",
              "form",
            ].includes(segment.tag),
          );
        return [
          landmark?.label || segments[0].label,
          "…",
          ...segments.slice(-3).map((segment) => segment.label),
        ].join(" → ");
      })
      .join(" → shadow root → ");
  }
  function measurementSummary(measurements = {}) {
    if (Number.isFinite(measurements.cssOrder))
      return (
        "CSS order " +
        measurements.cssOrder +
        " · compare visual order with DOM and keyboard order"
      );
    if (measurements.phase === "invalid-field")
      return "Invalid field observed · review its error identification and references";
    if (measurements.phase === "content-update")
      return measurements.liveRegionPresent
        ? "Updated content in a declared live region · verify announcement"
        : "Updated content without a detected live region · review whether announcement is required";
    if (measurements.phase)
      return "Observed interaction phase: " + measurements.phase;
    return (
      [
        measurements.hiddenAfterLayout && "Hidden at the tested size",
        measurements.horizontal && "Horizontal overflow or clipping",
        measurements.vertical && "Vertical clipping",
        measurements.twoDimensionalCandidate &&
          "Review two-dimensional content exception",
      ]
        .filter(Boolean)
        .join(" · ") || "Review measured layout in context"
    );
  }
  function reviewTasks() {
    const coverage = accessLensWorkflow.coverage(
      exportReport,
      scanPolicy.staleDays,
    );
    const needsCandidateReview = (check) =>
      freshnessChanged ||
      !check.criteria?.length ||
      !check.criteria.every((id) =>
        coverage.criteria.some(
          (criterion) =>
            criterion.id === id &&
            ["pass", "not-applicable"].includes(criterion.status) &&
            !criterion.automaticApplicability,
        ),
      );
    return {
      issues: [
        ...report.results.violations.map((rule) => ({
          key: "issue:" + rule.id,
          rule,
          title: rule.help,
          nodes: rule.nodes,
          status: "Detected issue",
        })),
        ...coverage.criteria
          .filter(
            (c) =>
              c.manual.status === "fail" ||
              c.manual.elementReviews?.some(
                (r) => r.scanId === exportReport.scanId && r.status === "fail",
              ),
          )
          .map((c) => ({
            key: "criterion:" + c.id,
            criterion: c,
            title: c.id + " · " + c.name,
            nodes: [],
            status: "Recorded manual failure",
          })),
      ],
      manual: [
        ...(exportReport.supplementalChecks?.automaticRun?.tests || [])
          .map((test) => accessLensFeatures.reviewRecovery(test))
          .filter(Boolean)
          .map((recovery) => ({
            key: "recovery:" + recovery.id,
            recovery,
            title:
              "Measurement recovery: " +
              accessLensFeatures.automationName(recovery.id),
            nodes: [],
            status: "Measurement incomplete — recovery needed",
          })),
        ...(exportReport.supplementalChecks?.checks || [])
          .filter(
            (check) =>
              [
                "reflow",
                "orientation-portrait",
                "orientation-landscape",
                "text-resize",
                "text-spacing",
                "form-feedback",
                "dialog-behavior",
              ].includes(check.id) &&
              needsCandidateReview(check) &&
              (check.observations?.length || check.dialogMeasurements?.length),
          )
          .map((check) => ({
            key:
              "measurement:" +
              check.id +
              (check.id === "dialog-behavior"
                ? ":" + JSON.stringify(check.target)
                : ""),
            measurement: check,
            rule: {
              id: check.id,
              help: check.name,
              description:
                check.id === "form-feedback"
                  ? "Review error identification and whether status updates need announcement. Structural observations do not prove screen-reader speech."
                  : check.id === "dialog-behavior"
                    ? "Review focus entry, containment, Escape and return to the trigger. Automated observations need contextual review."
                    : "Measurements identify candidates, not confirmed failures. Review content loss, functionality and applicable exceptions.",
              criteria: check.criteria,
              icon: "◈",
            },
            title: check.name,
            nodes: (check.id === "dialog-behavior"
              ? check.dialogMeasurements
              : check.observations
            ).map((item) => ({
              target: item.target,
              measurements: item.measurements,
              html: "",
              text: "",
            })),
            status: ["form-feedback", "dialog-behavior"].includes(check.id)
              ? "Interaction observation — review required"
              : "Layout measurement — review required",
          })),
        ...accessLensFeatures
          .keyboardReview(exportReport)
          .groups.map((rule) => ({
            key: rule.id,
            rule,
            title: rule.help,
            nodes: rule.nodes,
            status: "Keyboard observation — review required",
          })),
        ...report.results.incomplete.map((rule) => ({
          key: "gap:" + rule.id,
          rule,
          title:
            rule.id === "color-contrast"
              ? "Contrast measurement gaps"
              : rule.help,
          nodes: rule.nodes,
          status: "No failure confirmed",
        })),
        ...report.inventory.alerts.map((rule) => ({
          key: "alert:" + rule.id,
          rule,
          title: rule.help,
          nodes: rule.nodes,
          status: "Review candidate",
        })),
        ...coverage.scopeChecks
          .filter(
            (c) =>
              c.status !== "pass" &&
              (c.status !== "not-tested" || reviewAssistRecord(c.id)),
          )
          .map((c) => ({
            key: "scope:" + c.id,
            criterion: c,
            title: c.name,
            nodes: [],
            status:
              c.status === "not-tested"
                ? "Helper evidence collected — scope decision remains"
                : c.status.replaceAll("-", " "),
          })),
        ...coverage.criteria
          .filter(
            (c) =>
              !["pass", "not-applicable", "fail"].includes(c.status) &&
              (c.status !== "not-tested" ||
                c.method === "automated-and-manual"),
          )
          .map((c) => ({
            key: "criterion:" + c.id,
            criterion: c,
            title: c.id + " · " + c.name,
            nodes: [],
            status:
              c.status === "not-tested"
                ? "Automated evidence collected — manual review remains"
                : c.status.replaceAll("-", " "),
          })),
      ],
      untested: [
        ...coverage.scopeChecks
          .filter((c) => c.status === "not-tested" && !reviewAssistRecord(c.id))
          .map((c) => ({
            key: "scope:" + c.id,
            criterion: c,
            title: c.name,
            nodes: [],
            status: "Not yet evaluated",
          })),
        ...coverage.criteria
          .filter(
            (c) =>
              c.status === "not-tested" && c.method !== "automated-and-manual",
          )
          .map((c) => ({
            key: "criterion:" + c.id,
            criterion: c,
            title: c.id + " · " + c.name,
            nodes: [],
            status: "Not yet evaluated",
          })),
      ],
      automated: report.results.passes.map((rule) => ({
        key: "passed:" + rule.id,
        rule,
        title: rule.help,
        nodes: [],
        status: "Automated rule passed",
      })),
      reviewed: coverage.criteria
        .filter((c) => ["pass", "not-applicable"].includes(c.status))
        .map((c) => ({
          key: "criterion:" + c.id,
          criterion: c,
          title: c.id + " · " + c.name,
          nodes: [],
          status: c.automaticApplicability
            ? "Automatic N/A — scanned page state"
            : c.status === "pass"
              ? "Recorded pass"
              : "Recorded not applicable",
        })),
    };
  }
  function activeReviewTask() {
    return (
      exportReport &&
      reviewTasks()[reviewQueue].find((task) => task.key === reviewKey)
    );
  }
  function locateReviewElement(revealPage = false) {
    const task = activeReviewTask(),
      node = task?.nodes[reviewElement];
    selected = node || null;
    const element = node && resolve(node.target);
    element?.scrollIntoView({
      block: "center",
      inline: "center",
      behavior: "instant",
    });
    if (
      revealPage === true &&
      element &&
      expand.hidden &&
      element.getBoundingClientRect().right <=
        $("aside").getBoundingClientRect().right
    )
      collapse.onclick();
    position();
  }
  function moveReviewElement(delta) {
    const collapsed = !expand.hidden;
    const task = activeReviewTask();
    if (!task?.nodes.length) return;
    reviewElement =
      (reviewElement + delta + task.nodes.length) % task.nodes.length;
    render();
    locateReviewElement();
    updatePageBar();
    (collapsed ? pageBar : root)
      .querySelector(
        'button[aria-label="' +
          (delta > 0 ? "Next element" : "Previous element") +
          '"]',
      )
      ?.focus({ preventScroll: true });
  }
  function updatePageBar() {
    pageBar.replaceChildren();
    pageBar.hidden = expand.hidden || view !== "Review";
    expand.style.visibility = !pageBar.hidden ? "hidden" : "";
    if (pageBar.hidden) return;
    const task = activeReviewTask();
    const title = document.createElement("span");
    title.textContent = task?.nodes.length
      ? `Element ${reviewElement + 1} / ${task.nodes.length}`
      : "Access Lens";
    pageBar.append(title);
    const add = (text, label, action, disabled = false) => {
      const b = document.createElement("button");
      b.textContent = text;
      b.setAttribute("aria-label", label);
      b.disabled = disabled;
      b.onclick = action;
      pageBar.append(b);
    };
    add(
      "←",
      "Previous element",
      () => moveReviewElement(-1),
      (task?.nodes.length || 0) < 2,
    );
    add(
      "→",
      "Next element",
      () => moveReviewElement(1),
      (task?.nodes.length || 0) < 2,
    );
    add("Next item", "Next review item", () => {
      const tasks = reviewTasks()[reviewQueue],
        index = tasks.findIndex((t) => t.key === reviewKey);
      if (!tasks.length) return;
      reviewKey = tasks[(index + 1) % tasks.length].key;
      reviewElement = 0;
      render();
      locateReviewElement();
      updatePageBar();
      pageBar.querySelector('[aria-label="Next review item"]')?.focus();
    });
    add("Show review", "Show review panel", () => expand.onclick());
  }
  function openReviewTool(name, criterionId) {
    view = name;
    guidedCriterion = criterionId || "";
    selected = null;
    if (!expand.hidden) expand.onclick();
    render();
    if (criterionId) {
      const control = root.querySelector(`[data-check="${criterionId}"]`);
      control?.scrollIntoView({ block: "center" });
      control?.focus();
    }
  }
  function renderReviewNavigation(queues = reviewTasks()) {
    reviewNav.replaceChildren();
    for (const [key, label, unit] of [
      ["issues", "Detected failures", "groups"],
      ["manual", "Needs a reviewer", "tasks"],
      ["untested", "Not yet evaluated", "checks"],
      ["automated", "Automatic passes", "rules"],
      ["reviewed", "Recorded outcomes", "records"],
    ]) {
      const button = document.createElement("button");
      const name = document.createElement("span");
      name.textContent = label;
      const count = document.createElement("span");
      count.className = "queue-count";
      count.textContent = `${queues[key].length} ${queues[key].length === 1 ? unit.slice(0, -1) : unit}`;
      button.append(name, count);
      button.dataset.queue = key;
      button.setAttribute(
        "aria-pressed",
        String(view === "Review" && reviewQueue === key),
      );
      const units = {
        issues: "finding groups and recorded criterion failures",
        manual: "review tasks, including measurement recovery",
        untested: "criteria and scope checks",
        automated: "automated rules",
        reviewed: "current criterion decisions and automatic N/A results",
      };
      button.title = `${queues[key].length} ${units[key]}. Select to open this queue.`;
      button.setAttribute("aria-description", units[key]);
      button.onclick = () => {
        view = "Review";
        reviewQueue = key;
        reviewKey = "";
        reviewElement = 0;
        render();
        root.querySelector(`[data-queue="${key}"]`)?.focus();
      };
      reviewNav.append(button);
    }
  }
  let freshnessBaseline = null,
    freshnessChanged = false;
  const freshnessReasons = new Set();
  let changedReviewTargets = new Set();
  function markPageChanged(reason) {
    if (!freshnessChanged) measureReviewEvent("page-change-notices");
    freshnessChanged = true;
    freshnessReasons.add(reason);
  }
  function isInspectorNode(node) {
    const element = node?.nodeType === 1 ? node : node?.parentElement;
    return Boolean(
      element?.closest("#access-lens-extension") ||
      element?.getRootNode().host?.id === "access-lens-extension",
    );
  }
  function showScanFreshness() {
    if (!freshnessBaseline || !exportReport) return;
    const wasChanged = scanFreshness.dataset.freshness === "changed";
    scanFreshness.hidden = false;
    scanFreshness.dataset.freshness = freshnessChanged ? "changed" : "current";
    const message =
      `${freshnessBaseline.automatic ? "Automatic scan" : "Scan"} · ${new Date(exportReport.scannedAt).toLocaleString()}` +
      (freshnessChanged ? ". Page changed — scan again." : "");
    if (scanFreshness.textContent !== message)
      scanFreshness.textContent = message;
    scanFreshness.title = freshnessChanged
      ? "The page changed after this scan. Choose Scan page to refresh the findings."
      : "Showing the completed scan for this page state.";
    if (freshnessChanged && !wasChanged) {
      if (exportReport.supplementalChecks)
        exportReport.supplementalChecks.applicabilityInvalidatedAt =
          new Date().toISOString();
      if (view === "Wizard" || view === "Review") render();
    }
  }
  let followupBaseline = null,
    followupTimer = null,
    followupChanges = new Set(),
    followupOverflow = false,
    followupStructureChanged = false,
    followupActive = false,
    followupQueued = false,
    followupDialogs = new Set(),
    followupDialog = null,
    followupTrigger = null,
    followupTriggerAt = 0;
  function visibleFollowupDialogs() {
    return new Set(
      (globalThis.accessLensChecks?.elements().elements || []).filter(
        (element) => {
          if (!element.matches('dialog,[role="dialog"],[role="alertdialog"]'))
            return false;
          const rect = element.getBoundingClientRect(),
            style = getComputedStyle(element);
          return (
            rect.width > 0 &&
            rect.height > 0 &&
            style.visibility === "visible" &&
            Number(style.opacity) > 0 &&
            (element.matches("dialog:modal") ||
              element.getAttribute("aria-modal") === "true")
          );
        },
      ),
    );
  }
  function renderFollowupQueue() {
    followupPanel.replaceChildren();
    followupPanel.hidden = !followupQueued && !followupDialog;
    if (followupPanel.hidden) return;
    const message = document.createElement("p");
    message.setAttribute("role", "status");
    message.textContent = "Page changed";
    message.title =
      "Form errors and status updates are observed automatically without reading text or field values.";
    followupPanel.append(message);
    const rescan = document.createElement("button");
    rescan.type = "button";
    rescan.id = "scanChangedState";
    rescan.textContent = "Scan changed state";
    rescan.onclick = () => scan();
    followupPanel.append(rescan);
    if (freshnessReasons.size) {
      const details = document.createElement("details");
      details.id = "pageChangeReasons";
      const summary = document.createElement("summary");
      summary.textContent = "Why?";
      summary.setAttribute("aria-label", "What changed?");
      details.append(summary);
      const reason = document.createElement("p");
      reason.textContent =
        [...freshnessReasons].join(" · ") +
        `. ${changedReviewTargets.size} recorded review target(s) touched or no longer locatable. Other findings may also be affected by layout or shared styles; refresh the full page state.`;
      details.append(reason);
      followupPanel.append(details);
    }
    if (followupDialog) {
      const dialog = document.createElement("button");
      dialog.type = "button";
      dialog.id = "testQueuedDialog";
      dialog.textContent = "Test opened dialog (Tab and Escape)";
      dialog.disabled = !extensionContext;
      dialog.onclick = async () => {
        const selection = followupDialog;
        followupDialog = null;
        renderFollowupQueue();
        await runDialogWatch(selection);
      };
      followupPanel.append(dialog);
    }
  }
  function resetFollowupObservation() {
    clearTimeout(followupTimer);
    followupTimer = null;
    followupChanges.clear();
    followupOverflow = false;
    followupStructureChanged = false;
    followupQueued = false;
    followupDialog = null;
    followupTrigger = null;
    followupTriggerAt = 0;
    followupBaseline =
      globalThis.accessLensChecks?.feedbackStructure?.() || null;
    followupDialogs = visibleFollowupDialogs();
    renderFollowupQueue();
  }
  function scheduleFollowup(records = []) {
    if (
      !followupEnabled.checked ||
      !followupBaseline ||
      scanController ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      globalThis.__accessLensMeasuring ||
      globalThis.__accessLensScanLock
    )
      return;
    for (const record of records) {
      if (
        ["childList", "attributes", "characterData"].includes(record.type) &&
        !isInspectorNode(record.target)
      )
        followupStructureChanged = true;
      const element =
        record.target?.nodeType === 1
          ? record.target
          : record.target?.parentElement;
      if (element && !isInspectorNode(element)) {
        if (followupChanges.size < 5000) followupChanges.add(element);
        else followupOverflow = true;
      }
    }
    clearTimeout(followupTimer);
    followupTimer = setTimeout(collectFollowup, 500);
  }
  async function collectFollowup() {
    followupTimer = null;
    if (
      disposed ||
      !exportReport ||
      !followupEnabled.checked ||
      !followupBaseline
    )
      return;
    if (
      followupActive ||
      scanController ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    ) {
      followupTimer = setTimeout(collectFollowup, 500);
      return;
    }
    const snapshot = exportReport,
      address = location.href;
    followupActive = true;
    try {
      const changes = followupChanges,
        structureChanged = followupStructureChanged;
      followupChanges = new Set();
      followupStructureChanged = false;
      const evidence = accessLensChecks.feedbackStructureEvidence(
        followupBaseline,
        changes,
      );
      followupBaseline = evidence.after;
      const dialogs = visibleFollowupDialogs(),
        opened = [...dialogs].find((element) => !followupDialogs.has(element));
      followupDialogs = dialogs;
      if (opened)
        followupDialog = {
          target: accessLensChecks.target(opened),
          triggerTarget:
            followupTrigger?.isConnected &&
            Date.now() - followupTriggerAt < 5000
              ? accessLensChecks.target(followupTrigger)
              : null,
        };
      if (followupDialog && !dialogs.has(resolve(followupDialog.target)))
        followupDialog = null;
      followupQueued =
        followupQueued || structureChanged || evidence.observations.length > 0;
      renderFollowupQueue();
      if (evidence.observations.length) {
        const prior = snapshot.supplementalChecks.checks.find(
            (check) => check.id === "form-feedback",
          ),
          all = new Map();
        for (const item of [
          ...(prior?.observations || []),
          ...evidence.observations,
        ])
          all.set(JSON.stringify([item.target, item.measurements.phase]), item);
        const cap =
            accessLensChecks.budget("feedback").observationLimit || Infinity,
          items = [...all.values()],
          now = new Date().toISOString();
        const truncated = Boolean(
          prior?.truncated ||
          evidence.truncated ||
          followupOverflow ||
          items.length > cap,
        );
        followupOverflow = false;
        const check = {
          id: "form-feedback",
          name: "Form errors and status feedback",
          criteria: ["3.3.1", "3.3.2", "3.3.3", "4.1.3"],
          recordedAt: prior?.recordedAt || now,
          finishedAt: now,
          status: truncated ? "limited" : "completed-for-scope",
          reason: "observed-dom-updates",
          reviewRequired: true,
          completeEnumeration: false,
          observationLimit:
            accessLensChecks.budget("feedback").observationLimit,
          elementLimit: accessLensChecks.budget("feedback").elementLimit,
          inspectedElements: evidence.inspectedElements,
          truncated,
          observations: items.slice(0, cap),
        };
        snapshot.supplementalChecks.checks = snapshot.supplementalChecks.checks
          .filter((item) => item.id !== "form-feedback")
          .concat(check);
        snapshot.wcagCoverage = accessLensWorkflow.coverage(
          snapshot,
          scanPolicy.staleDays,
        );
        const scroll = $(".results").scrollTop;
        render();
        $(".results").scrollTop = scroll;
        await refreshSitemap(true);
        if (snapshot === exportReport && address === location.href)
          await saveReport(true, true);
      }
      if (
        !disposed &&
        followupDialog &&
        snapshot === exportReport &&
        address === location.href &&
        scanMode.value === "full" &&
        globalThis.accessLensDialogs &&
        extensionContext &&
        document.visibilityState === "visible" &&
        document.hasFocus()
      ) {
        const selection = followupDialog;
        followupDialog = null;
        renderFollowupQueue();
        await runDialogWatch(selection);
        followupDialogs = visibleFollowupDialogs();
        followupBaseline = accessLensChecks.feedbackStructure();
      }
    } catch {
      if (!disposed) {
        followupQueued = true;
        renderFollowupQueue();
      }
    } finally {
      followupActive = false;
    }
  }
  const rememberFollowupTrigger = (event) => {
    if (
      !event.isTrusted ||
      event
        .composedPath()
        .some((node) => node?.id === "access-lens-extension") ||
      (event.type === "keydown" && !["Enter", " "].includes(event.key))
    )
      return;
    followupTrigger =
      event
        .composedPath()
        .find(
          (node) =>
            node instanceof Element &&
            node.matches(
              'button,a[href],input,select,textarea,[tabindex],[role="button"],[role="link"]',
            ),
        ) || null;
    followupTriggerAt = Date.now();
  };
  document.addEventListener("pointerdown", rememberFollowupTrigger, true);
  document.addEventListener("keydown", rememberFollowupTrigger, true);
  followupEnabled.onchange = () => {
    if (followupEnabled.checked) resetFollowupObservation();
    else {
      clearTimeout(followupTimer);
      followupChanges.clear();
      followupDialog = null;
      followupQueued = false;
      renderFollowupQueue();
    }
  };
  function checkScanFreshness() {
    if (
      !freshnessBaseline ||
      scanController ||
      globalThis.__accessLensScanLock ||
      globalThis.__accessLensMeasuring
    )
      return;
    if (location.href !== freshnessBaseline.address)
      markPageChanged("Page address changed");
    if (
      innerWidth !== freshnessBaseline.width ||
      innerHeight !== freshnessBaseline.height
    )
      markPageChanged("Viewport size changed");
    showScanFreshness();
  }
  function watchFreshnessTree(scope) {
    freshnessObserver.observe(scope, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeOldValue: true,
      characterDataOldValue: true,
    });
    if (scope.shadowRoot && !isInspectorNode(scope))
      watchFreshnessTree(scope.shadowRoot);
    for (const element of scope.querySelectorAll("*"))
      if (!isInspectorNode(element) && element.shadowRoot)
        watchFreshnessTree(element.shadowRoot);
  }
  const freshnessObserver = new MutationObserver((records) => {
    if (
      !freshnessBaseline ||
      scanController ||
      globalThis.__accessLensScanLock ||
      globalThis.__accessLensMeasuring
    )
      return;
    const effective = accessLensFeatures.effectivePageMutations(
      records,
      isInspectorNode,
    );
    const changedElements = [];
    for (const record of effective) {
      markPageChanged(
        record.type === "childList"
          ? "Content added, removed or reordered"
          : record.type === "characterData"
            ? "Page text changed"
            : "Element appearance or behavior changed",
      );
      changedElements.push(
        record.target.nodeType === 1
          ? record.target
          : record.target.parentElement,
      );
    }
    if (effective.length) {
      const nodes = new Map(
        Object.values(reviewTasks())
          .flatMap((tasks) => tasks.flatMap((task) => task.nodes))
          .map((node) => [JSON.stringify(node.target), node]),
      );
      for (const [key, node] of nodes) {
        const element = resolve(node.target);
        if (
          !element ||
          changedElements.some(
            (changed) =>
              changed &&
              (changed === element ||
                changed.contains(element) ||
                element.contains(changed)),
          )
        )
          changedReviewTargets.add(key);
      }
    }
    for (const record of records)
      if (record.type === "childList")
        for (const node of record.addedNodes)
          if (node.nodeType === 1 && !isInspectorNode(node))
            watchFreshnessTree(node);
    if (effective.length) scheduleFollowup(effective);
    showScanFreshness();
  });
  function watchScanFreshness(automatic) {
    freshnessObserver.disconnect();
    freshnessChanged = false;
    freshnessReasons.clear();
    changedReviewTargets = new Set();
    freshnessBaseline = {
      automatic,
      address: location.href,
      width: innerWidth,
      height: innerHeight,
    };
    watchFreshnessTree(document.documentElement);
    showScanFreshness();
    resetFollowupObservation();
  }
  const onFreshnessInput = (event) => {
    if (
      !freshnessBaseline ||
      event
        .composedPath()
        .some((node) => node.id === "access-lens-extension") ||
      scanController ||
      globalThis.__accessLensMeasuring
    )
      return;
    markPageChanged("Form or control value changed");
    scheduleFollowup([
      {
        target:
          event.composedPath().find((node) => node instanceof Element) ||
          event.target,
      },
    ]);
    showScanFreshness();
  };
  window.addEventListener("input", onFreshnessInput, true);
  window.addEventListener("change", onFreshnessInput, true);
  const freshnessTimer = setInterval(checkScanFreshness, 1000);
  const pendingReviewSaves = new Set();
  async function recordInlineDecision(id, status, suggestionId) {
    const snapshot = exportReport,
      session = activeSession;
    const attribution = await auditorAttribution();
    if (
      snapshot !== exportReport ||
      session !== activeSession ||
      $("#scan").disabled
    )
      throw new Error(
        "The scan changed. Review the current result before saving.",
      );
    let applicabilityDecision;
    if (suggestionId) {
      const current = accessLensWorkflow
        .coverage(snapshot, scanPolicy.staleDays)
        .criteria.find((criterion) => criterion.id === id);
      if (
        freshnessChanged ||
        status !== "not-applicable" ||
        current?.applicabilitySuggestion?.id !== suggestionId
      )
        throw new Error(
          "The applicability evidence changed. Scan again before confirming N/A.",
        );
      applicabilityDecision = accessLensApplicabilityDecision({
        suggestionId,
        reasonCode: "auditor-confirmed-not-applicable",
        scanId: snapshot.scanId,
      });
    }
    session.checklist[id] = {
      status,
      checkedAt: new Date().toISOString(),
      attribution,
      ...(applicabilityDecision ? { applicabilityDecision } : {}),
      ...(session.checklist[id]?.elementReviews
        ? { elementReviews: session.checklist[id].elementReviews }
        : {}),
    };
    snapshot.manualChecks = session.checklist;
    snapshot.wcagCoverage = accessLensWorkflow.coverage(
      snapshot,
      scanPolicy.staleDays,
    );
    renderReviewNavigation();
    await remember();
    if (snapshot !== exportReport) return { changed: true };
    await refreshSitemap(true);
    if (snapshot !== exportReport) return { changed: true };
    const saved = await saveReport(true, true);
    if (!saved || (saved.error && !saved.queued))
      throw new Error(
        "The decision is in this panel, but saving failed. Use Retry save before closing.",
      );
    return saved;
  }
  function appendInlineReview(container, id, onSaved, context = "") {
    const selector = context
      ? `[data-inline-context="${context}"]`
      : `[data-inline-review="${id}"]`;

    const controls = document.createElement("div");
    controls.className = "inline-review";
    controls.dataset.inlineReview = id;
    if (context) controls.dataset.inlineContext = context;
    const label = document.createElement("label");
    label.textContent = "Your manual review ";
    const select = document.createElement("select");
    select.dataset.manualDecision = id;
    select.setAttribute(
      "aria-label",
      `Manual review for ${accessLensWorkflow.criteria.find((criterion) => criterion.id === id)?.title || id}`,
    );
    for (const [value, text] of [
      ["not-tested", "Not reviewed yet"],
      ["pass", "Pass"],
      ["fail", "Fail"],
      ["not-applicable", "Not applicable"],
    ]) {
      if (id.startsWith("scope-") && value === "not-applicable") continue;
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      select.append(option);
    }
    select.value = activeSession.checklist[id]?.status || "not-tested";
    label.append(select);
    controls.append(label);
    const save = document.createElement("button");
    save.type = "button";
    save.dataset.saveReview = id;
    save.dataset.layoutReview = id;
    save.textContent = "Save review";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.className = "inline-review-status";
    select.disabled = save.disabled = pendingReviewSaves.has(id);
    let confirmedSuggestion;
    save.onclick = async () => {
      if (pendingReviewSaves.has(id)) return;
      pendingReviewSaves.add(id);
      reviewSaveNotice.hidden = true;
      select.disabled = save.disabled = true;
      status.textContent = "Saving review…";
      try {
        const result = await recordInlineDecision(
          id,
          select.value,
          confirmedSuggestion,
        );
        if (disposed) return;
        if (result.changed) {
          status.textContent = "The scan changed. Open the current result.";
          return;
        }
        const scroll = $(".results").scrollTop;
        onSaved?.();
        const current = root.querySelector(selector);
        if (current) {
          current.querySelector('[role="status"]').textContent = result.queued
            ? "Review recorded and queued locally. Restore folder access to finish saving."
            : "Review recorded.";
          current.querySelector("select").focus({ preventScroll: true });
          $(".results").scrollTop = scroll;
        } else {
          reviewSaveNotice.hidden = false;
          reviewSaveNotice.textContent =
            "Manual review saved. Choose the next pending check.";
        }
      } catch (error) {
        measureReviewEvent("decision-save-errors");
        const target =
          root.querySelector(selector)?.querySelector('[role="status"]') ||
          status;
        target.textContent =
          error.message ||
          "The review could not be saved. Check Settings and retry.";
      } finally {
        confirmedSuggestion = undefined;
        pendingReviewSaves.delete(id);
        select.disabled = save.disabled = false;
        const current = root.querySelector(`[data-inline-review="${id}"]`);
        if (current) {
          current.querySelector("select").disabled = false;
          current.querySelector("button").disabled = false;
        }
      }
    };
    controls.append(save, status);
    const criterion = accessLensWorkflow
      .coverage(exportReport, scanPolicy.staleDays)
      .criteria.find((item) => item.id === id);
    const suggestion = criterion?.applicabilitySuggestion;
    if (
      suggestion &&
      !freshnessChanged &&
      !["pass", "not-applicable"].includes(criterion.status)
    ) {
      const hint = document.createElement("p");
      hint.dataset.applicabilityHint = id;
      hint.textContent =
        accessLensWorkflow.applicabilitySources[suggestion.id].instruction;
      const confirm = document.createElement("button");
      confirm.type = "button";
      confirm.dataset.confirmInlineApplicability = id;
      confirm.textContent = "Confirm N/A for this criterion";
      confirm.disabled = pendingReviewSaves.has(id);
      confirm.onclick = () => {
        if (pendingReviewSaves.has(id)) return;
        confirmedSuggestion = suggestion.id;
        select.value = "not-applicable";
        save.click();
      };
      controls.append(hint, confirm);
    }
    container.append(controls);
  }
  function renderAutomaticCheckResults(container, run) {
    if (!run) return;
    const section = document.createElement("section");
    section.id = "automaticCheckResults";
    const heading = document.createElement("h3");
    heading.textContent = `Additional automatic checks: ${run.tests.length} groups`;
    section.append(heading);
    const ruleCount = new Set(
      Object.values(exportReport.results || {})
        .flat()
        .map((rule) => rule.id),
    ).size;
    const ruleSummary = document.createElement("p");
    ruleSummary.dataset.pageRuleSummary = "true";
    ruleSummary.textContent = `Page-rule scan: ${ruleCount} rules reported separately. The groups below contain additional measurements; they are not the total number of tests. Dialog and feedback observations collected afterward appear in Needs review.`;
    section.append(ruleSummary);
    for (const [status, label, explanation] of [
      [
        "completed",
        "Complete",
        "Finished within the measured scope. This does not establish a WCAG pass.",
      ],
      [
        "limited",
        "Limited",
        "Useful evidence was collected, but limits, verification gaps or contextual review remain.",
      ],
      [
        "interrupted",
        "Interrupted",
        "Stopped before finishing. Review the reason and retry when ready.",
      ],
      [
        "unavailable",
        "Unavailable",
        "These checks need a full, focused scan or an available test driver.",
      ],
    ]) {
      const tests = run.tests.filter((test) => test.status === status);
      if (!tests.length && status === "unavailable") continue;
      const group = document.createElement("details");
      group.dataset.automaticStatus = status;
      const summary = document.createElement("summary");
      summary.textContent = `${label} (${tests.length})`;
      group.append(summary);
      const help = document.createElement("p");
      help.textContent = tests.length
        ? explanation
        : "No checks in this group.";
      group.append(help);
      for (const test of tests) {
        const row = document.createElement("p");
        row.dataset.automaticCheck = test.id;
        const name = document.createElement("strong");
        name.textContent = accessLensFeatures.automationName(test.id);
        row.append(name);
        const reason = document.createElement("span");
        reason.style.display = "block";
        reason.textContent =
          `${label}: ` +
          (test.reason || "No further detail recorded").replaceAll("-", " ");
        row.append(reason);
        if (status !== "completed") {
          const retryCheck = document.createElement("button");
          retryCheck.type = "button";
          retryCheck.dataset.retryAutomatic = test.id;
          retryCheck.textContent = freshnessChanged
            ? "Scan changed state and recheck"
            : "Retry this check";
          retryCheck.setAttribute(
            "aria-label",
            (freshnessChanged ? "Scan changed state and recheck " : "Retry ") +
              accessLensFeatures.automationName(test.id),
          );
          retryCheck.onclick = () => retryAutomaticChecks([test.id]);
          row.append(retryCheck);
        }
        group.append(row);
      }
      section.append(group);
    }
    container.append(section);
  }
  const reviewAssistBusy = new Set(),
    reviewAssistErrors = new Map(),
    supportChoice = ["Chrome", "Keyboard only", "Not tested"];
  let reviewAssistWatcher = null;
  function reviewAssistRecord(id) {
    return exportReport?.supplementalChecks?.checks?.find(
      (check) => check.id === "review-helper-" + id,
    );
  }
  async function storeReviewAssist(check, snapshot = exportReport) {
    if (disposed || snapshot !== exportReport)
      throw new Error("The scan changed. Collect evidence again.");
    snapshot.supplementalChecks.checks = snapshot.supplementalChecks.checks
      .filter((item) => item.id !== check.id)
      .concat(check);
    snapshot.wcagCoverage = accessLensWorkflow.coverage(
      snapshot,
      scanPolicy.staleDays,
    );
    const helperId = check.id.slice("review-helper-".length);
    if (
      view === "Review" &&
      ["criterion:" + helperId, "scope:" + helperId].includes(reviewKey)
    ) {
      const queues = reviewTasks(),
        queue = Object.keys(queues).find((queue) =>
          queues[queue].some((task) => task.key === reviewKey),
        );
      if (queue) reviewQueue = queue;
    }
    await refreshSitemap(true);
    if (snapshot === exportReport && !disposed) {
      const saved = await saveReport(true, true);
      if (!saved || (saved.error && !saved.queued))
        throw new Error(
          "Evidence remains in this panel, but saving failed. Retry or export JSON.",
        );
    }
  }
  async function collectReviewAssist(id, inspectListeners = false) {
    if (
      !exportReport ||
      scanController ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      globalThis.__accessLensScanLock ||
      reviewAssistBusy.has(id)
    )
      return;
    const snapshot = exportReport;
    reviewAssistBusy.add(id);
    reviewAssistErrors.delete(id);
    render();
    try {
      if (id.startsWith("scope-")) await refreshSitemap();
      if (id === "scope-processes" && extensionContext)
        await journeyMessage("status");
      let listenerInventory;
      if (inspectListeners) {
        const response = await accessLensFeatures.sendRuntime({
          type: "access-lens-control-discovery",
          action: "inventory",
          filename: exportFilename,
          report: snapshot,
        });
        if (response?.error || !response?.inventory)
          throw new Error(
            response?.error || "Listener inspection unavailable.",
          );
        listenerInventory = response.inventory;
      }
      if (snapshot !== exportReport || disposed) return;
      const check = accessLensChecks.reviewAssistant(id, {
        report: snapshot,
        sitemap: sitemapData,
        journey: processJourney,
        listenerInventory,
      });
      if (
        inspectListeners &&
        listenerInventory.status !== "completed-for-scope"
      ) {
        check.status = "limited";
        reviewAssistErrors.set(
          id,
          "Listener inspection was interrupted. Counts are partial; retry when ready.",
        );
      }
      if (id === "scope-support")
        check.observations.push(
          ...(reviewAssistRecord(id)?.observations || []).filter(
            (item) => item.measurements.phase === "support-result",
          ),
        );
      await storeReviewAssist(check, snapshot);
      return check;
    } catch (error) {
      reviewAssistErrors.set(
        id,
        error.message ||
          "Evidence collection could not finish. Retry when ready.",
      );
    } finally {
      reviewAssistBusy.delete(id);
      if (!disposed) render();
    }
  }
  async function recordSupportCombination(browser, technology, outcome) {
    if (
      !exportReport ||
      scanController ||
      reviewAssistBusy.has("scope-support")
    )
      return;
    const snapshot = exportReport,
      check = structuredClone(
        reviewAssistRecord("scope-support") ||
          accessLensChecks.reviewAssistant("scope-support", {
            report: snapshot,
            sitemap: sitemapData,
          }),
      );
    const rows = check.observations.filter(
      (item) =>
        item.measurements.phase === "support-result" &&
        !(
          item.measurements.browserFamily === browser &&
          item.measurements.assistiveTechnology === technology
        ),
    );
    rows.push({
      target: ["html:nth-child(1)"],
      measurements: {
        phase: "support-result",
        browserFamily: browser,
        assistiveTechnology: technology,
        reviewOutcome: outcome,
        observedAt: new Date().toISOString(),
      },
    });
    check.observations = check.observations
      .filter((item) => item.measurements.phase !== "support-result")
      .concat(rows);
    check.finishedAt = new Date().toISOString();
    check.observationLimit = 0;
    check.observations.find(
      (item) => item.measurements.phase === "review-summary",
    ).measurements.supportObservationCount = rows.length;
    reviewAssistBusy.add("scope-support");
    try {
      await storeReviewAssist(check, snapshot);
    } catch {
      reviewAssistErrors.set(
        "scope-support",
        "The matrix could not be saved. Retry or export JSON.",
      );
    } finally {
      reviewAssistBusy.delete("scope-support");
      if (!disposed) render();
    }
  }
  function startShortcutObservation() {
    if (
      reviewAssistWatcher ||
      !exportReport ||
      scanController ||
      globalThis.__accessLensScanLock
    )
      return;
    const snapshot = exportReport,
      stats = {
        observedCharacterEvents: 0,
        preventedCharacterEvents: 0,
        focusChangeEvents: 0,
        domChangeEvents: 0,
      },
      timers = new Set();
    let done = false,
      version = 0;
    const observer = new MutationObserver((records) => {
      if (records.some((record) => !isInspectorNode(record.target))) version++;
    });
    observer.observe(document.documentElement, {
      subtree: true,
      childList: true,
      attributes: true,
      characterData: true,
    });
    const clean = () => {
      done = true;
      clearTimeout(timeout);
      for (const timer of timers) clearTimeout(timer);
      observer.disconnect();
      document.removeEventListener("keydown", onKey, true);
      notice.remove();
      if (reviewAssistWatcher === watcher) reviewAssistWatcher = null;
    };
    const finish = async (timedOut) => {
      if (done) return;
      clean();
      if (disposed || snapshot !== exportReport) return;
      const check = structuredClone(
        reviewAssistRecord("2.1.4") ||
          accessLensChecks.reviewAssistant("2.1.4", { report: snapshot }),
      );
      check.observations = check.observations
        .filter((item) => item.measurements.phase !== "shortcut-observation")
        .concat({
          target: ["html:nth-child(1)"],
          measurements: { phase: "shortcut-observation", ...stats },
        });
      check.finishedAt = new Date().toISOString();
      check.status = timedOut ? "limited" : "completed-for-scope";
      check.reason = timedOut
        ? "observation-time-limit"
        : "reviewer-finished-observation";
      try {
        await storeReviewAssist(check, snapshot);
      } catch {
        reviewAssistErrors.set(
          "2.1.4",
          "Shortcut observations could not be saved. Retry or export JSON.",
        );
      }
      if (!disposed) render();
    };
    const onKey = (event) => {
      if (
        done ||
        scanController ||
        globalThis.__accessLensScanLock ||
        !event.isTrusted ||
        event.key.length !== 1 ||
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event
          .composedPath()
          .some((node) => node?.id === "access-lens-extension")
      )
        return;
      const target = event
        .composedPath()
        .find((node) => node instanceof Element);
      for (
        let owner = target;
        owner;
        owner = owner.parentElement || owner.getRootNode().host
      )
        if (owner.matches("input,select,textarea") || owner.isContentEditable)
          return;
      if (stats.observedCharacterEvents >= 1000) {
        finish(true);
        return;
      }
      stats.observedCharacterEvents++;
      const before = document.activeElement,
        revision = version;
      const prevented = setTimeout(() => {
        timers.delete(prevented);
        if (!done && event.defaultPrevented) stats.preventedCharacterEvents++;
      }, 0);
      timers.add(prevented);
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (done) return;
        if (document.activeElement !== before) stats.focusChangeEvents++;
        if (version !== revision) stats.domChangeEvents++;
      }, 200);
      timers.add(timer);
    };
    const notice = document.createElement("div");
    notice.id = "shortcutObservationNotice";
    notice.style.cssText =
      "pointer-events:auto;position:fixed;right:12px;bottom:12px;max-width:300px;background:#172b48;color:white;padding:12px;border-radius:6px;font:13px/1.5 system-ui";
    const text = document.createElement("p");
    text.textContent =
      "Observe shortcuts for up to 30 seconds. Use known app shortcuts outside editable fields. Characters are never stored; the tool sends no input.";
    notice.append(text);
    const stop = document.createElement("button");
    stop.textContent = "Finish shortcut observation";
    stop.onclick = () => finish(false);
    notice.append(stop);
    root.append(notice);
    const timeout = setTimeout(() => finish(true), 30000),
      watcher = { cancel: clean, finish: () => finish(false) };
    reviewAssistWatcher = watcher;
    document.addEventListener("keydown", onKey, true);
  }
  function appendReviewAssistant(container, id) {
    const guide = accessLensWorkflow.reviewGuides?.[id];
    if (!guide) return;
    const section = document.createElement("section");
    section.className = "review-assistant";
    section.dataset.reviewAssistant = id;
    section.tabIndex = -1;
    const heading = document.createElement("h3");
    heading.textContent = guide.title;
    section.append(heading);
    const intro = document.createElement("p");
    intro.textContent =
      "Collect evidence here, review the live page, then record your decision below. Collection does not automatically pass this check.";
    section.append(intro);
    const button = (text, action, key) => {
      const control = document.createElement("button");
      control.type = "button";
      control.textContent = text;
      if (key) control.dataset[key] = id;
      control.disabled = reviewAssistBusy.has(id) || Boolean(scanController);
      control.onclick = action;
      section.append(control);
      return control;
    };
    button(
      "Collect structural evidence",
      () => collectReviewAssist(id),
      "collectReviewAssist",
    );
    if (["2.1.4", "2.5.4"].includes(id)) {
      const inspect = button(
        "Inspect global listeners",
        () => collectReviewAssist(id, true),
        "inspectReviewListeners",
      );
      inspect.disabled ||= !extensionContext;
    }
    if (id === "2.1.4")
      button(
        "Observe my shortcut tests",
        startShortcutObservation,
        "watchReviewShortcuts",
      );
    const steps = document.createElement("ol");
    for (const text of guide.steps) {
      const item = document.createElement("li");
      item.textContent = text;
      steps.append(item);
    }
    section.append(steps);
    const record = reviewAssistRecord(id),
      summary = record?.observations.find(
        (item) => item.measurements.phase === "review-summary",
      )?.measurements;
    if (record) {
      const recorded = document.createElement("p");
      recorded.textContent =
        "Evidence collected " +
        new Date(record.finishedAt).toLocaleString() +
        (record.truncated
          ? " · element/observation limit reached."
          : " · observed scope only.");
      section.append(recorded);
      const labels = {
        reviewCandidateCount: "Structural candidates",
        embeddedFrames: "Embedded content",
        openShadowRoots: "Open shadow roots",
        savedPageCount: "Recorded pages loaded",
        visitedStateCount: "Recorded states loaded",
        pendingStateCount: "Pages without recorded states",
        processStepCount: "Process steps",
        checkpointCount: "Scan checkpoints",
        supportObservationCount: "Browser/AT combinations recorded",
        accessKeyCount: "Access-key targets",
        shortcutDeclarationCount: "Declared-shortcut targets",
        keyboardListenerCount: "Global keyboard listeners",
        motionListenerCount: "Global motion listeners",
        orientationListenerCount: "Global orientation listeners",
      };
      if (summary) {
        const stats = document.createElement("p");
        stats.dataset.reviewAssistSummary = id;
        stats.textContent = Object.entries(labels)
          .filter(
            ([key]) =>
              Number.isFinite(summary[key]) &&
              (!key.endsWith("ListenerCount") ||
                summary.listenerInventoryAvailable),
          )
          .map(([key, label]) => label + ": " + summary[key])
          .join(" · ");
        section.append(stats);
      }
      if (id === "2.5.4" && summary) {
        const handlers = document.createElement("p");
        handlers.textContent =
          "Handler properties — motion: " +
          (summary.motionPropertyHandler ? "present" : "not detected") +
          "; orientation: " +
          (summary.orientationPropertyHandler ? "present" : "not detected") +
          ". Registered listeners and other sensor integrations require separate inspection.";
        section.append(handlers);
      }
      if (["2.1.4", "2.5.4"].includes(id)) {
        const boundary = document.createElement("p");
        boundary.textContent = summary?.listenerInventoryAvailable
          ? "Global registrations observed. Counts can include tooling; they do not establish shortcut or motion behavior."
          : "Global listeners have not been inspected successfully. No absence or N/A decision is inferred.";
        section.append(boundary);
      }
      const candidates = record.observations.filter(
        (item) => item.measurements.phase === "structure-candidate",
      );
      if (candidates.length) {
        const picker = document.createElement("select");
        picker.setAttribute(
          "aria-label",
          "Review candidates for " + guide.title,
        );
        picker.dataset.reviewAssistTarget = id;
        candidates.forEach((item, index) => {
          const option = document.createElement("option");
          option.value = String(index);
          option.textContent =
            index +
            1 +
            ": " +
            structuralLabel(item.target) +
            (item.measurements.headingLevel
              ? " · h" + item.measurements.headingLevel
              : "") +
            (item.measurements.headingLevelJump
              ? " · heading-level jump to review"
              : "");
          picker.append(option);
        });
        section.append(picker);
        button(
          "Locate selected candidate",
          () =>
            inspect({
              target: candidates[Number(picker.value)].target,
              html: "",
              text: "",
            }),
          "locateReviewAssist",
        );
      }
      const watched = record.observations.find(
        (item) => item.measurements.phase === "shortcut-observation",
      );
      if (watched) {
        const data = watched.measurements,
          output = document.createElement("p");
        output.dataset.shortcutObservationResult = "true";
        output.textContent = `Character-key events outside editable fields: ${data.observedCharacterEvents} · default prevented: ${data.preventedCharacterEvents} · focus changes: ${data.focusChangeEvents} · DOM changes: ${data.domChangeEvents}. Characters were not recorded. Review actual shortcut behavior yourself.`;
        section.append(output);
      }
    }
    if (id === "scope-support") {
      const controls = [];
      for (const [index, [label, values]] of [
        ["Browser", ["Chrome", "Edge", "Firefox", "Safari"]],
        [
          "Assistive technology",
          ["Keyboard only", "NVDA", "JAWS", "VoiceOver", "TalkBack"],
        ],
        [
          "Observed result",
          ["Not tested", "Works in tested tasks", "Issue observed"],
        ],
      ].entries()) {
        const field = document.createElement("label");
        field.textContent = label;
        const select = document.createElement("select");
        select.setAttribute("aria-label", label);
        for (const value of values) {
          const option = document.createElement("option");
          option.value = option.textContent = value;
          select.append(option);
        }
        select.value = supportChoice[index];
        select.onchange = () => {
          supportChoice[index] = select.value;
        };
        field.append(select);
        section.append(field);
        controls.push(select);
      }
      button(
        "Record tested combination",
        () =>
          recordSupportCombination(...controls.map((control) => control.value)),
        "recordSupportCombination",
      );
      const rows =
        record?.observations.filter(
          (item) => item.measurements.phase === "support-result",
        ) || [];
      if (
        new Set(
          rows.map((item) =>
            JSON.stringify([
              item.measurements.browserFamily,
              item.measurements.assistiveTechnology,
            ]),
          ),
        ).size < rows.length
      ) {
        const conflict = document.createElement("p");
        conflict.setAttribute("role", "status");
        conflict.textContent =
          "Conflicting observations exist for a browser/AT combination. Retest and record a new result.";
        section.append(conflict);
      }
      if (rows.length) {
        const table = document.createElement("table");
        table.dataset.supportMatrix = "true";
        const head = document.createElement("tr");
        for (const text of [
          "Browser",
          "Assistive technology",
          "Observed result",
        ]) {
          const cell = document.createElement("th");
          cell.scope = "col";
          cell.textContent = text;
          head.append(cell);
        }
        table.append(head);
        for (const item of rows) {
          const row = document.createElement("tr");
          for (const value of [
            item.measurements.browserFamily,
            item.measurements.assistiveTechnology,
            item.measurements.reviewOutcome,
          ]) {
            const cell = document.createElement("td");
            cell.textContent = value;
            row.append(cell);
          }
          table.append(row);
        }
        section.append(table);
      }
    }
    for (const toolId of guide.tools) {
      const tool = toolCatalog.find((tool) => tool.id === toolId);
      if (tool) button(tool.name, () => openCatalogTool(tool));
    }
    if (id === "scope-pages") button("Scan current state", () => scan());
    const error = reviewAssistErrors.get(id);
    if (error) {
      const message = document.createElement("p");
      message.setAttribute("role", "status");
      message.textContent = error;
      section.append(message);
    }
    container.append(section);
  }
  function renderReview(results) {
    const automaticDetails = document.createElement("details");
    automaticDetails.id = "automaticCheckSummary";
    const automaticSummary = document.createElement("summary");
    automaticSummary.textContent = "Automatic check results & retries";
    automaticDetails.append(automaticSummary);
    renderAutomaticCheckResults(
      automaticDetails,
      exportReport.supplementalChecks?.automaticRun,
    );
    // Keep the active task first, including when the queue is empty.
    results.append(automaticDetails);
    const queues = reviewTasks();
    renderReviewNavigation(queues);
    if (rescanFeedback) {
      const feedback = document.createElement("details");
      feedback.id = "rescanOutcome";
      const summary = document.createElement("summary");
      summary.textContent = `Rescan: ${rescanFeedback.new} new · ${rescanFeedback.remaining} still detected · ${rescanFeedback.noLongerDetected} no longer detected`;
      feedback.append(summary);
      const text = document.createElement("p");
      text.textContent = `${rescanFeedback.revalidation} criterion decision(s) need revalidation. ${rescanFeedback.position} A finding no longer detected still needs fix verification; disappearance alone does not prove it was fixed.`;
      feedback.append(text);
      const verify = document.createElement("button");
      verify.type = "button";
      verify.textContent = "Verify changes and prior fixes";
      verify.onclick = () => openReviewTool("Changes");
      feedback.append(verify);
      results.append(feedback);
    }
    const tasks = queues[reviewQueue];
    let task = tasks.find((t) => t.key === reviewKey);
    if (!task) {
      task = tasks[0];
      reviewKey = task?.key || "";
      reviewElement = 0;
    }
    const intro = document.createElement("p");
    intro.className = "review-summary";
    intro.textContent =
      reviewQueue === "issues"
        ? "Finding groups and recorded criterion failures. Select a group, locate its elements, then verify the fix."
        : reviewQueue === "manual"
          ? "These tasks need evaluation. This count is not a count of detected failures. Review candidates, measurement gaps, and decisions needing revalidation."
          : reviewQueue === "untested"
            ? "These checks have no recorded evaluation. Automated evidence may cover part of a criterion; project scope checks cover the audit as a whole."
            : reviewQueue === "automated"
              ? "Passed automated rules for the scanned state. These results do not establish a complete WCAG criterion pass."
              : "Current recorded decisions and automatic N/A results for the scanned state. Recorded outcomes are not all passing decisions or a completed audit.";
    results.append(intro);
    if (!task) {
      const empty = document.createElement("p");
      empty.className = "status";
      empty.textContent =
        reviewQueue === "issues"
          ? "No detected failure groups in this queue. Continue with reviewer checks."
          : reviewQueue === "reviewed"
            ? "No current recorded outcomes yet. Pending checks still need evaluation."
            : "No pending checks in this queue.";
      results.append(empty);
      const next = document.createElement("button");
      next.textContent = "Continue reviewing";
      next.onclick = () => {
        const keys = ["issues", "manual", "untested", "reviewed"];
        reviewQueue =
          keys.find((key) => key !== reviewQueue && queues[key].length) ||
          "untested";
        reviewKey = "";
        reviewElement = 0;
        render();
      };
      results.append(next, automaticDetails);
      renderReviewProgress(results, queues);
      selected = null;
      updatePageBar();
      position();
      return;
    }
    const workspace = document.createElement("div");
    workspace.className = "review-workspace";
    const taskPane = document.createElement("div");
    taskPane.className = "review-task-pane";
    const detail = document.createElement("div");
    detail.className = "review-detail";
    workspace.append(taskPane, detail);
    results.append(workspace);
    const pickerLabel = document.createElement("label");
    pickerLabel.htmlFor = "reviewTask";
    pickerLabel.textContent = "Jump to a task";
    const picker = document.createElement("select");
    picker.id = "reviewTask";
    picker.className = "review-picker";
    for (const item of tasks) {
      const option = document.createElement("option");
      option.value = item.key;
      option.textContent =
        item.title +
        (item.nodes.length
          ? ` (${item.nodes.length} element${item.nodes.length === 1 ? "" : "s"})`
          : "");
      picker.append(option);
    }
    picker.value = task.key;
    picker.onchange = () => {
      reviewKey = picker.value;
      reviewElement = 0;
      render();
      locateReviewElement();
      $("#reviewTask")?.focus();
    };
    taskPane.append(pickerLabel, picker);
    const taskList = document.createElement("nav");
    taskList.className = "review-task-list";
    taskList.setAttribute("aria-label", "Tasks in the selected review queue");
    const list = document.createElement("ul");
    taskList.append(list);
    taskPane.append(taskList);
    const selectTask = (key) => {
      const scroll = taskPane.scrollTop;
      reviewKey = key;
      reviewElement = 0;
      render();
      locateReviewElement();
      const pane = $(".review-task-pane");
      if (pane) pane.scrollTop = scroll;
      const current = [...root.querySelectorAll("[data-review-task-key]")].find(
        (button) => button.dataset.reviewTaskKey === key,
      );
      current?.focus({ preventScroll: true });
      current?.scrollIntoView({ block: "nearest", inline: "nearest" });
    };
    tasks.forEach((item, index) => {
      const row = document.createElement("li"),
        button = document.createElement("button");
      button.type = "button";
      button.dataset.reviewTaskKey = item.key;
      button.tabIndex = item.key === task.key ? 0 : -1;
      if (item.key === task.key) button.setAttribute("aria-current", "true");
      const title = document.createElement("span");
      title.textContent = item.title;
      const note = document.createElement("small");
      note.textContent = item.nodes.length
        ? `${item.nodes.length} element${item.nodes.length === 1 ? "" : "s"} · ${item.status}`
        : item.status;
      button.append(title, note);
      button.onclick = () => selectTask(item.key);
      button.onkeydown = (event) => {
        const next =
          event.key === "ArrowDown"
            ? Math.min(tasks.length - 1, index + 1)
            : event.key === "ArrowUp"
              ? Math.max(0, index - 1)
              : event.key === "Home"
                ? 0
                : event.key === "End"
                  ? tasks.length - 1
                  : null;
        if (next !== null) {
          event.preventDefault();
          selectTask(tasks[next].key);
        }
      };
      row.append(button);
      list.append(row);
    });
    const card = document.createElement("section");
    card.className = "review-card";
    const status = document.createElement("span");
    status.className =
      "review-status " + (reviewQueue === "issues" ? "" : reviewQueue);
    status.textContent = task.status;
    card.append(status);
    const heading = document.createElement("h2");
    heading.textContent = task.recovery
      ? accessLensFeatures.automationName(task.recovery.id)
      : task.title;
    card.append(heading);
    if (task.criterion) appendCriterionTools(card, task.criterion.id);
    const paragraph = (title, text) => {
      const h = document.createElement("h3");
      h.textContent = title;
      const p = document.createElement("p");
      p.textContent = text;
      card.append(h, p);
    };
    const action = (text, handler, primary = false) => {
      const b = document.createElement("button");
      b.textContent = text;
      if (primary) b.className = "primary";
      b.onclick = handler;
      return b;
    };
    card.dataset.outcome = task.recovery
      ? "measurement-incomplete"
      : reviewQueue === "issues"
        ? "failure"
        : task.nodes.length
          ? "review-candidate"
          : "criterion-review";
    if (task.recovery) {
      selected = null;
      const retry = action(
        freshnessChanged
          ? "Scan changed state and recheck"
          : "Retry measurement",
        () => retryAutomaticChecks([task.recovery.id]),
        true,
      );
      retry.dataset.recoverMeasurement = task.recovery.id;
      card.append(retry);
      const toolId =
        {
          "text-resize": "layout",
          "text-spacing": "spacing",
          "browser-zoom-2": "browser-zoom",
          "browser-zoom-4": "browser-zoom",
          "orientation-portrait": "layout",
          "orientation-landscape": "layout",
          reflow: "reflow",
          "state-contrast": "state-contrast",
          keyboard: "keyboard",
          "listener-interaction": "discovery",
          "declared-tooltips": "tooltip",
          "link-cues": "link-cues",
          "page-set-comparison": "page-set-comparison",
        }[task.recovery.id] || "evidence";
      card.append(
        action("Open related test tool", () =>
          openCatalogTool(toolCatalog.find((tool) => tool.id === toolId)),
        ),
      );
      paragraph(
        "What was observed",
        `${task.recovery.reason}. This is a tool limitation, not a confirmed accessibility failure.`,
      );
      paragraph("How to verify", task.recovery.instruction);
      paragraph(
        "Decision to record",
        "Record the relevant WCAG criterion only after manually checking its requirements and scope. Retrying does not automatically approve it.",
      );
    } else if (task.nodes.length) {
      reviewElement = Math.min(reviewElement, task.nodes.length - 1);
      const node = task.nodes[reviewElement];
      selected = node;
      paragraph("Element structure", structuralLabel(node.target));
      if (node.measurements)
        paragraph(
          task.measurement?.id === "form-feedback" ||
            task.measurement?.id === "dialog-behavior"
            ? "Observed interaction"
            : "Observed at test size",
          measurementSummary(node.measurements),
        );
      const navigation = document.createElement("div");
      navigation.className = "element-navigation";
      const previous = action("←", () => moveReviewElement(-1));
      previous.setAttribute("aria-label", "Previous element");
      const next = action("→", () => moveReviewElement(1));
      next.setAttribute("aria-label", "Next element");
      previous.disabled = next.disabled = task.nodes.length < 2;
      const counter = document.createElement("span");
      counter.textContent = `Element ${reviewElement + 1} of ${task.nodes.length}`;
      navigation.append(previous, counter, next);
      card.append(navigation);
      card.append(
        action("Locate on page", () => locateReviewElement(true), true),
        document.createTextNode(" "),
        action("Focus page", () => {
          collapse.onclick();
          locateReviewElement();
        }),
      );
      const checks = [
        ...(node.any || []),
        ...(node.all || []),
        ...(node.none || []),
      ];
      paragraph(
        "What needs attention",
        reviewQueue === "issues" || task.rule.icon
          ? task.rule.description || task.rule.help
          : checks
              .map(
                (c) =>
                  accessLensFeatures.contrastEvidence(c).reason || c.message,
              )
              .filter(Boolean)
              .join(" ") ||
              "An automatic measurement could not confirm a result. Review the element and applicable exceptions.",
      );
      const guidance = accessLensWorkflow.guidance(task.rule.id);
      const verification = {
        reflow:
          "Use the 320px preview. Check whether the indicated content remains readable and operable without two-direction scrolling, and consider the two-dimensional content exception.",
        "orientation-portrait":
          "Inspect this content in portrait and landscape. Check that content and controls remain available; document any essential orientation exception.",
        "orientation-landscape":
          "Inspect this content in landscape and portrait. Check that content and controls remain available; document any essential orientation exception.",
        "text-resize":
          "Use the 200% text preview. Read the indicated content and operate its controls; check for lost text, clipping and overlap.",
        "text-spacing":
          "Apply the text-spacing preview. Read the indicated content and operate controls; check for lost text, clipping and overlap.",
        "form-feedback":
          "Trigger the relevant validation or status update. Check error identification, associated instructions and actual screen-reader announcement.",
        "dialog-behavior":
          "Open the dialog with the keyboard. Check initial focus, Tab and Shift+Tab, Escape where appropriate, and focus return on closing.",
      };
      paragraph(
        "Next step",
        reviewQueue === "issues"
          ? guidance.fix
          : verification[task.measurement?.id] ||
              "Inspect this candidate in its page context, check the related criterion and its exceptions, and record what you verified. An observation alone is not a confirmed failure.",
      );
      paragraph(
        "How to verify",
        reviewQueue === "issues"
          ? guidance.verify
          : verification[task.measurement?.id] || guidance.verify,
      );
      const groups = accessLensFeatures.reviewGroups(task.nodes, (node) => {
        const element = resolve(node.target);
        return element && globalThis.accessLensChecks
          ? accessLensChecks.target(element)
          : node.target;
      });
      if (groups.some((group) => group.indices.length > 1)) {
        const grouped = document.createElement("details");
        grouped.id = "reviewRepeatedGroups";
        const heading = document.createElement("summary");
        heading.textContent = `Review ${task.nodes.length} elements in ${groups.length} structural group(s)`;
        grouped.append(heading);
        const scope = document.createElement("p");
        scope.textContent =
          "Matching structure and observations suggest a shared review, not a shared cause. All elements remain in the task; no result is copied to other elements.";
        grouped.append(scope);
        groups.forEach((group, index) => {
          const button = action(
            `Group ${index + 1}: ${group.indices.length} element(s) — next member`,
            () => {
              const position = group.indices.indexOf(reviewElement);
              reviewElement =
                group.indices[(position + 1) % group.indices.length];
              render();
              locateReviewElement();
              $("#reviewRepeatedGroups")?.setAttribute("open", "");
              (expand.hidden
                ? root.querySelector(`[data-review-group="${index}"]`)
                : pageBar.querySelector("button")
              )?.focus({ preventScroll: true });
            },
          );
          button.dataset.reviewGroup = String(index);
          grouped.append(button);
        });
        grouped.append(
          action("Approve a representative sample", () =>
            openCatalogTool(toolCatalog.find((tool) => tool.id === "sampling")),
          ),
        );
        card.append(grouped);
      }
      const details = document.createElement("details");
      details.innerHTML = "<summary>Developer details</summary>";
      const selector = document.createElement("code");
      selector.className = "element-selector";
      selector.textContent = node.target.join(" → ");
      const html = document.createElement("code");
      html.textContent = node.html || "";
      details.append(
        selector,
        html,
        action("Open full evidence", () => {
          if (task.measurement) {
            openReviewTool("Additional checks");
            const evidence = root.getElementById("additionalTechnicalEvidence");
            if (evidence) evidence.open = true;
            const check = root.querySelector(
              `.supplemental[data-check="${task.measurement.id}"]`,
            );
            if (check) check.open = true;
            inspect(node);
          } else if (task.rule.id.startsWith("keyboard-"))
            openReviewTool("Keyboard test");
          else {
            category = reviewQueue === "issues" ? "violations" : "incomplete";
            openReviewTool("Details");
            revealIssue(node);
          }
        }),
      );
      card.append(details);
      if (node.failureSummary) {
        const explanation = document.createElement("p");
        explanation.textContent = node.failureSummary;
        details.append(explanation);
      }
      if (!resolve(node.target))
        paragraph(
          "Element unavailable",
          "The page has changed. Scan again to refresh its location.",
        );
      const criteria =
        task.measurement?.criteria ||
        task.rule.criteria ||
        accessLensWorkflow.criteria
          .filter((criterion) =>
            task.rule.tags?.includes("wcag" + criterion.id.replaceAll(".", "")),
          )
          .map((criterion) => criterion.id);
      if (criteria.length) {
        const decisions = document.createElement("details");
        decisions.className = "task-decisions";
        decisions.open = Boolean(task.measurement);
        const summary = document.createElement("summary");
        summary.textContent = "Record the criterion decision";
        decisions.append(summary);
        const scope = document.createElement("p");
        scope.textContent =
          "This records a decision for the whole criterion in the current reviewed scope, not only the selected element or group. Review the remaining elements and exceptions first.";
        decisions.append(scope);
        for (const id of criteria.filter((id) =>
          accessLensWorkflow.criteria.some((criterion) => criterion.id === id),
        ))
          appendInlineReview(decisions, id, () => render());
        card.append(decisions);
      }
      const actions = document.createElement("div");
      actions.className = "review-actions";
      if (
        task.rule.id === "color-contrast" &&
        task.nodes.some((n) =>
          ["off-screen", "limit-reached"].includes(n.secondPass?.reason),
        )
      )
        actions.append(action("Continue measurements", continueContrastScan));
      actions.append(
        action(
          reviewQueue === "issues"
            ? "Rescan after fixing"
            : "Review WCAG checks",
          () =>
            reviewQueue === "issues"
              ? scan()
              : openReviewTool("Manual", task.rule.criteria?.[0]),
        ),
      );
      card.append(actions);
    } else if (task.rule) {
      selected = null;
      paragraph(
        "Automated result",
        `${task.rule.nodes.length} element checks passed this rule in the scanned state. Other requirements and unvisited states remain unevaluated.`,
      );
      card.append(
        action("View automated evidence", () => {
          category = "passes";
          openReviewTool("Details");
        }),
      );
    } else {
      selected = null;
      if (task.criterion.method === "automated-and-manual")
        paragraph(
          "Automatic checks already run",
          `${task.criterion.rules.passes.length} rule(s) passed · ${task.criterion.rules.incomplete.length} need measurement review · ${task.criterion.rules.inapplicable.length} had no matching targets · ${task.criterion.supplemental.length} supplemental check(s) recorded. The remaining steps below need your review.`,
        );
      appendReviewAssistant(card, task.criterion.id);
      if (!accessLensWorkflow.reviewGuides?.[task.criterion.id])
        paragraph("How to check", task.criterion.instruction);
      paragraph(
        "Review scope",
        "Check relevant elements and page states before recording a criterion decision. Existing automated failures cannot be overridden by a manual pass.",
      );
      if (
        task.criterion.automaticApplicability &&
        task.criterion.status === "not-applicable"
      ) {
        paragraph(
          "Automatic N/A",
          task.criterion.automaticApplicability.reasonCode ===
            "no-input-fields-in-scanned-dom"
            ? "No input fields were found in the scanned DOM. If an interaction adds fields, scan the page again."
            : "No audio or video was found in the scanned DOM. This result applies to that page state. If an interaction adds media, scan the page again.",
        );
      } else appendInlineReview(card, task.criterion.id, () => render());
      card.append(
        action(
          reviewQueue === "reviewed"
            ? "View recorded review"
            : "Open guided review",
          () => openReviewTool("Manual", task.criterion.id),
          true,
        ),
      );
    }
    const taskNavigation = document.createElement("div");
    taskNavigation.className = "review-actions";
    for (const [label, delta] of [
      ["Previous finding", -1],
      ["Next finding", 1],
    ]) {
      const button = action(label, () => {
        const index = tasks.findIndex((item) => item.key === reviewKey);
        reviewKey = tasks[(index + delta + tasks.length) % tasks.length].key;
        reviewElement = 0;
        render();
        locateReviewElement();
        root
          .querySelector(`[data-task-navigation="${delta}"]`)
          ?.focus({ preventScroll: true });
      });
      button.dataset.taskNavigation = String(delta);
      button.disabled = tasks.length < 2;
      taskNavigation.append(button);
    }
    card.append(taskNavigation);
    detail.append(card);
    const shortcuts = document.createElement("div");
    shortcuts.className = "review-shortcuts";
    shortcuts.append(
      action("Keyboard test", () => openReviewTool("Keyboard test")),
      action("Test tools", () => openReviewTool("Test tools")),
      action("Verify prior fixes", () => openReviewTool("Changes")),
    );
    detail.append(shortcuts);
    detail.append(automaticDetails);
    renderReviewProgress(detail, queues);
    taskList
      .querySelector("[aria-current=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    updatePageBar();
    position();
  }
  function renderReviewProgress(results, queues) {
    const progress = accessLensWorkflow.auditProgress(
      exportReport,
      { changed: freshnessChanged, reopened: [...wizardReopened] },
      scanPolicy.staleDays,
    );
    const details = document.createElement("details");
    details.id = "reviewProgress";
    const summary = document.createElement("summary");
    summary.textContent = `Review progress: ${progress.recorded} of ${progress.total} current manual decisions`;
    details.append(summary);
    const text = document.createElement("p");
    text.textContent = `${progress.pending} checklist items remain unresolved; ${progress.automaticSkips} automatic page-state skips. Detected failures counts groups and recorded failures; Needs a reviewer counts tasks; Not yet evaluated counts checks; Automatic passes counts rules; Recorded outcomes counts records, including automatic N/A. These units cannot be added into an audit completion percentage.`;
    details.append(text);
    const list = document.createElement("ul");
    for (const [key, label] of [
      ["issues", "Finding groups and recorded failures"],
      ["manual", "Review and recovery tasks"],
      ["untested", "Unevaluated criteria and scope checks"],
      ["automated", "Passed automated rules"],
      ["reviewed", "Current criterion outcomes"],
    ]) {
      const row = document.createElement("li");
      row.textContent = `${label}: ${queues[key].length}`;
      list.append(row);
    }
    details.append(list);
    const scope = document.createElement("p");
    scope.textContent =
      "Scope: current scanned page state. Complete-page, page-set and process decisions remain explicit checklist items. A recorded decision or empty queue does not establish conformance.";
    details.append(scope);
    results.append(details);
  }
  function unfilteredRules() {
    if (!["Details", "Order", "Structure", "Contrast"].includes(view))
      return [];
    if (view === "Order") return report.inventory.order;
    if (view === "Structure") return report.inventory.structure;
    if (view === "Contrast")
      return [
        ...report.results.violations,
        ...report.results.incomplete,
      ].filter((r) => r.id === "color-contrast");
    return report.inventory[category] || report.results[category] || [];
  }
  function currentRules() {
    const rules = unfilteredRules();
    if (!attentionOnly) return rules;
    return rules.flatMap((rule) => {
      if (!attentionRuleCache.has(rule)) {
        let visible;
        if (
          report.results.violations.includes(rule) ||
          report.results.incomplete.includes(rule) ||
          report.inventory.alerts.includes(rule)
        )
          visible = rule;
        else if (
          !report.results.passes.includes(rule) &&
          !report.results.inapplicable.includes(rule)
        ) {
          const nodes = rule.nodes.filter((node) =>
            attentionElements.has(resolve(node.target)),
          );
          if (nodes.length) visible = { ...rule, nodes };
        }
        attentionRuleCache.set(rule, visible || null);
      }
      const visible = attentionRuleCache.get(rule);
      return visible ? [visible] : [];
    });
  }
  function numberedItems() {
    return currentRules()
      .flatMap((r) => r.nodes.map((n) => ({ r, n })))
      .map((item, i) => ({
        ...item,
        number:
          view === "Order"
            ? (report.inventory.order[0]?.nodes.indexOf(item.n) ?? i) + 1
            : i + 1,
      }));
  }
  function revealIssue(node) {
    if (!expand.hidden) expand.onclick();
    inspect(node);
    const button = [...root.querySelectorAll(".node,.icon")].find(
      (b) => b._node === node,
    );
    if (button) {
      const card = button.closest("details");
      if (card) card.open = true;
      button.scrollIntoView({ block: "nearest" });
      button.focus({ preventScroll: true });
    }
  }
  function resolve(target) {
    try {
      let scope = document,
        el;
      for (const selector of target.flat(20)) {
        if (typeof selector !== "string") return null;
        el = scope.querySelector(selector);
        if (!el) return null;
        scope = el.shadowRoot || el;
      }
      return el;
    } catch {
      return null;
    }
  }
  function position() {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const overlay = $("#overlay");
      overlay.replaceChildren();
      if (globalThis.__accessLensMeasuring || !report || keyboardController)
        return;
      if (view === "Keyboard test" && keyboardPathVisible)
        drawKeyboardPath(overlay);
      const items =
        view !== "Review" && $("#markers").checked
          ? numberedItems().filter(({ r }) => !hiddenGroups.has(r.id))
          : [];
      const occupied = new Map();
      items.forEach(({ r, n, number }) => {
        const el = resolve(n.target);
        if (!el) return;
        const b = el.getBoundingClientRect();
        if (!b.width || !b.height || b.bottom < 0 || b.top > innerHeight)
          return;
        const cell = `${Math.round(b.left / 30)}:${Math.round(b.top / 30)}`,
          offset = occupied.get(cell) || 0;
        occupied.set(cell, offset + 1);
        const markerCategory =
          view === "Contrast"
            ? report.results.incomplete.includes(r)
              ? "incomplete"
              : "violations"
            : category;
        const marker = document.createElement("button");
        marker.className =
          "marker " +
          markerCategory +
          (markerCategory === "incomplete" ? " review" : "");
        marker.textContent = r.icon || number;
        marker.title = r.help;
        marker.setAttribute("aria-label", `${number}: ${r.help}`);
        marker.style.left = `${Math.min(innerWidth - 16, Math.max(expand.hidden ? $("aside").getBoundingClientRect().right + 15 : 16, b.left) + offset * 29)}px`;
        marker.style.top = `${Math.max(16, b.top)}px`;
        marker.onclick = () => revealIssue(n);
        overlay.append(marker);
      });
      if (selected) {
        const el = resolve(selected.target);
        if (el) {
          const b = el.getBoundingClientRect();
          if (b.width && b.height) {
            const box = document.createElement("div");
            box.className = "highlight";
            Object.assign(box.style, {
              left: b.left + "px",
              top: b.top + "px",
              width: b.width + "px",
              height: b.height + "px",
              border: "4px solid #ffbf00",
              background: "#ffbf0026",
              boxShadow: "0 0 0 2px #172b48, inset 0 0 0 2px #172b48",
            });
            const label = document.createElement("span");
            label.textContent = structuralLabel(selected.target)
              .split(" → ")
              .slice(-2)
              .join(" → ");
            label.style.cssText =
              "position:fixed;padding:3px 7px;background:#172b48;color:white;font:700 12px/1.5 system-ui;border-radius:3px;";
            label.style.left =
              Math.max(
                4,
                Math.min(
                  innerWidth - 130,
                  Math.max(
                    expand.hidden
                      ? $("aside").getBoundingClientRect().right + 4
                      : 4,
                    b.left,
                  ),
                ),
              ) + "px";
            label.style.top =
              Math.max(4, Math.min(b.top - 28, innerHeight - 28)) + "px";
            box.append(label);
            overlay.prepend(box);
          }
        }
      }
    });
  }
  function inspect(node) {
    selected = node;
    if (view === "Review") {
      const task = activeReviewTask();
      const index = task?.nodes.findIndex(
        (item) => JSON.stringify(item.target) === JSON.stringify(node.target),
      );
      if (index >= 0) reviewElement = index;
    }
    const el = resolve(node.target);
    el?.scrollIntoView({
      block: "center",
      inline: "center",
      behavior: "instant",
    });
    if (
      el &&
      expand.hidden &&
      el.getBoundingClientRect().right <=
        $("aside").getBoundingClientRect().right
    )
      collapse.onclick();
    root
      .querySelectorAll(".node,.icon")
      .forEach((b) => b.classList.toggle("selected", b._node === node));
    root.querySelector(".element-detail")?.remove();
    const detail = document.createElement("div");
    detail.className = "element-detail";
    detail.innerHTML = `<strong>Selected element</strong><p>${escape(structuralLabel(node.target))}</p><details><summary>Technical details</summary><p>DOM selector</p><code class="element-selector">${escape(node.target.join(" → "))}</code><code>${escape(node.html || "")}</code></details>${!el ? "<p>This element is no longer available in the current DOM. Scan the page again to refresh its location.</p>" : ""}`;
    $(".results").prepend(detail);
    $(".results").scrollTop = 0;
    if (
      globalThis.accessLensStateContrast &&
      el?.matches(
        'a[href],button,input,select,textarea,[tabindex],[role="button"],[role="link"],[role="tab"],[role="menuitem"]',
      )
    ) {
      const action = document.createElement("button");
      action.textContent = "Test hover/focus contrast";
      action.onclick = () => runStateContrast(node);
      detail.append(action);
    }
    position();
  }
  let tooltipController = null,
    tooltipToken,
    tooltipTarget = "",
    tooltipPair = null,
    tooltipPairDialog = null;
  let keyboardController = null,
    keyboardError = "",
    keyboardToken,
    spacingController = null,
    checksError = "",
    discoveryRunning = false;
  let keyboardPathVisible = true,
    keyboardPathDirection = "forward";
  function drawKeyboardPath(overlay) {
    const run = exportReport?.keyboardTest;
    if (!run) return;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("keyboard-route");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:hidden";
    const defs = document.createElementNS(svg.namespaceURI, "defs");
    const arrow = document.createElementNS(svg.namespaceURI, "marker");
    arrow.id = "keyboard-route-arrow";
    arrow.setAttribute("viewBox", "0 0 10 10");
    arrow.setAttribute("refX", "9");
    arrow.setAttribute("refY", "5");
    arrow.setAttribute("markerWidth", "7");
    arrow.setAttribute("markerHeight", "7");
    arrow.setAttribute("orient", "auto-start-reverse");
    const shape = document.createElementNS(svg.namespaceURI, "path");
    shape.setAttribute("d", "M 0 0 L 10 5 L 0 10 z");
    shape.setAttribute("fill", "#19549e");
    arrow.append(shape);
    defs.append(arrow);
    svg.append(defs);
    overlay.append(svg);
    const occupied = new Map();
    let previous = null;
    for (const [index, entry] of run.entries.entries()) {
      const reverseStart =
        keyboardPathDirection === "reverse" &&
        entry.direction === "forward" &&
        run.entries[index + 1]?.direction === "reverse";
      if (
        entry.boundary ||
        entry.direction === "initial" ||
        (keyboardPathDirection !== "all" &&
          entry.direction !== keyboardPathDirection &&
          !reverseStart)
      ) {
        previous = null;
        continue;
      }
      const element = resolve(entry.target),
        rect = element?.getBoundingClientRect();
      if (
        !rect?.width ||
        !rect.height ||
        getComputedStyle(element).visibility === "hidden"
      ) {
        previous = null;
        continue;
      }
      const point = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      if (previous) {
        const line = document.createElementNS(svg.namespaceURI, "line");
        line.classList.add("keyboard-segment");
        line.dataset.from = previous.step;
        line.dataset.to = entry.step;
        for (const [name, value] of Object.entries({
          x1: previous.x,
          y1: previous.y,
          x2: point.x,
          y2: point.y,
          stroke: "#19549e",
          "stroke-width": "3",
          "marker-end": "url(#keyboard-route-arrow)",
        }))
          line.setAttribute(name, value);
        if (entry.direction === "reverse")
          line.setAttribute("stroke-dasharray", "7 4");
        svg.append(line);
      }
      previous = { ...point, step: entry.step };
      if (
        rect.bottom < 0 ||
        rect.top > innerHeight ||
        rect.right < 0 ||
        rect.left > innerWidth
      )
        continue;
      const identity = JSON.stringify(entry.target),
        offset = occupied.get(identity) || 0;
      occupied.set(identity, offset + 1);
      const marker = document.createElement("button");
      marker.className = "marker keyboard-step";
      marker.dataset.step = entry.step;
      marker.textContent = entry.step;
      marker.title = `Step ${entry.step}: ${entry.key}`;
      marker.setAttribute(
        "aria-label",
        `Keyboard step ${entry.step}: ${entry.key}`,
      );
      marker.style.background =
        entry.direction === "reverse" ? "#68488c" : "#19549e";
      marker.style.left = `${Math.max(16, Math.min(innerWidth - 16, point.x + offset * 29))}px`;
      marker.style.top = `${Math.max(16, Math.min(innerHeight - 16, rect.top))}px`;
      marker.onclick = () => {
        const button = root.querySelector(
          `[data-keyboard-step="${entry.step}"]`,
        );
        if (button) revealIssue(button._node);
      };
      overlay.append(marker);
    }
  }
  async function keyboardMessage(
    action,
    payload = {},
    filename = exportFilename,
  ) {
    const response = await accessLensFeatures.sendRuntime({
      type: "access-lens-keyboard",
      action,
      filename,
      ...payload,
    });
    if (!response || response.error)
      throw Object.assign(
        new Error(
          response?.error ||
            "Keyboard driver unavailable. Reload the extension and page.",
        ),
        { code: response?.code },
      );
    return response;
  }
  async function runKeyboard(steps) {
    if (
      keyboardController ||
      spacingController ||
      discoveryRunning ||
      tooltipController ||
      !exportReport
    )
      return;
    const snapshot = exportReport,
      filename = exportFilename;
    keyboardError = "";
    let token, stop, ready, freshRunId, freshTraversalAfter;
    const controller = new AbortController();
    keyboardController = controller;
    const originalFocus = root.activeElement || document.activeElement;
    const originalHtmlTabIndex =
      document.documentElement.getAttribute("tabindex");
    const asideVisibility = $("aside").style.visibility;
    const onEscape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        controller.abort();
      }
    };
    try {
      if (!globalThis.accessLensKeyboard || !globalThis.chrome?.runtime?.id)
        throw new Error(
          "Keyboard testing requires the installed extension. Reload it and refresh the webpage.",
        );
      ({ token, freshRunId, freshTraversalAfter } = await keyboardMessage(
        "begin",
        {},
        filename,
      ));
      keyboardToken = token;
      if (!token)
        throw new Error(
          "Keyboard driver unavailable. Enable keyboard testing in Settings.",
        );
      $("#scan").disabled = true;
      $("#export").disabled = true;
      viewSelect.disabled = true;
      $("aside").inert = true;
      $("aside").style.visibility = "hidden";
      $("#overlay").replaceChildren();
      expand.inert = true;
      $("#overlay").inert = true;
      stop = document.createElement("button");
      stop.id = "stopKeyboard";
      stop.tabIndex = -1;
      stop.style.cssText =
        "pointer-events:auto;position:fixed;right:12px;top:12px;padding:12px;border:2px solid white;border-radius:6px;background:#172b48;color:white;font:14px system-ui";
      stop.textContent = "Stop keyboard test (or press Escape)";
      stop.onclick = () => controller.abort();
      root.append(stop);
      document.addEventListener("keydown", onEscape, true);
      ready = document.createElement("div");
      ready.id = "keyboardReady";
      ready.style.cssText =
        "pointer-events:auto;position:fixed;top:70px;right:12px;max-width:340px;padding:16px;border:2px solid white;border-radius:6px;background:#172b48;color:white;font:14px system-ui";
      const instructions = document.createElement("p");
      instructions.textContent =
        "The browser debugging banner is expected. Leave it open; Cancel ends the test. When ready, begin traversal here to return focus to the webpage. Keep this tab active and do not type during the run.";
      const begin = document.createElement("button");
      begin.id = "beginKeyboardTraversal";
      begin.textContent = "Begin traversal";
      ready.append(instructions, begin);
      root.append(ready);
      begin.focus();
      const proceed = await new Promise((resolve, reject) => {
        const timer = setTimeout(() => {
          controller.signal.removeEventListener("abort", abort);
          begin.onclick = null;
          reject(
            new Error(
              "Keyboard test preparation timed out. Start a new test, leave the debugging banner open, then click Begin traversal.",
            ),
          );
        }, 90000);
        const abort = () => {
          clearTimeout(timer);
          begin.onclick = null;
          resolve(false);
        };
        begin.onclick = () => {
          clearTimeout(timer);
          controller.signal.removeEventListener("abort", abort);
          resolve(true);
        };
        if (controller.signal.aborted) abort();
        else controller.signal.addEventListener("abort", abort, { once: true });
      });
      if (!proceed || disposed) return;
      // Verify the driver is still attached before starting a new transcript.
      await keyboardMessage("ready", { token }, filename);
      ready.remove();
      ready = null;
      document.documentElement.setAttribute("tabindex", "-1");
      document.documentElement.focus({ preventScroll: true });
      const run = {
        id: freshRunId || crypto.randomUUID(),
        ...(freshTraversalAfter ? { freshTraversalAfter } : {}),
        startedAt: new Date().toISOString(),
        scannedAt: snapshot.scannedAt,
        pageStateKey: snapshot.pageState.key,
        mode: "tab-traversal",
        status: "running",
        reviewRequired: true,
        limitations: [
          "Only bounded forward/reverse tab traversal; controls were not activated.",
          "Flags and repeated focus require human interpretation; no keyboard criterion is automatically passed.",
          "Frames stop the run and require separate review. Closed shadow roots are not inspected.",
          "Focus indicator styles are evidence only; visual clarity and logical order need human review.",
        ],
      };
      snapshot.keyboardTest = run;
      await accessLensKeyboard.run({
        steps,
        signal: controller.signal,
        run,
        press: (reverse) =>
          keyboardMessage("key", { token, reverse }, filename),
        sample: () => {
          // Exclude the inspector's stop overlay from occlusion observations.
          const visibility = host.style.visibility;
          host.style.visibility = "hidden";
          try {
            return accessLensKeyboard.sample();
          } finally {
            host.style.visibility = visibility;
          }
        },
        checkpoint: async (current) => {
          stop.textContent = `Stop keyboard test - ${Math.max(0, current.entries.length - 1)} steps (Escape)`;
          await keyboardMessage(
            "checkpoint",
            { token, run: current },
            filename,
          );
        },
      });
    } catch (error) {
      if (snapshot.keyboardTest?.status === "running") {
        snapshot.keyboardTest.status = "interrupted";
        snapshot.keyboardTest.reason = "driver-unavailable";
        snapshot.keyboardTest.finishedAt = new Date().toISOString();
      }
      keyboardError = error.message;
      if (!disposed) workflowStatus.textContent = error.message;
    } finally {
      document.removeEventListener("keydown", onEscape, true);
      if (token)
        await keyboardMessage("end", { token }, filename).catch(() => {});
      if (originalHtmlTabIndex === null)
        document.documentElement.removeAttribute("tabindex");
      else
        document.documentElement.setAttribute("tabindex", originalHtmlTabIndex);
      $("aside").inert = false;
      $("aside").style.visibility = asideVisibility;
      expand.inert = false;
      $("#overlay").inert = false;
      ready?.remove();
      stop?.remove();
      keyboardController = null;
      keyboardToken = null;
      if (!disposed) {
        $("#scan").disabled = false;
        $("#export").disabled = false;
        viewSelect.disabled = false;
        originalFocus?.focus?.({ preventScroll: true });
        render();
        root.querySelector("#runKeyboard")?.focus({ preventScroll: true });
        if (snapshot.keyboardTest) {
          saveStatus.textContent =
            "Keyboard transcript recorded. Export JSON for review.";
          await saveReport(true);
        }
      }
    }
  }
  let toolReviewSequence = 0;
  function appendToolReviewCards(container, ids, outcome, reason = "") {
    const coverage = accessLensWorkflow.coverage(
      exportReport,
      scanPolicy.staleDays,
    );
    const section = document.createElement("section");
    section.className = "tool-review-cards";
    for (const id of [...new Set(ids || [])]) {
      const criterion = coverage.criteria.find((item) => item.id === id);
      if (!criterion) continue;
      const card = document.createElement("section");
      card.className = "review-card";
      card.dataset.toolCriterion = id;
      const title = document.createElement("h3");
      title.textContent = id + " " + criterion.name;
      card.append(title);
      const status = document.createElement("p");
      status.className = "review-status";
      status.textContent =
        "Measurement: " + outcome + ". Criterion: " + criterion.status;
      card.append(status);
      const instruction = document.createElement("p");
      instruction.textContent = criterion.instruction;
      card.append(instruction);
      if (reason) {
        const recovery = document.createElement("p");
        recovery.textContent =
          "Evidence: " +
          reason +
          ". " +
          (/limit/.test(reason)
            ? "The selected budget left work uninspected. Adjust the limits and retry, or inspect the remainder manually."
            : /disconnect|unavailable|interrupt/.test(reason)
              ? "Keep the page active, close DevTools and retry the related tool. Existing evidence remains recorded."
              : "Inspect the recorded observations and relevant states before deciding.");
        card.append(recovery);
      }
      if (criterion.rules.violations.length) {
        const warning = document.createElement("p");
        warning.textContent =
          "Detected failures remain: " +
          criterion.rules.violations.join(", ") +
          ". A manual Pass does not clear these findings.";
        card.append(warning);
      }
      appendInlineReview(
        card,
        id,
        () => render(),
        "tool-" + ++toolReviewSequence + "-" + id.replaceAll(".", "-"),
      );
      const details = document.createElement("details"),
        summary = document.createElement("summary");
      summary.textContent = "Evidence and scope";
      details.append(summary);
      const evidence = document.createElement("p");
      evidence.textContent =
        criterion.elementCoverage.uniqueObservedTargets +
        " observed targets; enumeration " +
        criterion.elementCoverage.relevantElementEnumeration +
        ". Other elements and states still require review.";
      details.append(evidence);
      card.append(details);
      appendCriterionTools(card, id);
      section.append(card);
    }
    container.append(section);
  }
  function renderKeyboard(results) {
    appendToolReviewCards(
      results,
      ["2.1.1", "2.1.2", "2.4.3", "2.4.7", "2.4.11"],
      exportReport.keyboardTest?.status || "Not run",
    );
    if (freshKeyboardRequired()) {
      const warning = document.createElement("p");
      warning.id = "keyboardFreshRequired";
      warning.setAttribute("role", "status");
      warning.textContent =
        "Complete a fresh keyboard traversal to replace ambiguous earlier runs. Interrupted attempts remain incomplete. Then review the new transcript separately.";
      results.append(warning);
    }
    const help = document.createElement("details");
    help.className = "view-help";
    help.open = !exportReport.keyboardTest;
    const helpTitle = document.createElement("summary");
    helpTitle.textContent = "How to run and review the keyboard test";
    help.append(helpTitle);
    const note = document.createElement("p");
    note.textContent =
      "Run real Tab and Shift+Tab presses and record where focus goes for human review. No controls are activated. Keep this tab active and avoid typing during the run. Press Escape or click Stop to interrupt. Open a dialog or other state yourself, scan it, then run a separate test.";
    help.append(note);
    results.append(help);
    if (keyboardError) {
      const error = document.createElement("p");
      error.id = "keyboardError";
      error.setAttribute("role", "alert");
      error.textContent = keyboardError;
      results.append(error);
    }
    const label = document.createElement("label");
    label.textContent = "Steps in each direction ";
    const steps = document.createElement("input");
    steps.id = "keyboardSteps";
    steps.type = "number";
    steps.min = "1";
    steps.max = "100";
    steps.value = "20";
    steps.style.width = "70px";
    label.append(steps);
    results.append(label);
    const start = document.createElement("button");
    start.id = "runKeyboard";
    start.textContent = "Run keyboard test";
    start.onclick = () => runKeyboard(steps.value);
    results.append(start);
    const setup = document.createElement("ol");
    for (const instruction of [
      "Open Settings → Automated keyboard testing and click Enable keyboard testing. It is off by default; check that the status says testing is enabled.",
      "If the browser disabled Access Lens after an update, review its requested permissions on the browser Extensions page and re-enable it. Keyboard testing requires the debugger permission included with installation.",
      "Close DevTools and other debuggers. Return to this webpage and refresh it if the extension was updated or reloaded, then open Access Lens → View → Keyboard test.",
      "Choose the steps and click Run keyboard test. Wait for the debugging banner, leave it open, then click Begin traversal in the webpage. Canceling the banner stops the test. Keep this tab active and avoid typing during the run.",
    ]) {
      const item = document.createElement("li");
      item.textContent = instruction;
      setup.append(item);
    }
    // Setup must remain visible even when an earlier transcript exists.
    const setupTitle = document.createElement("p");
    setupTitle.textContent = "Set up and start keyboard testing:";
    results.insertBefore(setupTitle, help);
    results.insertBefore(setup, help);
    const run = exportReport.keyboardTest;
    if (!run) {
      const empty = document.createElement("p");
      empty.textContent = "No keyboard transcript for this page state yet.";
      results.append(empty);
      return;
    }
    const triage = accessLensFeatures.keyboardReview(exportReport),
      analysis = document.createElement("section");
    analysis.id = "keyboardTriage";
    const heading = document.createElement("h3");
    heading.textContent = "Automatic transcript review";
    analysis.append(heading);
    const scope = document.createElement("p");
    scope.textContent = triage.current
      ? `${triage.groups.reduce((sum, group) => sum + group.nodes.length, 0)} grouped observations across ${triage.groups.length} review topics. Repeated targets are grouped within each topic. ${triage.truncated ? "Observation limit reached. " : ""}These observations do not automatically pass or fail a keyboard criterion.`
      : "This transcript belongs to an earlier or unverified scan/state. Run a fresh traversal for current review tasks.";
    analysis.append(scope);
    for (const group of triage.groups) {
      const action = document.createElement("button");
      action.textContent = `${group.help}: ${group.nodes.length}`;
      action.onclick = () => {
        view = "Review";
        reviewQueue = "manual";
        reviewKey = group.id;
        reviewElement = 0;
        render();
      };
      analysis.append(action);
    }
    if (triage.current && !triage.groups.length) {
      const note = document.createElement("p");
      note.textContent =
        "No supported indicators found in the recorded steps. Task operation, unvisited controls, focus appearance, and meaningful order still need review.";
      analysis.append(note);
    }
    results.append(analysis);
    const summary = document.createElement("p");
    summary.id = "keyboardSummary";
    const reasons = {
      "focus-left-document":
        "focus moved outside the webpage; keep this tab active and begin traversal from the webpage",
      "frame-boundary": "reached an embedded frame",
      "step-limit-reached": "reached the selected step limit",
      "stopped-by-user": "stopped by the user",
      "driver-unavailable": "keyboard driver disconnected",
      "driver-disconnected": "browser debugger disconnected",
      "debugger-canceled":
        "canceled from the browser debugging banner; leave the banner open during testing",
      "time-limit": "reached the test time limit",
      "disabled-in-settings": "keyboard testing disabled in Settings",
      "page-navigated": "page navigated",
      "browser-or-worker-restarted": "browser or extension restarted",
    };
    summary.textContent = `${run.status}: ${reasons[run.reason] || run.reason || "recording"} - ${Math.max(0, run.entries.length - 1)} key presses. ${run.startedAt}. Human review required. This does not pass WCAG keyboard checks.`;
    if (run.scannedAt !== exportReport.scannedAt)
      summary.textContent +=
        " Earlier scan: run again to test the current page.";
    results.append(summary);
    const pathLabel = document.createElement("label");
    pathLabel.style.display = "block";
    const pathToggle = document.createElement("input");
    pathToggle.id = "keyboardPath";
    pathToggle.type = "checkbox";
    pathToggle.checked = keyboardPathVisible;
    pathToggle.onchange = () => {
      keyboardPathVisible = pathToggle.checked;
      position();
    };
    pathLabel.append(
      pathToggle,
      document.createTextNode(" Show numbered keyboard path"),
    );
    results.append(pathLabel);
    const direction = document.createElement("select");
    direction.id = "keyboardPathDirection";
    direction.style.margin = "6px 0";
    direction.setAttribute("aria-label", "Keyboard path direction");
    for (const [value, label] of [
      ["forward", "Forward Tab"],
      ["reverse", "Reverse Shift+Tab"],
      ["all", "Both directions"],
    ]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      direction.append(option);
    }
    direction.value = keyboardPathDirection;
    direction.onchange = () => {
      keyboardPathDirection = direction.value;
      position();
    };
    results.append(direction);
    const legend = document.createElement("p");
    legend.textContent =
      "Numbers match the recorded step numbers below. Solid blue arrows: Tab; dashed arrows and purple numbers: Shift+Tab. Positions follow the current page; missing elements break the path. Collapse the sidebar to see elements beneath it.";
    help.append(legend);
    const assessmentLabel = document.createElement("label");
    assessmentLabel.style.display = "block";
    assessmentLabel.textContent = "Human assessment of this keyboard run ";
    const assessment = document.createElement("select");
    assessment.id = "keyboardAssessment";
    for (const [value, label] of [
      ["not-reviewed", "Not reviewed"],
      ["pass", "Pass"],
      ["fail", "Fail"],
    ]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = label;
      assessment.append(option);
    }
    assessment.disabled = Boolean(freshKeyboardRequired());
    assessment.value = run.assessment?.status || "not-reviewed";
    assessmentLabel.append(assessment);
    results.append(assessmentLabel);
    const assessmentStatus = document.createElement("p");
    assessmentStatus.id = "keyboardAssessmentStatus";
    assessmentStatus.setAttribute("role", "status");
    assessmentStatus.textContent = run.assessment?.checkedAt
      ? `Assessment: ${run.assessment.status}, recorded ${run.assessment.checkedAt}. Applies to this run only.`
      : "Review the recorded steps, then mark Pass or Fail. This does not fill in the WCAG criterion checklist.";
    results.append(assessmentStatus);
    assessment.onchange = async () => {
      if (freshKeyboardRequired()) {
        assessment.value = "not-reviewed";
        return;
      }
      let attribution;
      try {
        attribution = await auditorAttribution();
      } catch {
        assessment.value = run.assessment?.status || "not-reviewed";
        assessmentStatus.textContent =
          "Auditor settings could not be read. The assessment was not recorded; open Settings and retry.";
        return;
      }
      const previousAssessment = run.assessment;
      run.assessment = {
        status: assessment.value,
        checkedAt: new Date().toISOString(),
        runId: run.id,
        attribution,
      };
      assessment.disabled = true;
      let recoveryError = false;
      if (globalThis.chrome?.runtime?.id) {
        try {
          const saved = await keyboardMessage("assessment", {
            runId: run.id,
            status: assessment.value,
          });
          run.assessment = saved.assessment || run.assessment;
        } catch (error) {
          if (error.code === "FRESH_TRAVERSAL_REQUIRED") {
            if (previousAssessment) run.assessment = previousAssessment;
            else delete run.assessment;
            assessment.value = run.assessment?.status || "not-reviewed";
            assessment.disabled = true;
            assessmentStatus.textContent = error.message;
            return;
          }
          recoveryError = true;
        }
      }
      exportReport.wcagCoverage = accessLensWorkflow.coverage(
        exportReport,
        scanPolicy.staleDays,
      );
      await refreshSitemap(true);
      await saveReport(true, true);
      assessment.disabled = false;
      assessmentStatus.textContent = `Assessment: ${run.assessment.status}, recorded ${run.assessment.checkedAt}. Included in this report's JSON.${recoveryError ? " The local recovery copy could not be updated; export JSON to retain this assessment." : ""}`;
    };
    const transcript = document.createElement("ol");
    transcript.id = "keyboardTranscript";
    transcript.style.paddingLeft = "0";
    transcript.style.listStyle = "none";
    for (const entry of run.entries) {
      const item = document.createElement("li");
      const locate = document.createElement("button");
      locate.className = "node";
      locate.dataset.keyboardStep = entry.step;
      locate._node = { target: entry.target, html: "", text: "" };
      locate.textContent = `${entry.step ? "#" + entry.step + " " : ""}${entry.key} (${entry.elapsedMs} ms): ${entry.target.join(" -> ") || "No page focus"}`;
      locate.onclick = () => inspect(locate._node);
      item.append(locate);
      const detail = document.createElement("p");
      detail.textContent = `${entry.flags.join(", ") || "No visibility flag"}${run.repeatedFocus?.includes(entry.step) ? "; repeated focus (review, not proof of a trap)" : ""}. Outline: ${entry.indicator?.outlineWidth || 0}px ${entry.indicator?.outlineStyle || "unknown"}; shadow: ${entry.indicator?.boxShadowPresent ? "present" : "absent"}. Indicator appearance needs visual review.`;
      if (entry.visibility)
        detail.textContent += ` Focus coverage sample: ${entry.visibility.visiblePoints}/${entry.visibility.sampledPoints} points visible, ${entry.visibility.coveredPoints} covered by opaque content, ${entry.visibility.unknownPoints} uncertain, ${entry.visibility.outsideViewportPoints} outside the viewport. Partial coverage alone is not a 2.4.11 failure. Hit testing may miss pointer-transparent overlays and does not measure focus-indicator contrast.`;
      item.append(detail);
      transcript.append(item);
    }
    results.append(transcript);
    const limitations = document.createElement("p");
    limitations.textContent = run.limitations.join(" ");
    results.append(limitations);
  }
  async function tooltipMessage(
    action,
    payload = {},
    filename = exportFilename,
  ) {
    const response = await accessLensFeatures.sendRuntime({
      type: "access-lens-tooltip",
      action,
      filename,
      ...payload,
    });
    if (!response || response.error)
      throw new Error(response?.error || "Tooltip test unavailable.");
    return response;
  }
  function validTooltipPair(pair) {
    return (
      pair &&
      pair.scanId === exportReport?.scanId &&
      pair.trigger.isConnected &&
      pair.popup.isConnected &&
      JSON.stringify(accessLensChecks.target(pair.trigger)) ===
        JSON.stringify(pair.target) &&
      JSON.stringify(accessLensChecks.target(pair.popup)) ===
        JSON.stringify(pair.popupTarget)
    );
  }
  function chooseTooltipPair() {
    if (
      !exportReport ||
      tooltipPairDialog ||
      tooltipController ||
      keyboardController ||
      spacingController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    )
      return;
    const source = exportReport,
      filename = exportFilename,
      inventory = accessLensChecks.elements(),
      previous = root.activeElement;
    const forbidden = new Set([
      "html",
      "body",
      "iframe",
      "frame",
      "script",
      "style",
      "noscript",
      "template",
      "head",
      "meta",
      "link",
      "title",
    ]);
    const rendered = (node) => {
      const box = node.getBoundingClientRect();
      if (!box.width || !box.height) return false;
      for (
        let current = node;
        current;
        current = current.parentElement || current.getRootNode().host
      ) {
        const style = getComputedStyle(current);
        if (
          ["hidden", "collapse"].includes(style.visibility) ||
          style.display === "none" ||
          style.contentVisibility === "hidden" ||
          Number.parseFloat(style.opacity) === 0
        )
          return false;
      }
      return true;
    };
    const entries = inventory.elements
      .filter((node) => !forbidden.has(node.localName))
      .map((node) => ({ node, target: accessLensChecks.target(node) }))
      .filter(
        (entry) =>
          entry.target.length <= 30 &&
          entry.target.every((part) => part.length <= 4000),
      );
    const dialog = document.createElement("dialog");
    dialog.id = "tooltipPairDialog";
    dialog.setAttribute("aria-labelledby", "tooltipPairTitle");
    dialog.style.cssText =
      "pointer-events:auto;width:min(700px,calc(100vw - 48px));max-height:80vh;overflow:auto;background:#172b48;color:white;padding:20px;border:2px solid white;font:14px system-ui";
    const title = document.createElement("h2");
    title.id = "tooltipPairTitle";
    title.textContent = "Choose custom tooltip pair";
    const help = document.createElement("p");
    help.id = "tooltipPairHelp";
    help.textContent =
      "Select the trigger and popup by structural path. Trigger choices are rendered; hidden popup elements are included. Selecting does not activate page elements or prove their relationship. Up to 5,000 document/open-shadow elements are inspected; frames and closed roots are excluded." +
      (inventory.truncated
        ? " Element limit reached; some choices are unavailable."
        : "");
    dialog.setAttribute("aria-describedby", help.id);
    dialog.append(title, help);
    const suggestionLabel = document.createElement("label"),
      suggestionSelect = document.createElement("select");
    suggestionSelect.id = "tooltipPairSuggestion";
    suggestionLabel.htmlFor = suggestionSelect.id;
    suggestionLabel.textContent = "Previous custom pair suggestions";
    suggestionSelect.style.cssText = "display:block;width:100%;margin:4px 0";
    const suggestionStatus = document.createElement("p");
    suggestionStatus.id = "tooltipPairSuggestionStatus";
    suggestionStatus.setAttribute("role", "status");
    const archiveButton = document.createElement("button");
    archiveButton.id = "loadTooltipPairArchive";
    archiveButton.textContent = "Include selected-folder archives";
    const refreshButton = document.createElement("button");
    refreshButton.id = "refreshTooltipPairSuggestions";
    refreshButton.textContent = "Refresh local suggestions";
    const suggestionHelp = document.createElement("p");
    suggestionHelp.textContent =
      "Historical paths only, from earlier custom-pair runs with recorded observations for this page/state. Paths may now identify different content. Review both elements and confirm again. Prior findings, observations and approvals are not restored. Different historical popups may be listed for one trigger.";
    dialog.append(
      suggestionLabel,
      suggestionSelect,
      suggestionStatus,
      suggestionHelp,
      refreshButton,
      archiveButton,
    );
    let suggestions = [],
      suggestionRequest = 0;
    const selectors = [],
      filters = [],
      fills = [];
    for (const [kind, name] of [
      ["trigger", "Trigger"],
      ["popup", "Popup"],
    ]) {
      const filterLabel = document.createElement("label"),
        filter = document.createElement("input");
      filter.type = "search";
      filter.style.cssText = "display:block;width:100%;margin:4px 0 8px";
      filter.id = "tooltipPair" + name + "Filter";
      filterLabel.htmlFor = filter.id;
      filterLabel.textContent = name + " path filter";
      const label = document.createElement("label"),
        select = document.createElement("select");
      select.id = "tooltipPair" + name;
      label.htmlFor = select.id;
      label.textContent = name + " element";
      label.style.display = "block";
      select.style.cssText = "display:block;width:100%;margin:4px 0";
      const count = document.createElement("p");
      count.setAttribute("role", "status");
      const fill = () => {
        const selected = select.value;
        select.replaceChildren();
        const empty = document.createElement("option");
        empty.value = "";
        empty.textContent = "Choose " + kind;
        select.append(empty);
        const matches = entries.filter(
          (entry) =>
            (kind !== "trigger" || rendered(entry.node)) &&
            entry.target
              .join(" → ")
              .toLowerCase()
              .includes(filter.value.trim().toLowerCase()),
        );
        const shown = matches.slice(0, 200);
        for (const entry of shown) {
          const option = document.createElement("option");
          option.value = String(entries.indexOf(entry));
          option.textContent = entry.target.join(" → ");
          select.append(option);
        }
        if ([...select.options].some((option) => option.value === selected))
          select.value = selected;
        count.textContent =
          matches.length +
          " matching elements; " +
          shown.length +
          " shown." +
          (matches.length > 200
            ? " Refine the path filter to see other elements."
            : "");
      };
      filter.oninput = () => {
        confirmation.checked = false;
        suggestionSelect.value = "";
        fill();
        update();
      };
      select.onchange = () => {
        confirmation.checked = false;
        suggestionSelect.value = "";
        update();
      };
      fill();
      selectors.push(select);
      filters.push(filter);
      fills.push(fill);
      dialog.append(filterLabel, filter, label, select, count);
    }
    const confirmationLabel = document.createElement("label"),
      confirmation = document.createElement("input");
    confirmation.type = "checkbox";
    confirmation.id = "tooltipPairConfirmed";
    confirmationLabel.append(
      confirmation,
      document.createTextNode(
        " I confirm these are the trigger and popup I intend to test.",
      ),
    );
    const use = document.createElement("button");
    use.id = "useTooltipPair";
    use.textContent = "Use selected pair";
    use.disabled = true;
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel selection";
    cancel.onclick = () => dialog.close();
    const error = document.createElement("p");
    error.setAttribute("role", "alert");
    function update() {
      use.disabled =
        !confirmation.checked ||
        selectors.some((select) => !select.value) ||
        selectors[0].value === selectors[1].value;
    }
    function currentPairEntries(item) {
      const trigger = entries.find(
        (entry) => JSON.stringify(entry.target) === JSON.stringify(item.target),
      );
      const popup = entries.find(
        (entry) =>
          JSON.stringify(entry.target) === JSON.stringify(item.popupTarget),
      );
      return trigger?.node.isConnected &&
        popup?.node.isConnected &&
        rendered(trigger.node) &&
        JSON.stringify(accessLensChecks.target(trigger.node)) ===
          JSON.stringify(item.target) &&
        JSON.stringify(accessLensChecks.target(popup.node)) ===
          JSON.stringify(item.popupTarget)
        ? [trigger, popup]
        : null;
    }
    suggestionSelect.onchange = () => {
      confirmation.checked = false;
      update();
      if (suggestionSelect.value === "") return;
      const item = suggestions[Number(suggestionSelect.value)],
        pair = item && currentPairEntries(item);
      if (!pair) {
        suggestionStatus.textContent =
          "Those paths are unavailable or changed. Choose both elements manually.";
        suggestionSelect.value = "";
        return;
      }
      for (let index = 0; index < 2; index++) {
        filters[index].value = pair[index].target.join(" → ");
        fills[index]();
        selectors[index].value = String(entries.indexOf(pair[index]));
      }
      suggestionStatus.textContent =
        "Historical paths loaded for review. Last observed " +
        item.finishedAt +
        ". Confirm this current pair before using it.";
      update();
    };
    async function loadSuggestions(includeArchive = false) {
      const request = ++suggestionRequest;
      suggestionSelect.disabled = true;
      refreshButton.disabled = true;
      archiveButton.disabled = true;
      suggestionStatus.textContent = "Loading historical pair suggestions…";
      try {
        const result = await tooltipMessage(
          "suggestions",
          { report: source, includeArchive },
          filename,
        );
        if (
          disposed ||
          !dialog.open ||
          source !== exportReport ||
          tooltipPairDialog !== dialog ||
          request !== suggestionRequest
        )
          return;
        if (
          result.requiresConfirmation !== true ||
          !Array.isArray(result.items) ||
          result.items.length > 100
        )
          throw new Error();
        suggestions = result.items.map((item) => {
          if (
            !item ||
            Object.keys(item).some(
              (key) =>
                ![
                  "target",
                  "popupTarget",
                  "sourceScanId",
                  "sourceRunId",
                  "recordedAt",
                  "finishedAt",
                ].includes(key),
            ) ||
            item.sourceScanId === source.scanId ||
            !Number.isFinite(Date.parse(item.finishedAt)) ||
            Date.parse(item.finishedAt) > Date.parse(source.scannedAt) ||
            Date.parse(item.finishedAt) < Date.parse(item.recordedAt)
          )
            throw new Error();
          const fields = {
            reviewId: item.sourceRunId,
            scanId: item.sourceScanId,
            status: "not-tested",
            checkedAt: item.recordedAt,
            attribution: null,
          };
          const target = accessLensElementReviews([
              { ...fields, target: item.target },
            ])[0].target,
            popupTarget = accessLensElementReviews([
              { ...fields, target: item.popupTarget },
            ])[0].target;
          if (JSON.stringify(target) === JSON.stringify(popupTarget))
            throw new Error();
          return { ...item, target, popupTarget };
        });
        suggestionSelect.replaceChildren();
        const none = document.createElement("option");
        none.value = "";
        none.textContent = "Choose a historical pair to review";
        suggestionSelect.append(none);
        let unavailable = 0;
        for (const [index, item] of suggestions.entries()) {
          const option = document.createElement("option");
          option.value = String(index);
          option.disabled = !currentPairEntries(item);
          if (option.disabled) unavailable++;
          option.textContent =
            (option.disabled ? "Unavailable now: " : "") +
            item.target.join(" → ") +
            " / " +
            item.popupTarget.join(" → ") +
            " · " +
            item.finishedAt;
          suggestionSelect.append(option);
        }
        const archive = result.archiveSources;
        suggestionStatus.textContent =
          suggestions.length +
          " historical pair suggestion(s); " +
          unavailable +
          " unavailable in the current element inventory. " +
          (result.scope === "local-and-selected-folder-archive"
            ? "Searched local evidence and selected-folder archives. "
            : "Searched local preserved evidence only. ") +
          (archive && !archive.folderSelected
            ? "No evidence folder selected. "
            : archive && !archive.archiveFound
              ? "No selected-folder archive was found. "
              : "") +
          (result.limited
            ? "Scope limit reached; older pairs may be omitted. "
            : "") +
          (archive && (archive.invalid || archive.unreadable)
            ? "Some archive files were invalid or unreadable; results are partial. "
            : "") +
          "Choose a suggestion, then review and confirm both current elements.";
      } catch {
        if (
          !disposed &&
          source === exportReport &&
          tooltipPairDialog === dialog &&
          request === suggestionRequest
        ) {
          suggestions = [];
          suggestionSelect.replaceChildren();
          suggestionStatus.textContent =
            "Suggestions could not be read. Choose both elements manually, or restore evidence-folder access and retry. Historical evidence was not changed.";
        }
      } finally {
        if (tooltipPairDialog === dialog && request === suggestionRequest) {
          suggestionSelect.disabled = !suggestions.length;
          refreshButton.disabled = false;
          archiveButton.disabled = false;
        }
      }
    }
    refreshButton.onclick = () => loadSuggestions();
    archiveButton.onclick = () => loadSuggestions(true);
    confirmation.onchange = update;
    use.onclick = () => {
      const trigger = entries[Number(selectors[0].value)],
        popup = entries[Number(selectors[1].value)];
      const pair = {
        scanId: source.scanId,
        trigger: trigger.node,
        popup: popup.node,
        target: trigger.target,
        popupTarget: popup.target,
      };
      if (source !== exportReport || !validTooltipPair(pair)) {
        error.textContent =
          "The page or selection changed. Cancel and choose the pair again.";
        use.disabled = true;
        return;
      }
      tooltipPair = pair;
      tooltipTarget = JSON.stringify(pair.target);
      dialog.close();
      render();
      root.querySelector("#runTooltip")?.focus();
    };
    dialog.append(confirmationLabel, error, use, cancel);
    root.append(dialog);
    tooltipPairDialog = dialog;
    dialog.addEventListener(
      "close",
      () => {
        dialog.remove();
        if (tooltipPairDialog === dialog) tooltipPairDialog = null;
        if (!disposed && previous?.isConnected)
          previous.focus({ preventScroll: true });
      },
      { once: true },
    );
    dialog.showModal();
    selectors[0].focus();
    loadSuggestions();
  }
  async function runTooltip() {
    if (
      !exportReport ||
      !tooltipTarget ||
      tooltipController ||
      keyboardController ||
      spacingController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    )
      return;
    if (tooltipPair && !validTooltipPair(tooltipPair)) {
      tooltipPair = null;
      tooltipTarget = "";
      checksError = "The custom pair changed. Select both elements again.";
      render();
      return;
    }
    const pair = tooltipPair;
    const snapshot = exportReport,
      filename = exportFilename,
      address = location.href,
      originalFocus = root.activeElement || document.activeElement;
    const scroll = { x: scrollX, y: scrollY },
      visibility = $("aside").style.visibility,
      measuring = globalThis.__accessLensMeasuring;
    const controller = new AbortController();
    tooltipController = controller;
    checksError = "";
    globalThis.__accessLensScanLock = true;
    globalThis.__accessLensMeasuring = true;
    let ready,
      stop,
      preparationTimedOut = false;
    $("#scan").disabled = true;
    $("#export").disabled = true;
    viewSelect.disabled = true;
    stateSlot.disabled = true;
    try {
      const response = await tooltipMessage(
        "begin",
        {
          target: JSON.parse(tooltipTarget),
          report: snapshot,
          ...(pair
            ? {
                selectionSource: "auditor-selected-pair",
                popupTarget: pair.popupTarget,
                pairConfirmed: true,
              }
            : {}),
        },
        filename,
      );
      tooltipToken = response.token;
      if (!tooltipToken || controller.signal.aborted || disposed) return;
      $("aside").inert = true;
      $("aside").style.visibility = "hidden";
      $("#overlay").replaceChildren();
      ready = document.createElement("div");
      ready.id = "tooltipReady";
      ready.setAttribute("role", "dialog");
      ready.setAttribute("aria-label", "Prepare active tooltip test");
      ready.style.cssText =
        "pointer-events:auto;position:fixed;right:12px;top:70px;width:min(350px,calc(100vw - 64px));box-sizing:border-box;padding:16px;background:#172b48;color:white;border:2px solid white;font:14px system-ui";
      const instructions = document.createElement("p");
      instructions.id = "tooltipInstructions";
      instructions.textContent =
        (pair
          ? "Auditor-selected pair: the extension has not inferred an association. "
          : "") +
        "Keep the debugging banner open. This tests one selected trigger with pointer movement, keyboard focus and Escape. Keep this tab active and avoid other input. It samples visibility before and after two three-second waits; application handlers may run. Focus and scroll restoration cannot undo application changes.";
      const begin = document.createElement("button");
      begin.id = "beginTooltip";
      begin.textContent = "Begin selected tooltip test";
      begin.setAttribute("aria-describedby", "tooltipInstructions");
      const cancel = document.createElement("button");
      cancel.textContent = "Cancel preparation";
      cancel.onclick = () => controller.abort();
      ready.append(instructions, begin, cancel);
      root.append(ready);
      begin.focus();
      const proceed = await new Promise((resolve) => {
        const finish = (value) => {
          clearTimeout(timer);
          controller.signal.removeEventListener("abort", abort);
          begin.onclick = null;
          resolve(value);
        };
        const abort = () => finish(false),
          timer = setTimeout(() => {
            preparationTimedOut = true;
            finish(false);
          }, 85000);
        begin.onclick = () => finish(true);
        controller.signal.addEventListener("abort", abort, { once: true });
        if (controller.signal.aborted) abort();
      });
      if (!proceed || disposed) {
        if (preparationTimedOut)
          checksError =
            "Tooltip preparation timed out. Prepare again when ready.";
        return;
      }
      ready.remove();
      ready = null;
      stop = document.createElement("button");
      stop.id = "stopTooltip";
      stop.textContent = "Stop tooltip test";
      stop.style.cssText =
        "pointer-events:auto;position:fixed;right:12px;top:12px;padding:12px;background:#172b48;color:white;border:2px solid white;font:14px system-ui";
      root.append(stop);
      const cancelRun = () => {
        tooltipMessage("cancel", { token: tooltipToken }, filename).catch(
          () => {},
        );
      };
      controller.signal.addEventListener("abort", cancelRun, { once: true });
      stop.onclick = () => controller.abort();
      try {
        const result = await tooltipMessage(
          "run",
          { token: tooltipToken },
          filename,
        );
        const check = accessLensTooltipInteraction(result.check);
        if (
          !disposed &&
          snapshot === exportReport &&
          address === location.href &&
          check.scanId === snapshot.scanId
        ) {
          snapshot.supplementalChecks.checks = accessLensWithTooltipInteraction(
            snapshot.supplementalChecks.checks,
            check,
          );
          await refreshSitemap(true);
          await saveReport(true, true);
        }
      } finally {
        controller.signal.removeEventListener("abort", cancelRun);
      }
    } catch (error) {
      checksError = error.message;
    } finally {
      if (tooltipToken)
        await tooltipMessage(
          "cancel",
          {
            token: tooltipToken,
            ...(preparationTimedOut ? { reason: "time-limit" } : {}),
          },
          filename,
        ).catch(() => {});
      tooltipToken = null;
      ready?.remove();
      stop?.remove();
      tooltipController = null;
      globalThis.__accessLensScanLock = false;
      if (measuring === undefined) delete globalThis.__accessLensMeasuring;
      else globalThis.__accessLensMeasuring = measuring;
      if (!disposed) {
        $("aside").inert = false;
        $("aside").style.visibility = visibility;
        $("#scan").disabled = false;
        $("#export").disabled = false;
        viewSelect.disabled = false;
        stateSlot.disabled = false;
        if (address === location.href) {
          scrollTo(scroll.x, scroll.y);
          if (originalFocus?.isConnected)
            originalFocus.focus({ preventScroll: true });
        }
        render();
        root.querySelector("#runTooltip")?.focus({ preventScroll: true });
      }
    }
  }
  async function runDialogWatch(providedSelection = null) {
    if (
      disposed ||
      !exportReport ||
      !globalThis.accessLensDialogs ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    )
      return;
    if (!globalThis.chrome?.runtime?.id) {
      checksError = "Dialog testing requires the installed extension.";
      render();
      return;
    }
    const automatic = Array.isArray(providedSelection?.target),
      previousView = view;
    const snapshot = exportReport,
      address = location.href,
      runId = crypto.randomUUID();
    if (
      (snapshot.supplementalChecks?.checks || []).filter(
        (check) => check.id === "dialog-behavior",
      ).length >= 100
    ) {
      checksError = "Start a fresh scan before watching more dialogs.";
      render();
      return;
    }
    const controller = new AbortController();
    spacingController = controller;
    globalThis.__accessLensScanLock = true;
    checksError = "";
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot],
      disabled = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    const display = host.style.getPropertyValue("display"),
      priority = host.style.getPropertyPriority("display"),
      measuring = globalThis.__accessLensMeasuring;
    let running = false,
      check;
    globalThis.__accessLensMeasuring = true;
    $("#overlay").replaceChildren();
    const cancel = () => {
      accessLensFeatures
        .sendRuntime({ type: "access-lens-dialog", action: "cancel", runId })
        .catch(() => {});
    };
    const escape = (event) => {
      if (!running && event.key === "Escape") controller.abort();
    };
    controller.signal.addEventListener("abort", cancel, { once: true });
    document.addEventListener("keydown", escape, true);
    const notice = document.createElement("div");
    notice.id = "dialogWatchNotice";
    notice.style.cssText =
      "pointer-events:auto;position:fixed;top:12px;right:12px;padding:12px;max-width:340px;background:#172b48;color:white;font:13px system-ui;border-radius:6px";
    notice.append(
      document.createTextNode(
        "Open the modal dialog you want to test. The test will send Tab, Shift+Tab and Escape. ",
      ),
    );
    const stop = document.createElement("button");
    stop.textContent = "Stop watching";
    stop.onclick = () => controller.abort();
    notice.append(stop);
    root.append(notice);
    $("aside").style.display = "none";
    expand.hidden = false;
    collapse.setAttribute("aria-expanded", "false");
    try {
      const selection = automatic
        ? providedSelection
        : await accessLensDialogs.watch({ signal: controller.signal });
      controller.signal.throwIfAborted();
      running = true;
      notice.remove();
      host.style.setProperty("display", "none", "important");
      globalThis.__accessLensMeasuring = true;
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-dialog",
        action: "run",
        runId,
        scanId: snapshot.scanId,
        ...selection,
      });
      if (response?.error || !response?.check)
        throw new Error(response?.error || "Dialog driver unavailable.");
      check = accessLensDialogCheck(response.check);
      if (check.scanId !== snapshot.scanId || check.runId !== runId)
        throw new Error("Dialog evidence changed.");
    } catch (error) {
      checksError =
        error.message === "watch-timeout"
          ? "No newly opened modal was observed within 30 seconds."
          : controller.signal.aborted
            ? "Dialog watching stopped."
            : error.message || "Dialog testing was interrupted.";
    } finally {
      notice.remove();
      document.removeEventListener("keydown", escape, true);
      controller.signal.removeEventListener("abort", cancel);
      if (display) host.style.setProperty("display", display, priority);
      else host.style.removeProperty("display");
      if (measuring === undefined) delete globalThis.__accessLensMeasuring;
      else globalThis.__accessLensMeasuring = measuring;
      spacingController = null;
      globalThis.__accessLensScanLock = false;
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (!disposed) {
        $("aside").style.display = "";
        expand.hidden = true;
        collapse.setAttribute("aria-expanded", "true");
        if (check && snapshot === exportReport && location.href === address) {
          snapshot.supplementalChecks.checks =
            snapshot.supplementalChecks.checks
              .filter(
                (item) =>
                  item.id !== "dialog-behavior" ||
                  JSON.stringify(item.target) !== JSON.stringify(check.target),
              )
              .concat(check);
          snapshot.wcagCoverage = accessLensWorkflow.coverage(
            snapshot,
            scanPolicy.staleDays,
          );
        }
        view = automatic ? previousView : "Additional checks";
        render();
        if (check && location.href === address) {
          await refreshSitemap(true);
          await saveReport(true, true);
        }
      }
    }
  }
  async function runStateContrast(node) {
    if (
      !exportReport ||
      !globalThis.accessLensStateContrast ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    )
      return;
    const element = resolve(node.target);
    if (!element || !globalThis.chrome?.runtime?.id) {
      checksError = "Select a current control in the installed extension.";
      render();
      return;
    }
    const target = accessLensChecks.target(element),
      snapshot = exportReport,
      address = location.href;
    if (
      (snapshot.supplementalChecks?.checks || []).filter(
        (check) => check.id === "state-contrast",
      ).length >= 100 &&
      !snapshot.supplementalChecks.checks.some(
        (check) =>
          check.id === "state-contrast" &&
          JSON.stringify(check.target) === JSON.stringify(target),
      )
    ) {
      checksError =
        "This scan already has 100 control state tests. Start a fresh scan.";
      render();
      return;
    }
    const recordedAt = new Date().toISOString();
    const check = {
      id: "state-contrast",
      name: "Hover and focus contrast",
      runId: crypto.randomUUID(),
      scanId: snapshot.scanId,
      recordedAt,
      finishedAt: recordedAt,
      status: "interrupted",
      reason: "interrupted",
      criteria: ["1.4.3", "1.4.11", "2.4.7"],
      target,
      observations: [],
      stateMeasurements: [],
      truncated: false,
      reviewRequired: true,
      completeEnumeration: false,
    };
    const previousFocus = root.activeElement || document.activeElement,
      scroll = { x: scrollX, y: scrollY };
    const display = host.style.getPropertyValue("display"),
      priority = host.style.getPropertyPriority("display"),
      measuring = globalThis.__accessLensMeasuring;
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot],
      disabled = controls.map((control) => control.disabled);
    spacingController = new AbortController();
    checksError = "";
    globalThis.__accessLensScanLock = true;
    globalThis.__accessLensMeasuring = true;
    controls.forEach((control) => {
      control.disabled = true;
    });
    const escape = (event) => {
      if (event.key === "Escape") spacingController?.abort();
    };
    document.addEventListener("keydown", escape, true);
    let token;
    const message = async (action, extra = {}) => {
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-state-contrast",
        action,
        token,
        ...extra,
      });
      if (!response || response.error)
        throw new Error(
          response?.error || "State contrast driver unavailable.",
        );
      return response;
    };
    host.style.setProperty("display", "none", "important");
    try {
      element.scrollIntoView({
        block: "center",
        inline: "center",
        behavior: "instant",
      });
      ({ token } = await message("begin", { target }));
      for (const phase of ["normal", "hover", "focus"]) {
        spacingController.signal.throwIfAborted();
        const state = await message("state", { phase });
        const observation = await accessLensStateContrast.measure(
          target,
          phase,
          state.activated,
          spacingController.signal,
          token,
        );
        const verified = await message("verify", { phase });
        if (!verified.activated)
          observation.measurements = {
            phase,
            stateActivated: false,
            textStatus: "not-activated",
            indicatorStatus: "not-tested",
          };
        check.stateMeasurements.push(observation);
      }
      check.status = "completed-for-scope";
      check.reason = "states-measured";
    } catch {
      check.reason = spacingController.signal.aborted
        ? "interrupted"
        : "state-unavailable";
      checksError =
        "The state test stopped before every state could be measured. Recorded states remain available for review.";
    } finally {
      if (token) await message("end").catch(() => {});
      document.removeEventListener("keydown", escape, true);
      if (display) host.style.setProperty("display", display, priority);
      else host.style.removeProperty("display");
      if (measuring === undefined) delete globalThis.__accessLensMeasuring;
      else globalThis.__accessLensMeasuring = measuring;
      spacingController = null;
      globalThis.__accessLensScanLock = false;
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (location.href === address) {
        scrollTo(scroll.x, scroll.y);
        if (previousFocus?.isConnected)
          previousFocus.focus({ preventScroll: true });
      }
      check.finishedAt = new Date().toISOString();
      check.observations = check.stateMeasurements.filter(
        (item) =>
          item.measurements.textStatus !== "pass" ||
          (item.measurements.phase === "focus" &&
            item.measurements.indicatorStatus !== "meets-threshold"),
      );
      if (!disposed && snapshot === exportReport && location.href === address) {
        const normalized = accessLensStateContrastCheck(check);
        snapshot.supplementalChecks.checks = snapshot.supplementalChecks.checks
          .filter(
            (item) =>
              item.id !== "state-contrast" ||
              JSON.stringify(item.target) !== JSON.stringify(target),
          )
          .concat(normalized);
        snapshot.wcagCoverage = accessLensWorkflow.coverage(
          snapshot,
          scanPolicy.staleDays,
        );
        view = "Additional checks";
        render();
        await refreshSitemap(true);
        await saveReport(true, true);
      }
    }
  }
  async function runReflow() {
    if (
      !exportReport ||
      spacingController ||
      keyboardController ||
      discoveryRunning ||
      tooltipController ||
      globalThis.__accessLensScanLock
    )
      return;
    if (!globalThis.chrome?.runtime?.id) {
      checksError = "Reflow testing requires the installed extension.";
      render();
      return;
    }
    const snapshot = exportReport,
      address = location.href;
    const display = host.style.getPropertyValue("display"),
      priority = host.style.getPropertyPriority("display");
    spacingController = new AbortController();
    checksError = "";
    globalThis.__accessLensScanLock = true;
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot];
    const disabled = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    let token, check;
    const restore = async () => {
      if (token) {
        const response = await accessLensFeatures.sendRuntime({
          type: "access-lens-reflow",
          action: "end",
          token,
        });
        if (response?.error) throw new Error(response.error);
        token = null;
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    };
    const escape = (event) => {
      if (event.key === "Escape") spacingController?.abort();
    };
    document.addEventListener("keydown", escape, true);
    host.style.setProperty("display", "none", "important");
    try {
      check = await accessLensChecks.reflow({
        ...layoutLimits.reflow,
        signal: spacingController.signal,
        resize: async () => {
          const response = await accessLensFeatures.sendRuntime({
            type: "access-lens-reflow",
            action: "begin",
          });
          if (!response?.token || response.error)
            throw new Error(response?.error || "Reflow driver unavailable.");
          token = response.token;
        },
        restore,
      });
      if (!disposed && snapshot === exportReport && location.href === address) {
        snapshot.supplementalChecks.checks = snapshot.supplementalChecks.checks
          .filter((item) => item.id !== "reflow")
          .concat(check);
        snapshot.wcagCoverage = accessLensWorkflow.coverage(
          snapshot,
          scanPolicy.staleDays,
        );
      }
    } catch {
      checksError =
        "Reflow testing was interrupted. Reload the extension and page, then retry.";
    } finally {
      await restore().catch(() => {
        checksError = "Could not restore the test viewport. Reload this tab.";
      });
      document.removeEventListener("keydown", escape, true);
      if (display) host.style.setProperty("display", display, priority);
      else host.style.removeProperty("display");
      spacingController = null;
      globalThis.__accessLensScanLock = false;
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (!disposed) {
        render();
        (
          root.querySelector("#wizardReflow") ||
          root.querySelector("#runReflow")
        )?.focus({ preventScroll: true });
        if (check && location.href === address) {
          await refreshSitemap(true);
          await saveReport(true, true);
        }
      }
    }
  }
  async function runPointerWatch(element) {
    if (
      !exportReport ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    )
      return;
    const snapshot = exportReport,
      address = location.href.split("#")[0],
      controller = new AbortController();
    spacingController = controller;
    globalThis.__accessLensScanLock = true;
    checksError = "";
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot],
      disabled = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    const notice = document.createElement("div");
    notice.id = "pointerWatchNotice";
    notice.setAttribute("role", "region");
    notice.setAttribute("aria-label", "Pointer cancellation observation");
    notice.style.cssText =
      "pointer-events:auto;position:fixed;bottom:12px;right:12px;padding:12px;max-width:340px;background:#172b48;color:white;font:13px system-ui;border-radius:6px";
    const instructions = document.createElement("p");
    instructions.textContent =
      "Press and hold the selected control. Wait for the press observation, move outside the control, then release. The tool observes your actions without sending input. You have 30 seconds.";
    const stop = document.createElement("button");
    stop.tabIndex = -1;
    stop.textContent = "Stop pointer test";
    stop.onclick = () => controller.abort();
    notice.append(instructions, stop);
    root.append(notice);
    const measuring = globalThis.__accessLensMeasuring;
    globalThis.__accessLensMeasuring = true;
    $("#overlay").replaceChildren();
    $("aside").style.display = "none";
    expand.hidden = true;
    const escape = (event) => {
      if (event.key === "Escape") controller.abort();
    };
    document.addEventListener("keydown", escape, true);
    let check;
    try {
      check = await accessLensChecks.watchPointerCancellation({
        element,
        signal: controller.signal,
        onProgress: () => {
          instructions.textContent =
            "Press observed. Move outside the control and release to test cancellation.";
        },
      });
    } catch {
      checksError =
        "Pointer observation was interrupted. Select a current control and retry.";
    } finally {
      notice.remove();
      document.removeEventListener("keydown", escape, true);
      if (measuring === undefined) delete globalThis.__accessLensMeasuring;
      else globalThis.__accessLensMeasuring = measuring;
      spacingController = null;
      globalThis.__accessLensScanLock = false;
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (!disposed) {
        $("aside").style.display = "";
        expand.hidden = true;
        if (
          check &&
          snapshot === exportReport &&
          location.href.split("#")[0] === address
        ) {
          snapshot.supplementalChecks.checks.push(check);
          snapshot.wcagCoverage = accessLensWorkflow.coverage(
            snapshot,
            scanPolicy.staleDays,
          );
          view = "Additional checks";
          render();
          await refreshSitemap(true);
          await saveReport(true, true);
        } else render();
        root.querySelector("#watchPointer")?.focus({ preventScroll: true });
      }
    }
  }
  async function runBypassWatch(element) {
    if (
      !exportReport ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    )
      return;
    const snapshot = exportReport,
      address = location.href.split("#")[0],
      controller = new AbortController();
    spacingController = controller;
    globalThis.__accessLensScanLock = true;
    checksError = "";
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot],
      disabled = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    const notice = document.createElement("div");
    notice.id = "bypassWatchNotice";
    notice.setAttribute("role", "region");
    notice.setAttribute("aria-label", "Bypass-link observation");
    notice.style.cssText =
      "pointer-events:auto;position:fixed;top:12px;right:12px;padding:12px;max-width:340px;background:#172b48;color:white;font:13px system-ui;border-radius:6px";
    const instructions = document.createElement("p");
    instructions.textContent =
      "Reach the selected link using the keyboard and activate it with Enter. Then press Tab once. The tool observes your actions without activating the page. You have 30 seconds.";
    const stop = document.createElement("button");
    stop.tabIndex = -1;
    stop.textContent = "Stop bypass test";
    stop.onclick = () => controller.abort();
    notice.append(instructions, stop);
    root.append(notice);
    const measuring = globalThis.__accessLensMeasuring;
    globalThis.__accessLensMeasuring = true;
    $("#overlay").replaceChildren();
    $("aside").style.display = "none";
    expand.hidden = true;
    const escape = (event) => {
      if (event.key === "Escape") controller.abort();
    };
    document.addEventListener("keydown", escape, true);
    let check;
    try {
      check = await accessLensChecks.watchBypass({
        element,
        signal: controller.signal,
        onProgress: () => {
          instructions.textContent =
            "Activation observed. Press Tab once on the page to measure where keyboard navigation continues.";
        },
      });
    } catch {
      checksError = "Select a current same-page link, then retry.";
    } finally {
      notice.remove();
      document.removeEventListener("keydown", escape, true);
      if (measuring === undefined) delete globalThis.__accessLensMeasuring;
      else globalThis.__accessLensMeasuring = measuring;
      spacingController = null;
      globalThis.__accessLensScanLock = false;
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (!disposed) {
        $("aside").style.display = "";
        expand.hidden = true;
        if (
          check &&
          snapshot === exportReport &&
          location.href.split("#")[0] === address
        ) {
          const previous = (snapshot.supplementalChecks.checks || []).filter(
            (item) => item.id === "bypass-behavior",
          ).length;
          if (previous >= 100) {
            checksError =
              "This scan contains 100 bypass observations. Start a fresh scan before another test.";
          } else {
            snapshot.supplementalChecks.checks.push(check);
            snapshot.wcagCoverage = accessLensWorkflow.coverage(
              snapshot,
              scanPolicy.staleDays,
            );
          }
          view = "Additional checks";
          render();
          await refreshSitemap(true);
          await saveReport(true, true);
        } else render();
        root.querySelector("#watchBypass")?.focus({ preventScroll: true });
      }
    }
  }
  async function runFeedbackWatch() {
    if (
      !exportReport ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    )
      return;
    const snapshot = exportReport,
      address = location.href,
      controller = new AbortController(),
      finish = new AbortController();
    spacingController = controller;
    globalThis.__accessLensScanLock = true;
    checksError = "";
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot],
      disabled = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    const notice = document.createElement("div");
    notice.id = "feedbackWatchNotice";
    notice.setAttribute("role", "region");
    notice.setAttribute("aria-label", "Feedback observation");
    notice.style.cssText =
      "pointer-events:auto;position:fixed;top:12px;right:12px;padding:12px;max-width:340px;background:#172b48;color:white;font:13px system-ui;border-radius:6px";
    notice.append(
      document.createTextNode(
        "Use the page to display form errors or a status update, then finish. No form data is entered or submitted by this check. Observation ends after 30 seconds. ",
      ),
    );
    const complete = document.createElement("button");
    complete.textContent = "Finish feedback check";
    complete.onclick = () => finish.abort();
    const stop = document.createElement("button");
    stop.textContent = "Stop feedback check";
    stop.onclick = () => controller.abort();
    notice.append(complete, stop);
    root.append(notice);
    const measuring = globalThis.__accessLensMeasuring;
    globalThis.__accessLensMeasuring = true;
    $("#overlay").replaceChildren();
    $("aside").style.display = "none";
    expand.hidden = true;
    const escape = (event) => {
      if (event.key === "Escape") controller.abort();
    };
    document.addEventListener("keydown", escape, true);
    let check;
    try {
      check = await accessLensChecks.watchFeedback({
        signal: controller.signal,
        finishSignal: finish.signal,
      });
    } catch {
      checksError =
        "Feedback observation was interrupted. Retry on the current page state.";
    } finally {
      notice.remove();
      document.removeEventListener("keydown", escape, true);
      if (measuring === undefined) delete globalThis.__accessLensMeasuring;
      else globalThis.__accessLensMeasuring = measuring;
      spacingController = null;
      globalThis.__accessLensScanLock = false;
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (!disposed) {
        $("aside").style.display = "";
        expand.hidden = true;
        if (check && snapshot === exportReport && location.href === address) {
          snapshot.supplementalChecks.checks =
            snapshot.supplementalChecks.checks
              .filter((item) => item.id !== "form-feedback")
              .concat(check);
          snapshot.wcagCoverage = accessLensWorkflow.coverage(
            snapshot,
            scanPolicy.staleDays,
          );
          view = "Additional checks";
          render();
          await refreshSitemap(true);
          await saveReport(true, true);
        } else render();
        root.querySelector("#watchFeedback")?.focus({ preventScroll: true });
      }
    }
  }
  async function runLayoutBatch() {
    globalThis.accessLensChecks?.restorePreview?.();
    if (
      !exportReport ||
      spacingController ||
      keyboardController ||
      discoveryRunning ||
      tooltipController ||
      globalThis.__accessLensScanLock
    )
      return;
    await layoutPreferencesReady;
    const invalid = root.querySelector("#layoutBatchConfig input:invalid");
    if (invalid) {
      root.getElementById("layoutBatchConfig").open = true;
      invalid.reportValidity();
      invalid.focus();
      return;
    }
    const snapshot = exportReport,
      address = location.href;
    const display = host.style.getPropertyValue("display"),
      priority = host.style.getPropertyPriority("display");
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot],
      disabled = controls.map((control) => control.disabled);
    spacingController = new AbortController();
    const signal = spacingController.signal;
    globalThis.__accessLensScanLock = true;
    checksError = "";
    controls.forEach((control) => {
      control.disabled = true;
    });
    layoutBatchPresentation = {
      report: snapshot,
      startedAt: new Date().toISOString(),
      checks: new Map(),
      finishedAt: null,
    };
    const presentation = layoutBatchPresentation;
    const escape = (event) => {
      if (event.key === "Escape") spacingController?.abort();
    };
    document.addEventListener("keydown", escape, true);
    host.style.setProperty("display", "none", "important");
    let token,
      changed = false;
    const restore = async () => {
      if (!token) return;
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-reflow",
        action: "end",
        token,
      });
      if (response?.error) throw new Error(response.error);
      token = null;
      await new Promise((resolve) => setTimeout(resolve, 150));
    };
    const keep = (check) => {
      if (disposed || snapshot !== exportReport || location.href !== address)
        return false;
      if (check.id === "text-spacing") snapshot.textSpacingTest = check;
      else {
        const {
          id,
          name,
          criteria,
          recordedAt,
          startedAt,
          finishedAt,
          status,
          reason,
          observations,
          truncated,
          inspectedElements,
          sampledElements,
        } = check;
        const entry = {
          id,
          name,
          criteria,
          recordedAt: recordedAt || startedAt,
          finishedAt,
          status,
          reason:
            reason ||
            (check.overrideProblems?.length
              ? "style-overrides-unverified"
              : "geometric-measurements-only"),
          observations: [...observations, ...(check.overrideProblems || [])],
          truncated: Boolean(truncated),
          observationLimit: check.observationLimit,
          elementLimit: check.elementLimit,
          inspectedElements: inspectedElements ?? sampledElements,
          reviewRequired: true,
          completeEnumeration: false,
        };
        snapshot.supplementalChecks.checks = snapshot.supplementalChecks.checks
          .filter((item) => item.id !== id)
          .concat(entry);
      }
      presentation.checks.set(check.id, check);
      changed = true;
      return true;
    };
    try {
      const budgets = Object.values(layoutLimits).map(
        (value) => value.elementLimit,
      );
      const components = accessLensChecks.repeatedComponents({
        elementLimit: budgets.includes(0) ? 0 : Math.max(...budgets),
      });
      presentation.groups = components.groups;
      presentation.componentScope = components;
      const groups = components.groups.map((group) => ({
        ...group,
        id: "layout-components",
      }));
      snapshot.supplementalChecks.checks = snapshot.supplementalChecks.checks
        .filter((check) => check.id !== "layout-components")
        .concat(groups);
      changed = true;
      for (const profile of ["portrait", "landscape", "reflow"]) {
        signal.throwIfAborted();
        const check = await accessLensChecks.reflow({
          ...layoutLimits[
            profile === "reflow" ? "reflow" : "orientation-" + profile
          ],
          signal,
          profile,
          resize: async () => {
            const response = await accessLensFeatures.sendRuntime({
              type: "access-lens-reflow",
              action: "begin",
              profile,
            });
            if (!response?.token || response.error)
              throw new Error(
                response?.error || "Viewport testing unavailable",
              );
            token = response.token;
          },
          restore,
        });
        if (!keep(check)) return;
        if (check.status === "interrupted") {
          checksError =
            "Layout batch stopped. Completed and interrupted measurements were retained.";
          return;
        }
        if (check.reason === "viewport-unavailable")
          checksError =
            "Some viewport tests were unavailable. Close DevTools and retry with this tab active.";
      }
      signal.throwIfAborted();
      if (
        !keep(
          await accessLensChecks.textSpacing({
            ...layoutLimits["text-resize"],
            signal,
            resizeText: true,
          }),
        )
      )
        return;
      signal.throwIfAborted();
      keep(
        await accessLensChecks.textSpacing({
          ...layoutLimits["text-spacing"],
          signal,
        }),
      );
    } catch {
      checksError = signal.aborted
        ? "Layout batch stopped. Completed measurements were retained."
        : "Layout batch interrupted. Completed measurements were retained; retry remaining checks.";
    } finally {
      await restore().catch(() => {
        checksError = "Could not restore the viewport. Reload this tab.";
      });
      document.removeEventListener("keydown", escape, true);
      if (display) host.style.setProperty("display", display, priority);
      else host.style.removeProperty("display");
      spacingController = null;
      globalThis.__accessLensScanLock = false;
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (!disposed && snapshot === exportReport && location.href === address) {
        snapshot.wcagCoverage = accessLensWorkflow.coverage(
          snapshot,
          scanPolicy.staleDays,
        );
        presentation.finishedAt = new Date().toISOString();
        render();
        focusLayoutResults();
        if (changed) {
          await refreshSitemap(true);
          await saveReport(true, true);
        }
        if (
          !disposed &&
          snapshot === exportReport &&
          view === "Additional checks"
        )
          focusLayoutResults();
      }
    }
  }
  async function runSpacing() {
    globalThis.accessLensChecks?.restorePreview?.();
    if (
      !exportReport ||
      spacingController ||
      keyboardController ||
      discoveryRunning ||
      tooltipController
    )
      return;
    if (globalThis.__accessLensScanLock) {
      checksError =
        "Another scan is running. Wait for it to finish, then retry.";
      render();
      return;
    }
    const snapshot = exportReport;
    spacingController = new AbortController();
    checksError = "";
    globalThis.__accessLensScanLock = true;
    $("#scan").disabled = true;
    $("#export").disabled = true;
    viewSelect.disabled = true;
    $("#runTextSpacing").disabled = true;
    try {
      snapshot.textSpacingTest = await accessLensChecks.textSpacing({
        ...layoutLimits["text-spacing"],
        signal: spacingController.signal,
      });
    } catch {
      checksError =
        "Text-spacing test was interrupted. Review the page and try again.";
    } finally {
      globalThis.__accessLensScanLock = false;
      spacingController = null;
      if (!disposed) {
        $("#scan").disabled = false;
        $("#export").disabled = false;
        viewSelect.disabled = false;
        render();
        root.querySelector("#runTextSpacing")?.focus({ preventScroll: true });
        if (snapshot.textSpacingTest) {
          await refreshSitemap(true);
          await saveReport(true);
        }
      }
    }
  }
  async function runControlDiscovery() {
    if (
      !exportReport ||
      discoveryRunning ||
      keyboardController ||
      spacingController ||
      tooltipController
    )
      return;
    if (globalThis.__accessLensScanLock) {
      checksError = "Another scan is running. Wait for it to finish.";
      render();
      return;
    }
    const snapshot = exportReport,
      filename = exportFilename;
    discoveryRunning = true;
    checksError = "";
    globalThis.__accessLensScanLock = true;
    $("#scan").disabled = true;
    $("#export").disabled = true;
    viewSelect.disabled = true;
    stateSlot.disabled = true;
    render();
    try {
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-control-discovery",
        action: "run",
        filename,
        report: snapshot,
      });
      if (response?.error || !response?.check) {
        checksError =
          response?.error ||
          "Discovery is unavailable. Reload the installed extension and retry.";
        return;
      }
      const check = accessLensListenerDiscovery(response.check);
      if (
        disposed ||
        snapshot !== exportReport ||
        filename !== exportFilename ||
        check.scanId !== snapshot.scanId
      )
        return;
      snapshot.supplementalChecks.checks = snapshot.supplementalChecks.checks
        .filter((item) => item.id !== check.id)
        .concat(check);
      await refreshSitemap(true);
      await saveReport(true, true);
    } catch {
      checksError =
        "Discovery was interrupted or could not be preserved. Refresh this page and check local evidence history.";
    } finally {
      discoveryRunning = false;
      globalThis.__accessLensScanLock = false;
      if (!disposed) {
        $("#scan").disabled = false;
        $("#export").disabled = false;
        viewSelect.disabled = false;
        stateSlot.disabled = false;
        render();
        root
          .querySelector("#runControlDiscovery")
          ?.focus({ preventScroll: true });
      }
    }
  }
  function cancelControlDiscovery() {
    if (discoveryRunning)
      accessLensFeatures
        .sendRuntime({
          type: "access-lens-control-discovery",
          action: "cancel",
        })
        .catch(() => {});
  }
  function componentNodeWithin(instance, target) {
    return (
      Array.isArray(target) &&
      target.length >= instance.length &&
      instance.every((part, index) =>
        index < instance.length - 1
          ? part === target[index]
          : part === target[index] || target[index]?.startsWith(part + " > "),
      )
    );
  }
  function focusLayoutResults() {
    const summary = root.getElementById("layoutBatchResults");
    if (summary) {
      const focus = () => {
        if (!disposed && view === "Additional checks" && summary.isConnected) {
          summary.scrollIntoView({ block: "start" });
          summary.focus({ preventScroll: true });
        }
      };
      focus();
      requestAnimationFrame(focus);
    }
  }
  function renderLayoutResults(results) {
    const presentation =
      layoutBatchPresentation?.report === exportReport
        ? layoutBatchPresentation
        : null;
    const definitions = [
      ["orientation-portrait", "Portrait layout", "1.3.4"],
      ["orientation-landscape", "Landscape layout", "1.3.4"],
      ["reflow", "Reflow at 320px", "1.4.10"],
      ["text-resize", "Text at 200%", "1.4.4"],
      ["text-spacing", "Text spacing", "1.4.12"],
    ];
    const records = presentation
      ? presentation.checks
      : new Map(
          (exportReport.supplementalChecks?.checks || [])
            .filter((check) => definitions.some(([id]) => id === check.id))
            .map((check) => [check.id, check]),
        );
    if (!presentation && exportReport.textSpacingTest)
      records.set("text-spacing", exportReport.textSpacingTest);
    if (!presentation && !records.size) return;
    const observations = (check) => [
      ...(check?.observations || []),
      ...(check?.overrideProblems || []),
    ];
    const completed = definitions.filter(
      ([id]) =>
        records.get(id)?.status === "completed-for-scope" &&
        !records.get(id)?.truncated,
    ).length;
    const total = definitions.reduce(
      (sum, [id]) => sum + observations(records.get(id)).length,
      0,
    );
    const interrupted = definitions.filter(
      ([id]) => records.get(id)?.status === "interrupted",
    ).length;
    const limited = records.size - completed - interrupted;
    const section = document.createElement("section");
    section.id = "layoutBatchResults";
    section.className = "layout-results";
    section.tabIndex = -1;
    section.setAttribute("aria-labelledby", "layoutResultsTitle");
    const heading = document.createElement("h2");
    heading.id = "layoutResultsTitle";
    heading.textContent = "Layout batch results";
    section.append(heading);
    const outcome = document.createElement("p");
    outcome.id = "layoutBatchOutcome";
    outcome.setAttribute("role", "status");
    outcome.textContent = presentation
      ? `${records.size === 5 && !interrupted ? "Batch finished" : "Batch stopped"}: ${records.size} of 5 checks attempted. ${completed} complete, ${limited} limited${interrupted ? `, ${interrupted} interrupted` : ""}. ${total} review observations, not confirmed WCAG failures.`
      : `Recorded layout measurements: ${records.size} of 5 checks have saved results. Each check shows its own outcome and time.`;
    section.append(outcome);
    const reviewBox = document.createElement("section");
    reviewBox.setAttribute("aria-label", "Record layout review results");
    const reviewHeading = document.createElement("h3");
    reviewHeading.textContent = "Record your review results";
    reviewBox.append(reviewHeading);
    const reviewHelp = document.createElement("p");
    reviewHelp.textContent =
      "Inspect the observations, follow the manual steps, then save your decision here. Automated failures remain part of the result.";
    reviewBox.append(reviewHelp);
    const reviewCards = new Map();
    const latestCoverage = accessLensWorkflow.coverage(
      exportReport,
      scanPolicy.staleDays,
    );
    const pending = (id) => {
      const criterion = latestCoverage.criteria.find((item) => item.id === id);
      return (
        !criterion?.manual?.status ||
        criterion.manual.status === "not-tested" ||
        accessLensFeatures.stale(
          criterion.manual.checkedAt,
          scanPolicy.staleDays,
        ) ||
        criterion.status === "needs-revalidation" ||
        Date.parse(criterion.manual.checkedAt) <
          Math.max(
            Date.parse(exportReport.scannedAt),
            ...definitions
              .filter(([, , mapped]) => mapped === id)
              .map(
                ([stage]) =>
                  Date.parse(
                    records.get(stage)?.finishedAt ||
                      records.get(stage)?.recordedAt ||
                      records.get(stage)?.startedAt,
                  ) || 0,
              ),
          )
      );
    };
    const reviewIds = ["1.3.4", "1.4.10", "1.4.4", "1.4.12"];
    const progress = document.createElement("p");
    progress.id = "layoutReviewProgress";
    progress.textContent = `${reviewIds.filter((id) => !pending(id)).length} of 4 manual reviews recorded for the current evidence.`;
    reviewBox.append(progress);
    const next = document.createElement("button");
    next.type = "button";
    next.id = "continueLayoutReview";
    next.textContent = "Continue review";
    next.disabled = !reviewIds.some(pending);
    next.onclick = () => {
      const id = reviewIds.find(pending),
        control = root.querySelector(`[data-manual-decision="${id}"]`);
      control?.scrollIntoView({ block: "center" });
      control?.focus({ preventScroll: true });
    };
    reviewBox.append(next);
    for (const [criterion, label] of [
      ["1.3.4", "Orientation"],
      ["1.4.10", "Reflow"],
      ["1.4.4", "Resize text"],
      ["1.4.12", "Text spacing"],
    ]) {
      const decision = exportReport.manualChecks?.[criterion];
      const guide = document.createElement("article");
      guide.className = "layout-review-card";
      guide.dataset.layoutGuide = criterion;
      reviewCards.set(criterion, guide);
      const instructions = document.createElement("details");
      instructions.className = "layout-instructions";
      instructions.open = layoutInstructionsOpen.get(criterion) ?? false;
      instructions.ontoggle = () =>
        layoutInstructionsOpen.set(criterion, instructions.open);
      const instructionsTitle = document.createElement("summary");
      instructionsTitle.textContent = "How to review";
      instructions.append(instructionsTitle);
      const manualLabels = {
        pass: "Manual review: Pass",
        fail: "Manual review: Fail",
        "not-applicable": "Manual review: Not applicable",
        "not-tested": "Manual review pending",
      };
      const manualLabel =
        decision?.status &&
        decision.status !== "not-tested" &&
        pending(criterion)
          ? "Manual review needs revalidation"
          : manualLabels[decision?.status] || "Manual review pending";
      const guideTitle = document.createElement("div");
      const cardTitle = document.createElement("h3");
      cardTitle.textContent = label;
      guide.append(cardTitle);
      const manualTitle = document.createElement("p");
      manualTitle.dataset.manualStatus = criterion;
      manualTitle.textContent = manualLabel;
      guideTitle.append(manualTitle);
      for (const [id, name, mapped] of definitions) {
        if (mapped !== criterion) continue;
        const check = records.get(id),
          items = observations(check),
          scanSummary = document.createElement("span");
        scanSummary.dataset.layoutScanSummary = id;
        scanSummary.style.cssText =
          "display:block;font-weight:normal;margin:4px 0 8px;line-height:1.5";
        let result = !check
          ? presentation
            ? "Not run in this attempt."
            : "No saved measurement."
          : check.status === "interrupted"
            ? `Interrupted; ${items.length} observation(s) retained.`
            : items.length
              ? `${items.length} observation(s) need review.`
              : "No layout indicators found in the measured scope.";
        if (check && (check.status === "limited" || check.truncated)) {
          const reason =
            {
              "observation-limit": "Observation limit reached.",
              "element-limit": "Element limit reached.",
              "style-overrides-unverified":
                "Text settings could not be verified.",
              "viewport-unavailable": "Requested viewport unavailable.",
              "page-changed": "Page changed during measurement.",
            }[check.reason] ||
            (check.overrideProblems?.length
              ? "Text settings could not be verified."
              : "Measurement could not be fully verified.");
          result =
            (items.length ? `${items.length} observation(s) retained. ` : "") +
            "Limited: " +
            reason;
        }
        const detected = [
          [
            items.filter((item) => item.measurements?.hiddenAfterLayout).length,
            "hidden after resizing",
          ],
          [
            items.filter((item) => item.measurements?.horizontal).length,
            "horizontal overflow/clipping",
          ],
          [
            items.filter((item) => item.measurements?.vertical).length,
            "vertical clipping",
          ],
          [
            items.filter(
              (item) => item.measurements?.afterExcessX !== undefined,
            ).length,
            "clipping after text changes",
          ],
        ]
          .filter(([count]) => count)
          .map(([count, type]) => `${count} ${type}`);
        if (detected.length)
          result += " Observed: " + detected.join("; ") + ".";
        scanSummary.textContent = `Automated scan — ${name}: ${result}`;
        guideTitle.append(scanSummary);
      }
      guide.append(guideTitle);
      const criterionCoverage = latestCoverage.criteria.find(
        (item) => item.id === criterion,
      );
      if (criterionCoverage?.rules.violations.length) {
        const known = document.createElement("p");
        known.className = "layout-known-failures";
        const failures = exportReport.results.violations.filter((rule) =>
          criterionCoverage.rules.violations.includes(rule.id),
        );
        known.textContent =
          "Automated issues remain: " +
          failures.map((rule) => rule.help || rule.id).join("; ") +
          ". A manual Pass does not clear these findings.";
        guide.append(known);
        const inspectIssues = document.createElement("button");
        inspectIssues.type = "button";
        inspectIssues.textContent = "Review detected issues";
        inspectIssues.onclick = () => {
          reviewQueue = "issues";
          reviewKey = "issue:" + failures[0].id;
          navigateWorkspace("Review");
        };
        guide.append(inspectIssues);
      }
      const steps = {
        "1.3.4": [
          "On a phone or tablet, open this page in portrait, then rotate it to landscape. A desktop viewport check alone does not verify a device orientation lock.",
          "In both orientations, scroll through the page and use menus, forms and dialogs. Check that content and controls remain available.",
          "Record Fail if the site restricts orientation without an essential reason. Record Pass only after reviewing both orientations and any exceptions.",
        ],
        "1.4.10": [
          "Reset browser zoom to 100%. In browser developer tools, enable the device toolbar and set the viewport width to 320 CSS pixels.",
          "Scroll through the page and use menus, forms and dialogs. Look for missing content, cut-off text or controls, and text that needs both horizontal and vertical scrolling.",
          "Review genuine two-dimensional content, such as data tables or maps, separately; their exception does not cover surrounding text. Restore the viewport after testing.",
        ],
        "1.4.4": [
          "Use the browser menu to increase Zoom from 100% to 200%. Do not use an operating-system screen magnifier.",
          "Read the whole page, then use menus, fields, buttons and dialogs. Look for text that disappears, overlaps or is cut off, and controls that stop working.",
          "Record Fail for loss of content or functionality caused by resizing, accounting for captions and images-of-text exceptions. Record Pass only after checking the relevant states. Reset zoom to 100% afterward.",
        ],
        "1.4.12": [
          "Open the Text Spacing Bookmarklet page linked below. Drag its Text Spacing link to your bookmarks bar (or right-click it and save it as a bookmark). Return to the page being tested and select that bookmark.",
          "Apply all four settings together: line height 1.5 times font size, paragraph spacing 2 times font size, letter spacing 0.12em and word spacing 0.16em. Keep the font family and other properties unchanged.",
          "Read the page and use menus, fields, buttons and dialogs. Check for unreadable overlap, unavailable text or controls, and lost functionality. If the settings did not actually apply, leave the result Not tested.",
          "Record Fail when the applied spacing causes loss of content or functionality; consider language/script exceptions. Record Pass only after checking the relevant states. Reload the page to remove the temporary spacing.",
        ],
      };
      const list = document.createElement("ol");
      for (const text of steps[criterion]) {
        const item = document.createElement("li");
        item.textContent = text;
        list.append(item);
      }
      instructions.append(list);
      if (criterion === "1.4.10") {
        const decisionHelp = document.createElement("p");
        decisionHelp.textContent =
          "Record Fail for loss of content or functionality, or two-direction scrolling outside applicable exceptions. Record Pass only after checking the relevant page states.";
        instructions.append(decisionHelp);
      }
      if (criterion === "1.4.12") {
        const resource = document.createElement("a");
        resource.href =
          "https://www.html5accessibility.com/tests/tsbookmarklet.html";
        resource.target = "_blank";
        resource.rel = "noopener noreferrer";
        resource.textContent = "Text Spacing Bookmarklet setup";
        instructions.append(resource);
      }
      const requirement = document.createElement("a");
      requirement.href =
        "https://www.w3.org/WAI/WCAG22/Understanding/" +
        {
          "1.3.4": "orientation",
          "1.4.10": "reflow",
          "1.4.4": "resize-text",
          "1.4.12": "text-spacing",
        }[criterion] +
        ".html";
      requirement.target = "_blank";
      requirement.rel = "noopener noreferrer";
      requirement.textContent = "Read requirement and exceptions";
      requirement.style.display = "block";
      instructions.append(requirement);
      guide.append(instructions);
      appendInlineReview(guide, criterion, () => render());
      const relevant = definitions
        .filter(([, , mapped]) => mapped === criterion)
        .map(([id]) => records.get(id))
        .filter(Boolean);
      const problems = [
        ...new Set(
          relevant
            .filter(
              (check) =>
                check.status === "limited" ||
                check.truncated ||
                check.status === "interrupted",
            )
            .map((check) => check.reason),
        ),
      ];
      for (const reason of problems) {
        const recovery = document.createElement("p");
        recovery.className = "layout-next-step";
        const messages = {
          "observation-limit":
            "More observations may exist. Increase the observation limit and retry.",
          "element-limit":
            "Some elements were not inspected. Increase the element limit and retry.",
          "style-overrides-unverified":
            "Text settings were not verified. Follow How to review to check them manually.",
          "viewport-unavailable":
            "Viewport testing was unavailable. Close DevTools, keep this tab active, then retry.",
          "stopped-by-user": "Measurement stopped early. Retry when ready.",
          "restoration-failed":
            "The viewport could not be restored. Reload this tab before retrying.",
          "page-changed":
            "The page changed during measurement. Wait for it to settle, then retry.",
        };
        recovery.textContent =
          messages[reason] ||
          "Measurement is incomplete. Check the evidence and follow the manual steps.";
        guide.append(recovery);
        const recover = document.createElement("button");
        recover.type = "button";
        if (["observation-limit", "element-limit"].includes(reason)) {
          recover.textContent = "Adjust limits";
          recover.onclick = () => {
            const config = root.getElementById("layoutBatchConfig");
            config.open = true;
            config.scrollIntoView({ block: "start" });
            config.querySelector("input").focus({ preventScroll: true });
          };
        } else if (reason === "style-overrides-unverified") {
          recover.textContent = "Show manual steps";
          recover.onclick = () => {
            instructions.open = true;
            instructionsTitle.focus({ preventScroll: true });
          };
        } else {
          recover.textContent = "Retry measurements";
          recover.onclick = runLayoutBatch;
        }
        guide.append(recover);
      }
      reviewBox.append(guide);
    }
    section.append(reviewBox);
    const limitedChecks = definitions.filter(([id]) => {
      const check = records.get(id);
      return check && (check.status === "limited" || check.truncated);
    });
    if (limitedChecks.length) {
      const explanation = document.createElement("details");
      explanation.id = "layoutBatchLimitReasons";
      const title = document.createElement("summary");
      title.textContent = "Measurement limitations";
      explanation.append(title);
      const help = document.createElement("p");
      help.textContent =
        "The checks ran, but some measurements need a manual check. Follow the steps below.";
      explanation.append(help);
      const explained = new Map();
      for (const [id, name] of limitedChecks) {
        const check = records.get(id),
          line = document.createElement("p");
        const reasons = {
          "observation-limit": `The observation limit (${check.observationLimit ?? 100}) was reached. Set this check’s observation limit to 0 to remove it.`,
          "element-limit": `The inspected-element limit (${check.elementLimit ?? 5000}) was reached. Set this check’s element limit to 0 to remove it.`,
          "style-overrides-unverified":
            "The extension could not confirm that its temporary text changes applied. Use the manual steps below; a larger limit will not fix this.",
          "viewport-unavailable":
            "The requested viewport was unavailable. Keep this tab active, close DevTools and retry.",
          "page-changed":
            "Elements were removed during the measurement. Retry once the page is stable.",
        };
        const reason =
          reasons[check.reason] ||
          (check.overrideProblems?.length
            ? reasons["style-overrides-unverified"]
            : check.truncated
              ? "A sampling limit was reached. See the selected limits below."
              : "The measurement could not be fully verified. Follow the manual steps below.");
        if (!explained.has(reason)) explained.set(reason, []);
        explained.get(reason).push(name);
      }
      for (const [reason, names] of explained) {
        const line = document.createElement("p");
        line.textContent = names.join(" and ") + ": " + reason;
        explanation.append(line);
      }
      section.insertBefore(explanation, reviewBox);
    }
    const repeated =
      presentation?.groups ||
      (exportReport.supplementalChecks?.checks || []).filter(
        (group) => group.id === "layout-components",
      );
    const repeatedNote = document.createElement("p");
    repeatedNote.textContent =
      `Repeated content: ${repeated.length} group(s), ${repeated.reduce((sum, group) => sum + (group.observations?.length || 0), 0)} instance(s) detected. Matching observations are grouped below; every measured instance remains available. Similarity does not establish a pass.` +
      (presentation?.componentScope?.truncated ||
      repeated.some((group) => group.truncated)
        ? " Repeated-content detection reached the selected element budget; additional groups may be missing."
        : "");
    section.append(repeatedNote);
    if (checksError && presentation) {
      const error = document.createElement("p");
      error.setAttribute("role", "alert");
      error.textContent = checksError;
      section.append(error);
    }
    const note = document.createElement("p");
    note.textContent =
      "Inspect observations at the tested size. Multiple observations can describe the same problem. No indicators found does not establish a WCAG pass.";
    section.append(note);
    for (const [id, name, criterion] of definitions) {
      const check = records.get(id),
        items = observations(check),
        row = document.createElement("article");
      row.className = "layout-result-row";
      row.dataset.layoutStage = id;
      const title = document.createElement("h3");
      title.textContent = name;
      row.append(title);
      const status = document.createElement("p");
      status.className = "layout-stage-outcome";
      status.textContent = !check
        ? presentation
          ? "Not run in this attempt"
          : "No saved result"
        : check.status === "interrupted"
          ? `Interrupted — ${items.length} observation(s) retained`
          : check.status === "limited" || check.truncated
            ? `Limited measurement — ${items.length} observation(s)`
            : items.length
              ? `Review ${items.length} observation(s)`
              : "No indicators found";
      row.append(status);
      if (check) {
        const inspected = check.inspectedElements ?? check.sampledElements;
        const when = check.finishedAt || check.recordedAt || check.startedAt;
        const timing = document.createElement("small");
        timing.textContent =
          (Number.isFinite(inspected)
            ? `${inspected} elements inspected. `
            : "") +
          `Recorded ${Number.isFinite(Date.parse(when)) ? new Date(when).toLocaleString() : when}.`;
        row.append(timing);
        if (Number.isSafeInteger(check.observationLimit)) {
          const limits = document.createElement("p");
          limits.textContent = `Selected limits: ${check.observationLimit || "unlimited"} observations; ${check.elementLimit || "unlimited"} elements.`;
          row.append(limits);
        }
        const explanations = {
          "viewport-unavailable":
            "Viewport measurement was unavailable. Close DevTools, keep this tab active and retry.",
          "restoration-failed":
            "The viewport could not be restored. Reload this tab.",
          "stopped-by-user": "Stopped before this measurement finished.",
          "observation-limit": `The selected observation limit (${check.observationLimit ?? 100}) was reached. Additional content may remain unmeasured.`,
          "element-limit":
            "The element sampling limit was reached. Additional content was not measured.",
          "style-overrides-unverified":
            "Some requested text settings could not be verified. Review those measurements before interpreting the result.",
        };
        if (
          check.status !== "limited" &&
          !check.truncated &&
          (explanations[check.reason] || check.overrideProblems?.length)
        ) {
          const detail = document.createElement("p");
          detail.textContent =
            explanations[check.reason] ||
            (check.overrideProblems?.length
              ? "Some requested text settings could not be verified. Review these measurements before interpreting the result."
              : "An element or observation limit was reached. Remaining content was not fully measured.");
          row.append(detail);
        }
        if (items.length) {
          const details = document.createElement("details"),
            summary = document.createElement("summary");
          summary.textContent = `Locate ${items.length} observation(s)`;
          details.append(summary);
          const groups =
            presentation?.groups ||
            (exportReport.supplementalChecks?.checks || []).filter(
              (group) => group.id === "layout-components",
            );
          const buckets = new Map();
          for (const [index, observation] of items.entries()) {
            let parent = details;
            outer: for (const [groupIndex, group] of groups.entries())
              for (const instance of group.observations || []) {
                if (!componentNodeWithin(instance.target, observation.target))
                  continue;
                const relative = observation.target.map((part, i) =>
                  i < instance.target.length - 1
                    ? ""
                    : i === instance.target.length - 1
                      ? part.slice(instance.target[i].length)
                      : part,
                );
                const m = observation.measurements || {},
                  shape = instance.measurements || {};
                const key = JSON.stringify([
                  groupIndex,
                  shape.variantIndex,
                  shape.contentSize,
                  relative,
                  Boolean(m.hiddenAfterLayout),
                  Boolean(m.horizontal),
                  Boolean(m.vertical),
                  m.afterExcessX !== undefined,
                ]);
                if (!buckets.has(key)) {
                  const bucket = document.createElement("details"),
                    label = document.createElement("summary");
                  bucket.append(label);
                  details.append(bucket);
                  buckets.set(key, {
                    bucket,
                    label,
                    count: 0,
                    kind: group.reason,
                  });
                }
                const bucket = buckets.get(key);
                bucket.count++;
                bucket.label.textContent = `Repeated ${bucket.kind}: ${bucket.count} observation(s) · variant ${shape.variantIndex ?? 1}, ${shape.contentSize || "content"}`;
                parent = bucket.bucket;
                break outer;
              }
            const button = document.createElement("button");
            button.type = "button";
            button.className = "node";
            button.dataset.layoutObservation = id;
            button._node = { target: observation.target, html: "", text: "" };
            const m = observation.measurements || {};
            const reason = m.hiddenAfterLayout
              ? "Content hidden after the viewport changed"
              : m.horizontal
                ? "Horizontal overflow or clipping"
                : m.vertical
                  ? "Vertical clipping"
                  : m.afterExcessX !== undefined
                    ? "Clipping after text changes"
                    : "Measurement needs review";
            button.textContent = `${index + 1}. ${reason}`;
            button.setAttribute(
              "aria-label",
              `Locate ${name} observation ${index + 1}`,
            );
            button.onclick = () => inspect(button._node);
            parent.append(button);
          }
          row.append(details);
        }
      }
      const technical = document.createElement("details");
      technical.className = "layout-technical";
      const technicalTitle = document.createElement("summary");
      technicalTitle.textContent = `${name}: measurement details`;
      technical.append(technicalTitle);
      for (const child of [...row.children])
        if (child.tagName !== "DETAILS") technical.append(child);
      row.append(technical);
      reviewCards.get(criterion).append(row);
    }
    const adjust = document.createElement("button");
    adjust.type = "button";
    adjust.textContent = "Adjust layout limits";
    adjust.onclick = () => {
      const config = root.getElementById("layoutBatchConfig");
      config.open = true;
      config.scrollIntoView({ block: "start" });
      config.querySelector("input").focus();
    };
    section.append(adjust);
    const again = document.createElement("button");
    again.type = "button";
    again.id = "rerunLayoutBatch";
    again.textContent = "Run layout batch again";
    again.disabled =
      !globalThis.chrome?.runtime?.id ||
      Boolean(
        spacingController ||
        keyboardController ||
        tooltipController ||
        discoveryRunning,
      );
    again.onclick = runLayoutBatch;
    section.append(again);
    results.append(section);
  }
  let samplingFamilies = [],
    samplingError = "",
    samplingDiscoveryRunning = false;
  async function loadSamplingFamilies() {
    if (!extensionContext) return;
    try {
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-sampling",
        action: "list",
      });
      samplingFamilies = response?.families || [];
      samplingError = response?.error || "";
    } catch {
      samplingError =
        "Component family history could not be loaded. Restore site access and retry.";
    }
  }
  function renderSampling(results) {
    const groups = (exportReport.supplementalChecks?.checks || []).filter(
      (check) => check.id === "layout-components",
    );
    const section = document.createElement("section");
    section.className = "review-card";
    section.id = "componentSampling";
    section.tabIndex = -1;
    const title = document.createElement("h3");
    title.textContent = "Reviewer-approved component sampling";
    section.append(title);
    const help = document.createElement("p");
    help.textContent =
      "Run the layout batch to discover populations. Select a representative for each observed variant and explicitly approve the population. Families link reviewer-chosen groups across pages. Approval never copies a Pass, suppresses failures, or establishes complete criterion coverage.";
    section.append(help);
    const discover = document.createElement("button");
    discover.id = "discoverSamplingPopulation";
    discover.textContent = "Discover component populations";
    discover.disabled = Boolean(
      samplingDiscoveryRunning ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      browserZoomSession,
    );
    discover.onclick = async () => {
      if (samplingDiscoveryRunning) return;
      samplingDiscoveryRunning = true;
      samplingError = "";
      discover.disabled = true;
      section.querySelectorAll("fieldset").forEach((field) => {
        field.disabled = true;
      });
      const snapshot = exportReport;
      try {
        const found = accessLensChecks.repeatedComponents();
        snapshot.supplementalChecks.checks = (
          snapshot.supplementalChecks.checks || []
        )
          .filter((check) => check.id !== "layout-components")
          .concat(
            found.groups.map((group) => ({
              ...group,
              id: "layout-components",
            })),
          );
        await saveReport(true, true);
      } catch {
        samplingError =
          "Component discovery could not finish. Earlier evidence was retained; retry discovery.";
      } finally {
        samplingDiscoveryRunning = false;
        if (!disposed) render();
      }
    };
    section.append(discover);
    const exportFamilies = document.createElement("button");
    exportFamilies.textContent = "Export component families";
    exportFamilies.disabled = !samplingFamilies.length;
    exportFamilies.onclick = () => {
      const families = samplingFamilies.map((family) => ({
        ...family,
        approvals: family.approvals.map(accessLensSamplingPlan),
      }));
      const url = URL.createObjectURL(
        new Blob(
          [
            JSON.stringify(
              {
                schemaVersion: "1.0",
                reportType: "component-family-plans",
                families,
              },
              null,
              2,
            ),
          ],
          { type: "application/json" },
        ),
      );
      const link = document.createElement("a");
      link.href = url;
      link.download = "access-lens-component-families.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10000);
      reviewSaveNotice.hidden = false;
      reviewSaveNotice.textContent =
        "Component-family export requested. Check browser downloads for completion.";
    };
    section.append(exportFamilies);
    if (samplingError) {
      const p = document.createElement("p");
      p.textContent = samplingError;
      section.append(p);
    }
    for (const group of groups) {
      const field = document.createElement("fieldset"),
        legend = document.createElement("legend");
      field.disabled = samplingDiscoveryRunning;
      legend.textContent =
        group.name + " (" + group.observations.length + " members)";
      field.append(legend);
      const familyLabel = document.createElement("label");
      familyLabel.textContent = "Component family ";
      const familySelect = document.createElement("select");
      familySelect.setAttribute("aria-label", "Component family");
      const create = document.createElement("option");
      create.value = "new";
      create.textContent = "Create a new family";
      familySelect.append(create);
      for (const family of samplingFamilies) {
        const option = document.createElement("option");
        option.value = family.id;
        option.textContent =
          family.id.slice(0, 8) +
          " · " +
          new Set(family.approvals.map((plan) => plan.pageKey)).size +
          " pages";
        familySelect.append(option);
      }
      familyLabel.append(familySelect);
      field.append(familyLabel);
      const selected = new Set(),
        members = document.createElement("details"),
        summary = document.createElement("summary");
      summary.textContent = "Choose representative members";
      members.append(summary);
      group.observations.forEach((node, index) => {
        const label = document.createElement("label");
        label.style.display = "block";
        const input = document.createElement("input");
        input.type = "checkbox";
        input.dataset.sampleMember = String(index);
        input.onchange = () => {
          if (input.checked) selected.add(index);
          else selected.delete(index);
        };
        const locate = document.createElement("button");
        locate.textContent =
          "Locate member " +
          (index + 1) +
          " · variant " +
          node.measurements.variantIndex;
        locate.onclick = () =>
          inspect({ target: node.target, html: "", text: "" });
        label.append(input, locate);
        members.append(label);
      });
      field.append(members);
      const confirmLabel = document.createElement("label"),
        confirm = document.createElement("input");
      confirm.type = "checkbox";
      confirm.dataset.approvePopulation = "";
      confirmLabel.append(
        confirm,
        document.createTextNode(
          " I reviewed this observed population and selected representatives for its variants.",
        ),
      );
      field.append(confirmLabel);
      const status = document.createElement("p");
      status.setAttribute("role", "status");
      field.append(status);
      const approve = document.createElement("button");
      approve.textContent = "Approve population and sample";
      approve.disabled =
        group.truncated ||
        freshnessChanged ||
        !extensionContext ||
        Boolean(samplingError);
      approve.onclick = async () => {
        if (
          (exportReport.supplementalChecks.samplingPlans || []).length >= 100
        ) {
          status.textContent =
            "This scan has reached the sampling-approval capacity. Start a new scan.";
          return;
        }
        if (!confirm.checked) {
          status.textContent =
            "Review and confirm the observed population first.";
          return;
        }
        const snapshot = exportReport;
        approve.disabled = true;
        try {
          const plan = accessLensSamplingPlan({
            id: crypto.randomUUID(),
            familyId:
              familySelect.value === "new"
                ? crypto.randomUUID()
                : familySelect.value,
            groupId: group.runId,
            scanId: snapshot.scanId,
            pageKey: snapshot.pageIdentity.pageKey,
            stateKey: snapshot.pageState.key,
            approvedAt: new Date().toISOString(),
            source: "reviewer-approved-sample",
            scope: "observed-population-only",
            attribution: await auditorAttribution(),
            members: group.observations.map((node, index) => ({
              target: node.target,
              variant: node.measurements.variantIndex,
              selected: selected.has(index),
            })),
          });
          if (snapshot !== exportReport || freshnessChanged)
            throw new Error("Page or scan changed. Rediscover the population.");
          const response = await accessLensFeatures.sendRuntime({
            type: "access-lens-sampling",
            action: "approve",
            report: snapshot,
            plan,
          });
          if (response?.error || !response?.plan)
            throw new Error(response?.error || "Approval could not be saved.");
          samplingFamilies = response.families;
          snapshot.supplementalChecks.samplingPlans = [
            ...(snapshot.supplementalChecks.samplingPlans || []),
            response.plan,
          ];
          await saveReport(true, true);
          reviewSaveNotice.hidden = false;
          reviewSaveNotice.textContent =
            "Sampling approval saved. Other members and every finding remain in the audit.";
          render();
        } catch (error) {
          status.textContent = error.message;
        } finally {
          approve.disabled = false;
        }
      };
      field.append(approve);
      section.append(field);
    }
    for (const family of samplingFamilies) {
      const details = document.createElement("details"),
        summary = document.createElement("summary");
      summary.textContent =
        "Family " +
        family.id.slice(0, 8) +
        " · " +
        family.approvals.length +
        " recorded populations";
      details.append(summary);
      for (const plan of family.approvals) {
        const row = document.createElement("p");
        row.textContent =
          "Page " +
          plan.pageKey.slice(0, 8) +
          " · state " +
          plan.stateKey.slice(0, 8) +
          " · " +
          plan.members.filter((member) => member.selected).length +
          " of " +
          plan.members.length +
          " selected · " +
          plan.approvedAt +
          (plan.scanId === exportReport.scanId
            ? " · current scan"
            : " · earlier/other scan; revalidate before reuse");
        details.append(row);
      }
      section.append(details);
    }
    results.append(section);
  }
  let browserZoomSession = null;
  async function restoreBrowserZoom(record = false) {
    const session = browserZoomSession;
    if (!session) return;
    const snapshot = exportReport;
    const check = {
      id: "browser-zoom",
      name: "Real browser zoom at " + session.factor * 100 + "%",
      runId: session.token,
      scanId: session.scanId,
      criteria: [session.factor === 2 ? "1.4.4" : "1.4.10"],
      recordedAt: session.recordedAt,
      finishedAt: new Date().toISOString(),
      status: "limited",
      reason: "zoom-not-verified",
      reviewRequired: true,
      completeEnumeration: false,
      truncated: false,
      zoomFactor: session.actualFactor ?? session.factor,
      originalZoomFactor: session.originalFactor,
      zoomRestored: false,
      observations: [],
    };
    if (
      record &&
      snapshot?.scanId === session.scanId &&
      globalThis.accessLensChecks
    ) {
      const sampled = accessLensChecks.elements(5000);
      check.truncated = sampled.truncated;
      for (const el of sampled.elements) {
        const box = el.getBoundingClientRect(),
          clip = accessLensChecks.clipping(el);
        if (
          clip.rendered &&
          (clip.horizontal ||
            clip.vertical ||
            box.right > innerWidth + 1 ||
            box.left < -1)
        ) {
          if (check.observations.length < 100)
            check.observations.push({
              target: accessLensChecks.target(el),
              measurements: {
                horizontal:
                  clip.horizontal ||
                  box.right > innerWidth + 1 ||
                  box.left < -1,
                vertical: clip.vertical,
                excessX: clip.excessX,
                excessY: clip.excessY,
                viewportWidth: innerWidth,
              },
            });
          else check.truncated = true;
        }
      }
    }
    let response;
    try {
      response = await accessLensFeatures.sendRuntime({
        type: "access-lens-browser-zoom",
        action: "end",
        token: session.token,
      });
    } catch {
      checksError =
        "Browser zoom could not be restored. Refresh this webpage after reloading the extension, then retry Restore browser zoom.";
      if (!disposed) render();
      return;
    }
    if (response?.error) {
      checksError = response.error;
      if (!disposed) render();
      return;
    }
    browserZoomSession = null;
    check.zoomRestored = Boolean(response.restored);
    check.finishedAt = new Date().toISOString();
    check.status =
      response.verified && !check.truncated ? "completed-for-scope" : "limited";
    check.reason = response.verified
      ? "browser-zoom-measured"
      : "zoom-changed-or-expired";
    if (record && snapshot?.scanId === session.scanId) {
      snapshot.supplementalChecks.checks = (
        snapshot.supplementalChecks.checks || []
      )
        .filter((item) => item.id !== "browser-zoom")
        .concat(check);
      await saveReport(true, true);
    }
    if (!disposed) render();
  }
  function renderBrowserZoom(results) {
    const section = document.createElement("section");
    section.className = "review-card";
    section.id = "browserZoomPreview";
    section.tabIndex = -1;
    const title = document.createElement("h3");
    title.textContent = "Real browser zoom";
    section.append(title);
    const help = document.createElement("p");
    help.textContent = browserZoomSession
      ? "Browser zoom active. Inspect content and controls, then Finish and restore. Automatically restores after one minute."
      : "Uses browser zoom at 200% or 400%, separate from font enlargement and viewport emulation. Inspect readability, overlap and functionality. Measurements remain review candidates.";
    section.append(help);
    for (const factor of [2, 4]) {
      const button = document.createElement("button");
      button.textContent = "Inspect at " + factor * 100 + "% browser zoom";
      button.disabled =
        !extensionContext ||
        Boolean(
          browserZoomSession ||
          spacingController ||
          keyboardController ||
          tooltipController ||
          discoveryRunning,
        );
      button.onclick = async () => {
        globalThis.accessLensChecks?.restorePreview?.();
        const snapshot = exportReport;
        let response;
        try {
          response = await accessLensFeatures.sendRuntime({
            type: "access-lens-browser-zoom",
            action: "begin",
            factor,
          });
        } catch {
          checksError =
            "Browser zoom could not start. Refresh this webpage after reloading the extension.";
          render();
          return;
        }
        if (response?.error) {
          checksError = response.error;
          render();
          return;
        }
        browserZoomSession = {
          ...response,
          scanId: snapshot.scanId,
          recordedAt: new Date().toISOString(),
        };
        render();
      };
      section.append(button);
    }
    const restore = document.createElement("button");
    restore.textContent = "Finish and restore browser zoom";
    restore.disabled = !extensionContext;
    restore.onclick = async () => {
      if (browserZoomSession) await restoreBrowserZoom(true);
      else {
        try {
          const response = await accessLensFeatures.sendRuntime({
            type: "access-lens-browser-zoom",
            action: "recover",
          });
          checksError =
            response?.error ||
            "No active browser zoom preview remains. Browser zoom you changed yourself was preserved.";
        } catch {
          checksError =
            "Refresh this webpage after reloading the extension, then retry Restore browser zoom.";
        }
        render();
      }
    };
    section.append(restore);
    results.append(section);
  }
  function renderInspectionPreview(results) {
    if (!globalThis.accessLensChecks?.previewText) return;
    const section = document.createElement("section");
    section.className = "review-card";
    section.id = "textInspectionPreview";
    const title = document.createElement("h3");
    title.textContent = "Inspect text settings";
    section.append(title);
    const message = document.createElement("p");
    message.id = "textPreviewStatus";
    message.setAttribute("role", "status");
    message.textContent = accessLensChecks.restorePreview
      ? "Preview active. Inspect the page, then restore settings."
      : "Preview keeps temporary settings active until Restore or closing the analyzer. No decision is recorded.";
    section.append(message);
    const restore = document.createElement("button");
    restore.id = "restoreTextPreview";
    restore.textContent = "Restore text settings";
    restore.disabled = !accessLensChecks.restorePreview;
    restore.onclick = () => {
      accessLensChecks.restorePreview?.();
      restore.disabled = true;
      message.textContent =
        "Original text settings restored. Unrelated page style changes were preserved.";
    };
    for (const [resizeText, text] of [
      [false, "Preview text spacing"],
      [true, "Preview 200% text"],
    ]) {
      const button = document.createElement("button");
      button.textContent = text;
      button.disabled = Boolean(
        spacingController ||
        keyboardController ||
        tooltipController ||
        discoveryRunning,
      );
      button.onclick = () => {
        try {
          const info = accessLensChecks.previewText({
            resizeText,
            elementLimit:
              layoutLimits[resizeText ? "text-resize" : "text-spacing"]
                .elementLimit,
          });
          restore.disabled = false;
          message.textContent =
            "Preview active on " +
            info.sampledElements +
            " elements" +
            (info.truncated ? " (element limit reached)" : "") +
            ". Inspect clipping, overlap and usable controls; Restore when finished.";
        } catch {
          message.textContent =
            "Preview could not be applied. Restore settings and retry.";
        }
      };
      section.append(button);
    }
    section.append(restore);
    results.append(section);
  }
  function renderAdditional(results) {
    renderJourneyTools(results);
    renderSampling(results);
    renderBrowserZoom(results);
    renderInspectionPreview(results);
    const budgets = document.createElement("details");
    budgets.id = "measurementBudgets";
    const budgetsTitle = document.createElement("summary");
    budgetsTitle.textContent = "Other measurement limits";
    budgets.append(budgetsTitle);
    const budgetsHelp = document.createElement("p");
    budgetsHelp.textContent =
      "Limits apply to future runs. Zero removes observation or element limits; time limits remain bounded to 30 seconds. Reaching a limit leaves scope unresolved. Pointer and bypass observation limits control the candidate chooser; their gesture transcripts remain fixed.";
    budgets.append(budgetsHelp);
    if (globalThis.accessLensChecks?.budget)
      for (const [id, name] of [
        ["passive", "Passive checks"],
        ["pointer", "Pointer cancellation"],
        ["bypass", "Bypass links"],
        ["feedback", "Form/status feedback"],
        ["components", "Repeated components"],
      ]) {
        const group = document.createElement("fieldset"),
          legend = document.createElement("legend");
        legend.textContent = name;
        group.append(legend);
        const configured = accessLensChecks.budget(id);
        accessLensChecks.budgets ||= {};
        accessLensChecks.budgets[id] = configured;
        for (const [key, text] of [
          ["observationLimit", "Observations / candidates"],
          ["elementLimit", "Inspected elements"],
          ["timeoutMs", "Time limit (ms)"],
        ]) {
          if (key === "timeoutMs" && ["passive", "components"].includes(id))
            continue;
          const label = document.createElement("label");
          label.textContent = text + " ";
          const input = document.createElement("input");
          input.type = "number";
          input.required = true;
          input.min = key === "timeoutMs" ? "1" : "0";
          if (key === "timeoutMs") input.max = "30000";
          input.step = "1";
          input.value = configured[key];
          input.dataset.budget = id + ":" + key;
          input.style.width = "100%";
          input.onchange = async () => {
            if (
              !input.reportValidity() ||
              !Number.isSafeInteger(input.valueAsNumber)
            )
              return;
            checkLimitsEdited = true;
            accessLensChecks.budgets[id][key] = input.valueAsNumber;
            try {
              const response = await accessLensFeatures.sendRuntime({
                type: "access-lens-check-limits",
                limits: accessLensChecks.budgets,
              });
              if (response?.error) saveStatus.textContent = response.error;
            } catch {
              saveStatus.textContent =
                "Measurement limits could not be saved. Refresh this webpage after reloading the extension.";
            }
          };
          label.append(input);
          group.append(label);
        }
        budgets.append(group);
      }
    results.append(budgets);
    const config = document.createElement("details");
    config.id = "layoutBatchConfig";
    const configTitle = document.createElement("summary");
    configTitle.textContent = "Layout batch limits";
    config.append(configTitle);
    const info = document.createElement("p");
    info.textContent =
      "Choose limits for each check. Observations default to 100; inspected elements default to 5,000. Enter 0 for no limit. Repeated content is grouped for review; every measured instance is retained. Limits apply before grouping, and unmeasured content remains incomplete.";
    config.append(info);
    for (const [id, name] of layoutStages) {
      const group = document.createElement("fieldset"),
        legend = document.createElement("legend");
      legend.textContent = name;
      group.append(legend);
      for (const [key, labelText] of [
        ["observationLimit", "Observations"],
        ["elementLimit", "Elements inspected"],
      ]) {
        const label = document.createElement("label");
        label.textContent = labelText + " ";
        const input = document.createElement("input");
        input.type = "number";
        input.min = "0";
        input.step = "1";
        input.required = true;
        input.value = layoutLimits[id][key];
        input.id = `layout-${id}-${key}`;
        input.style.width = "100%";
        input.style.boxSizing = "border-box";
        input.oninput = () => {
          const value = input.valueAsNumber;
          const valid = Number.isSafeInteger(value) && value >= 0;
          input.setCustomValidity(
            valid ? "" : "Enter a whole number of 0 or greater.",
          );
          if (valid) {
            layoutLimitsEdited = true;
            layoutLimits[id][key] = value;
            accessLensFeatures
              .sendRuntime({
                type: "access-lens-layout-limits",
                limits: layoutLimits,
              })
              .catch(() => {});
          }
        };
        label.append(input);
        group.append(label);
      }
      config.append(group);
    }
    results.append(config);
    renderLayoutResults(results);
    const help = document.createElement("details");
    help.className = "view-help";
    const helpTitle = document.createElement("summary");
    helpTitle.textContent = "About these automated checks";
    help.append(helpTitle);
    results.append(help);
    const note = document.createElement("p");
    note.textContent =
      "Additional automated evidence for human review. Candidates are not confirmed WCAG failures; no detected indicators is not a pass. Findings cover the current viewport and page state.";
    help.append(note);
    if (!globalThis.accessLensChecks) {
      const unavailable = document.createElement("p");
      unavailable.textContent =
        "Reload the latest extension and refresh this page to enable these checks.";
      results.append(unavailable);
      return;
    }
    const pointerCandidates = accessLensChecks.pointerTargets(),
      pointerLabel = document.createElement("label");
    pointerLabel.textContent = "Control for pointer cancellation ";
    const pointerSelect = document.createElement("select");
    pointerSelect.id = "pointerTarget";
    for (const [index, element] of pointerCandidates.elements.entries()) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${index + 1}: ${(element.textContent || "").trim().slice(0, 80) || accessLensChecks.target(element).join(" → ")}`;
      pointerSelect.append(option);
    }
    pointerLabel.append(pointerSelect);
    results.append(pointerLabel);
    const pointer = document.createElement("button");
    pointer.id = "watchPointer";
    pointer.textContent = "Test pointer cancellation";
    pointer.disabled =
      !pointerCandidates.elements.length ||
      discoveryRunning ||
      Boolean(tooltipController || keyboardController || spacingController) ||
      (exportReport.supplementalChecks?.checks || []).filter(
        (check) => check.id === "pointer-cancellation",
      ).length >= 100;
    pointer.onclick = () =>
      runPointerWatch(pointerCandidates.elements[Number(pointerSelect.value)]);
    results.append(pointer);
    const pointerHelp = document.createElement("p");
    pointerHelp.textContent =
      "Select a control, press and hold it, then move outside and release. Measures visible text, visibility and selected control-state changes in the containing section/form/main before and after release. No input is generated. Changes may be temporary previews or unrelated updates; business actions, undo, exceptions and touch behavior require review. Short presses or incomplete gestures are limited. Escape stops observation. " +
      (pointerCandidates.truncated
        ? "Control enumeration reached its limit."
        : "");
    results.append(pointerHelp);
    const bypassCandidates = accessLensChecks.bypassLinks(),
      bypassLabel = document.createElement("label");
    bypassLabel.textContent = "Same-page link to test ";
    const bypassSelect = document.createElement("select");
    bypassSelect.id = "bypassTarget";
    for (const [index, element] of bypassCandidates.elements.entries()) {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${index + 1}: ${(element.textContent || "").trim().slice(0, 80) || accessLensChecks.target(element).join(" → ")}`;
      bypassSelect.append(option);
    }
    bypassLabel.append(bypassSelect);
    results.append(bypassLabel);
    const bypass = document.createElement("button");
    bypass.id = "watchBypass";
    bypass.textContent = "Test bypass-link behavior";
    bypass.disabled =
      !bypassCandidates.elements.length ||
      discoveryRunning ||
      Boolean(tooltipController || keyboardController || spacingController) ||
      (exportReport.supplementalChecks?.checks || []).filter(
        (check) => check.id === "bypass-behavior",
      ).length >= 100;
    bypass.onclick = () =>
      runBypassWatch(bypassCandidates.elements[Number(bypassSelect.value)]);
    results.append(bypass);
    const bypassHelp = document.createElement("p");
    bypassHelp.textContent =
      "Choose a same-page link, start the test, activate the link yourself with Enter, then press Tab once. Records destination presence, focus and scroll movement, and whether the next focus stays within the destination. Does not click links or send keys. Missing destinations and focus patterns are evidence for review; alternative bypass mechanisms, intended destinations and complete page behavior still need judgment. " +
      (bypassCandidates.truncated ? "Link enumeration reached its limit." : "");
    results.append(bypassHelp);
    const feedback = document.createElement("button");
    feedback.id = "watchFeedback";
    feedback.textContent = "Watch form and status feedback";
    feedback.disabled =
      discoveryRunning ||
      Boolean(tooltipController || keyboardController || spacingController);
    feedback.onclick = runFeedbackWatch;
    results.append(feedback);
    const feedbackHelp = document.createElement("p");
    feedbackHelp.textContent =
      "Start watching, use the page normally, then choose Finish feedback check. Records invalid-field/error-reference structure and visible text changes with live-region semantics. Does not enter values, submit forms, or record message text or field values. Shows final-state changes in the sampled document/open shadow roots; brief updates, navigation, complete processes, message quality and actual screen-reader announcements require separate review. Escape stops watching.";
    results.append(feedbackHelp);
    const batch = document.createElement("button");
    batch.id = "runLayoutBatch";
    batch.textContent = "Run layout test batch";
    batch.disabled =
      !globalThis.chrome?.runtime?.id ||
      discoveryRunning ||
      Boolean(tooltipController || keyboardController || spacingController);
    batch.onclick = runLayoutBatch;
    results.append(batch);
    const batchHelp = document.createElement("p");
    batchHelp.textContent =
      "Tests portrait (600 × 900), landscape (900 × 600), reflow (320px), text at 200%, and WCAG text spacing. Temporarily changes the viewport and styles, then restores them. Press Escape to stop. Results identify clipping, overflow, and content hidden by layout changes for review; they do not automatically pass criteria or verify all functionality. Orientation uses viewport emulation, not a physical device rotation.";
    results.append(batchHelp);
    const spacing = document.createElement("button");
    spacing.id = "runTextSpacing";
    spacing.textContent = "Run text-spacing stress test";
    spacing.onclick = runSpacing;
    results.append(spacing);
    const reflow = document.createElement("button");
    reflow.id = "runReflow";
    reflow.textContent = "Test reflow at 320px";
    reflow.onclick = runReflow;
    reflow.disabled =
      !globalThis.chrome?.runtime?.id ||
      discoveryRunning ||
      Boolean(tooltipController || keyboardController || spacingController);
    results.append(reflow);
    const reflowHelp = document.createElement("p");
    reflowHelp.textContent =
      "Reflow testing temporarily changes this tab to a 320 CSS pixel viewport, then restores it. It measures overflow and clipping; table/graphic exceptions and loss of functionality need review. Press Escape to stop.";
    help.append(reflowHelp);
    if (globalThis.accessLensDialogs) {
      const watch = document.createElement("button");
      watch.id = "watchDialog";
      watch.textContent = "Watch next modal dialog";
      watch.disabled = !globalThis.chrome?.runtime?.id;
      watch.onclick = () => runDialogWatch();
      results.append(watch);
      const instructions = document.createElement("p");
      instructions.textContent =
        "Watch next modal dialog, then open it using the page normally. The test observes focus entry, sends up to eight Tab and eight Shift+Tab presses, then Escape and checks focus return. No controls are clicked automatically. Application keyboard handlers may run. Browser/frame boundaries or escaped focus stop further input; use the browser debugging banner to cancel an active run. A different logical return destination can be valid and requires review.";
      help.append(instructions);
    }
    if (globalThis.accessLensStateContrast) {
      const label = document.createElement("label");
      label.textContent = "Control for state contrast ";
      const select = document.createElement("select");
      select.id = "stateContrastTarget";
      select.setAttribute("aria-label", "Control for hover and focus contrast");
      const candidates = (report.inventory.order[0]?.nodes || []).slice(0, 100);
      candidates.forEach((node, index) => {
        const option = document.createElement("option");
        option.value = String(index);
        option.textContent = `${index + 1}: ${structuralLabel(node.target)}`;
        select.append(option);
      });
      label.append(select);
      results.append(label);
      const action = document.createElement("button");
      action.id = "runStateContrast";
      action.textContent = "Test hover/focus contrast";
      action.disabled = !candidates.length || !globalThis.chrome?.runtime?.id;
      action.onclick = () => runStateContrast(candidates[Number(select.value)]);
      results.append(action);
      const explanation = document.createElement("p");
      explanation.textContent =
        "Tests one control in normal, hover and keyboard-modality focus states. Moves the pointer and focus without clicking or typing; application handlers may run. Measures supported text colors and solid focus outlines. Reachability, indicator size and complex effects need separate review. Keep this tab active; Escape stops the test.";
      help.append(explanation);
    }
    spacing.disabled = discoveryRunning || Boolean(tooltipController);
    const discover = document.createElement("button");
    discover.id = "runControlDiscovery";
    discover.textContent = "Discover additional controls";
    discover.disabled = discoveryRunning;
    discover.onclick = runControlDiscovery;
    results.append(discover);
    if (discoveryRunning) {
      const cancel = document.createElement("button");
      cancel.id = "cancelControlDiscovery";
      cancel.textContent = "Cancel control discovery";
      cancel.onclick = cancelControlDiscovery;
      results.append(cancel);
      const running = document.createElement("p");
      running.setAttribute("role", "status");
      running.textContent =
        "Inspecting registered interaction listeners without activating controls…";
      results.append(running);
    }
    const discoveryHelp = document.createElement("p");
    discoveryHelp.textContent =
      "Optional: find additional controls without activating them. The browser may show a debugging banner; close DevTools and stop keyboard testing first. Up to 500 rendered elements and 100 candidates are inspected. Delegated actions, frames, closed roots and hidden states still need review. Normal scans remain passive.";
    results.append(discoveryHelp);
    const description = document.createElement("p");
    description.textContent =
      "Temporarily applies WCAG text-spacing values, measures new/worse clipping, and restores the original styles. The page may briefly reflow. Related manual assessments need revalidation after new evidence.";
    help.append(description);
    if (checksError) {
      const error = document.createElement("p");
      error.setAttribute("role", "alert");
      error.textContent =
        checksError +
        " Open the related tool below to retry, or record the remaining uncertainty in the criterion review. Earlier evidence is retained.";
      results.append(error);
    }
    const snapshot = exportReport.supplementalChecks;
    const tooltipHelp = document.createElement("p");
    tooltipHelp.textContent =
      "Passive tooltip discovery lists declared tooltips and description triggers, including hidden states. An active test moves the pointer, focuses one selected trigger and sends Escape; it does not click or type. Review actual visibility and focus observations manually. Locate the trigger first, keep the tab active and use Stop to cancel. Application handlers may run; restoring focus/scroll cannot undo their changes.";
    results.append(tooltipHelp);
    const tooltipLabel = document.createElement("label");
    tooltipLabel.textContent = "Active tooltip trigger ";
    const tooltipSelect = document.createElement("select");
    tooltipSelect.id = "tooltipTrigger";
    const none = document.createElement("option");
    none.value = "";
    none.textContent = "Choose one rendered trigger";
    tooltipSelect.append(none);
    const tooltipCandidates = (
      snapshot?.checks.find((item) => item.id === "tooltip-content")
        ?.observations || []
    ).filter(
      (item) =>
        item.measurements.tooltipTriggerReference &&
        item.measurements.singleTooltipReference &&
        item.measurements.rendered,
    );
    tooltipCandidates.forEach((item, index) => {
      const option = document.createElement("option");
      option.value = JSON.stringify(item.target);
      option.textContent =
        "Trigger " + (index + 1) + ": " + item.target.join(" → ");
      tooltipSelect.append(option);
    });
    if (tooltipPair && !validTooltipPair(tooltipPair)) {
      tooltipPair = null;
      tooltipTarget = "";
    }
    if (tooltipPair) {
      const option = document.createElement("option");
      option.dataset.customPair = "true";
      option.value = JSON.stringify(tooltipPair.target);
      option.textContent =
        "Auditor-selected pair: " + tooltipPair.target.join(" → ");
      tooltipSelect.prepend(option);
    }
    if (
      !tooltipPair &&
      !tooltipCandidates.some(
        (item) => JSON.stringify(item.target) === tooltipTarget,
      )
    )
      tooltipTarget = "";
    tooltipSelect.value = tooltipTarget;
    const tooltipRun = document.createElement("button");
    tooltipRun.id = "runTooltip";
    tooltipRun.textContent = "Prepare active tooltip test";
    tooltipRun.disabled =
      !tooltipTarget ||
      !globalThis.chrome?.runtime?.id ||
      discoveryRunning ||
      Boolean(tooltipController);
    tooltipSelect.onchange = () => {
      if (
        tooltipPair &&
        tooltipSelect.selectedOptions[0]?.dataset.customPair !== "true"
      ) {
        tooltipPair = null;
        tooltipSelect.querySelector("option[data-custom-pair]")?.remove();
        root.querySelector("#tooltipPairSummary")?.remove();
      }
      tooltipTarget = tooltipSelect.value;
      tooltipRun.disabled =
        !tooltipTarget ||
        !globalThis.chrome?.runtime?.id ||
        discoveryRunning ||
        Boolean(tooltipController || keyboardController || spacingController);
    };
    tooltipRun.onclick = runTooltip;
    tooltipLabel.append(tooltipSelect);
    results.append(tooltipLabel, tooltipRun);
    const choosePair = document.createElement("button");
    choosePair.id = "chooseTooltipPair";
    choosePair.textContent = "Choose custom trigger and popup";
    choosePair.disabled =
      !globalThis.chrome?.runtime?.id ||
      Boolean(tooltipController || keyboardController || spacingController) ||
      discoveryRunning;
    choosePair.onclick = chooseTooltipPair;
    results.append(choosePair);
    if (tooltipPair) {
      const pairing = document.createElement("p");
      pairing.id = "tooltipPairSummary";
      pairing.textContent =
        "Auditor-selected popup: " +
        tooltipPair.popupTarget.join(" → ") +
        ". Pairing is attribution, not a verified relationship or criterion decision.";
      results.append(pairing);
    }
    const summary = document.createElement("p");
    summary.id = "additionalSummary";
    summary.textContent = snapshot
      ? `${snapshot.checks.length} evidence checks; passive snapshot recorded at ${snapshot.recordedAt}. Active runs show their own times. Viewport: ${snapshot.viewport.width} x ${snapshot.viewport.height} CSS pixels; document width: ${snapshot.viewport.documentWidth}. ${snapshot.truncated ? "Element limit reached; scope is limited." : ""}`
      : "No supplemental evidence was recorded. Scan again.";
    results.append(summary);
    const records = [
      ...(exportReport.textSpacingTest ? [exportReport.textSpacingTest] : []),
      ...(snapshot?.checks || []),
    ];
    const technicalEvidence = document.createElement("details");
    technicalEvidence.id = "additionalTechnicalEvidence";
    const technicalTitle = document.createElement("summary");
    technicalTitle.textContent = "Layout measurement data";
    technicalEvidence.append(technicalTitle);
    results.append(technicalEvidence);
    for (const check of records) {
      const card = document.createElement("details");
      card.className = "rule supplemental";
      card.dataset.check = check.id;
      if (check.id === "tooltip-interaction")
        card.dataset.trigger = JSON.stringify(check.target);
      if (
        [
          "reading-order",
          "alternative-patterns",
          "orientation-rules",
          "media-readiness",
          "timing-motion",
          "link-cues",
          "page-set-comparison",
          "keyboard-changes",
          "scope-evidence",
        ].includes(check.id)
      ) {
        card.id = "evidence-" + check.id;
        card.tabIndex = -1;
      }
      if (
        [
          "pointer-cancellation",
          "bypass-behavior",
          "form-feedback",
          "tooltip-interaction",
          "dialog-behavior",
          "state-contrast",
          "listener-interaction",
        ].includes(check.id)
      ) {
        card.open = true;
        appendToolReviewCards(
          card,
          check.criteria,
          check.status || "Review required",
          check.reason,
        );
      }
      const heading = document.createElement("summary");
      heading.textContent = `${check.name}${check.id === "tooltip-interaction" ? " — " + check.target.join(" → ") + " (" + check.status + ")" : ""}: ${check.observations.length}${check.truncated ? "+" : ""} review candidate(s)`;
      card.prepend(heading);
      const scope = document.createElement("p");
      scope.textContent = `${check.status}. Related criteria: ${check.criteria.join(", ")}. Human review required.`;
      card.append(scope);
      if (check.id === "alternative-patterns") {
        const patterns = new Map();
        for (const observation of check.observations) {
          const id = observation.measurements.alternativePattern;
          if (!patterns.has(id)) patterns.set(id, []);
          patterns.get(id).push(observation);
        }
        for (const [id, members] of patterns) {
          const group = document.createElement("details"),
            heading = document.createElement("summary"),
            m = members[0].measurements;
          heading.textContent =
            "Pattern " +
            id +
            ": " +
            members.length +
            " image(s) · " +
            (m.emptyAlternative
              ? "empty alternative text"
              : "repeats adjacent text") +
            (m.linkedImage ? " · inside an interactive control" : "");
          group.append(heading);
          const note = document.createElement("p");
          note.textContent =
            "Review a representative image, then check the other instances for exceptions. No decision is copied across images.";
          group.append(note);
          for (const item of members) {
            const button = document.createElement("button");
            button.className = "node";
            button.textContent = item.target.join(" → ");
            button.onclick = () =>
              inspect({ target: item.target, html: "", text: "" });
            group.append(button);
          }
          card.append(group);
        }
      }
      if (
        [
          "orientation-rules",
          "scope-evidence",
          "media-readiness",
          "timing-motion",
          "link-cues",
          "page-set-comparison",
          "keyboard-changes",
          "process-journey",
        ].includes(check.id)
      ) {
        const explanations = {
          "orientation-rules":
            "CSS orientation rules are evidence, not proof of an orientation lock. Compare portrait and landscape observations. Cross-origin stylesheets may be unreadable; essential-orientation exceptions need review.",
          "scope-evidence":
            "This inventories observed technology and scope gaps. Closed roots, unvisited states, complete processes, assistive-technology support, flashing thresholds and non-interference still need review.",
          "media-readiness":
            "Track presence, loading state and cue counts do not prove captions or descriptions are accurate or sufficient. Live/prerecorded purpose and equivalent alternatives need review. No media was played by this inventory.",
          "timing-motion":
            "Only meta refresh and observable Web Animations are inventoried. Script timeouts, canvas/video flashes, pause usability and timing exceptions are not established.",
          "link-cues":
            "Normal, hover and keyboard-focus observations record visual cues and supported surrounding-text contrast. Borders and font weight are candidates, not automatic proof of distinguishability. Review the link in context.",
          "page-set-comparison":
            "Compares pages explicitly scanned in this browser session. Different navigation, labels, headings or help can be intentional. Page labels stay in volatile memory; the report stores counts and flags only. This is not complete page-set coverage.",
          "keyboard-changes":
            "Observed changes during automatic Tab traversal. Live-region semantics do not prove announcement, and a focus change is not automatically a change of context.",
          "process-journey":
            "A recorded checkpoint links evidence to this process step. Unvisited branches and complete-process coverage remain unverified.",
        };
        const note = document.createElement("p");
        note.textContent = explanations[check.id];
        card.append(note);
        for (const item of check.observations) {
          const line = document.createElement("p");
          line.textContent = Object.entries(item.measurements)
            .map(
              ([key, value]) =>
                key.replace(/([A-Z])/g, " $1").toLowerCase() + ": " + value,
            )
            .join(" · ");
          card.append(line);
        }
      }
      if (check.id === "listener-interaction") {
        const detail = document.createElement("p");
        detail.textContent = `Finished ${check.finishedAt}. Inspected ${check.inspectedElements} element(s). ${check.delegatedListeners ? "Document/window listeners leave delegated controls unresolved. " : ""}${check.framesPresent ? "Frames excluded. " : ""}${check.status === "interrupted" ? `Interrupted (${check.reason.replaceAll("-", " ")}); only recorded candidates were inspected. ` : ""}Complete element enumeration is not established. No input was sent.`;
        card.append(detail);
      }
      if (check.id === "tooltip-interaction") {
        const detail = document.createElement("p");
        detail.textContent =
          (check.selectionSource === "auditor-selected-pair"
            ? "Auditor-selected trigger/popup pair. "
            : check.selectionSource === "declared-association"
              ? "Declared tooltip association. "
              : "Selection provenance not recorded (legacy). ") +
          "Latest active result for trigger " +
          check.target.join(" → ") +
          ". This records bounded hover/focus/Escape observations for one trigger. A completed observation sequence is not a WCAG Pass. Started " +
          check.recordedAt +
          "; last recorded " +
          check.finishedAt +
          ". Initial popup visibility: " +
          check.initialPopupVisible +
          ". Status: " +
          check.status +
          " (" +
          check.reason +
          "). Other controls, delays, exceptions and visual judgment remain manual.";
        card.append(detail);
      }
      if (check.id === "fragment-navigation") {
        const detail = document.createElement("p");
        detail.textContent =
          "These same-document fragment links have no resolved destination in the current document. Review whether each is a skip link, script-driven control or another kind of link; verify keyboard focus and alternative bypass mechanisms. This is a manual review candidate, not a confirmed WCAG failure. Existing targets do not prove successful bypass.";
        card.append(detail);
      }
      if (check.id === "pointer-cancellation") {
        const detail = document.createElement("p");
        detail.textContent = `${check.reason}. Observed user input only. Changes are sampled within the containing section/form/main or tree root. A text/visibility/state change is not proof of a committed action; unchanged DOM does not establish cancellation or undo. Other asynchronous changes, storage, requests, canvas and field values are not measured.`;
        card.append(detail);
        for (const observation of check.observations) {
          const m = observation.measurements,
            line = document.createElement("p");
          line.textContent = `${m.phase}: ${m.changedElements} sampled element(s) changed from before the press; click ${m.clickObserved ? "observed" : "not observed"}.${m.phase === "press" ? "" : ` Release ${m.releasedInside ? "inside" : "outside or canceled"}; sampled state returned to baseline: ${m.returnedToBaseline === null ? "not established" : m.returnedToBaseline ? "yes" : "no"}.`}`;
          card.append(line);
        }
      }
      if (check.id === "bypass-behavior") {
        const detail = document.createElement("p");
        detail.textContent = `${check.reason}. The tool observed user activation and the next forward Tab, without sending input. Destination/focus observations are not a whole-criterion pass or failure. Pointer activation is recorded separately from observed keyboard activation; scroll movement alone does not establish a working skip link.`;
        card.append(detail);
        for (const observation of check.observations) {
          const m = observation.measurements,
            line = document.createElement("p");
          line.textContent = `${m.phase}: destination ${m.fragmentTargetPresent ? "found" : "not found"}; focus ${m.focusWithinDestination ? "within" : "outside"} destination; keyboard activation ${m.observedKeyboardActivation ? "observed" : "not observed"}; scroll ${m.scrollChanged ? "changed" : "unchanged"}.`;
          card.append(line);
        }
      }
      if (check.id === "form-feedback") {
        const detail = document.createElement("p");
        detail.textContent = `${check.reason}. ${check.inspectedElements} elements inspected. Invalid fields and changed text are observations, not automatic WCAG failures. A description reference may be help text; resolving it does not prove an error is explained. Live-region semantics do not prove speech was announced. Only final-state text/visibility changes are observed; unrelated changes may be included.`;
        card.append(detail);
        for (const observation of check.observations) {
          const m = observation.measurements,
            line = document.createElement("p");
          line.textContent =
            m.phase === "invalid-field"
              ? `Invalid field: error-message reference ${m.errorReferencePresent ? (m.errorReferenceResolved ? "resolved" : "unresolved") : "absent"}; description reference ${m.descriptionReferencePresent ? (m.descriptionReferenceResolved ? "resolved" : "unresolved") : "absent"}.`
              : `Visible content update: live-region semantics ${m.liveRegionPresent ? "present" : "not observed"}. Review whether this update is a status message requiring announcement.`;
          card.append(line);
        }
      }
      if (check.id === "text-spacing") {
        const timing = document.createElement("p");
        timing.textContent = `Tested ${check.finishedAt}. ${check.overrideProblems.length} element(s) did not match all requested spacing values. Styles restored. ${check.limitations.join(" ")}`;
        card.append(timing);
      }
      if (
        [
          "orientation-portrait",
          "orientation-landscape",
          "text-resize",
        ].includes(check.id)
      ) {
        const detail = document.createElement("p");
        detail.textContent = `Finished ${check.finishedAt}. ${check.inspectedElements} elements inspected. ${check.reason}. ${check.id === "text-resize" ? "Text styles restored." : "Viewport emulation restored."} Review observed clipping, overflow, hidden content and functionality. No candidates does not establish a criterion pass.`;
        card.append(detail);
      }
      if (check.id === "reflow") {
        const detail = document.createElement("p");
        detail.textContent = `Finished ${check.finishedAt}. Requested viewport: 320 CSS pixels. ${check.inspectedElements} elements inspected. ${check.reason === "restoration-failed" ? "Viewport restoration failed; reload this tab." : "Viewport restored."} Result: ${check.reason}. Measurements identify overflow/clipping candidates, not confirmed failures. Locally scrollable tables/graphics can qualify for exceptions; surrounding content still needs to reflow. Hidden states, functionality and horizontal writing layouts require separate review.`;
        card.append(detail);
      }
      if (check.id === "state-contrast") {
        const note = document.createElement("p");
        note.textContent = `Control: ${check.target.join(" → ")}. Finished ${check.finishedAt}. ${check.stateMeasurements.length}/3 states recorded. ${accessLensStateContrastMeasured(check) ? "Supported contrast measurements available." : "Some contrast measurements are unavailable; manual review required."} Sequence completion does not establish a contrast pass. These are measurements of the selected control, not whole-criterion approval. Outline contrast is checked against the surrounding background only for supported solid outlines.`;
        card.append(note);
      }
      if (check.id === "dialog-behavior") {
        const note = document.createElement("p");
        note.textContent = `Dialog: ${check.target.join(" → ")}. ${check.dialogMeasurements.length} recorded steps. ${check.reason}. Entry is the first observed focus after opening. Browser UI boundaries are not treated as escaped page focus. Escape behavior and return destinations are contextual observations, not automatic WCAG failures. Elements in a closed dialog may now be hidden.`;
        card.append(note);
      }
      for (const observation of [
        ...(check.id === "alternative-patterns"
          ? []
          : check.id === "state-contrast"
            ? check.stateMeasurements
            : check.id === "dialog-behavior"
              ? check.dialogMeasurements
              : check.observations),
        ...(check.overrideProblems || []),
      ]) {
        if (check.id === "dialog-behavior") {
          const measured = observation.measurements,
            line = document.createElement("p");
          line.textContent = `${measured.step}: ${measured.phase}. Focus ${measured.focusInside ? "inside" : "outside"} the dialog; dialog ${measured.dialogVisible ? "visible" : "closed or hidden"}.${measured.browserBoundary ? " Browser UI/document boundary observed." : ""}${measured.phase === "escape" ? " Focus returned to trigger: " + (measured.triggerReturned === null ? "unknown or trigger removed" : measured.triggerReturned ? "yes" : "no") + "." : ""}`;
          card.append(line);
        }
        if (check.id === "state-contrast") {
          const measured = observation.measurements,
            summary = document.createElement("p");
          summary.textContent = `${measured.phase[0].toUpperCase() + measured.phase.slice(1)}: text ${measured.textStatus}${typeof measured.contrastRatio === "number" ? " (" + measured.contrastRatio.toFixed(4) + ":1; required " + measured.expectedContrastRatio + ":1)" : ""}.`;
          if (measured.phase === "focus")
            summary.textContent += ` Focus outline: ${measured.indicatorStatus}${typeof measured.indicatorRatio === "number" ? " (" + measured.indicatorRatio.toFixed(4) + ":1; required 3:1)" : ""}.`;
          if (measured.textReason)
            summary.textContent += ` ${accessLensFeatures.reviewReason(measured.textReason)}`;
          if (measured.indicatorReason)
            summary.textContent +=
              measured.indicatorReason === "capture-unavailable"
                ? " Focus outline capture was unavailable; retry with the tab active and extension access granted."
                : " Focus outline could not be verified automatically; review it manually.";
          card.append(summary);
        }
        const button = document.createElement("button");
        button.className = "node";
        button._node = { target: observation.target, html: "", text: "" };
        button.textContent = structuralLabel(observation.target);
        button.onclick = () => inspect(button._node);
        card.append(button);
        if (observation.measurements?.property) {
          const diagnostic = document.createElement("p");
          const m = observation.measurements;
          diagnostic.textContent =
            m.property +
            ": expected " +
            (m.expectedPx ?? "unknown") +
            "px; observed " +
            (m.actualPx ?? "unresolved") +
            "px. " +
            (m.reason === "page-changed-setting"
              ? "The page changed the requested inline setting."
              : "The computed setting could not be verified; CSS effects or unsupported rendering may be involved.") +
            " This is a measurement limitation; inspect this element manually.";
          card.append(diagnostic);
        }
        if (observation.measurements) {
          const code = document.createElement("code");
          code.textContent = JSON.stringify(observation.measurements, null, 2);
          card.append(code);
        }
      }
      if (!check.observations.length) {
        const empty = document.createElement("p");
        empty.textContent =
          "No indicators found by this check. Complete the criterion review, including its exceptions and untested content.";
        card.append(empty);
      }
      if (
        [
          "orientation-portrait",
          "orientation-landscape",
          "reflow",
          "text-resize",
          "text-spacing",
          "layout-components",
        ].includes(check.id)
      )
        technicalEvidence.append(card);
      else results.append(card);
    }
    if (browserZoomSession)
      results
        .querySelectorAll("button[id^=run],button[id^=watch]")
        .forEach((button) => {
          button.disabled = true;
        });
    if (snapshot) {
      const limitations = document.createElement("p");
      limitations.textContent = snapshot.limitations.join(" ");
      help.append(limitations);
    }
  }
  async function continueContrastScan() {
    if (
      $("#scan").disabled ||
      contrastSampling ||
      keyboardController ||
      spacingController ||
      discoveryRunning
    )
      return;
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot],
      disabled = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    try {
      const continuedAddress = location.href;
      if (continuedAddress !== report.page.url)
        throw new Error("The page changed. Run Scan page before continuing.");
      await accessLensFeatures.finishScan(report.results);
      if (disposed || location.href !== continuedAddress)
        throw new Error(
          "The page changed during continuation. Run Scan page again.",
        );
      report.summary = Object.fromEntries(
        Object.keys(labels).map((key) => [
          key,
          {
            rules: report.results[key].length,
            elements: report.results[key].reduce(
              (sum, rule) => sum + rule.nodes.length,
              0,
            ),
          },
        ]),
      );
      const refreshed = accessLensExport(report, location.href);
      Object.assign(exportReport, {
        results: refreshed.results,
        summary: report.summary,
        scanPasses: refreshed.scanPasses,
        contrastAnalysis: refreshed.contrastAnalysis,
      });
      exportReport.wcagCoverage = accessLensWorkflow.coverage(
        exportReport,
        scanPolicy.staleDays,
      );
      currentBaseline = accessLensWorkflow.baseline(exportReport);
      comparison = accessLensWorkflow.compare(
        activeSession?.baseline,
        currentBaseline,
      );
      exportReport.comparison = comparison;
      await refreshSitemap(true);
      await saveReport(true);
    } catch (error) {
      workflowStatus.textContent =
        error.message || "Could not continue contrast measurements.";
    } finally {
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (!disposed) render();
    }
  }
  let contrastSampling = false;
  async function captureContrastElement(node) {
    if (
      contrastSampling ||
      $("#scan").disabled ||
      keyboardController ||
      spacingController ||
      discoveryRunning
    )
      throw new Error("Wait for the current scan or test to finish.");
    if (!globalThis.chrome?.runtime?.id)
      throw new Error("Open the installed extension to capture the page.");
    const el = resolve(node.target);
    if (
      !el?.isConnected ||
      document.visibilityState !== "visible" ||
      (visualViewport && visualViewport.scale !== 1)
    )
      throw new Error("Keep the element visible without pinch zoom.");
    const foreground = accessLensContrast.foreground(el);
    contrastSampling = true;
    const display = host.style.getPropertyValue("display"),
      priority = host.style.getPropertyPriority("display");
    const address = location.href;
    const controls = [$("#scan"), $("#export"), viewSelect, stateSlot];
    const disabled = controls.map((control) => control.disabled);
    try {
      controls.forEach((control) => {
        control.disabled = true;
      });
      host.style.setProperty("display", "none", "important");
      el.scrollIntoView({
        block: "center",
        inline: "nearest",
        behavior: "instant",
      });
      await new Promise((resolve) => setTimeout(resolve, 150));
      if (disposed || !el.isConnected || document.visibilityState !== "visible")
        throw new Error("The page changed. Reopen the inspector and retry.");
      const box = el.getBoundingClientRect(),
        viewport = { width: innerWidth, height: innerHeight };
      const rect = { x: box.x, y: box.y, width: box.width, height: box.height };
      if (
        rect.x < 0 ||
        rect.y < 0 ||
        rect.x + rect.width > innerWidth ||
        rect.y + rect.height > innerHeight ||
        !rect.width ||
        !rect.height
      )
        throw new Error(
          "The complete element must be visible. Scroll it into view and retry.",
        );
      const response = await accessLensFeatures.sendRuntime({
        type: "access-lens-contrast-capture",
        rect,
        viewport,
      });
      const after = el.getBoundingClientRect();
      if (
        disposed ||
        !el.isConnected ||
        location.href !== address ||
        innerWidth !== viewport.width ||
        innerHeight !== viewport.height ||
        ["x", "y", "width", "height"].some(
          (key) => Math.abs(after[key] - rect[key]) > 0.5,
        ) ||
        JSON.stringify(accessLensContrast.foreground(el)) !==
          JSON.stringify(foreground)
      )
        throw new Error("The page moved or changed during capture. Retry.");
      if (response?.error || !response?.image)
        throw new Error(
          response?.error ||
            "Screenshot capture unavailable. Click the extension toolbar button and retry.",
        );
      return { image: response.image, foreground };
    } finally {
      contrastSampling = false;
      if (display) host.style.setProperty("display", display, priority);
      else host.style.removeProperty("display");
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
    }
  }
  function wizardGo(step) {
    wizardStep = step;
    view = "Wizard";
    selected = null;
    render();
    $(".results").scrollTop = 0;
    $("#wizardHeading")?.focus();
  }
  function renderWizard(results) {
    if (wizardScanId !== exportReport.scanId) {
      wizardScanId = exportReport.scanId;
      wizardStep = 0;
      wizardCheck = 0;
      wizardReopened.clear();
    }
    const section = document.createElement("section");
    section.id = "auditWizard";
    section.className = "review-card";
    const heading = document.createElement("h2");
    heading.id = "wizardHeading";
    heading.tabIndex = -1;
    const stages = [
      "Scan page",
      "Detected issues",
      "Manual checks",
      "Summary and save",
    ];
    heading.textContent =
      "Step " + (wizardStep + 1) + " of 4: " + stages[wizardStep];
    section.append(heading);
    const button = (text, action) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = text;
      b.onclick = action;
      section.append(b);
      return b;
    };
    const paragraph = (text) => {
      const p = document.createElement("p");
      p.textContent = text;
      section.append(p);
    };
    const coverage = accessLensWorkflow.coverage(
      exportReport,
      scanPolicy.staleDays,
    );
    const progress = accessLensWorkflow.auditProgress(
      exportReport,
      {
        changed: freshnessChanged,
        reopened: [...wizardReopened],
        staleDays: scanPolicy.staleDays,
      },
      scanPolicy.staleDays,
    );
    const decisions = progress.recorded;
    const applicability = accessLensWorkflow.wizardApplicability(exportReport, {
      changed: freshnessChanged,
      reopened: [...wizardReopened],
    });
    paragraph(
      decisions +
        " of " +
        accessLensWorkflow.checklist.length +
        " manual decisions recorded since this scan. Recorded decisions can still need revalidation or scope review.",
    );
    const auditStatus = document.createElement("p");
    auditStatus.id = "auditProgress";
    auditStatus.setAttribute("role", "status");
    auditStatus.textContent =
      progress.automaticSkips +
      " automatic page-state skips · " +
      progress.pending +
      " unresolved checks · " +
      progress.issues +
      " detected issue elements · " +
      progress.candidates +
      " automated review candidates. These counts do not establish coverage or conformance.";
    section.append(auditStatus);
    const automaticRun = exportReport.supplementalChecks?.automaticRun;
    if (automaticRun) {
      renderAutomaticCheckResults(section, automaticRun);
      paragraph(
        "Pointer cancellation, form feedback, dialog flows and custom tooltip pairs still need a chosen interaction. Criterion and scope decisions require human review.",
      );
    } else
      paragraph(
        "Choose Scan page to also run layout, text, zoom, keyboard and control-state measurements. Keep this tab active while tests run.",
      );
    const skippedDetails = document.createElement("details");
    skippedDetails.id = "wizardSkipped";
    const skippedTitle = document.createElement("summary");
    skippedTitle.textContent =
      "Show skipped checks (" + progress.automaticSkips + ")";
    skippedDetails.append(skippedTitle);
    for (const item of applicability.filter(
      (item) => item.status === "automatically-skipped",
    )) {
      const row = document.createElement("p");
      row.textContent =
        item.title +
        ": N/A for the scanned page state. Automatic source: " +
        item.observation.source +
        "; reason: " +
        item.observation.reasonCode +
        ". Other page states and complete processes remain unreviewed. ";
      const reopen = document.createElement("button");
      reopen.textContent = "Reopen " + item.id;
      reopen.onclick = async () => {
        wizardReopened.add(item.id);
        exportReport.supplementalChecks.applicabilityReopened = [
          ...new Set([
            ...(exportReport.supplementalChecks.applicabilityReopened || []),
            item.id,
          ]),
        ];
        await saveReport(true, true);
        wizardCheck = accessLensWorkflow.checklist.findIndex(
          ([id]) => id === item.id,
        );
        wizardGo(2);
      };
      row.append(reopen);
      skippedDetails.append(row);
    }
    section.append(skippedDetails);
    if (
      (exportReport.supplementalChecks?.automaticApplicability || []).some(
        (record) => record.source === "automatic-static-document",
      ) &&
      !progress.automaticSkips &&
      !freshnessChanged
    ) {
      const scope = document.createElement("details"),
        summary = document.createElement("summary");
      summary.textContent = "Resolve media scope";
      scope.append(summary);
      const explanation = document.createElement("p");
      explanation.textContent =
        "The scan observed no media in an inert-looking document. Removed scripts and closed roots cannot be ruled out from DOM absence alone. Only confirm after inspecting this page state, including hidden and closed-shadow content. Other states and processes remain unreviewed.";
      scope.append(explanation);
      const label = document.createElement("label"),
        confirm = document.createElement("input");
      confirm.type = "checkbox";
      confirm.id = "confirmMediaScope";
      label.append(
        confirm,
        document.createTextNode(
          " I inspected this page state and found no additional media or animation outside the observed document.",
        ),
      );
      scope.append(label);
      const save = document.createElement("button");
      save.textContent = "Confirm inspected media scope";
      save.onclick = async () => {
        if (!confirm.checked) return;
        const snapshot = exportReport;
        save.disabled = true;
        try {
          const attribution = await auditorAttribution();
          if (snapshot !== exportReport || freshnessChanged) return;
          snapshot.supplementalChecks.applicabilityScope =
            accessLensApplicabilityScope({
              scanId: snapshot.scanId,
              source: "auditor-scope-confirmation",
              status: "no-additional-media",
              checkedAt: new Date().toISOString(),
              attribution,
            });
          await saveReport(true, true);
          render();
        } catch {
          saveStatus.textContent =
            "Media scope could not be saved. Restore evidence access and retry.";
        } finally {
          save.disabled = false;
        }
      };
      scope.append(save);
      section.append(scope);
    }
    const reflowCheck = exportReport.supplementalChecks?.checks?.find(
      (check) => check.id === "reflow",
    );
    const reflowSection = document.createElement("section");
    reflowSection.id = "wizardReflowResults";
    const reflowHeading = document.createElement("h3");
    reflowHeading.textContent = "Reflow scan · 320 CSS pixels";
    reflowSection.append(reflowHeading);
    const reflowSummary = document.createElement("p");
    reflowSummary.setAttribute("role", "status");
    if (reflowCheck) {
      const hidden = reflowCheck.observations.filter(
        (item) => item.measurements.hiddenAfterLayout,
      ).length;
      const overflow = reflowCheck.observations.length - hidden;
      reflowSummary.textContent =
        reflowCheck.status +
        ": " +
        overflow +
        " overflow/clipping candidates · " +
        hidden +
        " elements hidden at the narrow width. " +
        reflowCheck.inspectedElements +
        " elements inspected. " +
        (reflowCheck.reason === "restoration-failed"
          ? "Viewport restoration failed; reload this tab."
          : "Review candidates and exceptions; this is not a WCAG pass.");
    } else
      reflowSummary.textContent =
        "Check narrow-screen overflow, clipping and content hidden at 320 CSS pixels. The original viewport is restored afterward.";
    reflowSection.append(reflowSummary);
    const reflowButton = button("Run reflow scan", async () => {
      reflowButton.disabled = true;
      await runReflow();
    });
    reflowButton.id = "wizardReflow";
    reflowButton.disabled =
      !globalThis.accessLensChecks ||
      !globalThis.chrome?.runtime?.id ||
      Boolean(
        spacingController ||
        keyboardController ||
        tooltipController ||
        discoveryRunning ||
        globalThis.__accessLensScanLock,
      );
    reflowSection.append(reflowButton);
    if (reflowCheck) {
      const review = button("Review reflow findings", async () => {
        await navigateWorkspace("Additional checks");
        const evidence = root.getElementById("additionalTechnicalEvidence");
        if (evidence) evidence.open = true;
        const card = root.querySelector('.supplemental[data-check="reflow"]');
        if (card) {
          card.open = true;
          card.tabIndex = -1;
          card.scrollIntoView({ block: "center" });
          card.focus({ preventScroll: true });
        }
      });
      reflowSection.append(review);
    }
    section.append(reflowSection);
    if (freshnessChanged)
      paragraph(
        "Page changed. Automatic skips are suspended and recorded decisions need revalidation. Run a new scan.",
      );
    button("Advanced workspaces", () => navigateWorkspace("Review"));
    const navigation = () => {
      const nav = document.createElement("nav");
      nav.setAttribute("aria-label", "Wizard steps");
      nav.style.cssText =
        "display:flex;justify-content:space-between;gap:8px;margin-top:12px;padding-top:8px;border-top:1px solid #dce2eb";
      const back = button("Back", () => wizardGo(wizardStep - 1));
      back.disabled = wizardStep === 0;
      const next = button("Next", () => wizardGo(wizardStep + 1));
      next.disabled = wizardStep === stages.length - 1;
      nav.append(back, next);
      section.append(nav);
    };
    results.append(section);
    if (wizardStep === 0) {
      paragraph(
        "Current scan: " +
          exportReport.scannedAt +
          ". Review the scan freshness notice and scan scope before reusing it.",
      );
      paragraph(
        "Scans describe this page state. Other states, pages and complete processes remain part of the review.",
      );
      button("Run a new scan", async () => {
        await scan();
        if (!disposed) wizardGo(0);
      });
    } else if (wizardStep === 1) {
      paragraph(
        "Review detected failures below. Moving on does not resolve or clear them.",
      );
      reviewQueue = "issues";
      renderReview(results);
    } else if (wizardStep === 2) {
      wizardCheck = Math.min(
        wizardCheck,
        accessLensWorkflow.checklist.length - 1,
      );
      while (
        wizardCheck < accessLensWorkflow.checklist.length - 1 &&
        applicability[wizardCheck].status === "automatically-skipped"
      )
        wizardCheck++;
      guidedCriterion = accessLensWorkflow.checklist[wizardCheck][0];
      const label = document.createElement("label");
      label.textContent =
        "Check " +
        (wizardCheck + 1) +
        " of " +
        accessLensWorkflow.checklist.length +
        " ";
      const picker = document.createElement("select");
      picker.id = "wizardCheck";
      for (const [id, title] of accessLensWorkflow.checklist) {
        if (
          applicability.find((item) => item.id === id)?.status ===
          "automatically-skipped"
        )
          continue;
        const o = document.createElement("option");
        o.value = id;
        o.textContent = title;
        picker.append(o);
      }
      picker.value = guidedCriterion;
      picker.onchange = () => {
        wizardCheck = accessLensWorkflow.checklist.findIndex(
          ([id]) => id === picker.value,
        );
        wizardGo(2);
      };
      label.append(picker);
      section.append(label);
      if (wizardCheck)
        button("Previous check", () => {
          do {
            wizardCheck--;
          } while (
            wizardCheck > 0 &&
            applicability[wizardCheck].status === "automatically-skipped"
          );
          wizardGo(2);
        });
      button(
        wizardCheck + 1 === accessLensWorkflow.checklist.length
          ? "Review summary"
          : "Next check / leave pending",
        () => {
          if (wizardCheck + 1 < accessLensWorkflow.checklist.length) {
            wizardCheck++;
            wizardGo(2);
          } else wizardGo(3);
        },
      );
      if (applicability[wizardCheck].status === "unresolved")
        paragraph(
          "Applicability unresolved: does this page or process contain relevant media, animations, embedded content or content loaded later? Inspect those states before recording Not applicable. No answer is assumed.",
        );
      paragraph(
        "Inspect the page and record your decision below. Leaving a check pending records no decision. Applicability suggestions require human confirmation.",
      );
      navigation();
      return true;
    } else {
      paragraph(
        Object.entries(coverage.counts)
          .map(([status, count]) => count + " " + status)
          .join(" · "),
      );
      paragraph(
        coverage.reviewComplete
          ? "Recorded review complete. This is not a conformance certification."
          : "Review incomplete. Pending, stale and scope-limited work remains in the report.",
      );
      const knownPages = Object.values(sitemapData.nodes || {}),
        knownStates = knownPages.reduce(
          (sum, page) => sum + Object.keys(page.states || {}).length,
          0,
        );
      paragraph(
        knownPages.length +
          " known pages · " +
          knownStates +
          " recorded page states. Unvisited pages, hidden states and process branches remain unknown.",
      );
      button("Review saved pages and states", () =>
        navigateWorkspace("Site report"),
      );
      paragraph(
        coverage.scopeChecks
          .map((check) => check.name + ": " + check.status)
          .join(" · "),
      );
      paragraph(
        "Save status appears in Scan & save details. Queued evidence and requested downloads do not confirm a completed folder save.",
      );
      button("Save report", () => saveReport());
      button("Export JSON", () => $("#export").click());
      const scopeList = document.createElement("ul");
      scopeList.id = "wizardScopeProgress";
      for (const item of progress.scope) {
        const row = document.createElement("li");
        const link = document.createElement("button");
        link.textContent = item.title + ": " + item.status;
        link.onclick = () => {
          wizardCheck = accessLensWorkflow.checklist.findIndex(
            ([id]) => id === item.id,
          );
          wizardGo(2);
        };
        row.append(link);
        scopeList.append(row);
      }
      section.append(scopeList);
      const liveSave = document.createElement("p");
      liveSave.id = "wizardSaveStatus";
      liveSave.setAttribute("role", "status");
      liveSave.textContent =
        saveStatus.textContent || "No save outcome recorded.";
      section.append(liveSave);
    }
    navigation();
    position();
    return false;
  }

  function render() {
    if (!report) return;
    toolReviewSequence = 0;
    if (view !== "Manual" && !(view === "Wizard" && wizardStep === 2))
      guidedCriterion = "";
    refreshHistoryConflicts();
    attentionRuleCache = new WeakMap();
    attentionElements = new Set(
      [
        ...report.results.violations,
        ...report.results.incomplete,
        ...report.inventory.alerts,
      ]
        .flatMap((rule) => rule.nodes.map((node) => resolve(node.target)))
        .filter(Boolean),
    );
    const categories = {
      violations: "Issues",
      incomplete: "Needs review",
      features: "Features",
      alerts: "Alerts",
      structure: "Structure",
      aria: "ARIA",
      passes: "Passed checks",
    };
    evidenceCategory.value = category;
    viewSelect.value = view;
    const workspace = ["Site report", "Sitemap"].includes(view)
      ? "Site report"
      : ["Wizard", "Review", "Manual", "Changes"].includes(view)
        ? "Review"
        : "Test tools";
    for (const button of workspaceNav.children)
      button.setAttribute(
        "aria-pressed",
        String(button.dataset.workspace === workspace),
      );
    reviewNav.hidden = false;

    const inspectionView = [
      "Details",
      "Reference",
      "Order",
      "Structure",
      "Contrast",
    ].includes(view);
    $(".toolbar").style.display =
      inspectionView || view === "Manual" ? "" : "none";
    evidenceCategory.hidden = !inspectionView;
    $("#markers").closest("label").hidden = !inspectionView;
    const filterView = inspectionView || view === "Manual";
    findingFilter.hidden = !filterView;
    filterLabel.hidden = !filterView;
    filterLabel.textContent = view === "Manual" ? "Checklist" : "Results";

    $("aside").dataset.review = String(
      view === "Review" || (view === "Manual" && Boolean(guidedCriterion)),
    );
    $("aside").dataset.reviewLayout = String(view === "Review");
    if (view !== "Review") {
      pageBar.hidden = true;
      expand.style.visibility = "";
    }
    if (view !== "Review") renderReviewNavigation();
    $("#viewTitle").textContent =
      view === "Details" ? categories[category] : view;
    const results = $(".results");
    results.replaceChildren();
    if (exportReport?.completeness?.excludedFrames > 0) {
      const frames = document.createElement("details");
      frames.id = "frameAuditGuidance";
      frames.className = "inspection-note";
      const heading = document.createElement("summary");
      heading.textContent =
        exportReport.completeness.excludedFrames +
        " excluded frame(s) — separate audits required";
      frames.append(heading);
      for (const text of [
        "This scan excludes embedded frames, including same-origin frames. Keep the parent audit and any frame audits separate.",
        "Where a frame has an independently openable page, open it yourself and scan its relevant states separately. A standalone scan does not verify how the frame behaves when embedded; review sizing, focus, keyboard entry/exit and interactions in the parent page.",
        "For inline (srcdoc), sandboxed, inaccessible or otherwise unopenable frame content, record the remaining manual review and uncertainty. Do not treat excluded content as freshly verified. Separate frame scans do not clear this parent scope warning.",
      ]) {
        const paragraph = document.createElement("p");
        paragraph.textContent = text;
        frames.append(paragraph);
      }
      const review = document.createElement("button");
      review.id = "reviewFrameScope";
      review.textContent = "Review full-page scope";
      review.onclick = () => {
        view = "Manual";
        selected = null;
        render();
        root.querySelector('[data-check="scope-pages"]')?.focus();
      };
      frames.append(review);
      results.append(frames);
    }
    if (view === "Wizard") {
      if (!renderWizard(results)) return;
    }
    if (view === "Review") {
      renderReview(results);
      return;
    }
    if (view === "Test tools") {
      renderToolCatalog(results);
      position();
      return;
    }
    if (
      attentionOnly &&
      ![
        "Wizard",
        "Changes",
        "Manual",
        "Test tools",
        "Keyboard test",
        "Additional checks",
        "Sitemap",
        "Site report",
      ].includes(view)
    ) {
      const note = document.createElement("p");
      note.id = "findingFilterNote";
      note.className = "inspection-note";
      note.textContent =
        "Evidence for the selected category. Show All includes informational inventory and passed rule evidence. Review queues above include additional measurements and criterion decisions.";
      results.append(note);
    }
    if (
      ["Details", "Contrast", "Reference"].includes(view) &&
      report.results.accessLensScanPasses
    ) {
      const passes = report.results.accessLensScanPasses;
      const summary = document.createElement("p");
      summary.id = "scanPassSummary";
      summary.className = "inspection-note";
      summary.textContent =
        "Pass 1 — axe: " +
        passes.first.elements.incomplete +
        " inconclusive element check(s). Pass 2 — Access Lens: " +
        passes.second.passed +
        " passed; " +
        passes.second.failed +
        " failed; " +
        passes.second.unresolved +
        " unresolved (" +
        passes.second.unsupported +
        " without a supported automatic measurement). Missing automated coverage still requires criterion review.";
      results.append(summary);
      if (
        report.results.incomplete.some(
          (rule) =>
            rule.id === "color-contrast" &&
            rule.nodes.some((node) =>
              ["off-screen", "limit-reached"].includes(node.secondPass?.reason),
            ),
        )
      ) {
        const button = document.createElement("button");
        button.id = "continueContrast";
        button.textContent = "Continue contrast measurements";
        button.onclick = continueContrastScan;
        results.append(button);
      }
    }
    if (view === "Keyboard test") {
      renderKeyboard(results);
      position();
      return;
    }
    if (view === "Additional checks") {
      renderAdditional(results);
      position();
      return;
    }
    if (view === "Site report") {
      const folderNote = document.createElement("p");
      folderNote.textContent =
        "Choose your scan folder in Settings. This report reads saved JSON for the current site. Refresh after AI fixes, rescans, or manual edits to the files.";
      results.append(folderNote);
      const refresh = document.createElement("button");
      refresh.id = "refreshSiteReport";
      refresh.textContent = siteReportLoading
        ? "Reading saved reports…"
        : "Refresh report from folder";
      refresh.disabled = siteReportLoading;
      refresh.onclick = loadSavedSiteReport;
      results.append(refresh);
      if (siteReportError) {
        const error = document.createElement("p");
        error.id = "siteReportError";
        error.setAttribute("role", "status");
        error.textContent = siteReportError;
        const settings = document.createElement("button");
        settings.textContent = "Open Settings to restore folder access";
        settings.onclick = () => $("#settings").click();
        results.append(error, settings);
      }
      if (savedSiteReportResult) {
        const saved = savedSiteReportResult,
          summary = saved.summary;
        const notice = document.createElement("p");
        notice.id = "savedSiteReportSummary";
        notice.setAttribute("role", "status");
        notice.textContent = `${saved.sources.partial ? "Partial report. " : ""}${summary.pages} saved pages · ${summary.states} states · ${summary.knownUnscannedPages} known pages without saved reports. Recorded evidence only; this does not establish WCAG conformance.`;
        results.append(notice);
        const evidence = document.createElement("p");
        evidence.textContent = `Automated: ${summary.pagesWithAutomatedIssues} pages with issues; ${summary.pagesWithNoDetectedViolations} with no detected violations or incomplete checks. Manual: ${summary.pagesWithManualFailures} pages with failures. ${summary.pagesWithReviewGaps} pages have review gaps; ${summary.recordedReviewComplete} have recorded review complete. ${summary.staleStates} stale states; ${summary.limitedStates} limited states.`;
        results.append(evidence);
        const batches = document.createElement("p");
        batches.id = "savedAutomationSummary";
        batches.textContent = `${summary.statesWithAutomaticBatch || 0} states with an expanded automatic batch; ${summary.statesWithIncompleteAutomaticBatch || 0} limited or interrupted batches; ${summary.statesWithoutAutomaticBatch || 0} states without recorded expanded-batch evidence. Missing evidence does not mean tests ran.`;
        results.append(batches);
        const files = document.createElement("p");
        files.textContent = `Files: ${saved.sources.includedFiles} included; ${saved.sources.duplicateSnapshots} older/duplicate snapshots; ${saved.sources.otherSites} for other sites; ${saved.sources.invalid} invalid; ${saved.sources.unreadable} unreadable; ${saved.sources.oversized} oversized. ${saved.sources.queuedReports || 0} reports queued locally and not included from the queue.${saved.sources.limitReached ? " Read limit reached; some files were not processed." : ""}`;
        results.append(files);
        const changes = document.createElement("p");
        changes.textContent = `${summary.noLongerDetected} previous issue occurrences no longer detected in the latest comparisons. Verify fixes; disappearance is not proof of a fix.`;
        results.append(changes);
        for (const [label, type, extension, data] of [
          [
            "Export site report JSON",
            "application/json",
            "json",
            () => JSON.stringify(saved, null, 2),
          ],
          [
            "Export site report HTML",
            "text/html",
            "html",
            () => accessLensFeatures.siteReportHTML(saved),
          ],
        ]) {
          const button = document.createElement("button");
          button.textContent = label;
          button.onclick = () => {
            const url = URL.createObjectURL(new Blob([data()], { type }));
            const link = document.createElement("a");
            link.href = url;
            link.download = `access-lens-site-${sitemapContext.site}.${extension}`;
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 10000);
          };
          results.append(button);
        }
        for (const rule of saved.rules) {
          const card = document.createElement("section");
          card.className = "rule";
          const title = document.createElement("h3");
          title.textContent = `${rule.id}: ${rule.pages.length} page(s), ${rule.occurrences} occurrence(s)`;
          const fix = document.createElement("p");
          fix.textContent = accessLensWorkflow.guidance(rule.id).fix;
          card.append(title, fix);
          results.append(card);
        }
        const shared = document.createElement("p");
        shared.textContent = `${saved.possibleSharedFixes.length} repeated rule/locator pattern(s) suggest possible shared fixes.`;
        results.append(shared);
        for (const page of saved.pages) {
          const card = document.createElement("details");
          card.className = "rule";
          const title = document.createElement("summary");
          title.textContent = `${new URL(page.pagePath).pathname} · ${page.status} · ${page.states.length} state(s)`;
          card.append(title);
          for (const state of page.states) {
            const p = document.createElement("p");
            p.textContent = `State ${state.filename.slice(12, 24)} · ${state.scannedAt}: ${state.automated.violations} automated issues, ${state.automated.needsReview} checks needing review. Manual: ${state.manual.pass} pass, ${state.manual.fail} fail, ${state.manual.notApplicable} not applicable, ${state.manual.notTested} not tested, ${state.manual.needsRevalidation} need revalidation.${state.keyboard ? " Keyboard assessment: " + state.keyboard.reviewStatus + "." : ""}${state.stale ? " Stale scan." : ""}${state.limited ? " Limited scope." : ""}`;
            card.append(p);
            if (state.automation) {
              const details = document.createElement("details");
              details.className = "saved-automation-results";
              const title = document.createElement("summary");
              title.textContent = "Automatic checks and measurement evidence";
              details.append(title);
              const explanation = document.createElement("p");
              explanation.textContent =
                accessLensFeatures.automationSummaryText(state.automation);
              details.append(explanation);
              for (const test of state.automation.tests) {
                const line = document.createElement("p");
                line.textContent =
                  accessLensFeatures.automationName(test.id) +
                  ": " +
                  test.status;
                details.append(line);
              }
              for (const check of state.automation.measurements) {
                const line = document.createElement("p");
                line.textContent =
                  accessLensFeatures.automationName(check.id) +
                  ": " +
                  check.completed +
                  " completed, " +
                  check.limited +
                  " limited, " +
                  check.interrupted +
                  " interrupted; " +
                  check.observations +
                  " observation(s)" +
                  (check.truncated ? " (recorded limit)" : "") +
                  ".";
                details.append(line);
              }
              const counters = state.automation.counters,
                counts = document.createElement("p");
              counts.textContent =
                counters.alternativeImages +
                " image observations in " +
                counters.alternativePatterns +
                " alternative-text patterns; " +
                counters.mediaElements +
                " media observations; " +
                counters.mediaWithTrackErrors +
                " with track-loading errors; " +
                counters.orientationRules +
                " orientation rules; " +
                counters.unreadableStylesheets +
                " unreadable stylesheets; " +
                counters.journeyCheckpoints +
                " process checkpoints (" +
                counters.replayedCheckpoints +
                " replayed).";
              details.append(counts);
              if (state.automation.pageComparison) {
                const comparison = state.automation.pageComparison,
                  line = document.createElement("p");
                line.textContent =
                  "Selected-page comparison: " +
                  comparison.pagesCompared +
                  " earlier page(s), " +
                  comparison.navigationDifferences +
                  " navigation differences, " +
                  comparison.identificationDifferences +
                  " naming differences, " +
                  comparison.helpDifferences +
                  " help differences and " +
                  comparison.headingDifferences +
                  " heading differences. Repeated page title: " +
                  (comparison.titleRepeated ? "observed" : "not observed") +
                  ". Differences require contextual review.";
                details.append(line);
              }
              if (state.automation.unsupportedEntries) {
                const warning = document.createElement("p");
                warning.textContent =
                  state.automation.unsupportedEntries +
                  " unsupported or ambiguous stage entries remain unresolved.";
                details.append(warning);
              }
              card.append(details);
            }
            if (
              state.tooltipInteractions?.length ||
              state.tooltipRunConflicts?.length
            ) {
              const tooltipList = document.createElement("details");
              tooltipList.className = "saved-tooltip-results";
              const heading = document.createElement("summary");
              heading.textContent =
                "Active tooltip results: " +
                (state.tooltipInteractions?.length || 0) +
                " trigger(s)";
              tooltipList.append(heading);
              for (const check of state.tooltipInteractions || []) {
                const row = document.createElement("p");
                row.textContent =
                  check.target.join(" → ") +
                  " · " +
                  check.status +
                  " · " +
                  check.finishedAt;
                tooltipList.append(row);
              }
              if (state.tooltipRunConflicts?.length) {
                const warning = document.createElement("p");
                warning.textContent =
                  state.tooltipRunConflicts.length +
                  " trigger(s) have ambiguous equal-time observations; run fresh tests. Original records remain historical.";
                tooltipList.append(warning);
              }
              card.append(tooltipList);
            }
            const decisions = document.createElement("ul");
            for (const [id, check] of Object.entries(state.manualChecks)) {
              const item = document.createElement("li");
              item.textContent = `${id}: ${check.status} · reviewed ${check.checkedAt}${state.manualReview[id]?.needsRevalidation ? " · needs revalidation" : ""}`;
              decisions.append(item);
            }
            card.append(decisions);
          }
          results.append(card);
        }
        if (saved.knownUnscannedPages.length) {
          const heading = document.createElement("p");
          heading.textContent = "Known pages without saved reports:";
          const list = document.createElement("ul");
          for (const page of saved.knownUnscannedPages) {
            const item = document.createElement("li");
            item.textContent = page.path || page.id;
            list.append(item);
          }
          results.append(heading, list);
        }
        position();
        return;
      }
      const localHistory = document.createElement("p");
      localHistory.textContent =
        "Local scan history only: the folder report has not been loaded. The summary and JSON below use browser history.";
      results.append(localHistory);
      const summary = accessLensFeatures.siteReport(
        sitemapData,
        scanPolicy.staleDays,
      );
      const p = document.createElement("p");
      p.textContent =
        "Local scan history only; the folder report has not been loaded. Recorded pages and states only. Repeated structural patterns suggest possible shared fixes; they do not prove a shared component.";
      const help = document.createElement("details");
      help.className = "view-help";
      const helpTitle = document.createElement("summary");
      helpTitle.textContent = "About this report";
      help.append(helpTitle, p);
      results.append(help);
      const coverage = document.createElement("p");
      coverage.textContent = `${summary.coverage.scanned} of ${summary.coverage.discovered} discovered pages scanned; ${summary.coverage.failed} failed, ${summary.coverage.queued} queued, ${summary.coverage.stale} stale, ${summary.coverage.limited} with limited scope.`;
      results.append(coverage);
      const exportButton = document.createElement("button");
      exportButton.textContent = "Export site report JSON";
      exportButton.onclick = () => {
        const url = URL.createObjectURL(
          new Blob(
            [
              JSON.stringify(
                { sitePath: location.origin, ...summary },
                null,
                2,
              ),
            ],
            { type: "application/json" },
          ),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = `access-lens-site-${sitemapContext.site}.json`;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
      };
      results.append(exportButton);
      for (const rule of summary.rules) {
        const card = document.createElement("section");
        card.className = "rule";
        const h = document.createElement("h3");
        h.textContent = `${rule.id}: ${rule.pages.length} page(s), ${rule.occurrences} occurrence(s)`;
        card.append(h);
        const p = document.createElement("p");
        p.textContent = accessLensWorkflow.guidance(rule.id).fix;
        card.append(p);
        results.append(card);
      }
      const shared = document.createElement("p");
      shared.textContent = `${summary.possibleSharedFixes.length} repeated rule/locator pattern(s) across pages. See the exported report for hashed page references.`;
      results.append(shared);
      if (sitemapError) {
        const error = document.createElement("p");
        error.textContent = sitemapError;
        results.append(error);
      }
      position();
      return;
    }
    if (view === "Sitemap") {
      const coverage = accessLensFeatures.summary(
        sitemapData,
        scanPolicy.staleDays,
      );
      const coverageText = document.createElement("p");
      coverageText.id = "coverageSummary";
      coverageText.textContent = `Coverage: ${coverage.discovered} discovered · ${coverage.scanned} scanned · ${coverage.unscanned} unscanned · ${coverage.failed} failed · ${coverage.interrupted} interrupted · ${coverage.queued} queued · ${coverage.excluded} excluded · ${coverage.stale} stale · ${coverage.limited} limited. Last scan: ${coverage.lastScan ? new Date(coverage.lastScan).toLocaleString() : "none"}.`;
      results.append(coverageText);
      const note = document.createElement("p");
      note.className = "inspection-note";
      note.textContent =
        "Discovered same-site links and scanned pages, not a complete crawl. × Issues found · ✓ No detected issues · ! Needs review · ? Not scanned. Green does not establish accessibility conformance. All scanned states contribute to each page’s status.";
      const privacy = document.createElement("p");
      privacy.className = "inspection-note";
      privacy.textContent =
        "Page paths, hashed relationships, diagnostic counts, and rule/structural fingerprints are stored. Query strings, fragments, page titles, and link text are excluded. Older entries show a hash until rediscovered. Configure query/hash route identity in Settings for application screens.";
      const help = document.createElement("details");
      help.className = "view-help";
      const helpTitle = document.createElement("summary");
      helpTitle.textContent = "Legend and scope";
      help.append(helpTitle, note, privacy);
      results.append(help);
      for (const [title, clear] of [
        ["Refresh sitemap", false],
        ["Clear sitemap", true],
      ]) {
        const button = document.createElement("button");
        button.textContent = title;
        button.onclick = async () => {
          button.disabled = true;
          await refreshSitemap(false, clear);
          if (!disposed) render();
        };
        results.append(button);
      }
      const exportMap = document.createElement("button");
      exportMap.textContent = "Export sitemap JSON";
      exportMap.onclick = async () => {
        exportMap.disabled = true;
        try {
          if (extensionContext) {
            const response = await accessLensFeatures.sendRuntime({
              type: "access-lens-save-sitemap",
              site: sitemapContext.site,
            });
            if (response?.saved) {
              saveStatus.textContent =
                "sitemap.json saved to your selected folder.";
              return;
            }
            if (!response?.download)
              throw new Error(
                response?.error ||
                  "Could not save sitemap.json. Reload the extension and refresh this page.",
              );
          }
          const data = accessLensFeatures.sitemapExport(
            sitemapData,
            scanPolicy.staleDays,
          );
          const url = URL.createObjectURL(
            new Blob([JSON.stringify(data, null, 2)], {
              type: "application/json",
            }),
          );
          const link = document.createElement("a");
          link.href = url;
          link.download = "sitemap.json";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 10000);
          saveStatus.textContent = "sitemap.json download requested.";
        } catch (error) {
          saveStatus.textContent = `Could not save sitemap.json. ${error.message}`;
        } finally {
          exportMap.disabled = false;
        }
      };
      results.append(exportMap);
      if (sitemapError) {
        const error = document.createElement("p");
        error.setAttribute("role", "status");
        error.textContent = sitemapError;
        results.append(error);
      }
      const nodes = Object.values(sitemapData.nodes);
      const tree = document.createElement("ul");
      tree.className = "sitemap";
      tree.setAttribute("aria-label", "Page scan status");
      const visited = new Set();
      function append(parent, list, depth = 0) {
        if (depth > 30) return;
        const children = nodes.filter(
          (node) =>
            node.parent === parent ||
            (parent === null && !sitemapData.nodes[node.parent]),
        );
        children.sort((a, b) =>
          (
            sitemapContext?.labels.get(a.id)?.path ||
            a.path ||
            a.id
          ).localeCompare(
            sitemapContext?.labels.get(b.id)?.path || b.path || b.id,
          ),
        );
        for (const node of children) {
          if (visited.has(node.id)) continue;
          visited.add(node.id);
          const states = Object.values(node.states || {});
          const violations = states.reduce(
            (sum, state) => sum + state.violations + state.manualFailures,
            0,
          );
          const review = states.reduce((sum, state) => sum + state.review, 0);
          const stale = states.some((state) =>
            accessLensFeatures.stale(state.scannedAt, scanPolicy.staleDays),
          );
          const limited = states.some(
            (state) => state.limited || state.limited === undefined,
          );
          const wcagPending = states.some(
            (state) => (state.wcagPending ?? 60) > 0,
          );
          const manualStale = states.some((state) => state.manualStale > 0);
          const attemptGap = Object.values(node.attempts || {}).some(
            (attempt) =>
              ["failed", "interrupted", "queued", "scanning"].includes(
                attempt.status,
              ),
          );
          const status = violations
            ? "issues"
            : !states.length
              ? "unknown"
              : review ||
                  stale ||
                  limited ||
                  attemptGap ||
                  manualStale ||
                  wcagPending
                ? "review"
                : "clean";
          const statuses = {
            issues: ["×", "Issues found"],
            clean: ["✓", "No detected issues"],
            review: ["!", "Needs review"],
            unknown: ["?", "Not scanned"],
          };
          const li = document.createElement("li");
          li.dataset.page = node.id;
          li.dataset.status = status;
          const badge = document.createElement("span");
          badge.className = "sitemap-status " + status;
          badge.textContent = statuses[status][0];
          badge.setAttribute("aria-label", statuses[status][1]);
          li.append(badge, document.createTextNode(" "));
          const known =
            sitemapContext?.labels.get(node.id) ||
            (node.path
              ? { path: node.path, href: location.origin + node.path }
              : null);
          if (known && node.linked) {
            const link = document.createElement("a");
            link.href = known.href;
            link.textContent = known.path;
            li.append(link);
          } else
            li.append(
              document.createTextNode(
                known?.path || `Page ${node.id.slice(0, 12)}…`,
              ),
            );
          if (node.id === sitemapContext?.current)
            li.append(document.createTextNode(" (current)"));
          const detail = document.createElement("small");
          detail.textContent = states.length
            ? ` ${states.length} scanned state(s), ${violations} issue occurrence(s), ${review} needing review`
            : node.linked
              ? " Not scanned"
              : " Path group; not scanned";
          li.append(detail);
          if (stale || limited || attemptGap)
            detail.textContent += `${stale ? " · Stale: revalidate" : ""}${limited ? " · Limited scan scope" : ""}${attemptGap ? " · Scan/save gap: see coverage" : ""}`;
          if (wcagPending) detail.textContent += " · WCAG review incomplete";
          if (manualStale) detail.textContent += " · Revalidate manual checks";
          if (states.length) {
            const details = document.createElement("details"),
              summary = document.createElement("summary");
            summary.textContent = "State scan details";
            details.append(summary);
            for (const [key, state] of Object.entries(node.states)) {
              const p = document.createElement("p");
              p.textContent = `State ${key.slice(0, 8)}: ${state.violations} violations, ${state.manualFailures} manual failures, ${state.review} needing review. Last updated ${new Date(state.scannedAt).toLocaleString()}.`;
              details.append(p);
            }
            li.append(details);
          }
          const nested = document.createElement("ul");
          append(node.id, nested, depth + 1);
          if (nested.children.length) li.append(nested);
          list.append(li);
        }
      }
      append(null, tree);
      results.append(tree);
      if (!nodes.length) {
        const p = document.createElement("p");
        p.textContent =
          "No sitemap entries yet. Scan a page or refresh the sitemap.";
        results.append(p);
      }
      position();
      return;
    }
    if (view === "Changes") {
      const note = document.createElement("p");
      note.className = "inspection-note";
      note.textContent =
        "Comparison uses rule IDs and structural locators within this page state. DOM moves may appear as new and no longer detected. A missing issue is not proof of a fix; verify manually. Only detected violations are compared.";
      results.append(note);
      const recordVerification = async (source, status, button, feedback) => {
        const reviewedReport = exportReport,
          session = activeSession,
          compared = comparison;
        const reviewedAddress = location.href;
        button.disabled = true;
        try {
          if (reviewedAddress !== report.page.url)
            throw new Error("Page changed");
          const attribution = await auditorAttribution();
          const findingId =
            source.findingId ||
            (await accessLensWorkflow.findingId(
              source.sourceScanId,
              source.rule,
              source.target,
            ));
          if (
            disposed ||
            reviewedReport !== exportReport ||
            session !== activeSession ||
            comparison !== compared ||
            $("#scan").disabled
          )
            return;
          if (location.href !== reviewedAddress)
            throw new Error("Page changed");
          const previous = (session.findingVerifications || []).find(
            (item) => item.findingId === findingId,
          );
          const record = accessLensFindingVerifications([
            {
              verificationId: previous?.verificationId || crypto.randomUUID(),
              findingId,
              sourceScanId: source.sourceScanId,
              sourceScannedAt: source.sourceScannedAt,
              verificationScanId: reviewedReport.scanId,
              rule: source.rule,
              target: source.target,
              status,
              checkedAt: new Date().toISOString(),
              attribution,
            },
          ])[0];
          session.findingVerifications = accessLensWorkflow.mergeVerifications(
            session.findingVerifications,
            [record],
          );
          reviewedReport.findingVerifications = session.findingVerifications;
          await remember();
          await refreshSitemap(true);
          await saveReport(true, true);
          if (
            !disposed &&
            reviewedReport === exportReport &&
            view === "Changes"
          ) {
            render();
            root.querySelector("#verificationHeading")?.focus();
          }
        } catch {
          feedback.textContent =
            "Verification could not be saved. Retry or export the current report; no criterion approval was changed.";
        } finally {
          button.disabled = false;
        }
      };
      if (!comparison) {
        const p = document.createElement("p");
        p.textContent = "First scan of this page state. Rescan to compare.";
        results.append(p);
      } else
        for (const [key, label] of [
          ["new", "New"],
          ["remaining", "Still present"],
          ["noLongerDetected", "No longer detected (verify fix)"],
        ]) {
          const section = document.createElement("section");
          section.className = "rule";
          const heading = document.createElement("h3");
          heading.textContent = `${label}: ${comparison[key].length}`;
          section.append(heading);
          for (const issue of comparison[key]) {
            const p = document.createElement("p");
            p.textContent = `${issue.rule}: ${issue.target.join(" → ") || "Locator unavailable"}`;
            section.append(p);
            if (key === "noLongerDetected") {
              const prior = (activeSession.findingVerifications || []).find(
                (record) =>
                  record.sourceScanId === comparison.previousScanId &&
                  record.rule === issue.rule &&
                  JSON.stringify(record.target) ===
                    JSON.stringify(issue.target),
              );
              if (prior?.status === "verified-fixed") {
                const verified = document.createElement("p");
                verified.textContent = `Specific finding confirmed ${prior.checkedAt}; see recorded confirmations below. This does not approve a criterion.`;
                section.append(verified);
              } else if (comparison.previousScanId && issue.target.length) {
                const instruction = document.createElement("p");
                instruction.textContent =
                  "Inspect the intended element/content, relevant states and exceptions. A moved or missing locator alone is insufficient. Confirm only this historical finding after checking the current scan; criterion approval remains separate.";
                section.append(instruction);
                const confirm = document.createElement("button");
                confirm.type = "button";
                confirm.dataset.verifyFinding = issue.rule;
                confirm.textContent = `I verified this specific ${issue.rule} finding is fixed`;
                const feedback = document.createElement("p");
                feedback.setAttribute("role", "status");
                confirm.onclick = () =>
                  recordVerification(
                    {
                      sourceScanId: comparison.previousScanId,
                      sourceScannedAt: comparison.previousScan,
                      rule: issue.rule,
                      target: issue.target,
                    },
                    "verified-fixed",
                    confirm,
                    feedback,
                  );
                section.append(confirm, feedback);
              } else {
                const unavailable = document.createElement("p");
                unavailable.textContent =
                  "Specific verification is unavailable: the earlier scan lacks a stable scan ID or usable locator. Preserve this legacy evidence and establish a new baseline.";
                section.append(unavailable);
              }
            }
          }
          results.append(section);
        }
      if (activeSession.findingVerifications?.length) {
        const heading = document.createElement("h3");
        heading.id = "verificationHeading";
        heading.tabIndex = -1;
        heading.textContent = "Recorded finding confirmations";
        results.append(heading);
        for (const record of activeSession.findingVerifications) {
          const row = document.createElement("section");
          row.className = "rule";
          row.dataset.findingVerification = record.findingId;
          const recurred = currentBaseline.issues.some(
            (issue) =>
              issue.rule === record.rule &&
              JSON.stringify(issue.target) === JSON.stringify(record.target),
          );
          const p = document.createElement("p");
          p.textContent = `${record.rule}: ${record.target.join(" → ")} · ${record.status === "verified-fixed" ? "Verified fixed — specific auditor confirmation" : "Confirmation withdrawn"} · ${record.checkedAt}. ${record.attribution ? record.attribution.firstName + " " + record.attribution.lastName : "Unknown auditor"}. ${recurred ? "A matching failure is detected now; the historical confirmation does not clear it." : "Historical confirmation only; later scans are not automatically verified."}`;
          row.append(p);
          if (record.status === "verified-fixed") {
            const withdraw = document.createElement("button");
            withdraw.type = "button";
            withdraw.textContent = "Withdraw this confirmation";
            withdraw.dataset.withdrawVerification = record.findingId;
            const feedback = document.createElement("p");
            feedback.setAttribute("role", "status");
            withdraw.onclick = () =>
              recordVerification(record, "withdrawn", withdraw, feedback);
            row.append(withdraw, feedback);
          }
          results.append(row);
        }
      }
      const loadHistory = document.createElement("button");
      loadHistory.type = "button";
      loadHistory.id = "loadHistoricalFindings";
      loadHistory.textContent = "Load preserved finding history";
      const historyFeedback = document.createElement("p");
      historyFeedback.setAttribute("role", "status");
      loadHistory.onclick = async () => {
        const session = activeSession,
          filename = exportFilename;
        loadHistory.disabled = true;
        try {
          const response = await accessLensFeatures.sendRuntime({
            type: "access-lens-history",
            filename,
            includeArchive: true,
          });
          if (!response || response.error) throw new Error();
          if (
            disposed ||
            session !== activeSession ||
            filename !== exportFilename ||
            $("#scan").disabled
          )
            return;
          session.historicalFindings = response.historicalFindings || {
            findings: [],
            limited: false,
            unsupportedSources: false,
            scope: "local-preserved-snapshots",
          };
          if (response.findingVerifications) {
            session.findingVerifications =
              accessLensWorkflow.mergeVerifications(
                session.findingVerifications,
                response.findingVerifications,
              );
            exportReport.findingVerifications = session.findingVerifications;
          }
          if (view === "Changes") {
            render();
            root.querySelector("#historicalFindingsHeading")?.focus();
          }
        } catch {
          historyFeedback.textContent =
            "Preserved findings could not be loaded. Restore storage/folder access and retry.";
        } finally {
          loadHistory.disabled = false;
        }
      };
      results.append(loadHistory, historyFeedback);
      const history = activeSession.historicalFindings;
      if (history) {
        const heading = document.createElement("h3");
        heading.id = "historicalFindingsHeading";
        heading.tabIndex = -1;
        heading.textContent = "Locally preserved historical findings";
        results.append(heading);
        const scope = document.createElement("p");
        scope.textContent = `Local preserved snapshots for this page/state only. Archived folders and other computers are not searched. ${history.limited ? "The 100-finding limit was reached; older findings may be omitted. " : ""}${history.unsupportedSources ? "Some sources lack stable scan IDs or supported locators and cannot be confirmed here. " : ""}Disappearance or changed locators do not prove a fix; inspect the intended content, states and exceptions before confirming.`;
        results.append(scope);
        if (history.archiveSources) {
          const archive = history.archiveSources;
          scope.textContent = scope.textContent.replace(
            "Archived folders and other computers are not searched.",
            archive.folderSelected
              ? "The selected folder archive was searched on demand; other folders/computers are not searched."
              : "No scan folder is selected; only local snapshots were searched.",
          );
          const coverage = document.createElement("p");
          coverage.textContent = `Archive: ${archive.scannedFiles} file(s) read; ${archive.matchingSnapshots} matching verified snapshot(s); ${archive.invalid} invalid and ${archive.unreadable} unreadable. ${archive.limited ? "Archive scan limit reached; results are partial." : ""}`;
          results.append(coverage);
        }
        let shown = 0;
        for (const source of history.findings) {
          if (source.sourceScanId === exportReport.scanId) continue;
          shown++;
          const row = document.createElement("section");
          row.className = "rule";
          row.dataset.historicalFinding = source.findingId;
          const p = document.createElement("p");
          p.textContent = `${source.rule}: ${source.target.join(" → ")} · original scan ${source.sourceScannedAt}`;
          row.append(p);
          const detected = currentBaseline.issues.some(
            (issue) =>
              issue.rule === source.rule &&
              JSON.stringify(issue.target) === JSON.stringify(source.target),
          );
          const prior = (activeSession.findingVerifications || []).find(
            (record) => record.findingId === source.findingId,
          );
          if (
            detected ||
            Date.parse(source.sourceScannedAt) >
              Date.parse(exportReport.scannedAt)
          ) {
            const blocked = document.createElement("p");
            blocked.textContent = detected
              ? "A matching violation is detected now. Rescan after fixing it before confirming."
              : "This source is newer than the current scan. Run Scan page before confirming.";
            row.append(blocked);
          } else if (prior?.status === "verified-fixed") {
            const confirmed = document.createElement("p");
            confirmed.textContent = `Specific finding confirmed ${prior.checkedAt}. See recorded confirmations; later scans are not automatically verified.`;
            row.append(confirmed);
          } else {
            const confirm = document.createElement("button");
            confirm.type = "button";
            confirm.dataset.verifyHistoricalFinding = source.findingId;
            confirm.textContent = `I verified this specific historical ${source.rule} finding is fixed`;
            const feedback = document.createElement("p");
            feedback.setAttribute("role", "status");
            confirm.onclick = () =>
              recordVerification(source, "verified-fixed", confirm, feedback);
            row.append(confirm, feedback);
          }
          results.append(row);
        }
        if (!shown) {
          const empty = document.createElement("p");
          empty.textContent =
            "No eligible earlier findings in the loaded local snapshots. Archived or unsupported legacy evidence may still contain findings.";
          results.append(empty);
        }
      }
      position();
      return;
    }
    if (view === "Manual" || (view === "Wizard" && wizardStep === 2)) {
      if (guidedCriterion) {
        const all = document.createElement("button");
        all.textContent = "Open full checklist and scope";
        all.onclick = () => openReviewTool("Manual");
        results.append(all);
      }
      const p = document.createElement("p");
      p.className = "inspection-note";
      p.textContent =
        "Record human testing for this page state. Results are self-reported and do not establish WCAG conformance. Recheck after changes; prior results may be stale.";
      results.append(p);
      const coverage = accessLensWorkflow.coverage(
        exportReport,
        scanPolicy.staleDays,
      );
      const summary = document.createElement("p");
      summary.id = "wcagCoverageSummary";
      const updateSummary = () => {
        const latest = accessLensWorkflow.coverage(
          exportReport,
          scanPolicy.staleDays,
        );
        summary.textContent = `WCAG 2.2 AA: ${latest.total} criteria. ${Object.entries(
          latest.counts,
        )
          .map(([status, count]) => `${count} ${status}`)
          .join(
            " · ",
          )}. ${latest.reviewComplete ? "Recorded review complete" : "Review incomplete"}. Full-page, page-set, and complete-process review required; this is not a conformance certification.`;
      };
      updateSummary();
      if (!guidedCriterion) results.append(summary);
      const scopeNote = document.createElement("p");
      scopeNote.textContent =
        coverage.scope +
        " Every criterion requires human review. Automated passes cover individual rules only. Mark Not applicable only after checking the criterion and its exceptions. The six general checks supplement the criterion checklist.";
      if (!guidedCriterion) results.append(scopeNote);
      const hiddenNotApplicable = coverage.criteria.filter(
        (criterion) => criterion.status === "not-applicable",
      ).length;
      const evidenceUpdates = [];
      if (attentionOnly && hiddenNotApplicable && !guidedCriterion) {
        const note = document.createElement("p");
        note.id = "manualFilterNote";
        note.className = "inspection-note";
        note.textContent = `${hiddenNotApplicable} confirmed Not Applicable criterion/criteria hidden. Choose Show All to inspect them. Stale, failed and scope-limited decisions remain visible; exports retain every criterion.`;
        results.append(note);
      }
      for (const [id, title, instruction] of accessLensWorkflow.checklist) {
        if (guidedCriterion && guidedCriterion !== id) continue;
        const criterion = coverage.criteria.find((c) => c.id === id);
        if (
          attentionOnly &&
          criterion?.status === "not-applicable" &&
          !guidedCriterion
        )
          continue;
        const label = document.createElement("label");
        label.className = "manual-item";
        label.append(document.createTextNode(title));
        appendCriterionTools(label, id);
        const select = document.createElement("select");
        select.dataset.check = id;
        for (const [value, text] of [
          ["not-tested", "Not tested"],
          ["pass", "Pass"],
          ["fail", "Fail"],
          ["not-applicable", "Not applicable"],
        ]) {
          const option = document.createElement("option");
          option.value = value;
          option.textContent = text;
          select.append(option);
        }
        select.value = activeSession.checklist[id]?.status || "not-tested";
        if (id.startsWith("scope-"))
          select.querySelector('[value="not-applicable"]').remove();
        let evidence;
        if (criterion) {
          const reference = document.createElement("a");
          reference.href = criterion.reference;
          reference.target = "_blank";
          reference.rel = "noopener noreferrer";
          reference.textContent = "WCAG requirement and exceptions";
          label.append(document.createTextNode(" "), reference);
          evidence = document.createElement("p");
          evidence.className = "criterion-evidence";
          evidence.dataset.criterion = id;
          if (guidedCriterion) {
            const evidenceDetails = document.createElement("details");
            const evidenceTitle = document.createElement("summary");
            evidenceTitle.textContent = "Evidence and scope details";
            evidenceDetails.append(evidenceTitle, evidence);
            label.append(evidenceDetails);
          } else label.append(evidence);
        }
        const updateEvidence = () => {
          if (!evidence) return;
          const current = accessLensWorkflow
            .coverage(exportReport, scanPolicy.staleDays)
            .criteria.find((c) => c.id === id);
          evidence.textContent = `${current.status} · ${current.method === "automated" ? "Automatic N/A for the scanned DOM state" : current.method === "automated-and-manual" ? "Automated evidence + human review required" : "Human review required; no mapped automated result"}. ${Object.entries(
            current.rules,
          )
            .map(([bucket, ids]) => `${bucket}: ${ids.join(", ") || "none"}`)
            .join(
              " · ",
            )}${current.supplemental.length ? ". Additional evidence: " + current.supplemental.map((check) => `${check.check}: ${check.candidates} candidate(s)`).join(", ") : ""}`;
          const elements = current.elementCoverage;
          evidence.textContent += ` Element checks: ${elements.ruleElementChecks.violations} failing, ${elements.ruleElementChecks.incomplete} incomplete, ${elements.ruleElementChecks.passes} passing; ${elements.uniqueLocatedTargets} distinct rule target(s), ${elements.uniqueCandidateTargets} distinct review-candidate target(s), ${elements.uniqueObservedTargets} observed target(s) total. Complete relevant-element enumeration is not established.${elements.unlocatedRuleElementChecks || elements.unlocatedCandidateChecks || elements.unavailableNodeLists ? " Some checks lack locators or node lists." : ""}${elements.candidateEnumerationLimited ? " Candidate enumeration or evaluation was limited; some elements may remain untested." : ""}`;
          if (current.status === "scope-limited")
            evidence.textContent +=
              " Review Full pages and states after the latest evidence before this criterion can be complete.";
          const elementDecisions = current.manual.elementReviews || [];
          if (elementDecisions.length) {
            const currentDecisions = elementDecisions.filter(
              (review) => review.scanId === exportReport.scanId,
            );
            const statuses = currentDecisions.map((review) =>
              accessLensWorkflow.elementReviewStatus(
                review,
                exportReport,
                id,
                scanPolicy.staleDays,
              ),
            );
            evidence.textContent += ` Optional element reviews for this scan: ${statuses.filter((status) => status === "pass").length} fresh pass, ${statuses.filter((status) => status === "fail").length} fail, ${statuses.filter((status) => status === "not-tested").length} not tested, ${statuses.filter((status) => status === "not-applicable").length} fresh not applicable, ${statuses.filter((status) => status === "needs-revalidation").length} need revalidation. ${elementDecisions.length - currentDecisions.length} earlier-scan decision(s) retained as history.`;
          }
        };
        updateEvidence();
        evidenceUpdates.push(updateEvidence);
        const prior = activeSession.checklist[id];
        const revalidate =
          prior &&
          (criterion?.status === "needs-revalidation" ||
            (id === "scope-pages" &&
              coverage.criteria.some(
                (item) =>
                  item.status === "scope-limited" ||
                  item.elementCoverage.candidateEnumerationLimited,
              )) ||
            accessLensFeatures.stale(prior.checkedAt, scanPolicy.staleDays) ||
            Date.parse(prior.checkedAt) < Date.parse(exportReport.scannedAt));
        if (revalidate)
          label.append(
            document.createTextNode(
              " — Revalidate: this result is old or predates the latest scan.",
            ),
          );
        const recordCheck = async (applicabilityDecision) => {
          const reviewedReport = exportReport,
            reviewedSession = activeSession,
            status = select.value;
          let attribution;
          try {
            attribution = await auditorAttribution();
          } catch {
            select.value = activeSession.checklist[id]?.status || "not-tested";
            saveStatus.textContent =
              "Auditor settings could not be read. The review was not recorded; open Settings and retry.";
            return;
          }
          if (
            exportReport !== reviewedReport ||
            activeSession !== reviewedSession ||
            $("#scan").disabled
          )
            return;
          activeSession.checklist[id] = {
            status,
            checkedAt: new Date().toISOString(),
            attribution,
            ...(activeSession.checklist[id]?.elementReviews
              ? { elementReviews: activeSession.checklist[id].elementReviews }
              : {}),
            ...(applicabilityDecision
              ? {
                  applicabilityDecision: accessLensApplicabilityDecision(
                    applicabilityDecision,
                  ),
                }
              : {}),
          };
          exportReport.manualChecks = activeSession.checklist;
          exportReport.wcagCoverage = accessLensWorkflow.coverage(
            exportReport,
            scanPolicy.staleDays,
          );
          renderReviewNavigation();
          updateSummary();
          evidenceUpdates.forEach((update) => update());
          if (view === "Wizard") {
            const progress = accessLensWorkflow.auditProgress(
              exportReport,
              { changed: freshnessChanged, reopened: [...wizardReopened] },
              scanPolicy.staleDays,
            );
            const node = root.getElementById("auditProgress");
            if (node)
              node.textContent =
                progress.recorded +
                " recorded decisions · " +
                progress.automaticSkips +
                " automatic page-state skips · " +
                progress.pending +
                " unresolved checks · " +
                progress.issues +
                " detected issue elements.";
          }
          saveStatus.textContent =
            "Checklist changed; export to update your saved JSON.";
          try {
            await remember();
            await refreshSitemap(true);
            await saveReport(true, true);
          } catch {
            workflowStatus.textContent =
              "Checklist is available in this inspector, but could not be remembered across sessions.";
          }
        };
        select.onchange = () => recordCheck();
        label.append(select, document.createTextNode(instruction));
        results.append(label);
        if (criterion) {
          const scopeAction = document.createElement("button");
          scopeAction.type = "button";
          scopeAction.dataset.reviewScopeFor = id;
          scopeAction.textContent = "Review Full pages and states";
          const updateScopeAction = () => {
            const current = accessLensWorkflow
              .coverage(exportReport, scanPolicy.staleDays)
              .criteria.find((item) => item.id === id);
            scopeAction.hidden = current.status !== "scope-limited";
          };
          scopeAction.onclick = () => {
            if (guidedCriterion) {
              openReviewTool("Manual", "scope-pages");
              return;
            }
            const control =
              root.querySelector('[data-revalidate-check="scope-pages"]') ||
              root.querySelector('[data-check="scope-pages"]');
            control?.scrollIntoView({ block: "nearest" });
            control?.focus();
          };
          updateScopeAction();
          evidenceUpdates.push(updateScopeAction);
          results.append(scopeAction);
        }
        if (criterion) {
          const details = document.createElement("details");
          details.className = "criterion-elements";
          details.dataset.elementCriterion = id;
          const heading = document.createElement("summary");
          heading.textContent = "Recorded element checks and review candidates";
          details.append(heading);
          // Populate on demand: large reports must not duplicate every node across 55 cards at render time.
          details.addEventListener("toggle", () => {
            if (!details.open || details.dataset.loaded) return;
            details.dataset.loaded = "true";
            const note = document.createElement("p");
            note.textContent =
              "Recorded checks only; this is not a complete inventory of relevant elements. Passing element checks do not establish a criterion pass. Locators refer to the scanned page state.";
            details.append(note);
            let count = 0;
            const reviewTargets = new Set();
            const elementRows = [];
            const filterNote = document.createElement("p");
            filterNote.className = "element-filter-note";
            filterNote.hidden = true;
            details.append(filterNote);
            const failingTargets = new Set(
              (exportReport.results?.violations || [])
                .filter((rule) => criterion.rules.violations.includes(rule.id))
                .flatMap((rule) =>
                  (rule.nodes || []).map((node) => JSON.stringify(node.target)),
                ),
            );
            const updateElementFilter = () => {
              const hiddenTargets = new Set(
                attentionOnly
                  ? (activeSession.checklist[id]?.elementReviews || [])
                      .filter(
                        (review) =>
                          !failingTargets.has(JSON.stringify(review.target)) &&
                          accessLensWorkflow.elementReviewStatus(
                            review,
                            exportReport,
                            id,
                            scanPolicy.staleDays,
                          ) === "not-applicable",
                      )
                      .map((review) => JSON.stringify(review.target))
                  : [],
              );
              for (const item of elementRows) {
                item.row.hidden = hiddenTargets.has(item.targetKey);
              }
              const hidden = elementRows.filter(
                (item) => item.row.hidden,
              ).length;
              filterNote.hidden = !hidden;
              filterNote.textContent = hidden
                ? `${hidden} fresh confirmed Not Applicable element row(s) hidden. Choose Show All to inspect them; exports retain their evidence.`
                : "";
            };
            evidenceUpdates.push(updateElementFilter);
            const add = (description, node) => {
              count++;
              const row = document.createElement("p");
              row.append(document.createTextNode(description + " "));
              if (
                node?.locatorAvailable !== false &&
                Array.isArray(node?.target) &&
                node.target.length
              ) {
                const button = document.createElement("button");
                button.type = "button";
                button.className = "node";
                button.textContent = structuralLabel(node.target);
                button.onclick = () => inspect(node);
                row.append(button);
                const targetKey = JSON.stringify(node.target);
                elementRows.push({ row, targetKey });
                if (!reviewTargets.has(targetKey)) {
                  reviewTargets.add(targetKey);
                  const reviews =
                    activeSession.checklist[id]?.elementReviews || [];
                  const current = reviews.find(
                    (item) =>
                      item.scanId === exportReport.scanId &&
                      JSON.stringify(item.target) === targetKey,
                  );
                  const controlLabel = document.createElement("label");
                  controlLabel.textContent = " Optional element review ";
                  const decision = document.createElement("select");
                  decision.dataset.elementReview = id;
                  decision.setAttribute(
                    "aria-label",
                    `Optional element review for ${id}: ${node.target.join(" -> ")}`,
                  );
                  for (const [value, text] of [
                    ["not-tested", "Not tested"],
                    ["pass", "Pass"],
                    ["fail", "Fail"],
                    ["not-applicable", "Not applicable — confirm below"],
                  ]) {
                    const option = document.createElement("option");
                    option.value = value;
                    option.textContent = text;
                    decision.append(option);
                  }
                  decision.value = current?.status || "not-tested";
                  controlLabel.append(decision);
                  row.append(controlLabel);
                  const reviewStatus = document.createElement("span");
                  reviewStatus.setAttribute("role", "status");
                  row.append(reviewStatus);
                  reviewStatus.textContent = current
                    ? ` Reviewed ${current.checkedAt}.`
                    : reviews.some(
                          (item) => JSON.stringify(item.target) === targetKey,
                        )
                      ? " Earlier scan review retained; not verified for this scan."
                      : " Criterion approval is still required.";
                  const confirmElement = document.createElement("button");
                  confirmElement.type = "button";
                  confirmElement.hidden = true;
                  confirmElement.dataset.confirmElementApplicability = id;
                  confirmElement.textContent = `I reviewed this element and confirm ${id} does not apply to it`;
                  row.append(confirmElement);
                  const retryElement = document.createElement("button");
                  retryElement.type = "button";
                  retryElement.textContent = "Retry saving this review";
                  retryElement.hidden = true;
                  retryElement.onclick = async () => {
                    retryElement.disabled = true;
                    const response = await saveReport(true, true);
                    reviewStatus.textContent = response?.queued
                      ? "Review queued locally. Restore folder access to finish saving."
                      : response && !response.error
                        ? "Review save completed."
                        : "Review is still in this inspector. Restore folder access in Settings and retry, or export JSON.";
                    retryElement.hidden = Boolean(
                      response && !response.error && !response.queued,
                    );
                    retryElement.disabled = false;
                  };
                  row.append(retryElement);
                  const revalidateElement = document.createElement("button");
                  revalidateElement.type = "button";
                  revalidateElement.hidden = true;
                  revalidateElement.dataset.revalidateElement = id;
                  revalidateElement.textContent =
                    "Revalidate this element review";
                  row.append(revalidateElement);
                  const updateReviewStatus = () => {
                    const recorded = activeSession.checklist[
                      id
                    ]?.elementReviews?.find(
                      (item) =>
                        item.scanId === exportReport.scanId &&
                        JSON.stringify(item.target) === targetKey,
                    );
                    if (
                      decision.value === "not-applicable" &&
                      !confirmElement.hidden &&
                      recorded?.status !== "not-applicable"
                    )
                      return;
                    if (recorded) {
                      const status = accessLensWorkflow.elementReviewStatus(
                        recorded,
                        exportReport,
                        id,
                        scanPolicy.staleDays,
                      );
                      reviewStatus.textContent = ` ${status === "needs-revalidation" ? "Needs revalidation" : "Recorded " + recorded.status}; reviewed ${recorded.checkedAt}. Criterion approval is still required.`;
                      revalidateElement.hidden =
                        status !== "needs-revalidation" ||
                        recorded.status !== "pass";
                      if (
                        status === "needs-revalidation" &&
                        recorded.status === "not-applicable" &&
                        decision.value === "not-applicable"
                      )
                        confirmElement.hidden = false;
                    }
                  };
                  updateReviewStatus();
                  evidenceUpdates.push(updateReviewStatus);
                  const saveDecision = async () => {
                    const reviewedReport = exportReport,
                      session = activeSession,
                      scanId = exportReport.scanId,
                      status = decision.value;
                    decision.disabled = true;
                    try {
                      const attribution = await auditorAttribution();
                      if (
                        disposed ||
                        reviewedReport !== exportReport ||
                        session !== activeSession ||
                        $("#scan").disabled
                      )
                        return;
                      const prior = session.checklist[id] || {
                        status: "not-tested",
                        checkedAt: reviewedReport.scannedAt,
                        attribution: null,
                      };
                      const previous = (prior.elementReviews || []).find(
                        (item) =>
                          item.scanId === scanId &&
                          JSON.stringify(item.target) === targetKey,
                      );
                      const review = {
                        reviewId: previous?.reviewId || crypto.randomUUID(),
                        scanId,
                        target: node.target,
                        status,
                        checkedAt: new Date().toISOString(),
                        attribution,
                        ...(status === "not-applicable"
                          ? {
                              notApplicableReason:
                                "auditor-confirmed-element-not-applicable",
                            }
                          : {}),
                      };
                      const elementReviews = accessLensElementReviews([
                        ...(prior.elementReviews || []).filter(
                          (item) => item !== previous,
                        ),
                        review,
                      ]);
                      session.checklist[id] = { ...prior, elementReviews };
                      reviewedReport.manualChecks = session.checklist;
                      reviewedReport.wcagCoverage = accessLensWorkflow.coverage(
                        reviewedReport,
                        scanPolicy.staleDays,
                      );
                      updateSummary();
                      evidenceUpdates.forEach((update) => update());
                      updateReviewStatus();
                      saveStatus.textContent =
                        "Element review changed; export to update your saved JSON.";
                      await remember();
                      await refreshSitemap(true);
                      const response = await saveReport(true, true);
                      if (!response || response.error || response.queued) {
                        retryElement.hidden = false;
                        reviewStatus.textContent = response?.queued
                          ? "Review recorded and queued locally. Restore folder access, then retry saving."
                          : "Review is in this inspector, but saving needs attention. Retry saving or export JSON.";
                      }
                    } catch (error) {
                      reviewStatus.textContent =
                        " Element review could not be saved. Retry or export the current report.";
                      decision.value =
                        session.checklist[id]?.elementReviews?.find(
                          (item) =>
                            item.scanId === scanId &&
                            JSON.stringify(item.target) === targetKey,
                        )?.status || "not-tested";
                    } finally {
                      decision.disabled = false;
                    }
                  };
                  decision.onchange = () => {
                    revalidateElement.hidden = true;
                    confirmElement.hidden = decision.value !== "not-applicable";
                    if (decision.value === "not-applicable")
                      reviewStatus.textContent =
                        " Not recorded yet. Confirm after reviewing this element against the criterion; the whole criterion remains unchanged.";
                    else saveDecision();
                  };
                  revalidateElement.onclick = async () => {
                    if (decision.value !== "pass") return;
                    revalidateElement.disabled = true;
                    try {
                      await saveDecision();
                      if (decision.isConnected) decision.focus();
                    } finally {
                      revalidateElement.disabled = false;
                    }
                  };
                  confirmElement.onclick = async () => {
                    if (decision.value !== "not-applicable") return;
                    confirmElement.disabled = true;
                    await saveDecision();
                    confirmElement.disabled = false;
                    const recorded = activeSession.checklist[
                      id
                    ]?.elementReviews?.find(
                      (item) =>
                        item.scanId === exportReport.scanId &&
                        JSON.stringify(item.target) === targetKey,
                    );
                    if (recorded?.status === "not-applicable") {
                      confirmElement.hidden = true;
                      if (row.hidden) findingFilter.focus();
                      else if (decision.isConnected) decision.focus();
                    }
                  };
                }
              } else
                row.append(
                  document.createTextNode(
                    "Locator unavailable; inspect the page manually.",
                  ),
                );
              details.append(row);
            };
            for (const bucket of [
              "violations",
              "incomplete",
              "passes",
              "inapplicable",
            ]) {
              for (const rule of exportReport.results?.[bucket] || []) {
                if (!criterion.rules[bucket].includes(rule.id)) continue;
                const outcome = {
                  violations: "Failing check",
                  incomplete:
                    "Manual review required; automatic evaluation unresolved",
                  passes: "Passing check",
                  inapplicable: "Rule reported inapplicable",
                }[bucket];
                if (!Array.isArray(rule.nodes))
                  add(
                    `${rule.id}: ${outcome}. Element list unavailable.`,
                    null,
                  );
                for (const node of rule.nodes || []) {
                  const secondPass = node.secondPass;
                  const explanation =
                    secondPass &&
                    accessLensFeatures.secondPassReasons[secondPass.reason];
                  const reason =
                    bucket === "incomplete"
                      ? explanation
                        ? ` Reason (${secondPass.reason}): ${explanation} Additional automatic measurement ${secondPass.attempted ? "was attempted" : "was not attempted"}.`
                        : " Evaluation reason was not recorded. Human evaluation is required; no unsupported-case diagnosis was inferred."
                      : explanation
                        ? " " + explanation
                        : "";
                  add(`${rule.id}: ${outcome}.${reason}`, node);
                }
              }
            }
            for (const check of [
              ...(exportReport.supplementalChecks?.checks || []),
              ...(exportReport.textSpacingTest
                ? [exportReport.textSpacingTest]
                : []),
            ]) {
              if (!check.criteria.includes(id)) continue;
              if (
                check.id === "text-spacing" &&
                ["limited", "interrupted"].includes(check.status)
              )
                add(
                  `${check.id}: ${check.status === "interrupted" ? "Test interrupted" : "Evaluation limited"}; complete element evaluation was not established.`,
                  null,
                );
              for (const node of check.observations || [])
                add(
                  `${check.id}: Candidate requiring human evaluation; not a confirmed failure.`,
                  node,
                );
              for (const node of check.overrideProblems || [])
                add(
                  `${check.id}: Requested spacing could not be fully applied; manual evaluation required.`,
                  node,
                );
              if (check.truncated)
                add(
                  `${check.id}: Candidate limit reached; additional elements may be untested.`,
                  null,
                );
            }
            updateElementFilter();
            if (!count) {
              const empty = document.createElement("p");
              empty.textContent =
                "No element records mapped to this criterion. Human evaluation is still required.";
              details.append(empty);
            }
          });
          results.append(details);
        }
        if (
          criterion?.applicabilitySuggestion &&
          !["pass", "not-applicable"].includes(criterion.status)
        ) {
          const hint = document.createElement("p");
          hint.textContent =
            accessLensWorkflow.applicabilitySources[
              criterion.applicabilitySuggestion.id
            ].instruction;
          const confirm = document.createElement("button");
          confirm.type = "button";
          confirm.dataset.confirmApplicability = id;
          confirm.style.cssText =
            "display:block;max-width:100%;white-space:normal;padding:6px 8px;margin-bottom:12px";
          confirm.textContent =
            "I reviewed this criterion and confirm Not Applicable";
          confirm.onclick = async () => {
            const current = accessLensWorkflow
              .coverage(exportReport, scanPolicy.staleDays)
              .criteria.find((item) => item.id === id);
            if (!current?.applicabilitySuggestion) return;
            confirm.disabled = true;
            select.value = "not-applicable";
            await recordCheck({
              suggestionId: current.applicabilitySuggestion.id,
              reasonCode: "auditor-confirmed-not-applicable",
              scanId: exportReport.scanId,
            });
            if (!disposed && !scanController) {
              render();
              (
                root.querySelector(`[data-check="${id}"]`) || findingFilter
              ).focus();
            }
          };
          label.append(hint);
          results.append(confirm);
        }
        if (revalidate) {
          const confirm = document.createElement("button");
          confirm.dataset.revalidateCheck = id;
          confirm.textContent = `Revalidate ${title}`;
          confirm.onclick = async () => {
            confirm.disabled = true;
            await recordCheck();
            if (!disposed) render();
          };
          results.append(confirm);
        }
      }
      position();
      return;
    }
    if (
      ["features", "structure", "aria"].includes(category) ||
      ["Order", "Structure"].includes(view)
    ) {
      const note = document.createElement("p");
      note.className = "inspection-note";
      note.textContent =
        view === "Order"
          ? "Estimated sequential keyboard order (positive tabindex first, then document order). Shadow DOM, browser behavior, and custom widgets require manual verification."
          : "Informational element inventory. Counts describe page elements, not passed accessibility checks.";
      results.append(note);
    }
    if (view === "Contrast") {
      appendToolReviewCards(
        results,
        ["1.4.3", "1.4.11"],
        "Recorded contrast evidence",
      );
      const count = (bucket) =>
        report.results[bucket]
          .filter((rule) => rule.id === "color-contrast")
          .reduce((sum, rule) => sum + rule.nodes.length, 0);
      const summary = document.createElement("p");
      summary.id = "contrastSummary";
      summary.textContent =
        count("violations") +
        " text contrast failure(s); " +
        count("incomplete") +
        " need manual review; " +
        count("passes") +
        " passed text check(s). These are element checks, not complete contrast coverage. Normal text requires 4.5:1; qualifying large text requires 3:1. Review gradients/images, placeholders, hover/focus states, and non-text contrast (1.4.11) separately. No detected failures does not mean all contrast passes.";
      const automatic = report.results.accessLensContrastAnalysis;
      if (automatic)
        summary.textContent +=
          " Automatic background analysis: " +
          automatic.status +
          "; " +
          automatic.resolved +
          " resolved from " +
          automatic.candidates +
          " supported candidate(s). Page traversal: " +
          (automatic.pageSweep || "not recorded") +
          "; " +
          (automatic.viewports || 0) +
          " viewport(s). Keep this tab active and invoke the extension toolbar button if capture is unavailable.";
      results.append(summary);
    }
    const numbers = new Map(
      numberedItems().map(({ n, number }) => [n, number]),
    );
    for (const rule of currentRules()) {
      if (rule.icon && view !== "Reference") {
        const card = document.createElement("section");
        card.className = "rule " + category;
        const label = document.createElement("label");
        label.className = "group-toggle";
        const toggle = document.createElement("input");
        toggle.type = "checkbox";
        toggle.checked = !hiddenGroups.has(rule.id);
        toggle.onchange = () => {
          toggle.checked
            ? hiddenGroups.delete(rule.id)
            : hiddenGroups.add(rule.id);
          position();
        };
        label.append(
          toggle,
          document.createTextNode(`${rule.nodes.length} ${rule.help}`),
        );
        card.append(label);
        const icons = document.createElement("div");
        icons.className = "icons";
        rule.nodes.forEach((node, i) => {
          const b = document.createElement("button");
          b.className = "icon";
          b._node = node;
          b.textContent = view === "Order" ? numbers.get(node) : rule.icon;
          b.title = `${rule.help}: ${structuralLabel(node.target)}`;
          b.setAttribute(
            "aria-label",
            `${rule.help}, element ${view === "Order" ? numbers.get(node) : i + 1}: ${structuralLabel(node.target)}`,
          );
          b.onclick = () => inspect(node);
          icons.append(b);
        });
        card.append(icons);
        results.append(card);
        continue;
      }
      const needsReview = report.results.incomplete.includes(rule);
      const reviewContrast = needsReview && rule.id === "color-contrast";
      const reviewTitle = reviewContrast
        ? "Contrast measurement gaps — no failure confirmed"
        : needsReview && rule.id === "link-in-text-block"
          ? "Link identification review — no failure confirmed"
          : rule.help;
      const card = document.createElement("details");
      card.className = "rule";
      card.innerHTML = `<summary>${escape(reviewTitle)} <span>(${rule.nodes.length})</span></summary><span class="tag">${escape(rule.impact || "info")}</span>${rule.tags
        .filter((t) => t.startsWith("wcag"))
        .map((t) => `<span class="tag">${escape(t)}</span>`)
        .join(
          "",
        )}<p>${escape(rule.description)}</p>${rule.helpUrl ? `<a href="${escape(rule.helpUrl)}" target="_blank" rel="noopener noreferrer">Rule reference ↗</a>` : ""}`;
      if (view === "Contrast" || needsReview) {
        const status = document.createElement("strong");
        status.className = "contrast-status";
        status.textContent = needsReview
          ? "Measurement incomplete — no failure confirmed"
          : "Detected failure";
        card.prepend(status);
        if (view === "Contrast") card.open = true;
      }
      if (!rule.icon) {
        const guidance = accessLensWorkflow.guidance(rule.id);
        const help = document.createElement("section");
        help.className = "fix-guidance";
        const title = document.createElement("strong");
        title.textContent = needsReview
          ? "Review guidance and verification"
          : "Suggested fix and verification";
        help.append(title);
        const fix = document.createElement("p");
        fix.textContent = reviewContrast
          ? "This entry is a measurement gap, not a detected contrast failure. Continue unfinished measurements or inspect the specific second-pass reason below."
          : guidance.fix;
        help.append(fix);
        if (guidance.example && !reviewContrast) {
          const code = document.createElement("code");
          code.textContent = guidance.example;
          help.append(code);
        }
        const verify = document.createElement("p");
        verify.textContent = reviewContrast
          ? "Unsupported effects or text regions remain unresolved; they are not automatically failed or passed."
          : guidance.verify;
        help.append(verify);
        card.append(help);
      }
      for (const node of rule.nodes) {
        const nodeChecks = [
          ...(node.any || []),
          ...(node.all || []),
          ...(node.none || []),
        ];
        const explanation = needsReview
          ? nodeChecks
              .map(
                (check) =>
                  accessLensFeatures.contrastEvidence(check).reason ||
                  check.message,
              )
              .filter(Boolean)
              .join(" ")
          : node.failureSummary;
        const button = document.createElement("button");
        button.className = "node";
        button._node = node;
        button.innerHTML = `<strong class="issue-number">#${numbers.get(node)}</strong> ${escape(structuralLabel(node.target))}${explanation ? `<p>${escape(explanation)}</p>` : ""}`;
        button.onclick = () => inspect(node);
        card.append(button);
        if (
          rule.id === "target-size" &&
          globalThis.accessLensFeatures?.targetEvidence
        ) {
          const panel = document.createElement("section");
          panel.className = "target-size-evidence";
          const reasons = {
            large:
              "The engine short-circuited because this target far exceeds the minimum.",
            obscured:
              "The engine ignored a fully obscured, non-clickable target; this does not establish its size.",
            contentOverflow:
              "Overflow prevented a reliable target measurement.",
            partiallyObscured:
              "The measured region is reduced by another target.",
            partiallyObscuredNonTabbable:
              "A potentially clickable neighbor reduces the region; confirm whether that neighbor is a pointer target.",
            tooManyRects:
              "Overlapping regions prevented a reliable measurement.",
            nonTabbableNeighbor:
              "Confirm whether the nearby item outside the tab order is a pointer target.",
            unavailable:
              "A supported size or spacing measurement was unavailable.",
          };
          for (const check of nodeChecks) {
            const evidence = accessLensFeatures.targetEvidence(check);
            if (!evidence) continue;
            const measured = document.createElement("p");
            if (evidence.kind === "size")
              measured.textContent =
                typeof evidence.width === "number" &&
                typeof evidence.height === "number"
                  ? `Measured target region: ${evidence.width.toFixed(2)} × ${evidence.height.toFixed(2)} CSS pixels; required ${evidence.minSize || 24} × ${evidence.minSize || 24}.`
                  : "Target-size measurement: " +
                    (reasons[evidence.reason] || "See engine details.");
            else
              measured.textContent =
                typeof evidence.closestOffset === "number"
                  ? `Engine safe clickable diameter: ${evidence.closestOffset >= (evidence.minOffset || 24) ? "at least " : ""}${evidence.closestOffset.toFixed(1)} CSS pixels; spacing threshold ${evidence.minOffset || 24}. This is spacing-circle evidence, not an edge-to-edge gap.`
                  : "Target-spacing measurement: " +
                    (reasons[evidence.reason] || "See engine details.");
            panel.append(measured);
            if (
              reasons[evidence.reason] &&
              typeof evidence.width === "number"
            ) {
              const reason = document.createElement("p");
              reason.textContent = reasons[evidence.reason];
              panel.append(reason);
            }
            for (const related of (check.relatedNodes || []).slice(0, 10)) {
              const el = resolve(related.target);
              if (!el) continue;
              const nearby = document.createElement("button");
              nearby.className = "node target-neighbor";
              nearby._node = {
                target: accessLensChecks.target(el),
                html: el.outerHTML.slice(0, 1500),
                text: "",
              };
              nearby.textContent =
                "Locate nearby target: " + nearby._node.target.join(" → ");
              nearby.onclick = () => inspect(nearby._node);
              panel.append(nearby);
            }
            if ((check.relatedNodes || []).length > 10) {
              const limit = document.createElement("p");
              limit.textContent =
                "Only the first 10 nearby target locators are shown.";
              panel.append(limit);
            }
          }
          const scope = document.createElement("p");
          scope.textContent =
            "Small controls may qualify through sufficient spacing, inline text, an equivalent control, unmodified user-agent sizing or essential presentation. Review non-rectangular shapes and all states. The existing engine result is unchanged.";
          panel.append(scope);
          card.append(panel);
        }
        if (
          nodeChecks.some((check) => check.data?.supplementaryIcons?.length)
        ) {
          const note = document.createElement("p");
          note.className = "supplementary-icon-note";
          note.textContent =
            "Text contrast measured separately from the supplementary calendar/clock icon. The visible date or time provides the same information; this does not establish contrast for other graphics.";
          card.append(note);
        }
        if (rule.id === "color-contrast") {
          const debugPanel = document.createElement("details");
          debugPanel.className = "contrast-debug";
          const title = document.createElement("summary");
          title.textContent = "Contrast debug";
          debugPanel.append(title);
          if (
            nodeChecks.some(
              (check) =>
                check.data?.automaticBackground?.method ===
                "computed-css-solid-background",
            )
          ) {
            const source = document.createElement("p");
            source.textContent =
              "Calculated from the computed CSS foreground and verified solid background in sRGB. Pixel diagnostics below retain the original screenshot colors for comparison; they may differ slightly after screenshot color conversion.";
            debugPanel.append(source);
          }
          const note = document.createElement("p");
          note.textContent =
            "CSS text color is used, so glyph antialiasing is not sampled as foreground. DOM text is hidden during background capture; text baked into images remains. Regions cover line rectangles, not exact glyph shapes. Region-edge proximity does not prove antialiasing. Only fully contained device pixels are sampled. Genuine pixels inside the region are not ignored; thresholds are unchanged.";
          debugPanel.append(note);
          for (const check of nodeChecks.filter(
            (check) => check.id === "color-contrast",
          )) {
            const debug = accessLensFeatures.contrastDebug(check);
            const data = debug || {
              source: "axe-core",
              measurements:
                accessLensFeatures.contrastEvidence(check).measurements,
              secondPass: node.secondPass?.reason || "not-required",
              pixelDiagnostics:
                "No Access Lens background pixels were measured for this result.",
            };
            const code = document.createElement("pre");
            code.style.cssText =
              "white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px";
            code.textContent = JSON.stringify(data, null, 2);
            debugPanel.append(code);
            if (
              debug &&
              check.accessLensDebugPreview?.startsWith("data:image/png;base64,")
            ) {
              const preview = document.createElement("img");
              preview.className = "contrast-debug-preview";
              preview.src = check.accessLensDebugPreview;
              preview.alt =
                "Background-only capture with worst sampled colors marked in magenta; CSS text was hidden.";
              preview.style.cssText =
                "max-width:100%;height:auto;image-rendering:pixelated";
              debugPanel.append(preview);
            }
            if (debug) {
              const stats = document.createElement("p");
              stats.textContent =
                debug.belowThresholdPixels +
                " / " +
                debug.sampledPixels +
                " pixels below threshold (" +
                (debug.sampledPixels
                  ? (100 * debug.belowThresholdPixels) / debug.sampledPixels
                  : 0
                ).toFixed(3) +
                "%). " +
                debug.edgeBandBelowThresholdPixels +
                " in the 2 CSS px region-edge band; " +
                debug.interiorBelowThresholdPixels +
                " in the interior.";
              title.after(stats);
            }
          }
          card.append(debugPanel);
        }
        const textRuns = nodeChecks.find((check) => check.data?.textRunSummary)
          ?.data.textRunSummary;
        if (textRuns) {
          const runs = document.createElement("p");
          runs.className = "text-run-summary";
          runs.textContent =
            "Nested text: " +
            textRuns.passed +
            " passed, " +
            textRuns.failed +
            " failed, " +
            textRuns.unresolved +
            " unresolved across " +
            textRuns.total +
            " run(s). Pixel diagnostics describe a representative run.";
          card.append(runs);
        }
        const linkEvidence = nodeChecks.find(
          (check) => check.data?.linkDistinction,
        )?.data.linkDistinction;
        if (linkEvidence) {
          const evidence = document.createElement("p");
          evidence.className = "link-distinction";
          evidence.textContent =
            "Link identification: " +
            linkEvidence.method +
            ". " +
            linkEvidence.staticTextStyles +
            " surrounding non-link text style(s)." +
            (linkEvidence.minimumLinkToTextRatio !== undefined
              ? " Link versus surrounding text: " +
                linkEvidence.minimumLinkToTextRatio.toFixed(3) +
                ":1 (color-only technique uses 3:1; hover/focus cues remain unverified)."
              : "") +
            " This result does not pass the separate text/background contrast criterion.";
          card.append(evidence);
        }
        if (node.secondPass) {
          const provenance = document.createElement("p");
          provenance.className = "second-pass-result";
          provenance.textContent =
            "Pass 1: axe inconclusive. Pass 2: Access Lens — " +
            node.secondPass.status +
            ". " +
            accessLensFeatures.reviewReason(node.secondPass.reason);
          card.append(provenance);
        }
        if (
          needsReview &&
          rule.id === "color-contrast" &&
          globalThis.accessLensContrast
        ) {
          const sampleButton = document.createElement("button");
          sampleButton.type = "button";
          sampleButton.className = "sample-contrast";
          sampleButton.textContent = "Sample rendered background";
          const samplePanel = document.createElement("section");
          samplePanel.className = "contrast-sampler";
          const previous = nodeChecks.find(
            (check) => check.renderedSample,
          )?.renderedSample;
          if (previous) {
            const result = document.createElement("p");
            result.textContent =
              "Previous sampled ratio " +
              previous.contrastRatio.toFixed(3) +
              ":1; required " +
              previous.expectedContrastRatio +
              ":1. Manual review still required.";
            samplePanel.append(result);
          }
          sampleButton.onclick = async () => {
            sampleButton.disabled = true;
            const scanSnapshot = exportReport;
            await accessLensContrast.show(
              samplePanel,
              () => captureContrastElement(node),
              async (sample) => {
                if (disposed || exportReport !== scanSnapshot)
                  throw new Error(
                    "This scan changed. Sample the current result again.",
                  );
                for (const check of nodeChecks.filter(
                  (check) => check.id === "color-contrast",
                )) {
                  if (sample) check.renderedSample = sample;
                  else delete check.renderedSample;
                }
                const exportedNode = exportReport.results.incomplete.find(
                  (result) => result.id === rule.id,
                )?.nodes[rule.nodes.indexOf(node)];
                if (exportedNode)
                  for (const check of [
                    ...exportedNode.any,
                    ...exportedNode.all,
                    ...exportedNode.none,
                  ].filter((check) => check.id === "color-contrast")) {
                    if (sample) check.renderedSample = sample;
                    else delete check.renderedSample;
                  }
                saveStatus.textContent =
                  "Contrast sample updated; export JSON to retain it. Manual review remains required.";
                await saveReport(true, true);
              },
            );
            if (!disposed) sampleButton.disabled = false;
          };
          card.append(sampleButton, samplePanel);
        }
        if (view === "Contrast")
          for (const check of nodeChecks.filter(
            (check) => check.id === "color-contrast",
          )) {
            const evidence = accessLensFeatures.contrastEvidence(check),
              measured = evidence.measurements;
            const details = document.createElement("p");
            details.className = "contrast-measurement";
            details.textContent =
              (measured.contrastRatio
                ? "Automatic measurement: " + measured.contrastRatio + ":1. "
                : report.results.incomplete.includes(rule)
                  ? "Automatic measurement inconclusive — no contrast failure confirmed. "
                  : "Automatic contrast ratio unavailable. ") +
              (measured.expectedContrastRatio
                ? "Required " + measured.expectedContrastRatio + ":1. "
                : "") +
              (measured.fgColor
                ? "Foreground " + measured.fgColor + ". "
                : "") +
              (measured.bgColor
                ? "Background " + measured.bgColor + ". "
                : "") +
              (evidence.reason || check.message || "");
            card.append(details);
          }
      }
      results.append(card);
    }
    if (!currentRules().length) {
      const empty = document.createElement("p");
      empty.className = "status";
      empty.textContent = attentionOnly
        ? "No attention items in this view. Use Show All to inspect other checks; complete manual review separately."
        : "No checks in this category.";
      results.append(empty);
    }
    position();
  }
  let processJourney = null,
    journeyError = "",
    journeyHistory = [];
  async function journeyMessage(action, payload = {}) {
    const response = await accessLensFeatures.sendRuntime({
      type: "access-lens-journey",
      action,
      id: processJourney?.id,
      ...payload,
    });
    if (!response || response.error)
      throw new Error(
        "The process step could not be recorded or replayed. Inspect the current page before retrying.",
      );
    processJourney = response.journey;
    if (response.saved) journeyHistory = response.saved;
    return processJourney;
  }
  async function recordJourney(kind, target) {
    if (
      !processJourney?.active ||
      (globalThis.__accessLensScanLock && kind !== "navigation")
    )
      return;
    try {
      await journeyMessage("record", { kind, ...(target ? { target } : {}) });
    } catch {
      journeyError =
        "Journey recording stopped or reached its 100-step limit. Open the process tools to review saved steps.";
    }
  }
  async function replayJourneyScan(step) {
    const before = exportReport?.scanId;
    await scan();
    if (!exportReport || exportReport.scanId === before) throw new Error();
    const check = accessLensAutomation.check(
      "process-journey",
      "Replayed process checkpoint",
      [],
      [
        {
          target: ["html:nth-child(1)"],
          measurements: {
            journeyStep:
              processJourney.steps.findIndex((item) => item.id === step.id) + 1,
            phase: "replayed-scan",
            replayApproved: true,
          },
        },
      ],
      {
        reason: "approved-replay-does-not-establish-complete-process-coverage",
      },
    );
    exportReport.supplementalChecks.checks.push(check);
    await saveReport(true, true);
    await journeyMessage("checkpoint", {
      stepId: step.id,
      scanId: exportReport.scanId,
      filename: exportFilename,
    });
  }
  const journeyClick = (event) => {
    if (
      !event.isTrusted ||
      event.composedPath().some((node) => node?.id === "access-lens-extension")
    )
      return;
    const element = event
      .composedPath()
      .find(
        (node) =>
          node instanceof Element &&
          node.matches(
            'a[href],button,input,select,textarea,[role="button"],[role="link"]',
          ),
      );
    if (element)
      recordJourney(
        element.matches("input,select,textarea") ? "manual-input" : "activate",
        accessLensChecks.target(element),
      );
  };
  const journeyInput = (event) => {
    if (
      event.isTrusted &&
      !event
        .composedPath()
        .some((node) => node?.id === "access-lens-extension") &&
      event.target instanceof Element
    )
      recordJourney("manual-input", accessLensChecks.target(event.target));
  };
  if (extensionContext && globalThis.accessLensAutomation) {
    journeyMessage("status")
      .then(() => {
        if (processJourney?.active) recordJourney("navigation");
      })
      .catch(() => {});
    document.addEventListener("click", journeyClick, true);
    document.addEventListener("input", journeyInput, true);
  }
  function renderJourneyTools(container) {
    if (!globalThis.accessLensAutomation) return;
    const section = document.createElement("section");
    section.className = "review-card";
    section.id = "processJourney";
    section.tabIndex = -1;
    const heading = document.createElement("h3");
    heading.textContent = "Process recorder and approved replay";
    section.append(heading);
    const text = document.createElement("p");
    text.textContent =
      "Record page actions and scan checkpoints across this origin. Form values, page text and query/fragment values are not recorded. Replay requires approval for each activation; input and navigation steps remain under your control. Cross-page continuation needs site access in Settings.";
    section.append(text);
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent =
      journeyError ||
      (processJourney
        ? (processJourney.active
            ? "Recording"
            : processJourney.replaying
              ? "Replay in progress"
              : "Recorded") +
          ": " +
          processJourney.steps.length +
          " step(s)."
        : "No process recorded for this tab.");
    section.append(status);
    const action = (label, task, disabled = false) => {
      const button = document.createElement("button");
      button.textContent = label;
      button.disabled = disabled || !extensionContext;
      button.onclick = async () => {
        button.disabled = true;
        journeyError = "";
        try {
          await task();
        } catch {
          journeyError =
            "The operation could not complete. An approved action may already have occurred; inspect the page before continuing.";
          await journeyMessage("status").catch(() => {});
        }
        if (!disposed) render();
      };
      section.append(button);
      return button;
    };
    action(
      "Start process recording",
      () => journeyMessage("start"),
      Boolean(processJourney?.active || processJourney?.replaying),
    );
    action(
      "Stop process",
      () => journeyMessage("stop"),
      !processJourney?.active && !processJourney?.replaying,
    );
    action(
      "Scan and record this state",
      async () => {
        const before = exportReport?.scanId;
        await scan();
        if (!exportReport || exportReport.scanId === before) throw new Error();
        await journeyMessage("record", {
          kind: "scan",
          scanId: exportReport.scanId,
          filename: exportFilename,
        });
        const check = accessLensAutomation.check(
          "process-journey",
          "Recorded process checkpoint",
          [],
          [
            {
              target: ["html:nth-child(1)"],
              measurements: {
                journeyStep: processJourney.steps.length,
                phase: "recorded-scan",
                replayApproved: false,
              },
            },
          ],
          {
            reason:
              "recorded-state-does-not-establish-complete-process-coverage",
          },
        );
        exportReport.supplementalChecks.checks.push(check);
        await saveReport(true, true);
      },
      !processJourney?.active || Boolean(scanController),
    );
    action(
      "Begin approved replay",
      () => journeyMessage("replay"),
      !processJourney?.steps?.length ||
        processJourney.active ||
        processJourney.replaying,
    );
    action(
      "Show saved processes",
      () => journeyMessage("list"),
      Boolean(processJourney?.active || processJourney?.replaying),
    );
    if (journeyHistory.length) {
      const label = document.createElement("label"),
        select = document.createElement("select");
      label.textContent = "Saved process ";
      select.setAttribute("aria-label", "Saved process");
      for (const item of journeyHistory) {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent =
          new Date(item.startedAt).toLocaleString() +
          " · " +
          item.steps +
          " steps";
        select.append(option);
      }
      label.append(select);
      section.append(label);
      action(
        "Load selected process",
        () => journeyMessage("select", { selectedId: select.value }),
        Boolean(processJourney?.active || processJourney?.replaying),
      );
    }
    if (processJourney?.replaying) {
      const step = processJourney.steps[processJourney.replayIndex],
        info = document.createElement("p");
      info.textContent =
        "Step " +
        (processJourney.replayIndex + 1) +
        ": " +
        step.action +
        " on " +
        step.pagePath +
        ". Confirm the page state; query and fragment values were not recorded.";
      section.append(info);
      const samePage = location.origin + location.pathname === step.pagePath;
      if (!samePage)
        action("Open recorded page", () => {
          location.assign(step.pagePath);
        });
      else if (step.action === "activate") {
        const element = resolve(step.target);
        if (element) {
          const label = document.createElement("p");
          label.textContent =
            "Current control: " +
            (
              element.getAttribute("aria-label") ||
              element.textContent ||
              element.localName
            )
              .trim()
              .slice(0, 150);
          section.append(label);
          action("Locate replay control", () =>
            inspect({ target: step.target, html: "", text: "" }),
          );
        }
        const label = document.createElement("label"),
          approved = document.createElement("input");
        approved.type = "checkbox";
        label.append(
          approved,
          document.createTextNode(
            " I approve activating this control and any resulting application changes.",
          ),
        );
        section.append(label);
        const replay = action(
          "Replay approved action",
          async () => {
            if (!approved.checked) throw new Error();
            const visibility = host.style.getPropertyValue("visibility"),
              priority = host.style.getPropertyPriority("visibility");
            host.style.setProperty("visibility", "hidden", "important");
            try {
              element.scrollIntoView({
                block: "center",
                inline: "center",
                behavior: "instant",
              });
              await journeyMessage("activate", {
                approved: true,
                stepId: step.id,
              });
            } finally {
              if (visibility)
                host.style.setProperty("visibility", visibility, priority);
              else host.style.removeProperty("visibility");
            }
            await new Promise((resolve) => setTimeout(resolve, 300));
            if (!disposed) await replayJourneyScan(step);
          },
          !element,
        );
        replay.disabled = true;
        approved.onchange = () => {
          replay.disabled = !approved.checked || !element;
        };
      } else if (step.action === "scan")
        action("Replay scan checkpoint", async () => {
          await replayJourneyScan(step);
          await journeyMessage("advance");
        });
      else
        action("I completed this step; scan and continue", async () => {
          await replayJourneyScan(step);
          await journeyMessage("advance");
        });
    }
    if (processJourney?.steps?.length)
      action("Export recorded process", () => {
        const { tabId, ...portable } = processJourney;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(
          new Blob([JSON.stringify(portable, null, 2)], {
            type: "application/json",
          }),
        );
        link.download = "access-lens-process-" + portable.id + ".json";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      });
    container.append(section);
  }
  async function runScanChecks(signal, background = false, only = null) {
    const snapshot = exportReport,
      address = location.href;
    const visibility = host.style.getPropertyValue("visibility"),
      visibilityPriority = host.style.getPropertyPriority("visibility"),
      measuring = globalThis.__accessLensMeasuring;
    const focus = root.activeElement || document.activeElement,
      scroll = { x: scrollX, y: scrollY };
    const containers = accessLensChecks
      .elements(accessLensChecks.budget("passive").elementLimit)
      .elements.filter(
        (el) =>
          el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
      )
      .map((el) => ({ el, x: el.scrollLeft, y: el.scrollTop }));
    let viewportToken, activeTooltipToken;
    const message = async (type, action, payload = {}) => {
      const response = await accessLensFeatures.sendRuntime({
        type,
        action,
        ...payload,
      });
      if (!response || response.error)
        throw new Error("Automatic test driver unavailable.");
      return response;
    };
    const restoreViewport = async () => {
      if (!viewportToken) return;
      await message("access-lens-reflow", "end", { token: viewportToken });
      viewportToken = null;
    };
    const label = scanProgressLabel;
    const escape = (event) => {
      if (event.key === "Escape" && !activeTooltipToken) {
        event.preventDefault();
        cancelScan();
      }
    };
    document.addEventListener("keydown", escape, true);
    host.style.setProperty("visibility", "hidden", "important");
    globalThis.__accessLensMeasuring = true;
    globalThis.__accessLensScanLock = true;
    const drivers =
      extensionContext && !background
        ? {
            resize: async (profile) => {
              ({ token: viewportToken } = await message(
                "access-lens-reflow",
                "begin",
                { profile },
              ));
              if (!viewportToken) throw new Error("Viewport unavailable.");
            },
            restoreViewport,
            zoom: async (factor) => {
              const session = await message(
                "access-lens-browser-zoom",
                "begin",
                { factor },
              );
              if (!session.token) throw new Error("Zoom unavailable.");
              browserZoomSession = {
                ...session,
                scanId: snapshot.scanId,
                recordedAt: new Date().toISOString(),
              };
              const observations = [];
              let truncated = false,
                ended;
              try {
                await new Promise((resolve) => setTimeout(resolve, 300));
                signal.throwIfAborted();
                const sampled = accessLensChecks.elements(5000);
                truncated = sampled.truncated;
                for (const el of sampled.elements) {
                  const box = el.getBoundingClientRect(),
                    clip = accessLensChecks.clipping(el);
                  if (
                    !clip.rendered ||
                    !(
                      clip.horizontal ||
                      clip.vertical ||
                      box.left < -1 ||
                      box.right > innerWidth + 1
                    )
                  )
                    continue;
                  if (observations.length >= 100) {
                    truncated = true;
                    break;
                  }
                  observations.push({
                    target: accessLensChecks.target(el),
                    measurements: {
                      horizontal:
                        clip.horizontal ||
                        box.left < -1 ||
                        box.right > innerWidth + 1,
                      vertical: clip.vertical,
                      excessX: clip.excessX,
                      excessY: clip.excessY,
                      viewportWidth: innerWidth,
                    },
                  });
                }
              } finally {
                try {
                  ended = await message("access-lens-browser-zoom", "end", {
                    token: session.token,
                  });
                  browserZoomSession = null;
                } catch {
                  throw Object.assign(
                    new Error("Restore browser zoom before scanning again."),
                    { code: "RESTORATION_FAILED" },
                  );
                }
              }
              return {
                id: "browser-zoom",
                name: "Real browser zoom at " + factor * 100 + "%",
                runId: session.token,
                scanId: snapshot.scanId,
                criteria: [factor === 2 ? "1.4.4" : "1.4.10"],
                recordedAt: new Date().toISOString(),
                finishedAt: new Date().toISOString(),
                status:
                  ended.verified && ended.restored && !truncated
                    ? "completed-for-scope"
                    : "limited",
                reason:
                  ended.verified && ended.restored
                    ? "browser-zoom-measured"
                    : "zoom-changed-or-expired",
                zoomFactor: session.actualFactor ?? factor,
                originalZoomFactor: session.originalFactor,
                zoomRestored: Boolean(ended.restored),
                observations,
                truncated,
                reviewRequired: true,
                completeEnumeration: false,
              };
            },
            discover: async () =>
              (
                await message("access-lens-control-discovery", "run", {
                  filename: exportFilename,
                  report: snapshot,
                  deferSnapshot: true,
                })
              ).check,
            comparePages: async (pattern) =>
              (
                await accessLensFeatures.sendRuntime({
                  type: "access-lens-page-patterns",
                  pattern,
                })
              ).check,
            linkCues: async (target) => {
              let token;
              const observations = [];
              try {
                const element = resolve(target);
                if (!element) throw new Error();
                element.scrollIntoView({
                  block: "center",
                  inline: "center",
                  behavior: "instant",
                });
                ({ token } = await message(
                  "access-lens-state-contrast",
                  "begin",
                  { target },
                ));
                for (const phase of ["normal", "hover", "focus"]) {
                  signal.throwIfAborted();
                  const state = await message(
                    "access-lens-state-contrast",
                    "state",
                    { token, phase },
                  );
                  observations.push(
                    accessLensAutomation.linkCue(
                      element,
                      phase,
                      state.activated,
                    ),
                  );
                }
                return { status: "completed-for-scope", observations };
              } catch {
                return { status: "interrupted", observations };
              } finally {
                if (token)
                  await message("access-lens-state-contrast", "end", {
                    token,
                  }).catch(() => {});
              }
            },
            tooltip: async (target) => {
              const cancel = () => {
                if (activeTooltipToken)
                  tooltipMessage("cancel", { token: activeTooltipToken }).catch(
                    () => {},
                  );
              };
              try {
                resolve(target)?.scrollIntoView({
                  block: "center",
                  inline: "center",
                  behavior: "instant",
                });
                const begin = await tooltipMessage("begin", {
                  target,
                  report: snapshot,
                  deferSnapshot: true,
                });
                activeTooltipToken = begin.token;
                signal.addEventListener("abort", cancel, { once: true });
                if (signal.aborted) cancel();
                label.textContent =
                  "Testing declared tooltip behavior. Use Stop scan to cancel.";
                return (
                  await tooltipMessage("run", { token: activeTooltipToken })
                ).check;
              } finally {
                signal.removeEventListener("abort", cancel);
                if (activeTooltipToken)
                  await tooltipMessage("cancel", {
                    token: activeTooltipToken,
                  }).catch(() => {});
                activeTooltipToken = null;
              }
            },
            bypass: async (target) => {
              let token;
              const controller = new AbortController(),
                hash = location.hash;
              const abort = () => controller.abort();
              signal.addEventListener("abort", abort, { once: true });
              try {
                const element = resolve(target);
                if (!element) throw new Error();
                element.scrollIntoView({
                  block: "center",
                  inline: "center",
                  behavior: "instant",
                });
                ({ token } = await message(
                  "access-lens-state-contrast",
                  "begin",
                  { target },
                ));
                const observed = accessLensChecks.watchBypass({
                  element,
                  signal: controller.signal,
                  timeout: 2500,
                });
                const activated = await message(
                  "access-lens-state-contrast",
                  "activate-bypass",
                  { token },
                );
                if (!activated.ok) controller.abort();
                return await observed;
              } finally {
                controller.abort();
                signal.removeEventListener("abort", abort);
                if (token)
                  await message("access-lens-state-contrast", "end", {
                    token,
                  }).catch(() => {});
                if (
                  location.origin + location.pathname ===
                  new URL(address).origin + new URL(address).pathname
                )
                  history.replaceState(
                    history.state,
                    "",
                    location.pathname + location.search + hash,
                  );
              }
            },
            keyboard:
              globalThis.accessLensKeyboard &&
              (async () => {
                let session;
                const tabIndex =
                  document.documentElement.getAttribute("tabindex");
                try {
                  session = await keyboardMessage("begin");
                  if (!session.token) throw new Error("Keyboard unavailable.");
                  await keyboardMessage("ready", { token: session.token });
                  document.documentElement.setAttribute("tabindex", "-1");
                  document.documentElement.focus({ preventScroll: true });
                  const run = {
                    id: session.freshRunId || crypto.randomUUID(),
                    ...(session.freshTraversalAfter
                      ? { freshTraversalAfter: session.freshTraversalAfter }
                      : {}),
                    startedAt: new Date().toISOString(),
                    scannedAt: snapshot.scannedAt,
                    pageStateKey: snapshot.pageState.key,
                    mode: "tab-traversal",
                    status: "running",
                    reviewRequired: true,
                    limitations: [
                      "Bounded automatic Tab traversal; controls were not activated. Logical order, focus visibility and complete interaction require human review.",
                    ],
                  };
                  const observer =
                    globalThis.accessLensAutomation?.keyboardObserver();
                  await accessLensKeyboard.run({
                    steps: 20,
                    signal,
                    run,
                    press: (reverse) =>
                      keyboardMessage("key", { token: session.token, reverse }),
                    sample: () => accessLensKeyboard.sample(),
                    checkpoint: (current) => {
                      observer?.checkpoint(current);
                      return keyboardMessage("checkpoint", {
                        token: session.token,
                        run: current,
                      });
                    },
                  });
                  if (observer)
                    snapshot.supplementalChecks.checks =
                      snapshot.supplementalChecks.checks
                        .filter((check) => check.id !== "keyboard-changes")
                        .concat(observer.finish());
                  return run;
                } finally {
                  if (session?.token)
                    await keyboardMessage("end", {
                      token: session.token,
                    }).catch(() => {});
                  if (tabIndex === null)
                    document.documentElement.removeAttribute("tabindex");
                  else
                    document.documentElement.setAttribute("tabindex", tabIndex);
                }
              }),
            stateContrast:
              globalThis.accessLensStateContrast &&
              (async (target) => {
                const recordedAt = new Date().toISOString(),
                  stateMeasurements = [];
                let token;
                const check = {
                  id: "state-contrast",
                  name: "Hover and focus contrast",
                  runId: crypto.randomUUID(),
                  scanId: snapshot.scanId,
                  recordedAt,
                  finishedAt: recordedAt,
                  status: "interrupted",
                  reason: "state-unavailable",
                  criteria: ["1.4.3", "1.4.11", "2.4.7"],
                  target,
                  observations: [],
                  stateMeasurements,
                  truncated: false,
                  reviewRequired: true,
                  completeEnumeration: false,
                };
                try {
                  resolve(target)?.scrollIntoView({
                    block: "center",
                    inline: "center",
                    behavior: "instant",
                  });
                  ({ token } = await message(
                    "access-lens-state-contrast",
                    "begin",
                    { target },
                  ));
                  if (!token) throw new Error("State driver unavailable.");
                  for (const phase of ["normal", "hover", "focus"]) {
                    signal.throwIfAborted();
                    const state = await message(
                      "access-lens-state-contrast",
                      "state",
                      { token, phase },
                    );
                    const observation = await accessLensStateContrast.measure(
                      target,
                      phase,
                      state.activated,
                      signal,
                      token,
                    );
                    const verified = await message(
                      "access-lens-state-contrast",
                      "verify",
                      { token, phase },
                    );
                    if (!verified.activated)
                      observation.measurements = {
                        phase,
                        stateActivated: false,
                        textStatus: "not-activated",
                        indicatorStatus: "not-tested",
                      };
                    stateMeasurements.push(observation);
                  }
                  check.status = "completed-for-scope";
                  check.reason = "states-measured";
                } catch {
                  check.reason = signal.aborted
                    ? "interrupted"
                    : "state-unavailable";
                } finally {
                  if (token)
                    await message("access-lens-state-contrast", "end", {
                      token,
                    }).catch(() => {});
                  check.finishedAt = new Date().toISOString();
                  check.observations = stateMeasurements.filter(
                    (item) =>
                      item.measurements.textStatus !== "pass" ||
                      (item.measurements.phase === "focus" &&
                        item.measurements.indicatorStatus !==
                          "meets-threshold"),
                  );
                }
                return check;
              }),
          }
        : extensionContext
          ? {
              comparePages: async (pattern) =>
                (
                  await accessLensFeatures.sendRuntime({
                    type: "access-lens-page-patterns",
                    pattern,
                  })
                ).check,
            }
          : {};
    try {
      await accessLensFeatures.runAutomaticChecks(snapshot, {
        signal,
        limits: layoutLimits,
        drivers,
        background,
        only,
        onProgress: (id, progress) => {
          const name = accessLensFeatures.automationName(id);
          updateScanProgress(
            `${progress.completed} of ${progress.total} additional check groups processed · ${progress.phase === "started" ? "Running: " : "Finished: "}${name}`,
            progress.completed + 1,
            progress.total + 2,
          );
        },
      });
    } finally {
      await restoreViewport().catch(() => {});
      if (browserZoomSession) await restoreBrowserZoom();
      document.removeEventListener("keydown", escape, true);
      if (visibility)
        host.style.setProperty("visibility", visibility, visibilityPriority);
      else host.style.removeProperty("visibility");
      globalThis.__accessLensScanLock = false;
      if (measuring === undefined) delete globalThis.__accessLensMeasuring;
      else globalThis.__accessLensMeasuring = measuring;
      if (location.href === address) {
        for (const { el, x, y } of containers)
          if (el.isConnected)
            el.scrollTo({ left: x, top: y, behavior: "instant" });
        scrollTo({ left: scroll.x, top: scroll.y, behavior: "instant" });
        if (!background && focus?.isConnected)
          focus.focus({ preventScroll: true });
      }
    }
  }
  let debuggerSetupDialog,
    debuggerSetupBusy = false;
  function showDebuggerSetup(reason, retry, fullScan) {
    debuggerSetupDialog?.remove();
    const dialog = document.createElement("dialog");
    dialog.id = "debuggerSetupDialog";
    debuggerSetupDialog = dialog;
    dialog.setAttribute("aria-labelledby", "debuggerSetupTitle");
    dialog.setAttribute("aria-describedby", "debuggerSetupDescription");
    const title = document.createElement("h2");
    title.id = "debuggerSetupTitle";
    title.tabIndex = -1;
    title.textContent = "Enable debugger access before scanning";
    const description = document.createElement("p");
    description.id = "debuggerSetupDescription";
    description.textContent =
      (fullScan
        ? "The full scan has not started."
        : "The requested check has not started.") +
      " Access Lens needs browser debugger access for interactive checks such as keyboard, hover and focus testing.";
    const status = document.createElement("p");
    status.setAttribute("role", "status");
    status.textContent =
      {
        "permission-missing": "The debugger permission is unavailable.",
        "active-test":
          "Another active test is running. Stop that test before retrying.",
        "page-unavailable":
          "Return to the inspected webpage and keep its tab active.",
      }[reason] ||
      "Access Lens could not verify debugger access. Close DevTools and other debugging tools, then retry.";
    const steps = document.createElement("ol");
    for (const text of [
      "Open the browser Extensions page: chrome://extensions in Chrome or edge://extensions in Edge.",
      "Find Access Lens, enable it if disabled, and accept any requested permissions. If its debugger permission is missing, reload or reinstall the current Access Lens build.",
      "Close DevTools and any other debugging tools attached to this page. Refresh the webpage after reloading or updating the extension.",
      "Return to this tab and choose Retry. Leave the browser debugging banner open while interactive checks run.",
    ]) {
      const item = document.createElement("li");
      item.textContent = text;
      steps.append(item);
    }
    const help = document.createElement("p");
    help.textContent =
      "There is no separate browser-wide Debug switch. Developer mode is for loading an unpacked extension. If your organization blocks debugger access, ask your administrator for help.";
    const actions = document.createElement("div");
    actions.className = "setup-actions";
    const retryButton = document.createElement("button");
    retryButton.type = "button";
    retryButton.className = "primary";
    retryButton.textContent = fullScan ? "Retry full scan" : "Retry check";
    retryButton.onclick = () => {
      dialog.close();
      retry();
    };
    const cancel = document.createElement("button");
    cancel.type = "button";
    cancel.textContent = "Cancel";
    cancel.onclick = () => dialog.close();
    dialog.onclose = () => {
      $("#scan")?.focus({ preventScroll: true });
    };
    const body = document.createElement("div");
    body.className = "setup-body";
    body.tabIndex = 0;
    body.setAttribute("role", "region");
    body.setAttribute("aria-label", "Debugger setup instructions");
    body.append(description, status, steps, help);
    actions.append(retryButton, cancel);
    dialog.append(title, body, actions);
    root.append(dialog);
    dialog.showModal();
    title.focus();
    body.scrollTop = 0;
    if (!report) {
      $(".results").textContent = "Full scan waiting for debugger setup.";
    }
  }
  async function requireDebuggerAccess(retry, fullScan = true) {
    if (!extensionContext) return true;
    if (debuggerSetupBusy) return false;
    debuggerSetupBusy = true;
    let response, timeout;
    try {
      if (!globalThis.chrome?.runtime?.id)
        throw new Error("EXTENSION_CONTEXT_UNAVAILABLE");
      response = await Promise.race([
        accessLensFeatures.sendRuntime({ type: "access-lens-debugger-ready" }),
        new Promise((_, reject) => {
          timeout = setTimeout(
            () => reject(new Error("Setup timed out")),
            5000,
          );
        }),
      ]);
    } catch (error) {
      if (accessLensFeatures.contextInvalid(error)) {
        if (!disposed) {
          debuggerSetupDialog?.close();
          $("#extensionSetupError")?.remove();
          const note = document.createElement("p");
          note.id = "extensionSetupError";
          note.className = "status";
          note.setAttribute("role", "status");
          note.textContent =
            "Access Lens was updated or reloaded. Refresh this webpage and reopen Access Lens before scanning. Existing findings have not been rescanned.";
          $(".results").prepend(note);
          $("#export").disabled = true;
        }
        return false;
      }
      response = { ready: false, reason: "debugger-unavailable" };
    } finally {
      clearTimeout(timeout);
      debuggerSetupBusy = false;
    }
    if (disposed) return false;
    if (response?.ready === true) return true;
    showDebuggerSetup(response?.reason, retry, fullScan);
    return false;
  }
  extraStyle.textContent += `#debuggerSetupDialog{pointer-events:auto;width:520px;max-width:calc(100vw - 24px);max-height:calc(100vh - 24px);overflow:hidden;border:1px solid #c7d0df;border-radius:10px;padding:20px;background:white;color:#18263a;font:14px/1.5 system-ui}#debuggerSetupDialog[open]{display:flex;flex-direction:column}#debuggerSetupDialog::backdrop{background:#101e3470}#debuggerSetupDialog h2{flex-shrink:0;font-size:20px;margin:0 0 12px}#debuggerSetupDialog .setup-body{min-height:0;overflow:auto;overscroll-behavior:contain;padding:2px}#debuggerSetupDialog .setup-body:focus-visible{outline:2px solid #146cce;outline-offset:2px}#debuggerSetupDialog li{margin:8px 0}#debuggerSetupDialog .setup-actions{display:flex;flex-wrap:wrap;flex-shrink:0;gap:8px;margin-top:16px}#debuggerSetupDialog button{padding:8px 12px;border:1px solid #c7d0df;border-radius:6px;color:#233b5d;background:white}#debuggerSetupDialog button.primary{background:#255bc2;color:white}`;
  async function retryAutomaticChecks(ids) {
    if (
      !exportReport ||
      debuggerSetupBusy ||
      scanController ||
      spacingController ||
      keyboardController ||
      tooltipController ||
      discoveryRunning ||
      globalThis.__accessLensScanLock
    )
      return;
    measureReviewEvent("measurement-retries");
    // A changed page needs a fresh rule scan and page-state identity before
    // measuring again. The button explicitly advertises this broader recheck.
    if (freshnessChanged) {
      await scan();
      return;
    }
    const nativeChecks = new Set(
      "orientation-portrait orientation-landscape reflow browser-zoom-2 browser-zoom-4 listener-interaction state-contrast link-cues declared-tooltips bypass-behavior keyboard".split(
        " ",
      ),
    );
    if (
      ids.some((id) => nativeChecks.has(id)) &&
      !(await requireDebuggerAccess(() => retryAutomaticChecks(ids), false))
    )
      return;
    const snapshot = exportReport,
      address = location.href,
      controller = new AbortController();
    scanController = controller;
    const controls = [
        $("#scan"),
        $("#export"),
        viewSelect,
        stateSlot,
        scanMode,
      ],
      disabled = controls.map((control) => control.disabled);
    controls.forEach((control) => {
      control.disabled = true;
    });
    scanNotice.hidden = true;
    scanProgressPanel.hidden = false;
    stopProgress.disabled = false;
    scanProgressHelp.textContent =
      "Retrying only the selected check. Keep this tab focused; Stop scan cancels.";
    updateScanProgress("Preparing selected check…");
    try {
      await runScanChecks(controller.signal, false, ids);
      const attempts = snapshot.supplementalChecks.automaticRun.tests.filter(
        (test) => ids.includes(test.id),
      );
      scanNotice.hidden = false;
      scanNotice.textContent = attempts
        .map(
          (test) =>
            `${accessLensFeatures.automationName(test.id)}: ${test.status === "completed" ? "measurements completed" : test.status}. ${(test.reason || "No further detail recorded").replaceAll("-", " ")}.`,
        )
        .join(" ");
    } catch (error) {
      scanNotice.hidden = false;
      scanNotice.textContent = controller.signal.aborted
        ? "Retry stopped. Other check results were retained."
        : "Retry interrupted. Other check results were retained; check viewport restoration before continuing.";
    } finally {
      if (scanController === controller) scanController = null;
      scanProgressPanel.hidden = true;
      controls.forEach((control, index) => {
        control.disabled = disabled[index];
      });
      if (!disposed && snapshot === exportReport && address === location.href) {
        if (snapshot.supplementalChecks.automaticRun?.status !== "completed") {
          snapshot.completeness.status = "limited";
          const limitation =
            "Some automatic measurements were limited, interrupted or unavailable. Review the automatic-check results and retry those tests.";
          if (!snapshot.completeness.limitations.includes(limitation))
            snapshot.completeness.limitations.push(limitation);
        }
        snapshot.wcagCoverage = accessLensWorkflow.coverage(
          snapshot,
          scanPolicy.staleDays,
        );
        render();
        await refreshSitemap(true);
        await saveReport(true, true);
      }
    }
  }
  async function scan({ reuseAutomatic = false } = {}) {
    if ($("#scan").disabled || debuggerSetupBusy) return;
    if (
      scanMode.value !== "background" &&
      !(await requireDebuggerAccess(() => scan({ reuseAutomatic })))
    )
      return;
    if (disposed || $("#scan").disabled) return;
    measureReviewEvent("scan-attempts");
    const scanClock = performance.now();
    const priorTask = exportReport && report ? activeReviewTask() : null;
    const priorReview = {
      key: reviewKey,
      target: priorTask?.nodes[reviewElement]?.target,
    };
    reviewAssistWatcher?.cancel();
    supportChoice[2] = "Not tested";
    const background = scanMode.value === "background";
    scanMode.disabled = true;
    scanProgressPanel.hidden = false;
    stopProgress.disabled = false;
    scanProgressHelp.textContent = background
      ? "You can work in other tabs. Focus-dependent checks are deferred to a full scan."
      : "Keep this tab focused while interactive checks run. Escape or Stop scan cancels.";
    updateScanProgress("Analyzing page rules…");
    tooltipPairDialog?.close();
    tooltipPair = null;
    const controller = new AbortController();
    scanController = controller;
    const previous = {
      report,
      exportReport,
      exportFilename,
      currentBaseline,
      activeSession,
      comparison,
      scanPolicy,
      manualAttempt,
      identity: globalThis.accessLensIdentity,
      stateSlot: completedStateSlot,
      meta: $("#meta").textContent,
      workflow: workflowStatus.textContent,
    };
    manualAttempt = undefined;
    cancelScanButton.hidden = false;
    cancelScanButton.disabled = false;
    scanNotice.hidden = true;
    viewSelect.disabled = true;
    findingFilter.disabled = true;
    stateSlot.disabled = true;
    const scannedAddress = location.href;
    $("#scan").disabled = true;
    $("#export").disabled = true;
    selected = null;
    report = null;
    exportReport = null;
    $("#overlay").replaceChildren();
    $(".stats").replaceChildren();
    $(".results").innerHTML =
      '<div class="status">Analyzing the current page…</div>';
    try {
      if (browserZoomSession) {
        await restoreBrowserZoom();
        if (browserZoomSession)
          throw new Error(
            checksError || "Restore browser zoom before scanning.",
          );
      }
      if (extensionContext) {
        const recovered = await accessLensFeatures.sendRuntime({
          type: "access-lens-browser-zoom",
          action: "recover",
        });
        if (recovered?.error) throw new Error(recovered.error);
      }
      globalThis.accessLensChecks?.restorePreview?.();
      scanPolicy = accessLensFeatures.policy({}, scannedAddress);
      if (extensionContext && !globalThis.chrome?.runtime?.id)
        throw new Error("EXTENSION_CONTEXT_UNAVAILABLE");
      if (globalThis.chrome?.runtime?.id) {
        await Promise.all([layoutPreferencesReady, checkPreferencesReady]);
        const configured = await accessLensFeatures.sendRuntime({
          type: "access-lens-policy",
          address: scannedAddress,
        });
        if (configured?.error)
          throw new Error(
            "Could not load scan controls. Reload the extension and page.",
          );
        if (configured?.identity) scanPolicy = configured;
      }
      await checkPreferencesReady;
      globalThis.accessLensIdentity = scanPolicy.identity || {};
      pauseButton.textContent = scanPolicy.paused
        ? "Resume browsing scans"
        : "Pause browsing scans";
      const map = await accessLensWorkflow.sitemap(
          scannedAddress,
          !scanPolicy.excluded,
        ),
        state = scanPolicy.excluded
          ? { key: "0".repeat(64) }
          : await accessLensWorkflow.state(stateSlot.value);
      manualAttempt = {
        site: map.site,
        nodes: map.nodes,
        page: map.current,
        state: state.key,
      };
      controller.signal.throwIfAborted();
      let automatic = null;
      if (reuseAutomatic && !scanPolicy.excluded && stateSlot.value === "0")
        automatic = await globalThis.__accessLensAutoScan?.completed?.({
          signal: controller.signal,
          stateKey: state.key,
          identity: scanPolicy.identity,
        });
      controller.signal.throwIfAborted();
      if (!automatic && globalThis.chrome?.runtime?.id)
        await accessLensFeatures.sendRuntime({
          type: "access-lens-sitemap",
          site: map.site,
          update: {
            ...manualAttempt,
            status: scanPolicy.excluded ? "excluded" : "scanning",
          },
        });
      if (scanPolicy.excluded)
        throw new Error(
          "This path is excluded in Settings. Remove the exclusion before scanning.",
        );
      const scanAttribution = await auditorAttribution();
      controller.signal.throwIfAborted();
      while (
        globalThis.__accessLensScanLock &&
        !disposed &&
        !controller.signal.aborted
      )
        await new Promise((resolve) => setTimeout(resolve, 100));
      controller.signal.throwIfAborted();
      if (disposed) return;
      globalThis.__accessLensScanLock = true;
      const scanStarted = Date.now();
      let results;
      try {
        if (automatic) results = automatic.raw.results;
        else {
          globalThis.__accessLensAutoScan?.invalidate?.();
          results = await accessLensFeatures.runAxe(
            { exclude: [host] },
            {
              signal: controller.signal,
              allowScroll: !reuseAutomatic && !background,
              background,
            },
          );
        }
      } finally {
        globalThis.__accessLensScanLock = false;
      }
      controller.signal.throwIfAborted();
      if (location.href !== scannedAddress)
        throw new Error(
          "The page changed during scanning. Scan the current page again.",
        );
      if (disposed) return;
      report = {
        schemaVersion: "1.1",
        tool: {
          name: "Access Lens",
          version: "2.4.2",
          engine: results.testEngine,
        },
        page: { url: location.href, title: document.title },
        scannedAt: results.timestamp,
        scope: {
          description:
            "Rendered top-level document, including supported open shadow roots. Embedded frames excluded. Informational inventories also include hidden elements; keyboard order is estimated.",
          standard: "WCAG 2.2 Level A/AA",
          limitations: [
            "Automated checks do not establish WCAG conformance.",
            "Scan again after changing page content.",
            "Embedded frames and closed shadow roots are not analyzed.",
          ],
        },
        summary: Object.fromEntries(
          Object.keys(labels).map((k) => [
            k,
            {
              rules: results[k].length,
              elements: results[k].reduce((s, r) => s + r.nodes.length, 0),
            },
          ]),
        ),
        inventory: globalThis.accessLensInventory(),
        results,
      };
      if (automatic) report = automatic.raw;
      exportReport = automatic
        ? automatic.report
        : globalThis.accessLensExport(report, scannedAddress);
      if (!automatic) {
        exportReport.attribution = scanAttribution;
        exportReport.completeness.durationMs = Date.now() - scanStarted;
      }
      exportReport.pageState = await accessLensWorkflow.state(stateSlot.value);
      manualAttempt.state = exportReport.pageState.key;
      exportFilename = await globalThis.accessLensFilename(
        scannedAddress,
        exportReport.pageState.key,
      );
      exportReport.pageIdentity.pageKey = (
        await accessLensFilename(scannedAddress)
      ).slice(12, -5);
      currentBaseline = accessLensWorkflow.baseline(exportReport);
      activeSession = sessions.get(exportFilename);
      workflowStatus.textContent = "";
      if (!activeSession && globalThis.chrome?.runtime?.id) {
        try {
          const previous = await accessLensFeatures.sendRuntime({
            type: "access-lens-history",
            filename: exportFilename,
          });
          if (previous?.error) throw new Error();
          activeSession = {
            baseline: previous.baseline,
            checklist: previous.checklist || {},
            ...(previous.keyboardRunConflict
              ? { keyboardRunConflict: previous.keyboardRunConflict }
              : {}),
            ...(previous.reviewConflicts
              ? {
                  reviewConflicts: previous.reviewConflicts,
                  reviewConflictCount: previous.reviewConflictCount,
                  reviewConflictsTruncated: previous.reviewConflictsTruncated,
                }
              : {}),
            ...(previous.historicalFindings
              ? { historicalFindings: previous.historicalFindings }
              : {}),
            ...(previous.findingVerifications
              ? { findingVerifications: previous.findingVerifications }
              : {}),
          };
          if (previous.keyboardTest)
            exportReport.keyboardTest = previous.keyboardTest;
        } catch {
          throw new Error(
            "Previous decisions could not be read. Restore folder access in Settings or check the saved JSON, then scan again. The saved report has not been replaced.",
          );
        }
      }
      comparison = accessLensWorkflow.compare(
        activeSession?.baseline,
        currentBaseline,
      );
      activeSession ||= { checklist: {} };
      exportReport.manualChecks = activeSession.checklist;
      refreshHistoryConflicts();
      if (activeSession.findingVerifications?.length)
        exportReport.findingVerifications = activeSession.findingVerifications;
      if (globalThis.accessLensKeyboard && globalThis.chrome?.runtime?.id) {
        try {
          const previousKeyboard = await keyboardMessage("latest");
          if (previousKeyboard.freshTraversalRequiredAfter)
            activeSession.keyboardRunConflict = {
              kind: "keyboard-run",
              startedAt: previousKeyboard.freshTraversalRequiredAfter,
              requiredAction: "fresh-traversal",
            };
          let recovered = previousKeyboard.run;
          if (
            freshKeyboardRequired() &&
            recovered &&
            recovered.status !== "completed"
          ) {
            recovered = { ...recovered };
            delete recovered.assessment;
          }
          for (const conflict of activeSession.reviewConflicts || []) {
            if (
              conflict.kind === "keyboard-run" &&
              Date.parse(recovered?.startedAt) <= Date.parse(conflict.startedAt)
            )
              recovered = null;
            if (
              conflict.kind === "keyboard-assessment" &&
              recovered &&
              (recovered.id === conflict.runId ||
                (conflict.legacySubject &&
                  recovered.startedAt === conflict.startedAt)) &&
              !(
                Date.parse(recovered.assessment?.checkedAt) >
                Math.max(
                  ...conflict.decisions
                    .map((record) => Date.parse(record.checkedAt))
                    .filter(Number.isFinite),
                )
              )
            ) {
              recovered = { ...recovered };
              delete recovered.assessment;
            }
          }
          if (
            recovered &&
            (!exportReport.keyboardTest ||
              Date.parse(recovered.startedAt) >=
                Date.parse(exportReport.keyboardTest.startedAt))
          )
            exportReport.keyboardTest = recovered;
        } catch {
          /* Scanning is available even if keyboard recovery is unavailable. */
        }
      }
      controller.signal.throwIfAborted();
      // Opening the analyzer and Scan page both include active measurements.
      // Background browsing retains its separate passive scan behavior.
      if (!reuseAutomatic && globalThis.accessLensChecks)
        await runScanChecks(controller.signal, background);
      controller.signal.throwIfAborted();
      if (location.href !== scannedAddress)
        throw new Error(
          "The page changed during automatic checks. Scan the current page again.",
        );
      if (exportReport.supplementalChecks?.automaticRun) {
        if (
          exportReport.supplementalChecks.automaticRun.status !== "completed"
        ) {
          exportReport.completeness.status = "limited";
          exportReport.completeness.limitations.push(
            "Some automatic measurements were limited, interrupted or unavailable. Review the automatic-check results and retry those tests.",
          );
        }
        const afterTests = await accessLensWorkflow.state(stateSlot.value);
        if (afterTests.key !== exportReport.pageState.key) {
          exportReport.completeness.domChangedDuringScan = true;
          exportReport.completeness.status = "limited";
          exportReport.completeness.limitations.push(
            "Active tests changed the observed page state. Review the resulting state and scan again.",
          );
        }
      }
      updateScanProgress(
        "Restoring the page and saving results…",
        (exportReport.supplementalChecks?.automaticRun?.tests.length || 0) + 1,
        (exportReport.supplementalChecks?.automaticRun?.tests.length || 0) + 2,
      );
      exportReport.wcagCoverage = accessLensWorkflow.coverage(
        exportReport,
        scanPolicy.staleDays,
      );
      rescanFeedback = null;
      if (
        previous.exportReport &&
        previous.exportFilename === exportFilename &&
        comparison
      ) {
        const queues = reviewTasks(),
          queue = Object.keys(queues).find((key) =>
            queues[key].some((task) => task.key === priorReview.key),
          );
        let position =
          "The previous task is no longer in its queue. Continue with the remaining tasks.";
        if (queue) {
          reviewQueue = queue;
          reviewKey = priorReview.key;
          const task = queues[queue].find((item) => item.key === reviewKey),
            index = task.nodes.findIndex(
              (node) =>
                JSON.stringify(node.target) ===
                JSON.stringify(priorReview.target),
            );
          reviewElement = Math.max(0, index);
          position =
            index >= 0
              ? "Returned to the same recorded element location. Verify its identity if the DOM was reordered."
              : task.nodes.length
                ? "The previous element location is no longer in this task; showing its first remaining element."
                : "Returned to the previous criterion or recovery task.";
        }
        rescanFeedback = {
          new: comparison.new.length,
          remaining: comparison.remaining.length,
          noLongerDetected: comparison.noLongerDetected.length,
          revalidation: exportReport.wcagCoverage.criteria.filter(
            (criterion) => criterion.status === "needs-revalidation",
          ).length,
          position,
        };
      }
      if (usabilitySession && !usabilitySession.finishedAt) {
        measureReviewEvent("completed-scans");
        usabilitySession.counts["scan-duration-ms"] =
          (usabilitySession.counts["scan-duration-ms"] || 0) +
          Math.round(performance.now() - scanClock);
      }
      // Fully constructed/restored evidence commits here.
      scanController = null;
      cancelScanButton.hidden = true;
      completedStateSlot = stateSlot.value;
      exportReport.comparison = comparison;
      const stateInfo = exportReport.pageState;
      workflowStatus.textContent +=
        ` State ${stateSlot.value}: ${stateInfo.dialogs} dialogs, ${stateInfo.selectedTabs} selected tabs, ${stateInfo.expandedControls} expanded controls. ` +
        (comparison
          ? `${comparison.new.length} new, ${comparison.remaining.length} still present, ${comparison.noLongerDetected.length} no longer detected.`
          : "First scan of this state.");
      if (exportReport.completeness.status === "limited")
        workflowStatus.textContent += ` Limited scope: ${exportReport.completeness.excludedFrames} excluded frames; ${exportReport.completeness.hiddenTabPanels} hidden tab panels need separate scans.`;
      if (
        exportReport.completeness.assetPreloadStatus === "failed" ||
        exportReport.completeness.mediaMetadataUnavailable
      )
        workflowStatus.textContent +=
          " Some stylesheet/media assets could not be preloaded; related checks need review.";
      if (!automatic) {
        try {
          await remember();
        } catch {
          workflowStatus.textContent +=
            " Could not remember history across sessions.";
        }
      }
      await refreshSitemap(!automatic);
      if (disposed) return;
      await loadSamplingFamilies();
      $("#meta").textContent =
        `${location.hostname || "Local page"} · ${new Date(results.timestamp).toLocaleTimeString()} · ${results.testEngine.name} ${results.testEngine.version}`;
      render();
      $("#export").disabled = false;
      watchScanFreshness(Boolean(automatic));
      if (automatic) {
        scanNotice.hidden = true;
        scanNotice.textContent =
          "Showing the completed automatic scan from " +
          new Date(exportReport.scannedAt).toLocaleString() +
          ". Choose Scan page to run a fresh scan.";
        saveStatus.textContent = automatic.queued
          ? "Automatic scan results are queued locally for saving."
          : "Showing saved automatic scan results.";
      } else await saveReport(true);
    } catch (error) {
      const cancelled = controller.signal.aborted;
      let attemptRecorded = false;
      if (manualAttempt && globalThis.chrome?.runtime?.id) {
        try {
          const recorded = await accessLensFeatures.sendRuntime({
            type: "access-lens-sitemap",
            site: manualAttempt.site,
            update: {
              ...manualAttempt,
              status: cancelled
                ? "interrupted"
                : scanPolicy.excluded
                  ? "excluded"
                  : "failed",
            },
          });
          attemptRecorded = Boolean(recorded && !recorded.error);
        } catch {
          /* The extension may have been reloaded. */
        }
      }
      if (cancelled) {
        ({
          report,
          exportReport,
          exportFilename,
          currentBaseline,
          activeSession,
          comparison,
          scanPolicy,
          manualAttempt,
        } = previous);
        if (previous.identity === undefined)
          delete globalThis.accessLensIdentity;
        else globalThis.accessLensIdentity = previous.identity;
        if (!disposed) {
          stateSlot.value = previous.stateSlot;
          $("#meta").textContent = previous.meta;
          workflowStatus.textContent = previous.workflow;
          if (report) render();
          else
            $(".results").textContent =
              "No completed scan is available. Start a new scan when ready.";
          $("#export").disabled = !exportReport;
          scanNotice.hidden = false;
          scanNotice.textContent = exportReport
            ? `Scan cancelled. Showing the last completed scan for ${exportReport.pagePath}, recorded ${exportReport.scannedAt}.`
            : "Scan cancelled. No completed scan was replaced.";
          if (extensionContext && !attemptRecorded)
            scanNotice.textContent +=
              " The interrupted attempt could not be recorded; reconnect the extension before retrying.";
        }
        return;
      }
      if (!disposed)
        $(".results").textContent = accessLensFeatures.contextInvalid(error)
          ? "The extension was reloaded. Refresh this webpage to reconnect the inspector."
          : `Scan failed: ${error.message}. Try reloading the page.`;
    } finally {
      if (scanController === controller) scanController = null;
      if (!disposed) {
        scanProgressPanel.hidden = true;
        scanMode.disabled = false;
        $("#scan").disabled = false;
        stateSlot.disabled = false;
        viewSelect.disabled = false;
        findingFilter.disabled = false;
        cancelScanButton.hidden = true;
      }
    }
  }
  $("#scan").onclick = scan;
  $("#markers").onchange = position;
  function setReviewConflict(response, snapshot, filename) {
    if (snapshot !== exportReport || filename !== exportFilename) return;
    reviewConflict = null;
    resolveReviewButton.hidden = true;
    if (
      !["REVIEW_CONFLICT", "REVIEW_CONFLICT_CHANGED"].includes(
        response?.code,
      ) ||
      !response.conflict
    )
      return;
    try {
      const conflict = accessLensReviewConflict(response.conflict);
      if (
        conflict.scanId !== snapshot.scanId ||
        !accessLensConflictSubject(snapshot, conflict)
      )
        return;
      reviewConflict = { conflict, filename, address: location.href };
      resolveReviewButton.hidden = false;
    } catch {
      /* Unsupported conflicts remain visible save errors. */
    }
  }
  async function saveMetadata(snapshot) {
    return {
      ...manualAttempt,
      ...(await accessLensFeatures.scanMetadata(
        snapshot,
        scanPolicy.staleDays,
      )),
      state: snapshot.pageState.key,
      violations: snapshot.results.violations.reduce(
        (sum, rule) => sum + rule.nodes.length,
        0,
      ),
      review: snapshot.results.incomplete.reduce(
        (sum, rule) => sum + rule.nodes.length,
        0,
      ),
      manualFailures:
        Object.values(snapshot.manualChecks || {}).filter(
          (check) =>
            check.status === "fail" ||
            check.elementReviews?.some(
              (review) =>
                review.scanId === snapshot.scanId && review.status === "fail",
            ),
        ).length +
        (snapshot.keyboardTest?.assessment?.status === "fail" ? 1 : 0),
    };
  }
  function openReviewConflict() {
    if (
      !reviewConflict ||
      resolvingReview ||
      scanController ||
      keyboardController ||
      spacingController ||
      discoveryRunning
    )
      return;
    const context = structuredClone(reviewConflict),
      snapshot = exportReport;
    const conflict = context.conflict,
      dialog = document.createElement("dialog");
    dialog.id = "reviewConflictDialog";
    dialog.setAttribute("aria-label", "Confirm a new review decision");
    dialog.style.cssText =
      "pointer-events:auto;max-width:520px;max-height:85vh;overflow:auto;border:2px solid #52657d;border-radius:8px;padding:20px;color:#172b46;background:white;font:14px/1.5 system-ui";
    const heading = document.createElement("h2");
    heading.textContent = "Confirm a new review decision";
    dialog.append(heading);
    const subject = document.createElement("p");
    subject.textContent =
      conflict.kind === "criterion"
        ? `Manual check ${conflict.checkId}`
        : conflict.kind === "element"
          ? `Element review for ${conflict.checkId}: ${conflict.target.join(" → ")}`
          : conflict.kind === "finding-verification"
            ? `Finding confirmation ${conflict.findingId}`
            : `Keyboard assessment ${conflict.runId}`;
    dialog.append(subject);
    const explanation = document.createElement("p");
    explanation.textContent = `${conflict.cause === "source-changed" ? "A saved decision changed; review the updated records. " : ""}Both shown decisions remain in history. Choose a status and explicitly confirm a new decision using the auditor currently configured in Settings (or unknown attribution). This does not authenticate identity or approve other checks.`;
    dialog.append(explanation);
    for (const [label, record] of [
      ["This submission", conflict.incoming],
      ["Existing submission", conflict.previous],
    ]) {
      const row = document.createElement("p");
      row.textContent = `${label}: ${record.status} · ${record.checkedAt} · ${record.attribution ? `${record.attribution.firstName} ${record.attribution.lastName} (self-declared)` : "Unknown auditor"}`;
      dialog.append(row);
    }
    const label = document.createElement("label");
    label.textContent = "New decision ";
    const choice = document.createElement("select");
    choice.id = "conflictDecision";
    const options =
      conflict.kind === "finding-verification"
        ? [
            ["verified-fixed", "Verified fixed"],
            ["withdrawn", "Withdraw confirmation"],
          ]
        : conflict.kind === "keyboard-assessment"
          ? [
              ["not-reviewed", "Not reviewed"],
              ["pass", "Pass"],
              ["fail", "Fail"],
            ]
          : [
              ["not-tested", "Not tested"],
              ["pass", "Pass"],
              ["fail", "Fail"],
              ...(!conflict.checkId.startsWith("scope-")
                ? [["not-applicable", "Not Applicable"]]
                : []),
            ];
    for (const [value, text] of [["", "Choose a new decision"], ...options]) {
      const option = document.createElement("option");
      option.value = value;
      option.textContent = text;
      choice.append(option);
    }
    label.append(choice);
    dialog.append(label);
    const naLabel = document.createElement("label");
    naLabel.style.marginBlock = "12px";
    naLabel.hidden = true;
    const na = document.createElement("input");
    na.type = "checkbox";
    na.id = "conflictNotApplicable";
    naLabel.append(
      na,
      document.createTextNode(
        conflict.kind === "element"
          ? " I confirm Not Applicable for this element and criterion only."
          : " I have confirmed this check is Not Applicable in the evaluated scope.",
      ),
    );
    dialog.append(naLabel);
    const message = document.createElement("p");
    message.id = "conflictResolutionStatus";
    message.setAttribute("role", "alert");
    dialog.append(message);
    const confirm = document.createElement("button");
    confirm.id = "confirmReviewResolution";
    confirm.textContent = "Confirm new decision";
    confirm.disabled = true;
    const cancel = document.createElement("button");
    cancel.textContent = "Cancel";
    cancel.id = "cancelReviewResolution";
    dialog.append(confirm, cancel);
    const update = () => {
      naLabel.hidden = choice.value !== "not-applicable";
      confirm.disabled =
        !choice.value || (choice.value === "not-applicable" && !na.checked);
    };
    choice.onchange = () => {
      na.checked = false;
      update();
    };
    na.onchange = update;
    const dismiss = () => {
      dialog.close();
      dialog.remove();
      if (!disposed) resolveReviewButton.focus({ preventScroll: true });
    };
    cancel.onclick = dismiss;
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault();
      if (!resolvingReview) dismiss();
    });
    confirm.onclick = async () => {
      if (resolvingReview || globalThis.__accessLensScanLock) {
        message.textContent = "Wait for the current scan or test to finish.";
        return;
      }
      if (
        snapshot !== exportReport ||
        context.filename !== exportFilename ||
        context.address !== location.href
      ) {
        message.textContent =
          "The page or scan changed. Cancel and save again to load the current conflict.";
        return;
      }
      resolvingReview = true;
      globalThis.__accessLensScanLock = true;
      const controls = [$("#scan"), $("#export"), viewSelect, stateSlot],
        disabled = controls.map((control) => control.disabled);
      controls.forEach((control) => {
        control.disabled = true;
      });
      [choice, na, confirm, cancel].forEach((control) => {
        control.disabled = true;
      });
      message.textContent = "Recording a new confirmation…";
      try {
        const response = await accessLensFeatures.sendRuntime({
          type: "access-lens-review-resolve",
          report: snapshot,
          filename: context.filename,
          conflict,
          status: choice.value,
          notApplicableConfirmed: na.checked,
          metadata: await saveMetadata(snapshot),
        });
        if (
          disposed ||
          snapshot !== exportReport ||
          context.filename !== exportFilename
        )
          return;
        if (!response?.confirmedReport) {
          setReviewConflict(response, snapshot, context.filename);
          message.textContent =
            response?.error ||
            "The new confirmation was not recorded. Check Settings and retry.";
          return;
        }
        const confirmed = response.confirmedReport;
        if (
          confirmed.scanId !== snapshot.scanId ||
          confirmed.scannedAt !== snapshot.scannedAt
        )
          throw new Error();
        for (const [id, record] of Object.entries(confirmed.manualChecks || {}))
          activeSession.checklist[id] = accessLensWorkflow.mergeReview(
            activeSession.checklist[id],
            record,
          );
        snapshot.manualChecks = activeSession.checklist;
        if (confirmed.findingVerifications) {
          activeSession.findingVerifications =
            accessLensWorkflow.mergeVerifications(
              activeSession.findingVerifications,
              confirmed.findingVerifications,
            );
          snapshot.findingVerifications = activeSession.findingVerifications;
        }
        if (confirmed.keyboardTest)
          snapshot.keyboardTest = confirmed.keyboardTest;
        if (response.review?.checklist)
          for (const [id, record] of Object.entries(response.review.checklist))
            activeSession.checklist[id] = accessLensWorkflow.mergeReview(
              activeSession.checklist[id],
              record,
            );
        if (response.review?.findingVerifications)
          snapshot.findingVerifications = activeSession.findingVerifications =
            accessLensWorkflow.mergeVerifications(
              snapshot.findingVerifications,
              response.review.findingVerifications,
            );
        if (response.review?.keyboardTest)
          snapshot.keyboardTest = response.review.keyboardTest;
        applySavedTooltipChecks(snapshot, response.review?.tooltipChecks);
        snapshot.wcagCoverage = accessLensWorkflow.coverage(
          snapshot,
          scanPolicy.staleDays,
        );
        setReviewConflict(response, snapshot, context.filename);
        saveStatus.textContent = `New confirmation preserved with its own attribution and timestamp. ${response.error || (response.saved ? "JSON saved." : "Evidence retained locally.")}`;
        retry.hidden = !response.error;
        dismiss();
        render();
        updateSummary();
        await remember();
        await refreshSitemap(true);
      } catch {
        if (!disposed)
          message.textContent =
            "Could not complete confirmation. Check local evidence history and retry saving.";
      } finally {
        resolvingReview = false;
        globalThis.__accessLensScanLock = false;
        if (!disposed)
          controls.forEach((control, index) => {
            control.disabled = disabled[index];
          });
        [choice, na, cancel].forEach((control) => {
          control.disabled = false;
        });
        update();
        if (!disposed && !dialog.isConnected)
          (resolveReviewButton.hidden
            ? $("#export")
            : resolveReviewButton
          ).focus({ preventScroll: true });
      }
    };
    root.append(dialog);
    dialog.showModal();
    choice.focus();
  }
  function applySavedTooltipChecks(snapshot, checks) {
    if (!checks?.length) return;
    const runs = checks.map(accessLensTooltipInteraction);
    if (runs.some((check) => check.scanId !== snapshot.scanId))
      throw new Error("Saved tooltip evidence belongs to another scan.");
    snapshot.supplementalChecks = {
      ...(snapshot.supplementalChecks || {}),
      checks: [
        ...(snapshot.supplementalChecks?.checks || []).filter(
          (check) => check.id !== "tooltip-interaction",
        ),
        ...accessLensMergeTooltipInteractions(
          (snapshot.supplementalChecks?.checks || []).filter(
            (check) => check.id === "tooltip-interaction",
          ),
          runs,
        ),
      ],
    };
  }
  async function saveReport(automatic = false, decisionsChanged = false) {
    if (!exportReport) return;
    exportReport.wcagCoverage = accessLensWorkflow.coverage(
      exportReport,
      scanPolicy.staleDays,
    );
    const snapshot = exportReport;
    const filename = exportFilename;
    retry.hidden = true;
    try {
      if (extensionContext && !globalThis.chrome?.runtime?.id)
        throw new Error("EXTENSION_CONTEXT_UNAVAILABLE");
      const metadata = await saveMetadata(snapshot);
      // Direct script injection is used by the browser tests; installed extensions use the worker.
      const response = globalThis.chrome?.runtime?.id
        ? await accessLensFeatures.sendRuntime({
            type: "access-lens-save",
            report: snapshot,
            filename,
            automatic,
            decisionsChanged,
            metadata,
          })
        : automatic
          ? { skipped: true }
          : { download: true };
      if (disposed) return;
      if (!response) throw new Error();
      setReviewConflict(response, snapshot, filename);
      if (
        response.review &&
        snapshot === exportReport &&
        filename === exportFilename
      ) {
        for (const [id, check] of Object.entries(
          response.review.checklist || {},
        ))
          activeSession.checklist[id] = accessLensWorkflow.mergeReview(
            activeSession.checklist[id],
            check,
          );
        snapshot.manualChecks = activeSession.checklist;
        if (response.review.findingVerifications) {
          activeSession.findingVerifications =
            accessLensWorkflow.mergeVerifications(
              activeSession.findingVerifications,
              response.review.findingVerifications,
            );
          snapshot.findingVerifications = activeSession.findingVerifications;
        }
        if (
          response.review.keyboardTest &&
          (!snapshot.keyboardTest ||
            Date.parse(response.review.keyboardTest.startedAt) >=
              Date.parse(snapshot.keyboardTest.startedAt))
        )
          snapshot.keyboardTest = response.review.keyboardTest;
        applySavedTooltipChecks(snapshot, response.review.tooltipChecks);
        snapshot.wcagCoverage = accessLensWorkflow.coverage(
          snapshot,
          scanPolicy.staleDays,
        );
        if (
          view === "Wizard" ||
          view === "Manual" ||
          view === "Keyboard test" ||
          view === "Additional checks"
        )
          render();
      }
      if (response.queued) {
        measureReviewEvent("queued-saves");
        saveStatus.textContent = `JSON queued locally for retry. ${response.error || "Restore folder access in Settings."}`;
        retry.hidden = false;
        await refreshSitemap();
        return response;
      }
      if (response.error) {
        measureReviewEvent("save-errors");
        saveStatus.textContent = `Could not save JSON. ${response.error}`;
        retry.hidden = false;
        return response;
      }
      if (response.skipped && decisionsChanged)
        saveStatus.textContent =
          "Review preserved in local evidence history. Export preserved evidence or choose a folder in Settings to archive it.";
      if (response?.saved) {
        measureReviewEvent("folder-saves");
        saveStatus.textContent = automatic
          ? "JSON auto saved to your selected folder."
          : "JSON saved to your selected folder.";
        // The report saved, but its history snapshot stayed in local staging.
        if (response.archive?.ok === false)
          saveStatus.textContent += ` History snapshot was not archived; it was kept locally. ${response.archive.error || ""}`;
        saveDetail.textContent = `Last successful save: ${new Date().toLocaleString()} · ${filename}`;
      } else if (response?.download) {
        measureReviewEvent("report-download-requests");
        const url = URL.createObjectURL(
          new Blob([JSON.stringify(snapshot, null, 2)], {
            type: "application/json",
          }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 10000);
        saveStatus.textContent = "JSON sent to browser downloads.";
        saveDetail.textContent = `Last download requested: ${new Date().toLocaleString()} · ${filename}. Check browser downloads for completion.`;
      }
      return response;
    } catch (error) {
      measureReviewEvent("save-errors");
      if (!disposed) {
        saveStatus.textContent = accessLensFeatures.contextInvalid(error)
          ? "Could not save JSON. The extension was reloaded. Refresh this webpage to reconnect."
          : "Could not save JSON. Check folder access and available disk space in Settings, then retry.";
        retry.hidden = false;
      }
    }
  }
  $("#export").onclick = () => saveReport();
  function close() {
    if (processJourney?.active || processJourney?.replaying)
      journeyMessage("stop").catch(() => {});
    document.removeEventListener("click", journeyClick, true);
    document.removeEventListener("input", journeyInput, true);
    restoreBrowserZoom().catch(() => {});
    globalThis.accessLensChecks?.restorePreview?.();
    tooltipPairDialog?.close();
    cancelControlDiscovery();
    tooltipController?.abort();
    scanController?.abort();
    spacingController?.abort();
    keyboardController?.abort();
    if (keyboardToken)
      keyboardMessage("end", { token: keyboardToken }).catch(() => {});
    disposed = true;
    reviewAssistWatcher?.cancel();
    clearTimeout(followupTimer);
    followupChanges.clear();
    followupBaseline = null;
    document.removeEventListener("pointerdown", rememberFollowupTrigger, true);
    document.removeEventListener("keydown", rememberFollowupTrigger, true);
    freshnessObserver.disconnect();
    clearInterval(freshnessTimer);
    window.removeEventListener("input", onFreshnessInput, true);
    window.removeEventListener("change", onFreshnessInput, true);
    statusObserver.disconnect();
    cancelAnimationFrame(frame);
    window.removeEventListener("scroll", position, true);
    window.removeEventListener("resize", position);
    window.removeEventListener("pagehide", onPageHide);
    host.remove();
    delete globalThis.__accessLens;
  }
  $('[aria-label="Close analyzer"]').onclick = close;
  globalThis.__accessLens = () => {
    if (scanController) cancelScan();
    else close();
  };
  window.addEventListener("scroll", position, true);
  window.addEventListener("resize", position);
  const onPageHide = async () => {
    reviewAssistWatcher?.cancel();
    clearTimeout(followupTimer);
    followupChanges.clear();
    restoreBrowserZoom().catch(() => {});
    globalThis.accessLensChecks?.restorePreview?.();
    cancelControlDiscovery();
    scanController?.abort();
    tooltipController?.abort();
    spacingController?.abort();
    keyboardController?.abort();
    if (keyboardToken)
      keyboardMessage("end", { token: keyboardToken }).catch(() => {});
    try {
      if (
        manualAttempt &&
        $("#scan").disabled &&
        globalThis.chrome?.runtime?.id
      )
        await accessLensFeatures.sendRuntime({
          type: "access-lens-sitemap",
          site: manualAttempt.site,
          update: { ...manualAttempt, status: "interrupted" },
        });
    } catch {
      /* Reloaded extensions cannot receive final page messages. */
    }
  };
  window.addEventListener("pagehide", onPageHide);
  scan();
})();
