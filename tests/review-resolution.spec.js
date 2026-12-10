const { test, expect } = require('@playwright/test');
const path = require('node:path');

async function load(page) {
  await page.goto('http://127.0.0.1:4178');
  for (const name of ['export.js','workflow.js','features.js','save-settings.js','recovery.js','compact-evidence.js']) await page.addScriptTag({ path: path.resolve(name) });
  await page.evaluate(() => {
    accessLensSettings.ensureFolderReadme=async()=>({existing:true}); // These mocks model report/conflict I/O only.
    window.filename = `access-lens-${'e'.repeat(64)}.json`;
    window.actor = firstName => ({ auditorId: crypto.randomUUID(), firstName, lastName: 'Synthetic', identityType: 'self-declared', authenticated: false });
    window.originalActor = actor('Original'); window.otherActor = actor('Other'); window.newActor = actor('New');
    window.at = new Date(Date.now() - 10000).toISOString();
    window.base = { schemaVersion: '2.1', privacy: { mode: 'content-free' }, scanId: crypto.randomUUID(), pagePath: location.href, scannedAt: at,
      attribution: originalActor, completeness: { status: 'completed-for-scope' }, results: { violations: [], incomplete: [], passes: [], inapplicable: [] }, manualChecks: {} };
    window.pair = async (incoming, previous) => {
      await accessLensSettings.enqueue(previous, filename);
      try { await accessLensSettings.enqueue(incoming, filename); } catch (error) { return accessLensSettings.saveError(error).conflict; }
      throw new Error('Expected a conflict');
    };
  });
}

test('a conflict becomes a new auditor decision with preserved originals, unchanged scan identity and compact history', async ({ page }) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const incoming = structuredClone(base), previous = structuredClone(base);
    incoming.manualChecks['1.4.1'] = { status: 'fail', checkedAt: at, attribution: originalActor };
    previous.manualChecks['1.4.1'] = { status: 'pass', checkedAt: at, attribution: otherActor };
    const conflict = await pair(incoming, previous);
    await accessLensSettings.write({ attribution: newActor }, 'auditor-profile');
    const response = await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'fail' });
    const pending = (await accessLensSettings.pending())[filename];
    const bundle = await accessLensSettings.compactEvidence(), snapshots = await accessLensSettings.expandCompactBundle(bundle);
    let replay;
    try { await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'pass' }); } catch (error) { replay = error.code; }
    return { response, pending, snapshots, events: bundle.events, replay, newActor, originalActor, otherActor, original: incoming };
  });
  expect(result.response.confirmedReport.manualChecks['1.4.1']).toMatchObject({ status: 'fail', attribution: result.newActor });
  expect(Date.parse(result.response.confirmedReport.manualChecks['1.4.1'].checkedAt)).toBeGreaterThan(Date.parse(result.original.manualChecks['1.4.1'].checkedAt));
  expect(result.response.confirmedReport.scanId).toBe(result.original.scanId); expect(result.response.confirmedReport.scannedAt).toBe(result.original.scannedAt);
  expect(result.response.confirmedReport.attribution).toEqual(result.originalActor); expect(result.response.queued).toBe(true); expect(result.response.download).toBeUndefined();
  const actors = result.snapshots.map(entry => entry.report.manualChecks['1.4.1']?.attribution?.auditorId);
  expect(actors).toEqual(expect.arrayContaining([result.originalActor.auditorId, result.otherActor.auditorId, result.newActor.auditorId]));
  expect(result.events.some(event => event.eventType === 'manual-review-evidence-preserved' && event.attribution?.auditorId === result.newActor.auditorId)).toBe(true);
  expect(result.pending.report.manualChecks['1.4.1'].attribution).toEqual(result.newActor); expect(result.replay).toBe('REVIEW_CONFLICT_CHANGED');
  expect(result.pending.bytes).toBe(JSON.stringify({ report: result.pending.report, resolutionGuard: result.pending.resolutionGuard }).length * 2);
});

