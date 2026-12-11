// One explicitly selected tooltip trigger. No clicks, typing or arbitrary CDP commands.
globalThis.accessLensTooltipDriver = {
  session: null,
  bind(target, selectedPopupTarget = null) {
    let scope = document,
      trigger;
    for (const selector of target) {
      trigger = scope.querySelector(selector);
      if (!trigger) return null;
      scope = trigger.shadowRoot || trigger;
    }
    const root = trigger.getRootNode(),
      description = trigger.getAttribute("aria-describedby") || "";
    if (
      !selectedPopupTarget &&
      (description.length > 4000 || description.trim().split(/\s+/).length > 20)
    )
      return null;
    const popups = selectedPopupTarget
      ? []
      : [
          ...new Set(
            description
              .trim()
              .split(/\s+/)
              .map((id) => root.getElementById?.(id))
              .filter(
                (node) =>
                  node &&
                  (node.getAttribute("role") || "")
                    .trim()
                    .split(/\s+/)
                    .includes("tooltip"),
              ),
          ),
        ];
    let popup;
    if (selectedPopupTarget) {
      let scope = document;
      for (const selector of selectedPopupTarget) {
        popup = scope.querySelector(selector);
        if (!popup) return null;
        scope = popup.shadowRoot || popup;
      }
    } else {
      if (popups.length !== 1) return null;
      popup = popups[0];
    }
    const forbidden = (node) => {
      if (
        !node ||
        node.ownerDocument !== document ||
        [
          "html",
          "head",
          "body",
          "iframe",
          "frame",
          "script",
          "style",
          "noscript",
          "template",
          "link",
          "meta",
          "title",
        ].includes(node.localName)
      )
        return true;
      for (
        let current = node;
        current;
        current = current.parentElement || current.getRootNode().host
      ) {
        if (
          current.id === "access-lens-extension" ||
          current.localName === "head"
        )
          return true;
      }
      return false;
    };
    if (forbidden(trigger) || forbidden(popup) || trigger === popup)
      return null;
    const locate = (element) => {
      const safe = new Set(
        "html body main header footer nav section article aside div span p a button input select option textarea label img svg ul ol li table thead tbody tr th td h1 h2 h3 h4 h5 h6 form fieldset legend video audio iframe dialog details summary canvas".split(
          " ",
        ),
      );
      const parts = [];
      while (element?.nodeType === 1) {
        const tag = safe.has(element.localName) ? element.localName : "*";
        parts.unshift(
          tag +
            ":nth-child(" +
            ((element.parentNode?.children
              ? [...element.parentNode.children].indexOf(element)
              : 0) +
              1) +
            ")",
        );
        if (element.parentElement) element = element.parentElement;
        else {
          const host = element.getRootNode().host;
          return host
            ? [...locate(host), parts.join(" > ")]
            : [parts.join(" > ")];
        }
      }
      return [];
    };
    return {
      trigger,
      popup,
      explicitPair: Boolean(selectedPopupTarget),
      doc: document,
      locate,
      target,
      popupTarget: locate(popup),
    };
  },
  inspect() {
    const visible = (node) => {
      const box = node.getBoundingClientRect();
      if (!node.isConnected || !box.width || !box.height) return false;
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
    const point = (node) => {
      const box = node.getBoundingClientRect();
      return {
        x: box.left + box.width / 2,
        y: box.top + Math.min(12, box.height / 2),
      };
    };
    const root = this.trigger.getRootNode(),
      description = this.trigger.getAttribute("aria-describedby") || "";
    const associated =
      description.length <= 4000
        ? [
            ...new Set(
              description
                .trim()
                .split(/\s+/)
                .slice(0, 20)
                .map((id) => root.getElementById?.(id))
                .filter(
                  (node) =>
                    node &&
                    (node.getAttribute("role") || "")
                      .trim()
                      .split(/\s+/)
                      .includes("tooltip"),
                ),
            ),
          ]
        : [];
    const associationValid =
      this.explicitPair ||
      (description.trim().split(/\s+/).length <= 20 &&
        associated.length === 1 &&
        associated[0] === this.popup);
    let focused = document.activeElement;
    while (focused?.shadowRoot?.activeElement)
      focused = focused.shadowRoot.activeElement;
    const hit = (node, at) => {
      let found = document.elementFromPoint(at.x, at.y);
      while (
        found?.shadowRoot?.elementFromPoint(at.x, at.y) &&
        found.shadowRoot.elementFromPoint(at.x, at.y) !== found
      )
        found = found.shadowRoot.elementFromPoint(at.x, at.y);
      return found === node || node.contains(found);
    };
    return {
      popupTarget: this.popupTarget,
      triggerHit: hit(this.trigger, point(this.trigger)),
      popupHit: hit(this.popup, point(this.popup)),
      valid:
        this.doc === document &&
        this.trigger.isConnected &&
        this.popup.isConnected &&
        associationValid &&
        JSON.stringify(this.locate(this.trigger)) ===
          JSON.stringify(this.target) &&
        JSON.stringify(this.locate(this.popup)) ===
          JSON.stringify(this.popupTarget),
      available: document.visibilityState === "visible" && document.hasFocus(),
      popupVisible: visible(this.popup),
      triggerFocused: focused === this.trigger,
      triggerConnected: this.trigger.isConnected,
      triggerPoint: point(this.trigger),
      popupPoint: point(this.popup),
      width: innerWidth,
      height: innerHeight,
    };
  },
  async preserve(session, final = false) {
    const check = accessLensTooltipInteraction(session.check);
    if (session.deferSnapshot) return check;
    // Compact checkpoints survive worker interruption without copying large payloads per sample.
    await accessLensSettings.write(
      {
        filename: session.filename,
        sourceSnapshotId: session.sourceSnapshotId,
        check,
        finalized: false,
      },
      "tooltip-last-run",
    );
    if (final) {
      const report = structuredClone(session.report);
      // Preserve this actual submission even if its clock rank is older or tied.
      // Current projections/merges choose latest; immutable history must not drop an attempt.
      report.supplementalChecks.checks = report.supplementalChecks.checks
        .filter(
          (item) =>
            item.id !== "tooltip-interaction" ||
            JSON.stringify(item.target) !== JSON.stringify(check.target),
        )
        .concat(check);
      report.wcagCoverage = accessLensWorkflow.coverage(
        report,
        session.staleDays,
      );
      await accessLensSettings.retainSnapshot(report, session.filename);
      await accessLensSettings.write(
        {
          filename: session.filename,
          sourceSnapshotId: session.sourceSnapshotId,
          check,
          finalized: true,
        },
        "tooltip-last-run",
      );
    }
    return check;
  },
  async recover() {
    const stored = await accessLensSettings.read("tooltip-last-run");
    if (!stored.check || stored.finalized || this.session) return stored;
    const check = accessLensTooltipInteraction(stored.check);
    if (check.reason === "checkpoint") {
      check.status = "interrupted";
      check.reason = "browser-or-worker-restarted";
    }
    let report = Object.values(
      await accessLensSettings.retainedSnapshots(),
    ).find(
      (entry) =>
        entry.id === stored.sourceSnapshotId &&
        entry.filename === stored.filename,
    )?.report;
    const settings = await accessLensSettings.read();
    if (!report && settings.directory) {
      const archive = await accessLensSettings.archivedFindingReports(
        stored.filename,
        settings,
      );
      for (const candidate of archive.reports)
        if (
          (
            await accessLensSettings.snapshotIdentity(
              candidate,
              stored.filename,
            )
          ).id === stored.sourceSnapshotId
        ) {
          report = candidate;
          break;
        }
    }
    if (!report)
      throw new Error(
        "Tooltip checkpoint needs its original evidence. Restore the selected evidence folder before starting another test.",
      );
    await this.preserve(
      { ...stored, check, report, staleDays: settings.staleDays },
      true,
    );
    return { ...stored, check, finalized: true };
  },
  stop(reason = "stopped-by-user") {
    const session = this.session;
    if (!session) return;
    session.reason ||= reason;
    session.interrupt();
    if (!session.running && !session.preparing)
      this.finish(session).catch(() => {});
  },
  async finish(session) {
    if (session.ending) return session.ending;
    session.ending = (async () => {
      clearTimeout(session.timer);
      if (session.reason || session.check.reason === "checkpoint") {
        session.check.status = "interrupted";
        session.check.reason = session.reason || "preparation-canceled";
      }
      session.check.finishedAt = new Date().toISOString();
      try {
        return await this.preserve(session, true);
      } finally {
        if (session.attached) {
          await chrome.debugger
            .sendCommand(
              { tabId: session.tabId },
              "Runtime.releaseObjectGroup",
              { objectGroup: session.group },
            )
            .catch(() => {});
          await chrome.debugger
            .detach({ tabId: session.tabId })
            .catch(() => {});
        }
        if (this.session === session) this.session = null;
      }
    })();
    return session.ending;
  },
  async handle(message, sender) {
    if (!sender.tab?.id || sender.frameId !== 0 || !sender.documentId)
      return { error: "Tooltip testing requires the top-level page." };
    if (!/^access-lens-[a-f0-9]{64}\.json$/.test(message.filename || ""))
      return { error: "Scan this page again first." };
    if (message.action === "suggestions") {
      const report = accessLensSettings.normalizeEvidence(message.report),
        address = new URL(sender.url);
      address.username = "";
      address.password = "";
      address.search = "";
      address.hash = "";
      if (
        report.pagePath !== address.href ||
        accessLensFeatures.policy(await accessLensSettings.read(), sender.url)
          .excluded
      )
        return {
          error: "Scan the current allowed page before loading suggestions.",
        };
      return accessLensSettings.tooltipPairSuggestions(
        message.filename,
        report,
        message.includeArchive === true,
      );
    }
    if (message.action === "latest") {
      const stored = await this.recover();
      return stored.filename === message.filename
        ? { check: stored.check }
        : {};
    }
    if (message.action === "begin") {
      if (globalThis.accessLensDialogDriver?.session)
        return { error: "Dialog testing is running." };
      if (globalThis.accessLensStateContrastDriver?.session)
        return { error: "State contrast testing is running." };
      if (globalThis.accessLensReflowDriver?.session)
        return { error: "Reflow testing is running. Wait for it to finish." };
      const busy = () =>
        this.session ||
        globalThis.accessLensKeyboardDriver?.session ||
        globalThis.accessLensControlDiscoveryDriver?.session;
      if (busy())
        return {
          error:
            "Another debugger test is running. Stop it before tooltip testing.",
        };
      try {
        await this.recover();
      } catch {
        return {
          error:
            "Earlier tooltip observations could not be preserved. Restore evidence-folder access or archive staged evidence before retrying.",
          code: "TOOLTIP_RECOVERY_BLOCKED",
        };
      }
      const settings = await accessLensSettings.read();
      if (accessLensFeatures.policy(settings, sender.url).excluded)
        return { error: "This page is excluded in Settings." };
      if (!(await chrome.permissions.contains({ permissions: ["debugger"] })))
        return { error: "Browser debugger access is unavailable." };
      const report = accessLensSettings.normalizeEvidence(message.report);
      const address = new URL(sender.url);
      address.username = "";
      address.password = "";
      address.search = "";
      address.hash = "";
      if (
        report.pagePath !== address.href ||
        !Number.isFinite(Date.parse(report.scannedAt)) ||
        Date.parse(report.scannedAt) > Date.now() ||
        !Array.isArray(report.supplementalChecks?.checks)
      )
        return { error: "Scan this page again before tooltip testing." };
      const now = new Date().toISOString(),
        runId = crypto.randomUUID();
      const target = accessLensElementReviews([
        {
          reviewId: runId,
          scanId: report.scanId,
          target: message.target,
          status: "not-tested",
          checkedAt: now,
          attribution: null,
        },
      ])[0].target;
      const explicit = message.selectionSource === "auditor-selected-pair";
      if (
        message.selectionSource !== undefined &&
        !["declared-association", "auditor-selected-pair"].includes(
          message.selectionSource,
        )
      )
        return { error: "Unsupported tooltip selection." };
      if (
        explicit
          ? message.pairConfirmed !== true || !message.popupTarget
          : message.popupTarget !== undefined ||
            message.pairConfirmed !== undefined
      )
        return {
          error: "Confirm both elements of the custom pair before preparation.",
        };
      const selectedPopupTarget = explicit
        ? accessLensElementReviews([
            {
              reviewId: runId,
              scanId: report.scanId,
              target: message.popupTarget,
              status: "not-tested",
              checkedAt: now,
              attribution: null,
            },
          ])[0].target
        : null;
      if (
        explicit &&
        JSON.stringify(target) === JSON.stringify(selectedPopupTarget)
      )
        return { error: "Select different trigger and popup elements." };
      if (
        !explicit &&
        !report.supplementalChecks.checks
          .find((item) => item.id === "tooltip-content")
          ?.observations.some(
            (node) =>
              node.measurements.tooltipTriggerReference &&
              node.measurements.singleTooltipReference &&
              node.measurements.rendered &&
              JSON.stringify(node.target) === JSON.stringify(target),
          )
      )
        return {
          error:
            "Select a rendered trigger from the current passive tooltip evidence.",
        };
      const existingRuns = report.supplementalChecks.checks.filter(
        (item) => item.id === "tooltip-interaction",
      );
      if (
        existingRuns.length >= 100 &&
        !existingRuns.some(
          (item) => JSON.stringify(item.target) === JSON.stringify(target),
        )
      )
        return {
          error:
            "This scan already has 100 active tooltip trigger results. Start a new scan before adding another trigger.",
          code: "TOOLTIP_TRIGGER_LIMIT",
        };
      if (
        existingRuns.some(
          (item) =>
            JSON.stringify(item.target) === JSON.stringify(target) &&
            Date.parse(item.finishedAt) >= Date.now(),
        )
      )
        return {
          error:
            "Check the computer clock: a new tooltip test must start after the recorded result for this trigger.",
          code: "TOOLTIP_CLOCK_CONFLICT",
        };
      const deferSnapshot = message.deferSnapshot === true;
      const sourceSnapshotId = deferSnapshot
        ? null
        : await accessLensSettings.retainSnapshot(report, message.filename);
      const attribution = await accessLensSettings.auditor();
      if (busy()) return { error: "Another debugger test is running." };
      const session = {
        preparing: true,
        tabId: sender.tab.id,
        documentId: sender.documentId,
        filename: message.filename,
        token: crypto.randomUUID(),
        group: "access-lens-tooltip-" + runId,
        report,
        sourceSnapshotId,
        staleDays: settings.staleDays,
        deferSnapshot,
        check: {
          id: "tooltip-interaction",
          name: "Tooltip interaction observations",
          runId,
          scanId: report.scanId,
          recordedAt: now,
          finishedAt: now,
          status: "limited",
          reason: "checkpoint",
          criteria: ["1.4.13"],
          target,
          popupTarget: selectedPopupTarget,
          selectionSource: explicit
            ? "auditor-selected-pair"
            : "declared-association",
          observations: [],
          windowMs: 3000,
          initialPopupVisible: null,
          reviewRequired: true,
          completeEnumeration: false,
          attribution,
        },
      };
      session.interrupted = new Promise((resolve) => {
        session.interrupt = resolve;
      });
      this.session = session;
      session.timer = setTimeout(() => this.stop("time-limit"), 90000);
      try {
        await this.preserve(session);
        await chrome.debugger.attach({ tabId: session.tabId }, "1.3");
        session.attached = true;
        if (session.reason) throw new Error();
        const preparingCommand = async (method, params) => {
          const value = await Promise.race([
            chrome.debugger.sendCommand(
              { tabId: session.tabId },
              method,
              params,
            ),
            session.interrupted,
          ]);
          if (session.reason) throw new Error();
          return value;
        };
        await preparingCommand("Page.enable");
        const result = await preparingCommand("Runtime.evaluate", {
          expression:
            "(" +
            this.bind.toString().replace(/^bind\(/, "function(") +
            ")(" +
            JSON.stringify(target) +
            "," +
            JSON.stringify(selectedPopupTarget) +
            ")",
          objectGroup: session.group,
        });
        if (!result.result?.objectId) throw new Error();
        session.objectId = result.result.objectId;
        const popup = await preparingCommand("Runtime.callFunctionOn", {
          objectId: session.objectId,
          functionDeclaration: "function(){return this.popupTarget;}",
          returnByValue: true,
        });
        session.check.popupTarget = accessLensElementReviews([
          {
            reviewId: runId,
            scanId: report.scanId,
            target: popup.result?.value,
            status: "not-tested",
            checkedAt: now,
            attribution: null,
          },
        ])[0].target;
        if (session.reason) throw new Error();
        session.preparing = false;
        return { token: session.token };
      } catch {
        session.preparing = false;
        session.reason ||= session.attached
          ? "target-unavailable"
          : "driver-unavailable";
        await this.finish(session);
        return {
          error:
            "Could not prepare this tooltip. Check its current trigger, close DevTools, and retry.",
        };
      }
    }
    const session = this.session;
    if (
      !session ||
      session.tabId !== sender.tab.id ||
      session.documentId !== sender.documentId ||
      session.filename !== message.filename ||
      session.token !== message.token
    )
      return { error: "Tooltip session ended. Start a new test." };
    if (message.action === "cancel") {
      this.stop(
        ["preparation-canceled", "time-limit"].includes(message.reason)
          ? message.reason
          : "stopped-by-user",
      );
      return { ok: true };
    }
    if (message.action !== "run" || session.running || session.reason)
      return { error: "Unsupported tooltip action." };
    session.running = true;
    clearTimeout(session.timer);
    session.timer = setTimeout(() => this.stop("time-limit"), 20000);
    const command = async (method, params) => {
      if (session.reason) throw new Error();
      if (chrome.tabs?.get && !(await chrome.tabs.get(session.tabId)).active) {
        session.reason = "page-unavailable";
        throw new Error();
      }
      const result = await Promise.race([
        chrome.debugger.sendCommand({ tabId: session.tabId }, method, params),
        session.interrupted,
      ]);
      if (session.reason) throw new Error();
      return result;
    };
    const read = async () => {
      const result = await command("Runtime.callFunctionOn", {
        objectId: session.objectId,
        functionDeclaration: this.inspect
          .toString()
          .replace(/^inspect\(/, "function("),
        returnByValue: true,
      });
      const state = result.result?.value;
      if (!state?.valid || !state.available) {
        session.reason = state?.valid ? "page-unavailable" : "target-changed";
        throw new Error();
      }
      return state;
    };
    const wait = async (ms) => {
      let timer;
      try {
        await Promise.race([
          new Promise((resolve) => {
            timer = setTimeout(resolve, ms);
          }),
          session.interrupted,
        ]);
        if (session.reason) throw new Error();
      } finally {
        clearTimeout(timer);
      }
    };
    const move = async (kind) => {
      const state = await read(),
        point = kind === "park" ? { x: 0, y: 0 } : state[kind + "Point"];
      if (kind !== "park" && !state[kind + "Hit"]) {
        session.reason = "target-unavailable";
        throw new Error();
      }
      if (
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y) ||
        point.x < 0 ||
        point.y < 0 ||
        point.x >= state.width ||
        point.y >= state.height
      ) {
        session.reason = "target-unavailable";
        throw new Error();
      }
      await command("Input.dispatchMouseEvent", {
        type: "mouseMoved",
        x: point.x,
        y: point.y,
        button: "none",
        buttons: 0,
      });
    };
    const escape = async () => {
      for (const type of ["rawKeyDown", "keyUp"])
        await command("Input.dispatchKeyEvent", {
          type,
          key: "Escape",
          code: "Escape",
          windowsVirtualKeyCode: 27,
          nativeVirtualKeyCode: 27,
        });
    };
    const record = async (phase, actionAttempted = true) => {
      const state = await read();
      session.check.observations.push({
        target: session.check.target,
        measurements: {
          phase,
          actionAttempted,
          popupVisible: state.popupVisible,
          triggerFocused: state.triggerFocused,
          triggerConnected: state.triggerConnected,
        },
      });
      session.check.finishedAt = new Date().toISOString();
      await this.preserve(session);
      return state;
    };
    try {
      session.check.initialPopupVisible = (await read()).popupVisible;
      await move("trigger");
      await wait(250);
      let state = await record("hover-trigger");
      const popupAttempted = state.popupVisible;
      if (popupAttempted) await move("popup");
      await wait(250);
      await record("hover-popup", popupAttempted);
      await wait(3000);
      await record("hover-dwell");
      await escape();
      await wait(250);
      await record("hover-escape");
      await move("park");
      const trigger = await command("Runtime.callFunctionOn", {
        objectId: session.objectId,
        functionDeclaration: "function(){return this.trigger;}",
        objectGroup: session.group,
      });
      await command("DOM.focus", { objectId: trigger.result.objectId });
      await wait(250);
      await record("focus-trigger");
      await wait(3000);
      await record("focus-dwell");
      await escape();
      await wait(250);
      await record("focus-escape");
      session.check.status = session.check.observations.every(
        (item) => item.measurements.actionAttempted,
      )
        ? "completed-for-scope"
        : "limited";
      session.check.reason =
        session.check.status === "limited"
          ? "target-unavailable"
          : "observation-window-complete";
    } catch {
      session.reason ||= "driver-unavailable";
    }
    const check = await this.finish(session);
    return { check };
  },
};
chrome.debugger?.onDetach.addListener((source, reason) => {
  if (
    accessLensTooltipDriver.session?.tabId === source.tabId &&
    !accessLensTooltipDriver.session.ending
  ) {
    accessLensTooltipDriver.session.attached = false;
    accessLensTooltipDriver.stop(
      reason === "canceled_by_user" ? "stopped-by-user" : "driver-disconnected",
    );
  }
});
chrome.debugger?.onEvent.addListener((source, method, params) => {
  if (
    accessLensTooltipDriver.session?.tabId === source.tabId &&
    ((method === "Page.frameNavigated" && !params.frame.parentId) ||
      method === "Page.navigatedWithinDocument")
  )
    accessLensTooltipDriver.stop("page-navigated");
});
