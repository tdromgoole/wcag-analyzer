const { test, expect } = require('@playwright/test');
const path = require('node:path');

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  for (const file of ['export.js','workflow.js','features.js','save-settings.js','recovery.js']) await page.addScriptTag({ path: path.resolve(file) });
  await page.evaluate(() => {
    window.filename = `access-lens-${'d'.repeat(64)}.json`;
    window.base = { schemaVersion: '2.1', scanId: crypto.randomUUID(), privacy: { mode: 'content-free' }, pagePath: location.href,
      scannedAt: '2026-11-22T12:00:00Z', completeness: { status: 'completed-for-scope' }, results: { violations: [], incomplete: [], passes: [], inapplicable: [] },
      manualChecks: {}, supplementalChecks: { recordedAt: '2026-11-22T12:00:00Z', checks: [] } };
    window.review = (status, seconds = 1) => ({ status, checkedAt: `2026-11-22T12:00:0${seconds}Z`, attribution: null });
    window.discovery = () => ({ id: 'listener-interaction', name: 'Additional control discovery', runId: crypto.randomUUID(), scanId: base.scanId,
      recordedAt: '2026-11-22T12:00:01Z', finishedAt: '2026-11-22T12:00:02Z', status: 'limited', reason: 'scope-inspected',
      criteria: ['2.1.1','2.1.2','2.4.3','2.4.7','2.4.11','2.5.1','2.5.2','2.5.7'], inspectedElements: 1,
      observations: [{ target: ['main:nth-child(1)'], measurements: { clickListener: true, pointerListener: false, touchListener: false, keyboardListener: false } }],
      truncated: false, delegatedListeners: true, framesPresent: false, reviewRequired: true, completeEnumeration: false, attribution: null });
  });
});

test('overlapping same-scan enqueues retain independent decisions and discovery before any folder write', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const first = structuredClone(base), second = structuredClone(base);
    first.manualChecks['1.1.1'] = review('fail'); second.manualChecks['1.4.3'] = review('pass', 2);
    first.supplementalChecks.checks.push(discovery());
    await Promise.all([accessLensSettings.enqueue(first, filename), accessLensSettings.enqueue(second, filename)]);
    const pending = (await accessLensSettings.pending())[filename];
    const snapshots = Object.values(await accessLensSettings.retainedSnapshots());
    return { pending, snapshots };
  });
  expect(result.pending.report.manualChecks).toMatchObject({ '1.1.1': { status: 'fail' }, '1.4.3': { status: 'pass' } });
  expect(result.pending.report.supplementalChecks.checks.find(check => check.id === 'listener-interaction')).toBeTruthy();
  expect(result.pending.bytes).toBe(JSON.stringify({ report: result.pending.report }).length * 2);
  expect(result.snapshots.some(entry => entry.report.manualChecks['1.1.1']?.status === 'fail')).toBe(true);
  expect(result.snapshots.some(entry => entry.report.manualChecks['1.4.3']?.status === 'pass')).toBe(true);
});

test('same-scan coalescing merges element decisions and keeps the latest optional evidence without rewriting another scan', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const first = structuredClone(base), second = structuredClone(base);
    const element = (target, status, seconds) => ({ reviewId: crypto.randomUUID(), scanId: base.scanId, target: [target], ...review(status, seconds) });
    first.manualChecks['2.1.1'] = { ...review('not-tested'), elementReviews: [element('button:nth-child(1)', 'pass', 1)] };
    second.manualChecks['2.1.1'] = { ...review('not-tested', 2), elementReviews: [element('button:nth-child(2)', 'fail', 2)] };
    first.supplementalChecks.checks.push(discovery());
    second.supplementalChecks.checks.push({ ...discovery(), finishedAt: '2026-11-22T12:00:04Z', recordedAt: '2026-11-22T12:00:03Z' });
    const expectedRunId = second.supplementalChecks.checks[0].runId;
    await accessLensSettings.enqueue(second, filename); await accessLensSettings.enqueue(first, filename);
    const combined = (await accessLensSettings.pending())[filename].report;
    const newer = { ...structuredClone(base), scanId: crypto.randomUUID(), scannedAt: '2026-11-22T13:00:00Z' };
    await accessLensSettings.enqueue(newer, filename); const current = (await accessLensSettings.pending())[filename].report;
    return { combined, current, expectedRunId };
  });
  expect(result.combined.manualChecks['2.1.1'].elementReviews).toHaveLength(2);
  expect(result.combined.supplementalChecks.checks[0].runId).toBe(result.expectedRunId);
  expect(result.current.manualChecks).toEqual({}); expect(result.current.supplementalChecks.checks).toEqual([]);
});

test('an incoming stale same-scan panel cannot erase saved optional evidence or independent decisions', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const saved = structuredClone(base), incoming = structuredClone(base);
    saved.manualChecks['1.1.1'] = review('fail'); saved.supplementalChecks.checks.push(discovery());
    incoming.manualChecks['1.4.3'] = review('pass', 3);
    const file = { getFile: async () => new File([JSON.stringify(saved)], filename) };
    const preserved = [];
    await accessLensSettings.mergeSavedReview(incoming, file, value => { preserved.push(structuredClone(value)); });
    return { incoming, preserved };
  });
  expect(result.incoming.manualChecks['1.1.1'].status).toBe('fail'); expect(result.incoming.manualChecks['1.4.3'].status).toBe('pass');
  expect(result.incoming.supplementalChecks.checks[0].id).toBe('listener-interaction'); expect(result.preserved).toHaveLength(1);
});

