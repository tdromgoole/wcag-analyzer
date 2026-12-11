const { test, expect, chromium } = require("@playwright/test");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");

test("Scan page runs active checks sequentially, restores the browser, and preserves review-only evidence", async () => {
  test.setTimeout(90000);
  const extension = fs.mkdtempSync(
    path.join(os.tmpdir(), "access-lens-auto-checks-"),
  );
  for (const file of require("../scripts/extension-files")) {
    fs.mkdirSync(path.dirname(path.join(extension, file)), { recursive: true });
    fs.copyFileSync(
      path.resolve(file === "README.md" ? "EXTENSION-README.md" : file),
      path.join(extension, file),
    );
  }
  const manifest = JSON.parse(
    fs.readFileSync(path.join(extension, "manifest.json"), "utf8"),
  );
  manifest.host_permissions = ["http://127.0.0.1/*"];
  fs.writeFileSync(
    path.join(extension, "manifest.json"),
    JSON.stringify(manifest),
  );
  let context;
  try {
    context = await chromium.launchPersistentContext("", {
      channel: "chrome",
      headless: true,
      viewport: null,
      ignoreDefaultArgs: ["--disable-extensions"],
      args: ["--enable-unsafe-extension-debugging"],
    });
    const protocol = await context.browser().newBrowserCDPSession();
    await protocol.send("Extensions.loadUnpacked", { path: extension });
    await protocol.detach();
    const worker =
      context.serviceWorkers()[0] ||
      (await context.waitForEvent("serviceworker"));
    await worker.evaluate(() =>
      accessLensSettings.write({ keyboardTestingEnabled: true }),
    );
    const page = await context.newPage();
    await page.goto("http://127.0.0.1:4178/automatic-checks");
    await page.bringToFront();
    await page.evaluate(() => {
      document.querySelector("main").style.marginLeft = "20px";
      document.querySelector("main").innerHTML =
        '<h1>Automatic checks</h1><button style="color:black;background:white;padding:12px">Review control</button><p>Visible text for spacing.</p>';
      document.querySelector("main").id = "main";
      document.querySelector("main").tabIndex = -1;
      const skip = document.createElement("a");
      skip.href = "#main";
      skip.textContent = "Skip to main";
      document.body.prepend(skip);
      document.head.insertAdjacentHTML(
        "beforeend",
        "<style>#tip{display:none;position:absolute;background:white;color:black;padding:10px;border:1px solid}button:hover+#tip,button:focus+#tip,#tip:hover{display:block}</style>",
      );
      document.querySelector("button").setAttribute("aria-describedby", "tip");
      document
        .querySelector("button")
        .insertAdjacentHTML(
          "afterend",
          '<span id="tip" role="tooltip">Additional information</span>',
        );
      document.querySelector("button").addEventListener("click", () => {
        window.activated = true;
        window.activationCount = (window.activationCount || 0) + 1;
      });
    });
    const before = await page.evaluate(() => ({
      width: innerWidth,
      styles: [...document.querySelectorAll("main,button,p")].map((el) =>
        el.getAttribute("style"),
      ),
    }));
    await worker.evaluate(async () => {
      const [tab] = await chrome.tabs.query({
        active: true,
        currentWindow: true,
      });
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: [
          "vendor/axe.min.js",
          "inspection.js",
          "checks.js",
          "export.js",
          "workflow.js",
          "features.js",
          "automation.js",
          "contrast.js",
          "state-contrast.js",
          "keyboard.js",
          "dialog.js",
          "content.js",
        ],
      });
    });
    const ui = page.locator("#access-lens-extension");
    // The first analyzer run includes active measurements without another scan.
    await expect(ui.locator("#scanProgressPanel")).toBeVisible();
    await expect(ui.locator("#scanProgress")).toHaveAttribute("max", "18");
    await expect(ui.locator("#export")).toBeEnabled({ timeout: 60000 });
    await expect(ui.locator("#viewSelect")).toHaveValue("Review");
    await ui.locator("#automaticCheckSummary > summary").click();
    await expect(ui.locator("#automaticCheckResults")).toBeVisible({
      timeout: 60000,
    });
    await expect(ui.locator("#scan")).toBeEnabled();
    const snapshots = await worker.evaluate(async () =>
      Object.values(await accessLensSettings.retainedSnapshots()).map(
        (entry) => entry.report,
      ),
    );
    const report = snapshots.find(
      (report) => report.supplementalChecks?.automaticRun?.finishedAt,
    );
    expect(report).toBeTruthy();
    expect(
      snapshots.filter((snapshot) => snapshot.scanId === report.scanId),
    ).toHaveLength(1);
    const run = report.supplementalChecks.automaticRun;
    expect(run.tests.map((test) => test.id)).toEqual([
      "extended-inventory",
      "components",
      "orientation-portrait",
      "orientation-landscape",
      "reflow",
      "text-resize",
      "text-spacing",
      "browser-zoom-2",
      "browser-zoom-4",
      "listener-interaction",
      "state-contrast",
      "link-cues",
      "declared-tooltips",
      "bypass-behavior",
      "page-set-comparison",
      "keyboard",
    ]);
    expect(run.tests.filter((test) => test.status === "unavailable")).toEqual(
      [],
    );
    expect(run.status).not.toBe("running");
    const zoom = report.supplementalChecks.checks.filter(
      (check) => check.id === "browser-zoom",
    );
    expect(zoom).toHaveLength(2);
    expect(zoom[0].zoomFactor).toBeCloseTo(2);
    expect(zoom[1].zoomFactor).toBeCloseTo(4);
    expect(
      report.supplementalChecks.checks
        .filter((check) => check.id === "browser-zoom")
        .every((check) => check.zoomRestored),
    ).toBe(true);
    const stateCheck = report.supplementalChecks.checks.find(
      (check) => check.id === "state-contrast",
    );
    expect(stateCheck).toBeTruthy();
    expect(stateCheck.stateMeasurements).toHaveLength(3);
    expect(report.textSpacingTest).toBeTruthy();
    expect(report.keyboardTest).toBeTruthy();
    expect(
      report.supplementalChecks.checks.find((check) => check.id === "link-cues")
        .observations,
    ).toHaveLength(3);
    expect(
      report.supplementalChecks.checks.find(
        (check) => check.id === "tooltip-interaction",
      ).observations,
    ).toHaveLength(7);
    expect(
      report.supplementalChecks.checks
        .find((check) => check.id === "bypass-behavior")
        .observations.map((item) => item.measurements.phase),
    ).toEqual(["activation", "next-tab"]);
    expect(
      report.supplementalChecks.checks.find(
        (check) => check.id === "page-set-comparison",
      ),
    ).toBeTruthy();
    expect(
      report.supplementalChecks.checks.find(
        (check) => check.id === "keyboard-changes",
      ),
    ).toBeTruthy();
    expect(Object.keys(report.manualChecks || {})).toHaveLength(0);
    expect(run.guidedChecks).toContain("form-feedback");
    expect(await page.evaluate(() => Boolean(window.activated))).toBe(false);
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(before.width);
    expect(
      await page.evaluate(() =>
        [...document.querySelectorAll("main,button,p")].map((el) =>
          el.getAttribute("style"),
        ),
      ),
    ).toEqual(before.styles);
    expect(
      await worker.evaluate(() =>
        Boolean(
          accessLensKeyboardDriver.session ||
          accessLensControlDiscoveryDriver.session ||
          accessLensReflowDriver.session ||
          accessLensStateContrastDriver.session ||
          accessLensZoomDriver.session,
        ),
      ),
    ).toBe(false);
    // Use a real browser-managed disk directory, not a mocked folder handle.
    // A separately opened extension page must recover the persisted handle and file.
    const saved = await worker.evaluate(async (report) => {
      const directory = await (
        await navigator.storage.getDirectory()
      ).getDirectoryHandle("scan-roundtrip", { create: true });
      await accessLensSettings.write({
        ...(await accessLensSettings.read()),
        directory,
      });
      const filename = await accessLensFilename(report.pagePath);
      return {
        filename,
        response: await accessLensSettings.saveRecoverable(
          report,
          false,
          filename,
        ),
      };
    }, report);
    expect(saved.response.saved).toBe(true);
    const settingsPage = await context.newPage();
    await settingsPage.goto(new URL("options.html", worker.url()).href);
    const reopened = await settingsPage.evaluate(async (filename) => {
      const settings = await accessLensSettings.read();
      const file = await (
        await settings.directory.getFileHandle(filename)
      ).getFile();
      const report = JSON.parse(await file.text());
      accessLensSettings.validateEvidenceFields(report);
      return {
        bytes: file.size,
        report,
        pending: await accessLensSettings.pending(),
      };
    }, saved.filename);
    expect(reopened.bytes).toBeGreaterThan(0);
    expect(reopened.report.scanId).toBe(report.scanId);
    expect(reopened.report.supplementalChecks.automaticRun).toEqual(run);
    expect(
      reopened.report.supplementalChecks.checks.find(
        (check) => check.id === "reflow",
      ),
    ).toBeTruthy();
    expect(reopened.pending).toEqual({});
    await settingsPage.close();
    await page.bringToFront();
    await ui.locator("#viewSelect").selectOption("Additional checks");
    await ui
      .getByRole("button", { name: "Start process recording", exact: true })
      .click();
    await ui
      .getByRole("button", { name: "Collapse sidebar", exact: true })
      .click();
    await page.locator("main > button").click();
    await page.evaluate(() =>
      document
        .querySelector("main")
        .insertAdjacentHTML(
          "beforeend",
          '<input id="processField" aria-label="Process field">',
        ),
    );
    await page.locator("#processField").fill("PRIVATE_PROCESS_VALUE");
    await ui
      .getByRole("button", { name: "Expand sidebar", exact: true })
      .click();
    await ui.getByRole("button", { name: "Stop process", exact: true }).click();
    await ui
      .getByRole("button", { name: "Begin approved replay", exact: true })
      .click();
    const replay = ui.getByRole("button", {
      name: "Replay approved action",
      exact: true,
    });
    await expect(replay).toBeDisabled();
    await ui.locator('#processJourney input[type="checkbox"]').check();
    await expect(replay).toBeEnabled();
    await replay.click();
    await expect(ui.locator("#processJourney")).toContainText(
      "Step 2: manual-input",
      { timeout: 60000 },
    );
    expect(await page.evaluate(() => window.activationCount)).toBe(2);
    // Activation advances the journey before the deferred checkpoint scan starts.
    await expect(ui.locator("#scan")).toBeDisabled();
    await expect(ui.locator("#scan")).toBeEnabled({ timeout: 60000 });
    await expect
      .poll(
        async () =>
          (
            await worker.evaluate(() =>
              accessLensSettings.read("process-journey"),
            )
          ).replayEvidence?.length,
        { timeout: 15000 },
      )
      .toBe(1);
    const journey = await worker.evaluate(() =>
      accessLensSettings.read("process-journey"),
    );
    expect(journey.replayEvidence).toHaveLength(1);
    expect(JSON.stringify(journey)).not.toContain("PRIVATE_");
    // Folder saves archive the scan straight into the page history file, so
    // look in both local staging and the archive.
    const replayed = await worker.evaluate(async (filename) =>
      [
        ...Object.values(await accessLensSettings.retainedSnapshots()).map(
          (entry) => entry.report,
        ),
        ...(
          await accessLensSettings.archivedFindingReports(
            filename,
            await accessLensSettings.read(),
          )
        ).reports,
      ]
        .filter((report) =>
          report.supplementalChecks?.checks.some(
            (check) =>
              check.id === "process-journey" &&
              check.observations[0].measurements.replayApproved,
          ),
        ),
      journey.replayEvidence[0].filename,
    );
    expect(replayed.length).toBeGreaterThan(0);
    expect(JSON.stringify(replayed)).not.toContain("PRIVATE_PROCESS_VALUE");
    await ui.getByRole("button", { name: "Stop process", exact: true }).click();
    await ui
      .getByRole("button", { name: "Start process recording", exact: true })
      .click();
    await page.goto("http://127.0.0.1:4178/journey-next");
    await expect(ui.locator("#export")).toBeEnabled({ timeout: 15000 });
    await ui.locator("#viewSelect").selectOption("Additional checks");
    await expect(ui.locator("#processJourney")).toContainText("Recording:");
    await expect
      .poll(async () =>
        worker.evaluate(async () =>
          (await accessLensSettings.read("process-journey")).steps.some(
            (step) =>
              step.action === "navigation" &&
              step.pagePath.endsWith("/journey-next"),
          ),
        ),
      )
      .toBe(true);
    await ui.getByRole("button", { name: "Stop process", exact: true }).click();
    const stoppedAt = Date.now();
    await ui.locator("#scan").click();
    await ui.getByRole("button", { name: "Stop scan", exact: true }).click();
    await expect(ui.locator("#scan")).toBeEnabled({ timeout: 5000 });
    expect(Date.now() - stoppedAt).toBeLessThan(5000);
    await expect.poll(() => page.evaluate(() => innerWidth)).toBe(before.width);
    expect(
      await worker.evaluate(() =>
        Boolean(
          accessLensKeyboardDriver.session ||
          accessLensControlDiscoveryDriver.session ||
          accessLensReflowDriver.session ||
          accessLensStateContrastDriver.session ||
          accessLensZoomDriver.session,
        ),
      ),
    ).toBe(false);
  } finally {
    await context?.close();
    if (
      path.dirname(extension) === os.tmpdir() &&
      path.basename(extension).startsWith("access-lens-auto-checks-")
    )
      fs.rmSync(extension, { recursive: true, force: true });
  }
});

