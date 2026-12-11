const { test, expect } = require("@playwright/test");
const path = require("node:path");
const fs = require("node:fs");

async function load(page) {
  await page.goto("http://127.0.0.1:4178");
  for (const file of ["save-settings.js", "recovery.js"])
    await page.addScriptTag({ path: path.resolve(file) });
  // Archive mocks represent an already documented folder; real README creation is covered separately.
  await page.evaluate(() => {
    accessLensSettings.ensureFolderReadme = async () => ({ existing: true });
  });
}

test("coalescing and deleting pending saves never loses earlier scan or review snapshots", async ({
  page,
}) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const filename = `access-lens-${"a".repeat(64)}.json`;
    const first = {
      schemaVersion: "2.1",
      privacy: { mode: "content-free" },
      scannedAt: "2026-11-19T12:00:00Z",
      manualChecks: {},
    };
    await accessLensSettings.enqueue(first, filename);
    const next = { ...first, scannedAt: "2026-11-19T13:00:00Z" };
    await accessLensSettings.enqueue(next, filename);
    next.manualChecks = {
      keyboard: { status: "pass", checkedAt: "2026-11-19T13:01:00Z" },
    };
    await accessLensSettings.enqueue(next, filename);
    const reordered = Object.fromEntries(Object.entries(next).reverse());
    await accessLensSettings.enqueue(reordered, filename);
    const pending = await accessLensSettings.pending();
    await accessLensSettings.deletePending();
    return { pending, retained: await accessLensSettings.retainedSnapshots() };
  });
  expect(Object.keys(result.pending)).toHaveLength(1);
  expect(Object.keys(result.retained)).toHaveLength(3);
  expect(
    Object.values(result.retained).map((entry) => entry.report.scannedAt),
  ).toContain("2026-11-19T12:00:00Z");
  await page.reload();
  for (const file of ["save-settings.js", "recovery.js"])
    await page.addScriptTag({ path: path.resolve(file) });
  expect(
    await page.evaluate(
      async () =>
        Object.keys(await accessLensSettings.retainedSnapshots()).length,
    ),
  ).toBe(3);
  expect(await page.evaluate(() => accessLensSettings.pending())).toEqual({});
});

test("history capacity failures preserve existing evidence and reject new pending writes visibly", async ({
  page,
}) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const filename = `access-lens-${"b".repeat(64)}.json`;
    const first = {
      schemaVersion: "2.1",
      privacy: { mode: "content-free" },
      scannedAt: "2026-11-19T12:00:00Z",
    };
    await accessLensSettings.enqueue(first, filename);
    const retained = await accessLensSettings.retainedSnapshots();
    const id = Object.keys(retained)[0];
    retained[id].bytes = 20 * 1024 * 1024;
    await accessLensSettings.write({ entries: retained }, "evidence-snapshots");
    let failure;
    try {
      await accessLensSettings.enqueue(
        { ...first, scannedAt: "2026-11-19T13:00:00Z" },
        filename,
      );
    } catch (error) {
      failure = accessLensSettings.saveError(error);
    }
    return {
      failure,
      retained: await accessLensSettings.retainedSnapshots(),
      pending: await accessLensSettings.pending(),
    };
  });
  expect(result.failure.code).toBe("HISTORY_FULL");
  expect(Object.keys(result.retained)).toHaveLength(1);
  expect(Object.values(result.pending)[0].report.scannedAt).toBe(
    "2026-11-19T12:00:00Z",
  );
});

test("Settings exports preserved evidence without deleting snapshots", async ({
  page,
}) => {
  await load(page);
  await page.evaluate(() =>
    accessLensSettings.enqueue(
      {
        schemaVersion: "2.1",
        privacy: { mode: "content-free" },
        scannedAt: "2026-11-19T12:00:00Z",
      },
      `access-lens-${"c".repeat(64)}.json`,
    ),
  );
  await page.setContent(
    fs
      .readFileSync(path.resolve("options.html"), "utf8")
      .replace(/<script[^>]*><\/script>/g, ""),
  );
  await page.addScriptTag({ path: path.resolve("options.js") });
  await page.getByRole("tab", { name: "Evidence", exact: true }).click();
  const pending = page.waitForEvent("download");
  await page
    .getByRole("button", {
      name: "Export preserved evidence JSON",
      exact: true,
    })
    .click();
  const download = await pending;
  let text = "";
  for await (const chunk of await download.createReadStream()) text += chunk;
  const bundle = JSON.parse(text);
  expect(bundle.reportType).toBe("preserved-evidence");
  expect(bundle.snapshots).toHaveLength(1);
  expect(bundle.events).toHaveLength(1);
  expect(bundle.events[0].eventType).toBe("scan-evidence-preserved");
  expect(bundle.snapshots[0].report.scannedAt).toBe("2026-11-19T12:00:00Z");
  expect(
    await page.evaluate(
      async () =>
        Object.keys(await accessLensSettings.retainedSnapshots()).length,
    ),
  ).toBe(1);
  await expect(page.locator("#evidenceStatus")).toContainText(
    "Local evidence was retained",
  );
});