test('contradictory same-time reviews remain explicit conflicts with both submissions preserved and the queue unchanged', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const first = structuredClone(base), second = structuredClone(base);
    first.manualChecks['1.1.1'] = review('pass'); second.manualChecks['1.1.1'] = review('fail');
    await accessLensSettings.enqueue(first, filename); let error;
    try { await accessLensSettings.enqueue(second, filename); } catch (failure) { error = accessLensSettings.saveError(failure); }
    return { error, pending: (await accessLensSettings.pending())[filename].report, snapshots: Object.values(await accessLensSettings.retainedSnapshots()) };
  });
  expect(result.error.code).toBe('REVIEW_CONFLICT'); expect(result.error.error).toContain('same timestamp');
  expect(result.pending.manualChecks['1.1.1'].status).toBe('pass');
  expect(result.snapshots.map(entry => entry.report.manualChecks['1.1.1'].status).sort()).toEqual(['fail','pass']);
});

test('a second same-scan save arriving during a folder write is serialized and writes the combined evidence', async ({ page }) => {
  const result = await page.evaluate(async () => {
    // Isolate report-write serialization; folder-readme.spec.js covers guide I/O.
    accessLensSettings.ensureFolderReadme=async()=>({existing:true});
    let contents = '', release, started, active = 0, maximum = 0, writes = 0;
    const writing = new Promise(resolve => { started = resolve; });
    const read = accessLensSettings.read.bind(accessLensSettings);
    const directory = { queryPermission: async () => 'granted', getFileHandle: async () => ({
      getFile: async () => new File([contents], filename),
      createWritable: async () => {
        active++; maximum = Math.max(maximum, active); let staged;
        return { write: async data => { staged = data; }, close: async () => {
          writes++;
          if (writes === 1) { started(); await new Promise(resolve => { release = resolve; }); }
          contents = staged; active--;
        }, abort: async () => { active--; } };
      }
    }) };
    accessLensSettings.read = key => key ? read(key) : Promise.resolve({ directory, autoSave: true });
    const first = structuredClone(base), second = structuredClone(base);
    first.manualChecks['1.1.1'] = review('fail'); first.supplementalChecks.checks.push(discovery());
    second.manualChecks['1.4.3'] = review('pass', 3);
    const firstSave = accessLensSettings.saveRecoverable(first, false, filename); await writing;
    const secondSave = accessLensSettings.saveRecoverable(second, false, filename);
    // Wait for the second submission to be enqueued; do not guess a delay.
    await new Promise((resolve, reject) => {
      const limit = performance.now() + 3000;
      const poll = async () => {
        const pending = (await accessLensSettings.pending())[filename];
        if (pending?.report.manualChecks['1.4.3']) return resolve();
        if (performance.now() >= limit) return reject(new Error('Second enqueue was not observed'));
        setTimeout(poll, 5);
      }; poll();
    });
    release(); const results = await Promise.all([firstSave, secondSave]);
    return { results, maximum, writes, saved: JSON.parse(contents), pending: await accessLensSettings.pending(), snapshots: Object.values(await accessLensSettings.retainedSnapshots()) };
  });
  expect(result.results.every(value => value.saved)).toBe(true); expect(result.maximum).toBe(1); expect(result.writes).toBe(2); expect(result.pending).toEqual({});
  expect(result.saved.manualChecks).toMatchObject({ '1.1.1': { status: 'fail' }, '1.4.3': { status: 'pass' } });
  expect(result.saved.supplementalChecks.checks[0].id).toBe('listener-interaction');
  expect(result.snapshots.some(entry => entry.report.manualChecks['1.1.1'] && entry.report.manualChecks['1.4.3'])).toBe(true);
});

test('same-scan merging preserves independent verification actors and later keyboard assessments', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const actor = firstName => ({ auditorId: crypto.randomUUID(), firstName, lastName: 'Synthetic', identityType: 'self-declared', authenticated: false });
    const firstActor = actor('First'), secondActor = actor('Second'), sourceScanId = crypto.randomUUID();
    const verification = async (target, attribution) => ({ verificationId: crypto.randomUUID(), findingId: await accessLensWorkflow.findingId(sourceScanId, 'image-alt', [target]),
      sourceScanId, sourceScannedAt: '2026-11-21T12:00:00Z', verificationScanId: base.scanId, rule: 'image-alt', target: [target], status: 'verified-fixed',
      checkedAt: '2026-11-22T12:00:03Z', attribution });
    const first = structuredClone(base), second = structuredClone(base);
    first.findingVerifications = [await verification('img:nth-child(1)', firstActor)];
    second.findingVerifications = [await verification('img:nth-child(2)', secondActor)];
    const id = crypto.randomUUID();
    first.keyboardTest = { id, startedAt: '2026-11-22T12:00:01Z', assessment: { ...review('pass', 4), runId: id, attribution: firstActor } };
    second.keyboardTest = { id, startedAt: first.keyboardTest.startedAt, assessment: { ...review('fail', 2), runId: id, attribution: secondActor } };
    first.textSpacingTest = { finishedAt: '2026-11-22T12:00:04Z', criteria: ['1.4.12'], observations: [], overrideProblems: [], status: 'completed-for-scope' };
    second.textSpacingTest = { ...first.textSpacingTest, finishedAt: '2026-11-22T12:00:02Z' };
    await accessLensSettings.enqueue(first, filename); await accessLensSettings.enqueue(second, filename);
    return { combined: (await accessLensSettings.pending())[filename].report, firstActor, secondActor };
  });
  expect(result.combined.findingVerifications).toHaveLength(2);
  expect(result.combined.findingVerifications.map(record => record.attribution.auditorId).sort()).toEqual([result.firstActor.auditorId, result.secondActor.auditorId].sort());
  expect(result.combined.keyboardTest.assessment).toMatchObject({ status: 'pass', attribution: result.firstActor });
  expect(result.combined.textSpacingTest.finishedAt).toBe('2026-11-22T12:00:04Z');
});