async function setup(page) {
  await page.goto("http://127.0.0.1:4178");
  for (const name of [
    "checks.js",
    "export.js",
    "workflow.js",
    "features.js",
    "save-settings.js",
    "recovery.js",
  ])
    await page.addScriptTag({ path: path.resolve(name) });
}

test("unavailable drivers stay visible while independent text measurements still run and save", async ({
  page,
}) => {
  await setup(page);
  const result = await page.evaluate(async () => {
    const report = {
      schemaVersion: "2.1",
      scanId: crypto.randomUUID(),
      scannedAt: new Date().toISOString(),
      pagePath: location.href,
      privacy: { mode: "content-free" },
      results: { violations: [], incomplete: [], passes: [], inapplicable: [] },
    };
    await accessLensFeatures.runAutomaticChecks(report);
    const response = await accessLensSettings.saveRecoverable(
      report,
      false,
      await accessLensFilename(location.href),
    );
    return { report, response };
  });
  expect(result.response).toEqual({ download: true });
  expect(result.report.supplementalChecks.automaticRun.status).toBe("limited");
  expect(
    result.report.supplementalChecks.automaticRun.tests.find(
      (test) => test.id === "keyboard",
    ).status,
  ).toBe("unavailable");
  expect(result.report.textSpacingTest.status).not.toBe("interrupted");
  expect(result.report.manualChecks).toBeUndefined();
});