async function archiveHarness(page) {
  await load(page);
  await page.evaluate(() => {
    window.archiveFiles = {};
    window.archiveWrites = 0;
    window.archiveFailure = "";
    window.archiveAllowed = true;
    const read = accessLensSettings.read.bind(accessLensSettings);
    const directory = {
      getFileHandle: async (name, options) => {
        if (!(name in archiveFiles)) {
          if (!options?.create)
            throw new DOMException("Missing", "NotFoundError");
          archiveFiles[name] = "";
        }
        return {
          getFile: async () => new File([archiveFiles[name]], name),
          createWritable: async () => {
            let staged;
            return {
              write: async (text) => {
                if (archiveFailure === "write")
                  throw new DOMException("Private path", "QuotaExceededError");
                staged = text;
              },
              close: async () => {
                archiveFiles[name] =
                  archiveFailure === "corrupt" ? "{}" : staged;
                archiveWrites++;
                if (archiveFailure === "close")
                  throw new DOMException("Private path", "AbortError");
              },
              abort: async () => {},
            };
          },
        };
      },
      async *entries() {
        for (const [name, text] of Object.entries(archiveFiles))
          yield [
            name,
            { kind: "file", getFile: async () => new File([text], name) },
          ];
      },
    };
    accessLensSettings.read = (key) =>
      key
        ? read(key)
        : Promise.resolve({
            directory: {
              queryPermission: async () =>
                archiveAllowed ? "granted" : "prompt",
              getDirectoryHandle: async (name) => {
                if (name !== "access-lens-history")
                  throw new Error("Unexpected directory");
                return directory;
              },
            },
          });
    window.historyFilename = `access-lens-${"d".repeat(64)}.json`;
    window.historyReport = {
      schemaVersion: "2.1",
      privacy: { mode: "content-free" },
      scannedAt: "2026-11-19T12:00:00Z",
      results: {
        violations: [
          { id: "image-alt", nodes: [{ target: ["img:nth-child(1)"] }] },
        ],
      },
    };
  });
}

test("successful folder saves immediately append one history line per save", async ({
  page,
}) => {
  await load(page);
  await page.addScriptTag({ path: path.resolve("features.js") });
  const result = await page.evaluate(async () => {
    accessLensSettings.ensureFolderReadme = async () => ({ existing: true });
    const reportFiles = {};
    const archiveFiles = {};
    let failArchive = false;
    const directoryFor = (files, archive) => ({
      getFileHandle: async (name, options) => {
        if (!(name in files)) {
          if (!options?.create)
            throw new DOMException("Missing", "NotFoundError");
          files[name] = "";
        }
        return {
          getFile: async () => new File([files[name]], name),
          createWritable: async () => {
            let staged;
            return {
              write: async (value) => {
                if (archive && failArchive)
                  throw new DOMException("Locked", "NoModificationAllowedError");
                staged = value;
              },
              close: async () => {
                files[name] = staged;
              },
              abort: async () => {},
            };
          },
        };
      },
    });
    const historyDirectory = directoryFor(archiveFiles, true);
    const read = accessLensSettings.read.bind(accessLensSettings);
    const directory = {
      ...directoryFor(reportFiles, false),
      queryPermission: async () => "granted",
      getDirectoryHandle: async (name) => {
        if (name !== "access-lens-history")
          throw new Error("Unexpected directory");
        return historyDirectory;
      },
    };
    accessLensSettings.read = (key) =>
      key ? read(key) : Promise.resolve({ directory });
    const legacyName = `snapshot-${"e".repeat(64)}.json`;
    const legacyValue = JSON.stringify({ legacy: true });
    archiveFiles[legacyName] = legacyValue;
    const scanId = crypto.randomUUID();
    const filename = `access-lens-${"a".repeat(64)}.json`;
    const historyName = `access-lens-${"a".repeat(64)}.jsonl`;
    const lines = () =>
      archiveFiles[historyName].trim().split("\n").map((line) => JSON.parse(line));
    const report = () => ({
      schemaVersion: "2.1",
      privacy: { mode: "content-free" },
      scanId,
      pagePath: location.href,
      scannedAt: "2026-11-19T12:00:00Z",
      results: { violations: [], incomplete: [], passes: [], inapplicable: [] },
      manualChecks: {
        "1.1.1": { status: "fail", checkedAt: "2026-11-19T12:01:00Z" },
      },
    });
    const first = await accessLensSettings.saveRecoverable(
      report(),
      false,
      filename,
    );
    const firstHistory = lines();
    const firstText = archiveFiles[historyName];
    const firstStaged = Object.keys(
      await accessLensSettings.retainedSnapshots(),
    ).length;
    const updated = report();
    updated.manualChecks["1.1.1"] = {
      status: "pass",
      checkedAt: "2026-11-19T12:06:00Z",
    };
    const second = await accessLensSettings.saveRecoverable(
      updated,
      false,
      filename,
    );
    const secondHistory = lines();
    const latest = secondHistory.at(-1);
    const secondStaged = Object.keys(
      await accessLensSettings.retainedSnapshots(),
    ).length;
    failArchive = true;
    const failedReport = report();
    failedReport.manualChecks["1.1.1"] = {
      status: "fail",
      checkedAt: "2026-11-19T12:11:00Z",
    };
    const failed = await accessLensSettings.saveRecoverable(
      failedReport,
      false,
      filename,
    );
    const failedStaged = Object.values(
      await accessLensSettings.retainedSnapshots(),
    );
    const archiveAfterFailure = lines().map((line) => line.id);
    const archiveStatus = await accessLensSettings.read("archive-status");
    failArchive = false;
    const retry = await accessLensSettings.archiveSnapshots({ filename });
    return {
      first,
      second,
      failed,
      historyName,
      firstHistory,
      firstStaged,
      latest,
      secondStaged,
      historyNames: Object.keys(archiveFiles).sort(),
      legacyName,
      legacyUnchanged: archiveFiles[legacyName] === legacyValue,
      reportStatus: JSON.parse(reportFiles[filename]).manualChecks["1.1.1"].status,
      secondHistory,
      firstLinePreserved: archiveFiles[historyName].startsWith(firstText),
      archiveAfterFailure,
      failedStaged: failedStaged
        .map((entry) => entry.report.manualChecks["1.1.1"].checkedAt)
        .sort(),
      archiveStatus,
      retry,
      retryHistory: lines().map((line) => line.report.manualChecks["1.1.1"].checkedAt),
      pending: Object.keys(await accessLensSettings.pending()).length,
    };
  });
  // 1-3: report written, one history line written and verified, staging released.
  expect(result.first).toEqual({ saved: true });
  expect(result.firstHistory).toHaveLength(1);
  expect(result.firstHistory[0].report.scanId).toBeTruthy();
  expect(result.firstHistory[0].report.manualChecks["1.1.1"].status).toBe("fail");
  expect(result.firstStaged).toBe(0);
  // 4: a later save appends one line to the same file; earlier lines stay.
  expect(result.second).toMatchObject({ saved: true });
  expect(result.second.archive).toBeUndefined();
  expect(result.secondHistory).toHaveLength(2);
  expect(result.firstLinePreserved).toBe(true);
  expect(result.latest.id).not.toBe(result.firstHistory[0].id);
  expect(result.latest.report.manualChecks["1.1.1"].status).toBe("pass");
  expect(result.secondStaged).toBe(0);
  // Each line carries the decisions recorded by its own save.
  expect(
    result.secondHistory.map((line) =>
      line.events
        .filter((event) => event.eventType === "manual-review-evidence-preserved")
        .map((event) => event.status),
    ),
  ).toEqual([["fail"], ["pass"]]);
  // 5: one file per page, legacy archive untouched.
  expect(result.historyNames).toEqual(
    [result.historyName, result.legacyName].sort(),
  );
  expect(result.legacyUnchanged).toBe(true);
  // 6: archive failure keeps the report save, staged evidence and the prior
  // archive, and reports the failure.
  expect(result.failed).toMatchObject({
    saved: true,
    archive: { ok: false, code: "NoModificationAllowedError" },
  });
  expect(result.reportStatus).toBe("fail");
  expect(result.archiveAfterFailure).toEqual(
    result.secondHistory.map((line) => line.id),
  );
  // save() also stages the report it replaced on disk (12:06). That copy is
  // already a history line, so the retry skips it and appends only 12:11.
  expect(result.failedStaged).toEqual([
    "2026-11-19T12:06:00Z",
    "2026-11-19T12:11:00Z",
  ]);
  expect(result.archiveStatus).toMatchObject({
    ok: false,
    code: "NoModificationAllowedError",
  });
  expect(result.pending).toBe(0);
  expect(result.retry).toEqual({ archived: 2, remaining: 0 });
  expect(result.retryHistory).toEqual([
    "2026-11-19T12:01:00Z",
    "2026-11-19T12:06:00Z",
    "2026-11-19T12:11:00Z",
  ]);
});