test('element resolution requires explicit applicability confirmation and does not approve its criterion', async ({ page }) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const incoming = structuredClone(base), previous = structuredClone(base), target = ['img:nth-child(1)'];
    const element = status => ({ reviewId: crypto.randomUUID(), scanId: base.scanId, target, status, checkedAt: at, attribution: originalActor });
    incoming.manualChecks['1.1.1'] = { status: 'not-tested', checkedAt: at, elementReviews: [element('pass')] };
    previous.manualChecks['1.1.1'] = { status: 'not-tested', checkedAt: at, elementReviews: [element('fail')] };
    const conflict = await pair(incoming, previous); let blocked;
    try { await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'not-applicable' }); } catch (error) { blocked = error.code; }
    const response = await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'not-applicable', notApplicableConfirmed: true });
    return { blocked, report: response.confirmedReport, original: incoming };
  });
  expect(result.blocked).toBe('INVALID_REVIEW_RESOLUTION');
  expect(result.report.manualChecks['1.1.1']).toMatchObject({ status: 'not-tested', checkedAt: result.original.manualChecks['1.1.1'].checkedAt });
  expect(result.report.manualChecks['1.1.1'].elementReviews[0]).toMatchObject({ status: 'not-applicable', notApplicableReason: 'auditor-confirmed-element-not-applicable', attribution: null });
  expect(result.report.wcagCoverage.criteria.find(item => item.id === '1.1.1').status).not.toBe('pass');
});

test('a changed source or future timestamp blocks confirmation without rewriting the existing decision', async ({ page }) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const incoming = structuredClone(base), previous = structuredClone(base), future = new Date(Date.now() + 100000).toISOString();
    incoming.manualChecks['1.4.1'] = { status: 'fail', checkedAt: future }; previous.manualChecks['1.4.1'] = { status: 'pass', checkedAt: future };
    const conflict = await pair(incoming, previous); let clock, changed;
    try { await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'fail' }); } catch (error) { clock = error.code; }
    const third = structuredClone(previous); third.manualChecks['1.4.1'] = { status: 'not-tested', checkedAt: new Date(Date.parse(future) + 1).toISOString() };
    await accessLensSettings.enqueue(third, filename);
    try { await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'fail' }); } catch (error) { changed = error.code; }
    return { clock, changed, report: (await accessLensSettings.pending())[filename].report };
  });
  expect(result.clock).toBe('REVIEW_CLOCK_CONFLICT'); expect(result.changed).toBe('REVIEW_CONFLICT_CHANGED'); expect(result.report.manualChecks['1.4.1'].status).toBe('not-tested');
});

test('a decision arriving during confirmation is protected by the atomic queue guard', async ({ page }) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const incoming = structuredClone(base), previous = structuredClone(base);
    incoming.manualChecks['1.4.1'] = { status: 'fail', checkedAt: at }; previous.manualChecks['1.4.1'] = { status: 'pass', checkedAt: at };
    const conflict = await pair(incoming, previous);
    accessLensSettings.auditor = async () => {
      const third = structuredClone(previous); third.manualChecks['1.4.1'] = { status: 'not-tested', checkedAt: new Date(Date.now() - 1).toISOString() };
      await accessLensSettings.enqueue(third, filename); return newActor;
    };
    const response = await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'fail' });
    return { response, pending: (await accessLensSettings.pending())[filename].report };
  });
  expect(result.response.code).toBe('REVIEW_CONFLICT_CHANGED'); expect(result.pending.manualChecks['1.4.1'].status).toBe('not-tested');
  expect(result.response.confirmedReport.manualChecks['1.4.1'].status).toBe('fail');
});

test('finding and keyboard conflicts receive new independent confirmations without clearing recurring failures', async ({ page }) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const incoming = structuredClone(base), previous = structuredClone(base), sourceScanId = crypto.randomUUID(), target = ['img:nth-child(1)'];
    const record = { verificationId: crypto.randomUUID(), findingId: await accessLensWorkflow.findingId(sourceScanId, 'image-alt', target), sourceScanId,
      sourceScannedAt: at, verificationScanId: base.scanId, rule: 'image-alt', target, checkedAt: at, attribution: originalActor };
    incoming.findingVerifications = [{ ...record, status: 'withdrawn' }]; previous.findingVerifications = [{ ...record, status: 'verified-fixed', attribution: otherActor }];
    incoming.results.violations.push({ id: 'image-alt', nodes: [{ target }] });
    const conflict = await pair(incoming, previous); let blocked;
    try { await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'verified-fixed' }); } catch (error) { blocked = error.code; }
    const withdrawn = await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'withdrawn' });
    await accessLensSettings.deletePending();
    const next = structuredClone(base), prior = structuredClone(base), runId = crypto.randomUUID();
    const run = { id: runId, startedAt: at, status: 'completed', entries: [], mode: 'tab-traversal', scannedAt: base.scannedAt, limitations: [], reviewRequired: true };
    next.keyboardTest = { ...run, assessment: { runId, status: 'pass', checkedAt: at, attribution: originalActor } };
    prior.keyboardTest = { ...run, assessment: { runId, status: 'fail', checkedAt: at, attribution: otherActor } };
    const keyboardConflict = await pair(next, prior);
    await accessLensSettings.write({ attribution: newActor }, 'auditor-profile');
    const keyboard = await accessLensSettings.resolveReviewConflict({ report: next, filename, conflict: keyboardConflict, status: 'not-reviewed' });
    return { blocked, withdrawn: withdrawn.confirmedReport, keyboard: keyboard.confirmedReport, newActor, runId };
  });
  expect(result.blocked).toBe('INVALID_REVIEW_RESOLUTION'); expect(result.withdrawn.findingVerifications[0].status).toBe('withdrawn'); expect(result.withdrawn.results.violations).toHaveLength(1);
  expect(result.keyboard.keyboardTest.id).toBe(result.runId); expect(result.keyboard.keyboardTest.assessment).toMatchObject({ status: 'not-reviewed', attribution: result.newActor });
  expect(result.keyboard.manualChecks).toEqual({});
});