test("cancelling an active viewport test restores its viewport and stops subsequent tests", async ({
  page,
}) => {
  await setup(page);
  const result = await page.evaluate(async () => {
    const report = {},
      controller = new AbortController();
    let restored = false,
      zoomed = false;
    try {
      await accessLensFeatures.runAutomaticChecks(report, {
        signal: controller.signal,
        drivers: {
          resize: async () => controller.abort(),
          restoreViewport: async () => {
            restored = true;
          },
          zoom: async () => {
            zoomed = true;
          },
        },
      });
    } catch {}
    return { restored, zoomed, run: report.supplementalChecks.automaticRun };
  });
  expect(result.restored).toBe(true);
  expect(result.zoomed).toBe(false);
  expect(result.run.status).toBe("interrupted");
  expect(result.run.tests.map((test) => test.id)).toEqual([
    "components",
    "orientation-portrait",
  ]);
});

test("viewport restoration failures stop the batch instead of testing an altered viewport", async ({
  page,
}) => {
  await setup(page);
  const result = await page.evaluate(async () => {
    const report = {};
    let zoomed = false,
      code;
    try {
      await accessLensFeatures.runAutomaticChecks(report, {
        drivers: {
          resize: async () => {},
          restoreViewport: async () => {
            throw new Error("Cannot restore");
          },
          zoom: async () => {
            zoomed = true;
          },
        },
      });
    } catch (error) {
      code = error.code;
    }
    return {
      zoomed,
      code,
      status: report.supplementalChecks.automaticRun.status,
    };
  });
  expect(result).toEqual({
    zoomed: false,
    code: "RESTORATION_FAILED",
    status: "interrupted",
  });
});