test("verified immutable archival frees staging capacity and repeated archival does not rewrite evidence", async ({
  page,
}) => {
  await archiveHarness(page);
  const result = await page.evaluate(async () => {
    await accessLensSettings.enqueue(historyReport, historyFilename);
    const first = await accessLensSettings.archiveSnapshots();
    await accessLensSettings.enqueue(historyReport, historyFilename);
    const second = await accessLensSettings.archiveSnapshots();
    return {
      first,
      second,
      writes: archiveWrites,
      files: archiveFiles,
      retained: await accessLensSettings.retainedSnapshots(),
      pending: await accessLensSettings.pending(),
    };
  });
  expect(result.first).toEqual({ archived: 1, remaining: 0 });
  expect(result.second).toEqual({ archived: 1, remaining: 0 });
  expect(result.writes).toBe(1);
  expect(Object.keys(result.files)).toHaveLength(1);
  expect(
    JSON.parse(Object.values(result.files)[0]).report.results.violations[0].id,
  ).toBe("image-alt");
  expect(
    JSON.parse(Object.values(result.files)[0]).events[0].outcomes.violations,
  ).toBe(1);
  expect(result.retained).toEqual({});
  expect(Object.keys(result.pending)).toHaveLength(1);
});

test("same-scan updates keep one latest staged snapshot and append it to the page history", async ({
  page,
}) => {
  await archiveHarness(page);
  const result = await page.evaluate(async () => {
    const scanId = crypto.randomUUID();
    const filename = historyFilename;
    const legacyName = `snapshot-${"e".repeat(64)}.json`;
    const legacyValue = JSON.stringify({
      schemaVersion: "1.0",
      reportType: "preserved-snapshot",
      id: "e".repeat(64),
      filename: `access-lens-${"e".repeat(64)}.json`,
      recordedAt: "2026-11-19T12:00:00Z",
      report: historyReport,
    });
    archiveFiles[legacyName] = legacyValue;
    const report = {
      ...historyReport,
      scanId,
      manualChecks: {
        "1.1.1": { status: "fail", checkedAt: "2026-11-19T12:01:00Z" },
      },
    };
    await accessLensSettings.retainSnapshot(report, filename);
    await accessLensSettings.archiveSnapshots();
    const archiveName = filename.replace(/.json$/, ".jsonl");
    const lines = () =>
      archiveFiles[archiveName].trim().split("\n").map((line) => JSON.parse(line));
    const first = lines()[0];
    report.supplementalChecks = {
      checks: [],
      applicabilityInvalidatedAt: "2026-11-19T12:05:00Z",
    };
    report.manualChecks["1.1.1"] = {
      status: "pass",
      checkedAt: "2026-11-19T12:06:00Z",
    };
    await accessLensSettings.retainSnapshot(report, filename);
    const staged = await accessLensSettings.retainedSnapshots();
    const latestId = Object.keys(staged)[0];
    await accessLensSettings.archiveSnapshots();
    const history = lines();
    const latest = history.at(-1);
    const recovered = await accessLensSettings.archivedFindingReports(
      filename,
      await accessLensSettings.read(),
    );
    return {
      scanId,
      archiveName,
      firstId: first.id,
      historyIds: history.map((line) => line.id),
      latestId,
      latest,
      stagedCount: Object.keys(staged).length,
      archiveFileCount: Object.keys(archiveFiles).length,
      archiveWrites,
      reviewStatuses: latest.events
        .filter(
          (event) => event.eventType === "manual-review-evidence-preserved",
        )
        .map((event) => event.status)
        .sort(),
      legacyName,
      legacyValue,
      legacyAfter: archiveFiles[legacyName],
      recovered: recovered.reports.map(
        (item) => item.supplementalChecks?.applicabilityInvalidatedAt || null,
      ),
    };
  });
  expect(result.stagedCount).toBe(1);
  expect(result.historyIds).toEqual([result.firstId, result.latestId]);
  expect(result.latest.id).toBe(result.latestId);
  expect(result.latest.id).not.toBe(result.firstId);
  expect(
    result.latest.report.supplementalChecks.applicabilityInvalidatedAt,
  ).toBe("2026-11-19T12:05:00Z");
  expect(result.archiveFileCount).toBe(2);
  expect(result.archiveWrites).toBe(2);
  // Earlier decisions stay on their own earlier line instead of being merged.
  expect(result.reviewStatuses).toEqual(["pass"]);
  expect(result.legacyAfter).toBe(result.legacyValue);
  expect(result.recovered).toEqual([null, "2026-11-19T12:05:00Z"]);
});