test('a changed disk decision stays protected on retries and can be resolved only after reviewing the new conflict', async ({ page }) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const incoming = structuredClone(base), previous = structuredClone(base);
    incoming.manualChecks['1.4.1'] = { status: 'fail', checkedAt: at }; previous.manualChecks['1.4.1'] = { status: 'pass', checkedAt: at };
    const conflict = await pair(incoming, previous), read = accessLensSettings.read.bind(accessLensSettings);
    const third = structuredClone(previous); third.manualChecks['1.4.1'] = { status: 'not-tested', checkedAt: new Date(Date.now() - 1000).toISOString() };
    let reads = 0, writes = 0, contents = JSON.stringify(previous);
    const directory = { queryPermission: async () => 'granted', getFileHandle: async () => ({
      getFile: async () => { if (++reads === 2) contents = JSON.stringify(third); return new File([contents], filename); },
      createWritable: async () => { let staged; return { write: async data => { staged = data; }, close: async () => { contents = staged; writes++; }, abort: async () => {} }; }
    }) };
    accessLensSettings.read = key => key ? read(key) : Promise.resolve({ directory, autoSave: true });
    const response = await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'fail' });
    const retry = await accessLensSettings.flushOne(filename), before = JSON.parse(contents), beforeWrites = writes;
    const resolved = await accessLensSettings.resolveReviewConflict({ report: response.confirmedReport, filename, conflict: response.conflict, status: 'fail' });
    return { response, retry, before, beforeWrites, resolved, final: JSON.parse(contents), writes };
  });
  expect(result.response.code).toBe('REVIEW_CONFLICT_CHANGED'); expect(result.response.conflict.cause).toBe('source-changed');
  expect(result.retry.code).toBe('REVIEW_CONFLICT_CHANGED'); expect(result.before.manualChecks['1.4.1'].status).toBe('not-tested'); expect(result.beforeWrites).toBe(0);
  expect(result.resolved.saved).toBe(true); expect(result.final.manualChecks['1.4.1'].status).toBe('fail'); expect(result.writes).toBe(1);
});

test('unsafe conflict context is omitted from errors and rejected before recording a confirmation', async ({ page }) => {
  await load(page);
  const result = await page.evaluate(async () => {
    const incoming = structuredClone(base), previous = structuredClone(base);
    incoming.manualChecks['1.4.1'] = { status: 'fail', checkedAt: at }; previous.manualChecks['1.4.1'] = { status: 'pass', checkedAt: at };
    const conflict = await pair(incoming, previous); conflict.sourceMetadata = 'PRIVATE_SOURCE';
    const error = accessLensSettings.saveError(Object.assign(accessLensSettings.failure('REVIEW_CONFLICT'), { conflict })); let rejected = false;
    try { await accessLensSettings.resolveReviewConflict({ report: incoming, filename, conflict, status: 'pass' }); } catch { rejected = true; }
    return { error, rejected, pending: (await accessLensSettings.pending())[filename].report };
  });
  expect(result.error.conflict).toBeUndefined(); expect(JSON.stringify(result.error)).not.toContain('PRIVATE_SOURCE'); expect(result.rejected).toBe(true);
  expect(result.pending.manualChecks['1.4.1'].status).toBe('pass');
});

