// Explicit, read-only inspection. Raw protocol responses never enter storage.
globalThis.accessLensControlDiscoveryDriver = {
  session: null,
  collect() {
    const elements = [],
      targets = [];
    const safe = new Set(
      "html body main header footer nav section article aside div span p a button input select option textarea label img svg ul ol li table thead tbody tr th td h1 h2 h3 h4 h5 h6 form fieldset legend video audio iframe dialog details summary canvas".split(
        " ",
      ),
    );
    let examined = 0,
      truncated = false,
      framesPresent = false;
    const target = (element) => {
      const parts = [];
      while (element?.nodeType === 1) {
        parts.unshift(
          `${safe.has(element.localName) ? element.localName : "*"}:nth-child(${[...element.parentNode.children].indexOf(element) + 1})`,
        );
        if (element.parentElement) element = element.parentElement;
        else {
          const host = element.getRootNode().host;
          return host
            ? [...target(host), parts.join(" > ")]
            : [parts.join(" > ")];
        }
      }
      return [];
    };
    const walk = (parent) => {
      for (const element of parent.children) {
        if (element.id === "access-lens-extension") continue;
        if (++examined > 5000) {
          truncated = true;
          return;
        }
        if (element.localName === "iframe") framesPresent = true;
        const rect = element.getBoundingClientRect(),
          style = getComputedStyle(element);
        if (
          rect.width > 0 &&
          rect.height > 0 &&
          style.visibility !== "hidden" &&
          style.visibility !== "collapse"
        ) {
          if (elements.length >= 500) {
            truncated = true;
            return;
          }
          const location = target(element);
          if (
            location.length > 30 ||
            location.some((part) => part.length > 4000)
          )
            truncated = true;
          else {
            elements.push(element);
            targets.push(location);
          }
        }
        if (element.shadowRoot) walk(element.shadowRoot);
        if (examined > 5000 || (elements.length >= 500 && truncated)) return;
        walk(element);
        if (examined > 5000 || (elements.length >= 500 && truncated)) return;
      }
    };
    walk(document);
    return {
      elements,
      targets,
      examined: Math.min(examined, 5000),
      truncated,
      framesPresent,
      document,
      window,
    };
  },
  stop(reason = "stopped-by-user") {
    const session = this.session;
    if (session && !session.reason) {
      session.reason = reason;
      session.interrupt();
    }
  },
  async inventory(message, sender) {
    if (
      !sender.tab?.id ||
      sender.frameId !== 0 ||
      !sender.documentId ||
      !/^https?:/.test(sender.url || "")
    )
      return { error: "Listener inspection requires the current webpage." };
    const busy = () =>
      this.session ||
      [
        "accessLensKeyboardDriver",
        "accessLensTooltipDriver",
        "accessLensReflowDriver",
        "accessLensStateContrastDriver",
        "accessLensDialogDriver",
        "accessLensZoomDriver",
      ].some((name) => globalThis[name]?.session);
    if (busy()) return { error: "Wait for the current test to finish." };
    const settings = await accessLensSettings.read();
    if (accessLensFeatures.policy(settings, sender.url).excluded)
      return { error: "This page is excluded in Settings." };
    if (!(await chrome.permissions.contains({ permissions: ["debugger"] })))
      return { error: "Browser debugger access is unavailable." };
    const report = accessLensSettings.normalizeEvidence(message.report),
      address = new URL(sender.url);
    address.search = "";
    address.hash = "";
    address.username = "";
    address.password = "";
    if (report.pagePath !== address.href)
      return { error: "Scan the current page before inspecting listeners." };
    if (busy())
      return { error: "Another test started. Retry when it finishes." };
    const session = {
      tabId: sender.tab.id,
      documentId: sender.documentId,
      attached: false,
      group: "access-lens-listener-inventory-" + crypto.randomUUID(),
    };
    session.interrupted = new Promise((resolve) => {
      session.interrupt = () => resolve(null);
    });
    this.session = session;
    const inventory = {
      status: "interrupted",
      keyboardListenerCount: 0,
      motionListenerCount: 0,
      orientationListenerCount: 0,
    };
    const target = { tabId: session.tabId },
      command = async (method, params) => {
        if (session.reason) throw new Error();
        const result = await Promise.race([
          chrome.debugger.sendCommand(target, method, params),
          session.interrupted,
        ]);
        if (session.reason) throw new Error();
        return result;
      };
    try {
      session.timer = setTimeout(() => this.stop("time-limit"), 10000);
      await chrome.debugger.attach(target, "1.3");
      session.attached = true;
      const tree = await command("Page.getFrameTree");
      if (tree.frameTree?.frame?.url !== sender.url) throw new Error();
      for (const expression of ["window", "document"]) {
        const object = await command("Runtime.evaluate", {
          expression,
          objectGroup: session.group,
        });
        if (!object.result?.objectId) throw new Error();
        const result = await command("DOMDebugger.getEventListeners", {
          objectId: object.result.objectId,
          depth: 1,
          pierce: false,
        });
        for (const listener of result.listeners || []) {
          if (["keydown", "keyup", "keypress"].includes(listener.type))
            inventory.keyboardListenerCount++;
          if (listener.type === "devicemotion") inventory.motionListenerCount++;
          if (
            ["deviceorientation", "deviceorientationabsolute"].includes(
              listener.type,
            )
          )
            inventory.orientationListenerCount++;
        }
      }
      const after = await command("Page.getFrameTree");
      if (after.frameTree?.frame?.url !== sender.url) throw new Error();
      inventory.status = "completed-for-scope";
    } catch {
      /* Partial counts remain explicitly interrupted. */
    } finally {
      clearTimeout(session.timer);
      if (session.attached) {
        await Promise.race([
          chrome.debugger
            .sendCommand(target, "Runtime.releaseObjectGroup", {
              objectGroup: session.group,
            })
            .catch(() => {}),
          new Promise((resolve) => setTimeout(resolve, 500)),
        ]);
        await chrome.debugger.detach(target).catch(() => {});
      }
      if (this.session === session) this.session = null;
    }
    return { inventory };
  },
  async handle(message, sender) {
    if (message.action === "inventory") return this.inventory(message, sender);
    if (!sender.tab?.id || sender.frameId !== 0 || !sender.documentId)
      return {
        error: "Discovery requires the top-level page. Refresh and retry.",
      };
    if (message.action === "cancel") {
      if (
        this.session?.tabId === sender.tab.id &&
        this.session.documentId === sender.documentId
      )
        this.stop();
      return { ok: true };
    }
    if (message.action !== "run")
      return { error: "Unsupported discovery action." };
    if (globalThis.accessLensDialogDriver?.session)
      return { error: "Dialog testing is running." };
    if (globalThis.accessLensStateContrastDriver?.session)
      return { error: "State contrast testing is running." };
    if (globalThis.accessLensReflowDriver?.session)
      return { error: "Reflow testing is running. Wait for it to finish." };
    if (globalThis.accessLensTooltipDriver?.session)
      return { error: "Tooltip testing is running. Stop it first." };
    if (this.session || globalThis.accessLensKeyboardDriver?.session)
      return {
        error: "Another debugger test is running. Stop it before discovery.",
      };
    const session = {
      tabId: sender.tab.id,
      documentId: sender.documentId,
      attached: false,
      group: `access-lens-discovery-${crypto.randomUUID()}`,
    };
    session.interrupted = new Promise((resolve) => {
      session.interrupt = () => resolve({ interrupted: true });
    });
    this.session = session;
    const target = { tabId: session.tabId };
    let check, report;
    const command = async (method, params) => {
      if (session.reason) throw new Error("Interrupted");
      const result = await Promise.race([
        chrome.debugger.sendCommand(target, method, params),
        session.interrupted,
      ]);
      if (session.reason) throw new Error("Interrupted");
      return result;
    };
    const flags = (listeners) => {
      const types = new Set((listeners || []).map((listener) => listener.type));
      return {
        clickListener: ["click", "dblclick", "contextmenu"].some((type) =>
          types.has(type),
        ),
        pointerListener: [
          "pointerdown",
          "pointerup",
          "pointermove",
          "mousedown",
          "mouseup",
          "mousemove",
        ].some((type) => types.has(type)),
        touchListener: ["touchstart", "touchend", "touchmove"].some((type) =>
          types.has(type),
        ),
        keyboardListener: ["keydown", "keyup", "keypress"].some((type) =>
          types.has(type),
        ),
      };
    };
    try {
      const settings = await accessLensSettings.read();
      if (accessLensFeatures.policy(settings, sender.url).excluded)
        return { error: "This page is excluded in Settings." };
      if (!(await chrome.permissions.contains({ permissions: ["debugger"] })))
        return { error: "Browser debugger access is unavailable." };
      if (globalThis.accessLensTooltipDriver?.session)
        return { error: "Tooltip testing is running. Stop it first." };
      report = accessLensSettings.normalizeEvidence(message.report);
      const address = new URL(sender.url);
      address.username = "";
      address.password = "";
      address.search = "";
      address.hash = "";
      if (
        report.pagePath !== address.href ||
        !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
          report.scanId || "",
        ) ||
        !Array.isArray(report.supplementalChecks?.checks)
      )
        return { error: "Scan this page again before discovery." };
      if (!message.deferSnapshot)
        await accessLensSettings.retainSnapshot(report, message.filename);
      if (session.reason)
        return { error: "Discovery canceled before inspection." };
      await chrome.debugger.attach(target, "1.3");
      session.attached = true;
      if (session.reason) throw new Error("Interrupted");
      check = {
        id: "listener-interaction",
        name: "Additional control discovery",
        runId: crypto.randomUUID(),
        scanId: report.scanId,
        recordedAt: new Date().toISOString(),
        finishedAt: null,
        status: "interrupted",
        reason: "driver-unavailable",
        criteria: [
          "2.1.1",
          "2.1.2",
          "2.4.3",
          "2.4.7",
          "2.4.11",
          "2.5.1",
          "2.5.2",
          "2.5.7",
        ],
        inspectedElements: 0,
        observations: [],
        truncated: false,
        delegatedListeners: false,
        framesPresent: false,
        reviewRequired: true,
        completeEnumeration: false,
        attribution: await accessLensSettings.auditor(),
      };
      session.timer = setTimeout(() => this.stop("time-limit"), 15000);
      await command("Page.enable");
      const tree = await command("Page.getFrameTree");
      if (tree.frameTree?.frame?.url !== sender.url) {
        this.stop("page-navigated");
        throw new Error("Page changed");
      }
      const collected = await command("Runtime.evaluate", {
        expression: `(function ${this.collect.toString()})()`,
        objectGroup: session.group,
      });
      if (!collected.result?.objectId || collected.exceptionDetails)
        throw new Error("Collection unavailable");
      const objectId = collected.result.objectId;
      const data = await command("Runtime.callFunctionOn", {
        objectId,
        functionDeclaration:
          "function(){return {targets:this.targets,truncated:this.truncated,framesPresent:this.framesPresent};}",
        returnByValue: true,
      });
      const scope = data.result?.value;
      if (!scope || !Array.isArray(scope.targets) || scope.targets.length > 500)
        throw new Error("Collection unavailable");
      check.truncated = scope.truncated;
      check.framesPresent = scope.framesPresent;
      const inspect = async (functionDeclaration) => {
        const node = await command("Runtime.callFunctionOn", {
          objectId,
          functionDeclaration,
          objectGroup: session.group,
        });
        if (!node.result?.objectId) throw new Error("Node unavailable");
        const result = await command("DOMDebugger.getEventListeners", {
          objectId: node.result.objectId,
          depth: 1,
          pierce: false,
        });
        return flags(result.listeners);
      };
      for (const name of ["document", "window"]) {
        const measurements = await inspect(`function(){return this.${name};}`);
        if (Object.values(measurements).some(Boolean))
          check.delegatedListeners = true;
      }
      for (let index = 0; index < scope.targets.length; index++) {
        const measurements = await inspect(
          `function(){return this.elements[${index}];}`,
        );
        check.inspectedElements++;
        if (Object.values(measurements).some(Boolean)) {
          if (check.observations.length >= 100) {
            check.truncated = true;
            break;
          }
          check.observations.push({
            target: scope.targets[index],
            measurements,
          });
        }
      }
      check.status =
        check.truncated || check.delegatedListeners || check.framesPresent
          ? "limited"
          : "completed-for-scope";
      check.reason = "scope-inspected";
    } catch {
      if (!check)
        return {
          error:
            "Could not start discovery. Close DevTools or another debugger and retry.",
        };
      check.status = "interrupted";
      check.reason = session.reason || "driver-unavailable";
    } finally {
      clearTimeout(session.timer);
      if (session.attached) {
        await Promise.race([
          chrome.debugger
            .sendCommand(target, "Runtime.releaseObjectGroup", {
              objectGroup: session.group,
            })
            .catch(() => {}),
          new Promise((resolve) => setTimeout(resolve, 500)),
        ]);
        await chrome.debugger.detach(target).catch(() => {});
      }
      if (this.session === session) this.session = null;
    }
    check.finishedAt = new Date().toISOString();
    // Preserve a new immutable report even if navigation/closing lost the client.
    try {
      const normalized = accessLensListenerDiscovery(check);
      report.supplementalChecks.checks = report.supplementalChecks.checks
        .filter((item) => item.id !== check.id)
        .concat(normalized);
      report.wcagCoverage = accessLensWorkflow.coverage(report);
      if (!message.deferSnapshot)
        await accessLensSettings.retainSnapshot(report, message.filename);
      return { check: normalized };
    } catch {
      return {
        error:
          "Discovery could not be preserved. Keep this page open and check local evidence storage before retrying.",
      };
    }
  },
};
chrome.debugger?.onDetach.addListener((source) => {
  const driver = accessLensControlDiscoveryDriver;
  if (driver.session?.tabId === source.tabId) {
    driver.session.attached = false;
    driver.stop("driver-disconnected");
  }
});
chrome.debugger?.onEvent.addListener((source, method, params) => {
  const driver = accessLensControlDiscoveryDriver;
  if (
    driver.session?.tabId === source.tabId &&
    ((method === "Page.frameNavigated" && !params.frame.parentId) ||
      method === "Page.navigatedWithinDocument")
  )
    driver.stop("page-navigated");
});