for (const failure of ["write", "close", "corrupt"]) {
  test(`archive ${failure} failure retains local evidence and never overwrites a conflicting archive`, async ({
    page,
  }) => {
    await archiveHarness(page);
    const result = await page.evaluate(async (failure) => {
      await accessLensSettings.enqueue(historyReport, historyFilename);
      archiveFailure = failure;
      let error;
      try {
        await accessLensSettings.archiveSnapshots();
      } catch (caught) {
        error = accessLensSettings.saveError(caught);
      }
      const retainedAfterFailure = Object.keys(
        await accessLensSettings.retainedSnapshots(),
      ).length;
      archiveFailure = "";
      let retry;
      try {
        retry = await accessLensSettings.archiveSnapshots();
      } catch (caught) {
        retry = accessLensSettings.saveError(caught);
      }
      return {
        error,
        retainedAfterFailure,
        retry,
        writes: archiveWrites,
        retained: Object.keys(await accessLensSettings.retainedSnapshots())
          .length,
        history: Object.values(archiveFiles)[0],
      };
    }, failure);
    expect(result.retainedAfterFailure).toBe(1);
    expect(JSON.stringify(result)).not.toContain("Private path");
    if (failure === "corrupt") {
      // Unexpected content is kept as-is; the snapshot is appended after it.
      expect(result.retry).toEqual({ archived: 1, remaining: 0 });
      expect(result.retained).toBe(0);
      expect(result.writes).toBe(2);
      expect(result.history.startsWith("{}\n")).toBe(true);
    } else {
      expect(result.retry).toEqual({ archived: 1, remaining: 0 });
      expect(result.retained).toBe(0);
      expect(result.writes).toBe(1);
    }
  });
}

test("denied archival permission preserves all local snapshots", async ({
  page,
}) => {
  await archiveHarness(page);
  const result = await page.evaluate(async () => {
    await accessLensSettings.enqueue(historyReport, historyFilename);
    archiveAllowed = false;
    let error;
    try {
      await accessLensSettings.archiveSnapshots();
    } catch (caught) {
      error = accessLensSettings.saveError(caught);
    }
    return {
      error,
      count: Object.keys(await accessLensSettings.retainedSnapshots()).length,
      files: archiveFiles,
    };
  });
  expect(result.error.code).toBe("FOLDER_PERMISSION");
  expect(result.count).toBe(1);
  expect(result.files).toEqual({});
});

test("full staging automatically archives before accepting the next snapshot", async ({
  page,
}) => {
  await archiveHarness(page);
  const result = await page.evaluate(async () => {
    await accessLensSettings.enqueue(historyReport, historyFilename);
    const entries = await accessLensSettings.retainedSnapshots();
    entries[Object.keys(entries)[0]].bytes = 20 * 1024 * 1024;
    await accessLensSettings.write({ entries }, "evidence-snapshots");
    const next = {
      ...historyReport,
      scannedAt: "2026-11-19T13:00:00Z",
      results: { violations: [] },
    };
    let full;
    try {
      await accessLensSettings.enqueue(next, historyFilename);
    } catch (error) {
      full = error.code;
    }
    const archived = await accessLensSettings.archiveSnapshots();
    await accessLensSettings.enqueue(next, historyFilename);
    return {
      full,
      archived,
      files: archiveFiles,
      staged: await accessLensSettings.retainedSnapshots(),
    };
  });
  expect(result.full).toBeUndefined();
  expect(result.archived).toEqual({ archived: 1, remaining: 0 });
  const history = Object.values(result.files)[0].trim().split("\n");
  expect(Object.keys(result.files)).toHaveLength(1);
  expect(history).toHaveLength(2);
  expect(Object.keys(result.staged)).toHaveLength(1);
  expect(JSON.parse(history[0]).report.results.violations).toHaveLength(1);
  expect(Object.values(result.staged)[0].report.results.violations).toEqual([]);
});