async function inspector(page) {
  await load(page);
  await page.evaluate(async () => {
    window.files = {}; window.resolutionCalls = 0; window.seeded = false;
    const read = accessLensSettings.read.bind(accessLensSettings);
    const directory = { queryPermission: async () => 'granted', getFileHandle: async (name, options) => {
      if (!(name in files)) { if (!options?.create) throw new DOMException('Missing', 'NotFoundError'); files[name] = ''; }
      return { getFile: async () => new File([files[name]], name), createWritable: async () => { let staged; return { write: async data => { staged = data; }, close: async () => { files[name] = staged; }, abort: async () => {} }; } };
    } };
    accessLensSettings.read = key => key ? read(key) : Promise.resolve({ directory, autoSave: false, staleDays: 7 });
    await accessLensSettings.write({ attribution: originalActor }, 'auditor-profile');
    window.chrome = { runtime: { id: 'resolution-test', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      try {
        if (message.type === 'access-lens-attribution') return { attribution: await accessLensSettings.auditor() };
        if (message.type === 'access-lens-history') return accessLensSettings.history(message.filename, message.next);
        if (message.type === 'access-lens-save') {
          if (!seeded && message.report.manualChecks['1.4.1']) {
            seeded = true; const prior = structuredClone(message.report); prior.manualChecks['1.4.1'].status = 'fail'; prior.manualChecks['1.4.1'].attribution = otherActor;
            await accessLensSettings.enqueue(prior, message.filename);
          }
          return accessLensSettings.saveRecoverable(message.report, message.decisionsChanged ? false : message.automatic, message.filename, message.metadata, false, message.decisionsChanged);
        }
        if (message.type === 'access-lens-review-resolve') { resolutionCalls++; return await accessLensSettings.resolveReviewConflict(message); }
        if (message.type === 'access-lens-sitemap') return { nodes: {} };
        return {};
      } catch (error) { return accessLensSettings.saveError(error); }
    } } };
  });
  for (const name of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','checks.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: name });
  const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual'); await ui.locator('[data-check="1.4.1"]').selectOption('pass'); await expect(ui.locator('#resolveReviewConflict')).toBeVisible();
  return ui;
}

test('canceling the conflict dialog records nothing and restores focus without choosing a default', async ({ page }) => {
  const ui = await inspector(page);
  const before = await page.evaluate(async () => Object.keys(await accessLensSettings.retainedSnapshots()).length);
  await ui.locator('#resolveReviewConflict').click();
  await expect(ui.locator('#conflictDecision')).toHaveValue(''); await expect(ui.locator('#confirmReviewResolution')).toBeDisabled();
  await expect(ui.locator('#conflictDecision')).toBeFocused(); await page.keyboard.press('Escape');
  await expect(ui.locator('#reviewConflictDialog')).toHaveCount(0); await expect(ui.locator('#resolveReviewConflict')).toBeFocused();
  expect(await page.evaluate(() => resolutionCalls)).toBe(0); expect(await page.evaluate(async () => Object.keys(await accessLensSettings.retainedSnapshots()).length)).toBe(before);
});

test('the conflict dialog records explicit applicability with the current auditor and a fresh timestamp', async ({ page }) => {
  const ui = await inspector(page);
  await page.evaluate(() => accessLensSettings.write({ attribution: newActor }, 'auditor-profile'));
  await ui.locator('#resolveReviewConflict').click(); await ui.locator('#conflictDecision').selectOption('not-applicable');
  await expect(ui.locator('#confirmReviewResolution')).toBeDisabled(); await ui.locator('#conflictNotApplicable').check();
  await expect(ui.locator('#confirmReviewResolution')).toBeEnabled();
  await page.screenshot({ path: 'test-results/review-conflict-confirmation.png' });
  await ui.locator('#confirmReviewResolution').click(); await expect(ui.locator('#reviewConflictDialog')).toHaveCount(0);
  await expect(ui.locator('#saveStatus')).toContainText('New confirmation preserved'); await expect(ui.locator('#export')).toBeFocused();
  const result = await page.evaluate(() => ({ files: Object.values(files).filter(Boolean).map(text => JSON.parse(text)), newActor }));
  const saved = result.files.find(report => report.schemaVersion === '2.1');
  expect(saved.manualChecks['1.4.1']).toMatchObject({ status: 'not-applicable', attribution: result.newActor });
  expect(saved.attribution.auditorId).not.toBe(result.newActor.auditorId);
});