test("selected reflow retries replace their measurements while preserving other checks and stage outcomes", async ({
  page,
}) => {
  await setup(page);
  const original = page.viewportSize();
  await page.exposeFunction("retryViewport", () =>
    page.setViewportSize({ width: 320, height: 800 }),
  );
  await page.exposeFunction("restoreRetryViewport", () =>
    page.setViewportSize(original),
  );
  const result = await page.evaluate(async () => {
    const now = new Date().toISOString();
    const untouched = {
      id: "orientation-landscape",
      name: "Landscape",
      criteria: ["1.3.4"],
      recordedAt: now,
      status: "completed-for-scope",
      observations: [],
      truncated: false,
    };
    const report = {
      supplementalChecks: {
        checks: [untouched],
        automaticRun: {
          startedAt: now,
          finishedAt: now,
          status: "limited",
          tests: [
            {
              id: "orientation-landscape",
              status: "completed",
              reason: "measured-landscape",
            },
            {
              id: "reflow",
              status: "unavailable",
              reason: "driver-unavailable",
            },
          ],
        },
      },
    };
    const stages = [],
      drivers = {
        resize: async (profile) => {
          stages.push(profile);
          await retryViewport();
        },
        restoreViewport: restoreRetryViewport,
        zoom: async () => {
          throw new Error("Unrelated zoom stage ran");
        },
      };
    for (let index = 0; index < 2; index++)
      await accessLensFeatures.runAutomaticChecks(report, {
        only: ["reflow"],
        drivers,
      });
    return { report, stages, untouched };
  });
  expect(result.stages).toEqual(["reflow", "reflow"]);
  expect(
    result.report.supplementalChecks.checks.filter(
      (check) => check.id === "reflow",
    ),
  ).toHaveLength(1);
  expect(
    result.report.supplementalChecks.checks.find(
      (check) => check.id === "orientation-landscape",
    ),
  ).toEqual(result.untouched);
  expect(result.report.supplementalChecks.automaticRun.tests).toHaveLength(2);
  expect(result.report.supplementalChecks.automaticRun.tests[0]).toEqual({
    id: "orientation-landscape",
    status: "completed",
    reason: "measured-landscape",
  });
  expect(result.report.supplementalChecks.automaticRun.tests[1].status).toBe(
    "completed",
  );
  expect(page.viewportSize()).toEqual(original);
});