for (const failure of ["none", "prior", "merged"]) {
  test(`rescan preserves original disk failures and merged reviews before replacement: ${failure}`, async ({
    page,
  }) => {
    await load(page);
    for (const file of ["workflow.js", "features.js"])
      await page.addScriptTag({ path: path.resolve(file) });
    const result = await page.evaluate(async (failure) => {
      const filename = `access-lens-${"e".repeat(64)}.json`;
      const original = {
        schemaVersion: "2.0",
        privacy: { mode: "content-free" },
        pagePath: location.origin + "/case",
        pageState: { key: "0".repeat(64) },
        scannedAt: "2026-11-19T12:00:00Z",
        completeness: { status: "completed-for-scope" },
        manualChecks: {
          keyboard: { status: "fail", checkedAt: "2026-11-19T14:00:00Z" },
        },
        results: {
          violations: [
            {
              id: "image-alt",
              tags: ["wcag111"],
              nodes: [{ target: ["img:nth-child(1)"] }],
            },
          ],
          incomplete: [],
          passes: [],
          inapplicable: [],
        },
      };
      let disk = structuredClone(original),
        writes = 0;
      const incoming = {
        ...structuredClone(original),
        schemaVersion: "2.1",
        scannedAt: "2026-11-19T13:00:00Z",
        results: {
          violations: [],
          incomplete: [],
          passes: [],
          inapplicable: [],
        },
        manualChecks: {
          keyboard: { status: "pass", checkedAt: "2026-11-19T13:30:00Z" },
        },
      };
      const read = accessLensSettings.read.bind(accessLensSettings);
      accessLensSettings.read = (key) =>
        key
          ? read(key)
          : Promise.resolve({
              directory: {
                queryPermission: async () => "granted",
                getFileHandle: async () => ({
                  getFile: async () =>
                    new File([JSON.stringify(disk)], filename),
                  createWritable: async () => ({
                    write: async (data) => {
                      disk = JSON.parse(data);
                      writes++;
                    },
                    close: async () => {},
                    abort: async () => {},
                  }),
                }),
              },
            });
      const retain = accessLensSettings.retainSnapshot.bind(accessLensSettings);
      accessLensSettings.retainSnapshot = async (report, name) => {
        if (
          (failure === "prior" && report.scannedAt === original.scannedAt) ||
          (failure === "merged" &&
            report.scannedAt === incoming.scannedAt &&
            report.manualChecks.keyboard.status === "fail")
        )
          throw accessLensSettings.failure("HISTORY_FULL");
        return retain(report, name);
      };
      const save = await accessLensSettings.saveRecoverable(
        incoming,
        false,
        filename,
      );
      return {
        save,
        disk,
        writes,
        snapshots: Object.values(
          await accessLensSettings.retainedSnapshots(),
        ).map((entry) => entry.report),
        pending: await accessLensSettings.pending(),
      };
    }, failure);
    if (failure === "none") {
      expect(result.save.saved).toBe(true);
      expect(result.disk.results.violations).toEqual([]);
      expect(result.disk.manualChecks.keyboard.status).toBe("fail");
      expect(
        result.snapshots.some((report) =>
          report.results.violations.some((rule) => rule.id === "image-alt"),
        ),
      ).toBe(true);
      expect(
        result.snapshots.some(
          (report) =>
            report.scannedAt === "2026-11-19T13:00:00Z" &&
            report.manualChecks.keyboard.status === "fail",
        ),
      ).toBe(true);
      expect(
        result.snapshots.some(
          (report) => report.manualChecks.keyboard.status === "pass",
        ),
      ).toBe(true);
      expect(result.writes).toBe(1);
    } else {
      expect(result.save).toMatchObject({ queued: true, code: "HISTORY_FULL" });
      expect(result.disk.results.violations[0].id).toBe("image-alt");
      expect(result.disk.scannedAt).toBe("2026-11-19T12:00:00Z");
      expect(result.writes).toBe(0);
      expect(Object.keys(result.pending)).toHaveLength(1);
    }
  });
}

test("download-only scans, skipped auto saves and review changes retain replayable historical evidence", async ({
  page,
}) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const filename = `access-lens-${"f".repeat(64)}.json`;
    const first = {
      schemaVersion: "2.1",
      privacy: { mode: "content-free" },
      scanId: crypto.randomUUID(),
      scannedAt: "2026-11-19T12:00:00Z",
      results: {
        violations: [
          { id: "image-alt", nodes: [{ target: ["img:nth-child(1)"] }] },
        ],
      },
      manualChecks: {},
    };
    const automatic = await accessLensSettings.saveRecoverable(
      first,
      true,
      filename,
    );
    const download = await accessLensSettings.saveRecoverable(
      first,
      false,
      filename,
    );
    const reviewed = {
      ...first,
      manualChecks: {
        "1.1.1": { status: "fail", checkedAt: "2026-11-19T12:01:00Z" },
      },
    };
    const decision = await accessLensSettings.saveRecoverable(
      reviewed,
      false,
      filename,
      undefined,
      false,
      true,
    );
    const next = {
      ...first,
      scanId: crypto.randomUUID(),
      scannedAt: "2026-11-19T13:00:00Z",
      results: { violations: [] },
      manualChecks: {
        "1.1.1": { status: "pass", checkedAt: "2026-11-19T13:01:00Z" },
      },
    };
    await accessLensSettings.saveRecoverable(next, true, filename);
    await accessLensSettings.saveRecoverable(next, false, filename);
    const bundle = await accessLensSettings.preservedEvidence();
    return {
      automatic,
      download,
      decision,
      bundle,
      pending: await accessLensSettings.pending(),
    };
  });
  expect(result.automatic).toEqual({ skipped: true });
  expect(result.download).toEqual({ download: true });
  expect(result.decision).toEqual({ skipped: true });
  expect(result.pending).toEqual({});
  expect(result.bundle.snapshots).toHaveLength(3);
  expect(new Set(result.bundle.events.map((event) => event.eventId)).size).toBe(
    result.bundle.events.length,
  );
  const decisions = result.bundle.events.filter(
    (event) => event.eventType === "manual-review-evidence-preserved",
  );
  expect(decisions.map((event) => event.status).sort()).toEqual([
    "fail",
    "pass",
  ]);
  expect(new Set(result.bundle.events.map((event) => event.scanId)).size).toBe(
    2,
  );
  expect(
    result.bundle.events.some((event) => event.outcomes?.violations === 1),
  ).toBe(true);
  expect(
    result.bundle.events.some((event) => event.outcomes?.violations === 0),
  ).toBe(true);
  const ids = result.bundle.events.map((event) => event.eventId).sort();
  await page.reload();
  for (const file of ["save-settings.js", "recovery.js"])
    await page.addScriptTag({ path: path.resolve(file) });
  expect(
    await page.evaluate(async () =>
      (await accessLensSettings.preservedEvidence()).events
        .map((event) => event.eventId)
        .sort(),
    ),
  ).toEqual(ids);
});

test("preservation failure prevents download authorization and leaves prior download history intact", async ({
  page,
}) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const filename = `access-lens-${"a".repeat(64)}.json`;
    const report = {
      schemaVersion: "2.1",
      privacy: { mode: "content-free" },
      scannedAt: "2026-11-19T12:00:00Z",
    };
    await accessLensSettings.saveRecoverable(report, false, filename);
    const entries = await accessLensSettings.retainedSnapshots();
    entries[Object.keys(entries)[0]].bytes = 20 * 1024 * 1024;
    await accessLensSettings.write({ entries }, "evidence-snapshots");
    const response = await accessLensSettings.saveRecoverable(
      { ...report, scannedAt: "2026-11-19T13:00:00Z" },
      false,
      filename,
    );
    return { response, bundle: await accessLensSettings.preservedEvidence() };
  });
  expect(result.response.code).toBe("HISTORY_FULL");
  expect(result.response.download).toBeUndefined();
  expect(result.bundle.snapshots).toHaveLength(1);
  expect(result.bundle.snapshots[0].report.scannedAt).toBe(
    "2026-11-19T12:00:00Z",
  );
});

test("download-only review decisions restore after reload without opt-in comparison history", async ({
  page,
}) => {
  await load(page);
  await page.addScriptTag({ path: path.resolve("workflow.js") });
  const filename = `access-lens-${"b".repeat(64)}.json`;
  await page.evaluate(async (filename) => {
    const report = {
      schemaVersion: "2.1",
      privacy: { mode: "content-free" },
      scanId: crypto.randomUUID(),
      scannedAt: "2026-11-19T12:00:00Z",
      manualChecks: {
        keyboard: { status: "fail", checkedAt: "2026-11-19T12:01:00Z" },
      },
    };
    await accessLensSettings.saveRecoverable(
      report,
      false,
      filename,
      undefined,
      false,
      true,
    );
    report.manualChecks.keyboard = {
      status: "pass",
      checkedAt: "2026-11-19T12:02:00Z",
    };
    await accessLensSettings.saveRecoverable(
      report,
      false,
      filename,
      undefined,
      false,
      true,
    );
  }, filename);
  await page.reload();
  for (const file of ["workflow.js", "save-settings.js", "recovery.js"])
    await page.addScriptTag({ path: path.resolve(file) });
  const restored = await page.evaluate(
    (filename) => accessLensSettings.history(filename),
    filename,
  );
  const reviewEvents = await page.evaluate(async () =>
    (await accessLensSettings.preservedEvidence()).events
      .filter((event) => event.eventType === "manual-review-evidence-preserved")
      .map((event) => event.status)
      .sort(),
  );
  expect(restored.checklist.keyboard).toEqual({
    status: "pass",
    checkedAt: "2026-11-19T12:02:00.000Z",
  });
  expect(restored.baseline).toBeUndefined();
  expect(
    await page.evaluate(
      async () =>
        Object.keys(await accessLensSettings.retainedSnapshots()).length,
    ),
  ).toBe(2);
  expect(reviewEvents).toEqual(["fail", "pass"]);
});

test("legacy staging and pending copies normalize without losing failures, decisions or source ID linkage", async ({
  page,
}) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const filename = `access-lens-${"c".repeat(64)}.json`;
    const report = {
      schemaVersion: "2.0",
      privacy: {
        mode: "alternative-text-included",
        alternativeTextIncluded: true,
      },
      pagePath:
        "https://PRIVATE_USER:PRIVATE_PASSWORD@example.test/cases/123?token=PRIVATE_QUERY#PRIVATE_FRAGMENT",
      scannedAt: "2026-11-19T12:00:00Z",
      results: {
        violations: [
          {
            id: "image-alt",
            nodes: [
              { target: ["img:nth-child(1)"], alternativeText: "PRIVATE_ALT" },
            ],
          },
        ],
      },
      manualChecks: {
        "1.1.1": { status: "fail", checkedAt: "2026-11-19T12:01:00Z" },
      },
    };
    const original = JSON.stringify(report);
    const oldId = "d".repeat(64);
    await accessLensSettings.write(
      {
        entries: {
          [oldId]: {
            id: oldId,
            filename,
            report,
            bytes: original.length * 2,
            recordedAt: "2026-11-19T12:02:00Z",
          },
        },
      },
      "evidence-snapshots",
    );
    await accessLensSettings.write(
      {
        entries: {
          [filename]: { token: "legacy", report, bytes: original.length * 2 },
        },
      },
      "pending-saves",
    );
    const bundle = await accessLensSettings.preservedEvidence();
    const pending = await accessLensSettings.pending();
    return {
      bundle,
      pending,
      storedSnapshots: await accessLensSettings.read("evidence-snapshots"),
      oldId,
      originalUnchanged: JSON.stringify(report) === original,
    };
  });
  expect(result.originalUnchanged).toBe(true);
  const snapshot = result.bundle.snapshots[0];
  expect(snapshot.sourceSnapshotIds).toContain(result.oldId);
  expect(snapshot.report.schemaVersion).toBe("2.0");
  expect(snapshot.report.privacy.legacyAlternativeTextRemoved).toBe(true);
  expect(snapshot.report.results.violations[0].id).toBe("image-alt");
  expect(snapshot.report.manualChecks["1.1.1"].status).toBe("fail");
  expect(snapshot.report.scannedAt).toBe("2026-11-19T12:00:00Z");
  expect(snapshot.report.pagePath).toBe("https://example.test/cases/123");
  expect(JSON.stringify(result)).not.toContain("PRIVATE_");
});

for (const field of ["html", "text", "sourceMetadata"]) {
  test(`raw legacy ${field} is rejected without modifying its existing staging record`, async ({
    page,
  }) => {
    await load(page);
    const result = await page.evaluate(async (field) => {
      const filename = `access-lens-${"e".repeat(64)}.json`;
      const report = {
        schemaVersion: "2.0",
        privacy: { mode: "content-free" },
        scannedAt: "2026-11-19T12:00:00Z",
        results: {
          violations: [
            {
              id: "image-alt",
              nodes: [{ target: ["img:nth-child(1)"], [field]: "PRIVATE_RAW" }],
            },
          ],
        },
      };
      const original = {
        entries: { legacy: { id: "legacy", filename, report, bytes: 1 } },
      };
      await accessLensSettings.write(original, "evidence-snapshots");
      let error;
      try {
        await accessLensSettings.preservedEvidence();
      } catch (caught) {
        error = accessLensSettings.saveError(caught);
      }
      return {
        error,
        unchanged:
          JSON.stringify(
            await accessLensSettings.read("evidence-snapshots"),
          ) === JSON.stringify(original),
      };
    }, field);
    expect(result.error.code).toBe("UNSAFE_EVIDENCE");
    expect(result.unchanged).toBe(true);
    expect(JSON.stringify(result.error)).not.toContain("PRIVATE_RAW");
  });
}

test("download preservation retains limited element coverage and later scope approval as separate evidence", async ({
  page,
}) => {
  await load(page);
  for (const file of ["export.js", "workflow.js"])
    await page.addScriptTag({ path: path.resolve(file) });
  const created = await page.evaluate(async () => {
    const base = Date.now() - 10000,
      at = (offset) => new Date(base + offset).toISOString();
    const filename = `access-lens-${"e".repeat(64)}.json`;
    const report = {
      schemaVersion: "2.1",
      scanId: crypto.randomUUID(),
      privacy: { mode: "content-free" },
      pagePath: "https://example.test/review",
      scannedAt: at(0),
      completeness: { status: "completed-for-scope" },
      results: {},
      textSpacingTest: {
        id: "text-spacing",
        criteria: ["1.4.12"],
        finishedAt: at(3000),
        status: "limited",
        truncated: true,
        observations: [],
        overrideProblems: [
          {
            target: [
              "html:nth-child(1) > body:nth-child(2) > main:nth-child(1)",
            ],
          },
        ],
      },
      manualChecks: {
        "1.4.12": { status: "pass", checkedAt: at(4000), attribution: null },
        "scope-pages": {
          status: "pass",
          checkedAt: at(1000),
          attribution: null,
        },
      },
    };
    const blocked = await accessLensSettings.saveRecoverable(
      report,
      false,
      filename,
    );
    const original = structuredClone(report);
    report.manualChecks["scope-pages"].checkedAt = at(5000);
    const approved = await accessLensSettings.saveRecoverable(
      report,
      false,
      filename,
    );
    return { blocked, approved, original, reviewed: report };
  });
  expect(created.blocked).toEqual({ download: true });
  expect(created.approved).toEqual({ download: true });
  const criterion = (report) =>
    report.wcagCoverage.criteria.find((item) => item.id === "1.4.12");
  expect(criterion(created.original).status).toBe("scope-limited");
  expect(criterion(created.reviewed).status).toBe("pass");
  await page.reload();
  for (const file of [
    "save-settings.js",
    "recovery.js",
    "export.js",
    "workflow.js",
  ])
    await page.addScriptTag({ path: path.resolve(file) });
  const restored = await page.evaluate(async () => {
    const bundle = await accessLensSettings.preservedEvidence();
    return {
      bundle,
      recalculated: bundle.snapshots.map((entry) =>
        accessLensWorkflow.coverage(entry.report),
      ),
    };
  });
  expect(restored.bundle.snapshots).toHaveLength(2);
  const reports = restored.bundle.snapshots.map((entry) => entry.report);
  expect(reports).toContainEqual(created.original);
  expect(reports).toContainEqual(created.reviewed);
  for (let index = 0; index < reports.length; index++) {
    const saved = criterion(reports[index]);
    expect(
      restored.recalculated[index].criteria.find((item) => item.id === "1.4.12"),
    ).toEqual(saved);
    expect(saved.elementCoverage.candidateEnumerationLimited).toBe(true);
    expect(saved.elementCoverage.additionalCandidateChecks).toBe(1);
    expect(saved.elementCoverage.completeAutomatedCoverage).toBe(false);
  }
  expect(
    restored.bundle.events.filter(
      (event) =>
        event.eventType === "manual-review-evidence-preserved" &&
        event.checkId === "scope-pages",
    ),
  ).toHaveLength(2);
});

test("obsolete finding locators and original dates survive later scan replacement and browser reload", async ({
  page,
}) => {
  await load(page);
  const initial = await page.evaluate(async () => {
    const filename = `access-lens-${"9".repeat(64)}.json`;
    const before = {
      schemaVersion: "2.1",
      scanId: crypto.randomUUID(),
      privacy: { mode: "content-free" },
      pagePath: location.origin + "/history",
      scannedAt: "2026-11-19T12:00:00Z",
      results: {
        violations: [
          {
            id: "image-alt",
            tags: ["wcag111"],
            nodes: [
              {
                target: [
                  "html:nth-child(1) > body:nth-child(2) > main:nth-child(1) > img:nth-child(3)",
                ],
              },
            ],
          },
        ],
        incomplete: [],
        passes: [],
        inapplicable: [],
      },
    };
    await accessLensSettings.enqueue(before, filename);
    const after = {
      ...before,
      scanId: crypto.randomUUID(),
      scannedAt: "2026-11-21T12:00:00Z",
      results: {
        violations: [],
        incomplete: [],
        passes: [
          {
            id: "image-alt",
            tags: ["wcag111"],
            nodes: [
              {
                target: [
                  "html:nth-child(1) > body:nth-child(2) > main:nth-child(1) > img:nth-child(1)",
                ],
              },
            ],
          },
        ],
        inapplicable: [],
      },
    };
    await accessLensSettings.enqueue(after, filename);
    return { before, after };
  });
  await page.reload();
  for (const name of ["save-settings.js", "recovery.js"])
    await page.addScriptTag({ path: path.resolve(name) });
  const restored = await page.evaluate(async () => ({
    snapshots: Object.values(await accessLensSettings.retainedSnapshots()).map(
      (entry) => entry.report,
    ),
    pending: Object.values(await accessLensSettings.pending()).map(
      (entry) => entry.report,
    ),
  }));
  expect(restored.snapshots).toHaveLength(2);
  expect(restored.snapshots).toContainEqual(initial.before);
  expect(restored.snapshots).toContainEqual(initial.after);
  expect(restored.pending).toEqual([initial.after]);
});

test("on-demand archive history verifies hashes, isolates page/state and never rewrites archived evidence", async ({
  page,
}) => {
  await archiveHarness(page);
  for (const file of ["export.js", "workflow.js"])
    await page.addScriptTag({ path: path.resolve(file) });
  const result = await page.evaluate(async () => {
    const filename = `access-lens-${"a".repeat(64)}.json`,
      other = `access-lens-${"b".repeat(64)}.json`;
    const report = {
      schemaVersion: "2.1",
      privacy: { mode: "content-free" },
      scanId: crypto.randomUUID(),
      scannedAt: new Date().toISOString(),
      results: {
        violations: [
          { id: "image-alt", nodes: [{ target: ["img:nth-child(1)"] }] },
        ],
      },
    };
    await accessLensSettings.retainSnapshot(report, filename);
    await accessLensSettings.retainSnapshot(
      { ...report, scanId: crypto.randomUUID() },
      other,
    );
    await accessLensSettings.archiveSnapshots();
    const writes = archiveWrites;
    const corrupt = JSON.parse(Object.values(archiveFiles)[0]);
    corrupt.filename = filename;
    corrupt.report.scannedAt = "2000-01-01T00:00:00Z";
    archiveFiles[`snapshot-${"0".repeat(64)}.json`] = JSON.stringify(corrupt);
    const before = JSON.stringify(archiveFiles),
      read = accessLensSettings.read.bind(accessLensSettings);
    const directory = {
      entries: async function* () {
        for (const [name, text] of Object.entries(archiveFiles))
          yield [
            name,
            { kind: "file", getFile: async () => new File([text], name) },
          ];
      },
    };
    const folder = {
      queryPermission: async () => "granted",
      getDirectoryHandle: async () => directory,
      getFileHandle: async () => {
        throw new DOMException("Missing", "NotFoundError");
      },
    };
    accessLensSettings.read = (key) =>
      key ? read(key) : Promise.resolve({ directory: folder });
    const history = await accessLensSettings.history(filename, undefined, true);
    return {
      history,
      unchanged: before === JSON.stringify(archiveFiles),
      writesUnchanged: writes === archiveWrites,
      remaining: Object.keys(await accessLensSettings.retainedSnapshots())
        .length,
    };
  });
  expect(result.history.historicalFindings.findings).toHaveLength(1);
  // The other page's history file is skipped by name, not read.
  expect(result.history.historicalFindings.archiveSources).toMatchObject({
    scannedFiles: 2,
    matchingSnapshots: 1,
    invalid: 1,
  });
  expect(result.unchanged).toBe(true);
  expect(result.writesUnchanged).toBe(true);
  expect(result.remaining).toBe(0);
});

test("archive search discloses enumeration limits and rejects denied folder access", async ({
  page,
}) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const filename = `access-lens-${"a".repeat(64)}.json`;
    const other = `access-lens-${"b".repeat(64)}.json`;
    const directory = {
      entries: async function* () {
        for (let index = 0; index < 1001; index++)
          yield [
            `snapshot-${index.toString(16).padStart(64, "0")}.json`,
            {
              kind: "file",
              getFile: async () =>
                new File(
                  [JSON.stringify({ filename: other })],
                  "snapshot.json",
                ),
            },
          ];
      },
    };
    const folder = {
      queryPermission: async () => "granted",
      getDirectoryHandle: async () => directory,
    };
    const limited = await accessLensSettings.archivedFindingReports(filename, {
      directory: folder,
    });
    let denied;
    try {
      await accessLensSettings.archivedFindingReports(filename, {
        directory: { queryPermission: async () => "denied" },
      });
    } catch (error) {
      denied = accessLensSettings.saveError(error).code;
    }
    return {
      limited,
      denied,
      withoutFolder: await accessLensSettings.archivedFindingReports(
        filename,
        {},
      ),
    };
  });
  expect(result.limited.sources).toMatchObject({
    scannedFiles: 1000,
    limited: true,
    matchingSnapshots: 0,
  });
  expect(result.denied).toBe("FOLDER_PERMISSION");
  expect(result.withoutFolder.sources.folderSelected).toBe(false);
});

test("897 distinct views automatically archive verified batches without filling staging", async ({
  page,
}) => {
  await archiveHarness(page);
  const result = await page.evaluate(async () => {
    for (let index = 0; index < 897; index++) {
      await accessLensSettings.retainSnapshot(
        { ...historyReport, pagePath: location.origin + "/view/" + index },
        `access-lens-${index.toString(16).padStart(64, "0")}.json`,
      );
    }
    return {
      archived: Object.keys(archiveFiles).length,
      staged: Object.keys(await accessLensSettings.retainedSnapshots()).length,
      valid: Object.values(archiveFiles).every(
        (text) => JSON.parse(text).reportType === "preserved-snapshot",
      ),
    };
  });
  expect(result).toEqual({ archived: 880, staged: 17, valid: true });
});

test("failed automatic archival retains staged evidence and recovers on retry", async ({
  page,
}) => {
  await archiveHarness(page);
  const result = await page.evaluate(async () => {
    archiveFailure = "corrupt";
    for (let index = 0; index < 80; index++)
      await accessLensSettings.retainSnapshot(
        { ...historyReport, scanId: String(index) },
        historyFilename,
      );
    const retained = Object.keys(
      await accessLensSettings.retainedSnapshots(),
    ).length;
    const status = await accessLensSettings.read("archive-status");
    // The corrupted file must never be silently overwritten; removing this test
    // artifact simulates the user resolving the conflict before retrying.
    archiveFiles = {};
    archiveFailure = "";
    const retry = await accessLensSettings.archiveSnapshots();
    return { retained, status, retry };
  });
  expect(result.retained).toBe(80);
  expect(result.status.ok).toBe(false);
  expect(result.retry).toEqual({ archived: 80, remaining: 0 });
});
