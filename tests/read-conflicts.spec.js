const { test, expect } = require('@playwright/test');
const path = require('node:path');

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  for (const file of ['export.js','workflow.js','features.js','save-settings.js','recovery.js']) await page.addScriptTag({ path: path.resolve(file) });
  await page.evaluate(() => {
    window.filename = `access-lens-${'b'.repeat(64)}.json`;
    window.at = new Date(Date.now() - 10000).toISOString();
    window.base = { schemaVersion: '2.1', scanId: crypto.randomUUID(), pagePath: location.href, scannedAt: at, privacy: { mode: 'content-free' },
      results: { violations: [], incomplete: [], passes: [{ id: 'document-title', tags: ['wcag242'], nodes: [] }], inapplicable: [] },
      completeness: { status: 'completed-for-scope' }, manualChecks: {}, pageState: { key: '0'.repeat(64) } };
    window.check = status => ({ status, checkedAt: at, attribution: null });
  });
});

test('read projection withholds equal-time criterion decisions independently of source order until a newer confirmation exists', async ({ page }) => {
  const result = await page.evaluate(() => {
    const first = { checklist: { '1.4.1': check('pass'), '1.3.1': check('pass') } }, second = { checklist: { '1.4.1': check('fail') } };
    const before = JSON.stringify([first, second]);
    const a = accessLensWorkflow.readReviewEvidence([first, second]), b = accessLensWorkflow.readReviewEvidence([second, first]);
    const confirmed = accessLensWorkflow.readReviewEvidence([first, second, { checklist: { '1.4.1': { ...check('pass'), checkedAt: new Date().toISOString() } } }]);
    return { a, b, confirmed, unchanged: before === JSON.stringify([first, second]) };
  });
  expect(result.a).toEqual(result.b); expect(result.a.checklist['1.4.1']).toBeUndefined(); expect(result.a.checklist['1.3.1'].status).toBe('pass');
  expect(result.a.reviewConflictCount).toBe(1); expect(result.confirmed.reviewConflictCount).toBe(0); expect(result.confirmed.checklist['1.4.1'].status).toBe('pass'); expect(result.unchanged).toBe(true);
});

test('element conflicts block only their applicable current scan and cannot be cleared by criterion approval', async ({ page }) => {
  const result = await page.evaluate(() => {
    const element = status => ({ reviewId: crypto.randomUUID(), scanId: base.scanId, target: ['button:nth-child(1)'], ...check(status) });
    const sources = ['pass','fail'].map(status => ({ checklist: { '2.1.1': { ...check('pass'), checkedAt: new Date().toISOString(), elementReviews: [element(status)] } } }));
    const current = accessLensWorkflow.readReviewEvidence(sources, base.scanId), later = accessLensWorkflow.readReviewEvidence(sources, crypto.randomUUID());
    return { current, later };
  });
  expect(result.current.checklist['2.1.1']).toBeUndefined(); expect(result.current.reviewConflicts[0].kind).toBe('element');
  expect(result.later.reviewConflictCount).toBe(0); expect(result.later.checklist['2.1.1'].status).toBe('pass');
});

test('ambiguous finding confirmations and keyboard assessments are withheld without inventing a replacement decision', async ({ page }) => {
  const result = await page.evaluate(() => {
    const id = crypto.randomUUID(), findingId = 'a'.repeat(64);
    const sources = ['pass','fail'].map((status,index) => ({ checklist: {}, findingVerifications: [{ findingId, ...check(index ? 'withdrawn' : 'verified-fixed') }],
      keyboardTest: { id, startedAt: at, entries: [], status: 'completed', assessment: { ...check(status), runId: id } } }));
    const before = JSON.stringify(sources), read = accessLensWorkflow.readReviewEvidence(sources);
    return { read, unchanged: before === JSON.stringify(sources) };
  });
  expect(result.read.findingVerifications).toEqual([]); expect(result.read.keyboardTest.assessment).toBeUndefined(); expect(result.read.reviewConflictCount).toBe(2); expect(result.unchanged).toBe(true);
});

test('distinct keyboard runs with identical start times are disclosed rather than selected by list order', async ({ page }) => {
  const result = await page.evaluate(() => {
    const sources = ['pass','fail'].map(status => ({ checklist: {}, keyboardTest: { id: crypto.randomUUID(), startedAt: at, assessment: check(status), entries: [] } }));
    const a = accessLensWorkflow.readReviewEvidence(sources), b = accessLensWorkflow.readReviewEvidence(sources.slice().reverse());
    const fresh = { checklist: {}, keyboardTest: { status: 'completed', id: crypto.randomUUID(), startedAt: new Date().toISOString(), assessment: check('not-reviewed'), entries: [] } };
    return { a, b, fresh: accessLensWorkflow.readReviewEvidence([...sources, fresh]) };
  });
  expect(result.a).toEqual(result.b); expect(result.a.keyboardTest).toBeUndefined(); expect(result.a.reviewConflicts[0]).toMatchObject({ kind: 'keyboard-run', runCount: 2 });
  expect(result.fresh.reviewConflictCount).toBe(0); expect(result.fresh.keyboardTest.assessment.status).toBe('not-reviewed');
});

test('history restoration preserves both originals and does not reinstate a disputed queued approval', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const first = structuredClone(base), second = structuredClone(base);
    first.manualChecks['1.4.1'] = check('pass'); second.manualChecks['1.4.1'] = check('fail');
    await accessLensSettings.enqueue(first, filename);
    try { await accessLensSettings.enqueue(second, filename); } catch {}
    const before = JSON.stringify(await accessLensSettings.retainedSnapshots());
    const restored = await accessLensSettings.history(filename), unchanged = before === JSON.stringify(await accessLensSettings.retainedSnapshots());
    const confirmed = structuredClone(base); confirmed.manualChecks['1.4.1'] = { ...check('pass'), checkedAt: new Date().toISOString() };
    await accessLensSettings.enqueue(confirmed, filename);
    return { restored, unchanged, after: await accessLensSettings.history(filename) };
  });
  expect(result.restored.checklist?.['1.4.1']).toBeUndefined(); expect(result.restored.reviewConflictCount).toBe(1); expect(result.unchanged).toBe(true);
  expect(result.after.reviewConflictCount).toBeUndefined(); expect(result.after.checklist['1.4.1'].status).toBe('pass');
});

test('site JSON and readable HTML disclose conflicts without granting criterion or state completion', async ({ page }) => {
  const result = await page.evaluate(() => {
    const sources = ['pass','fail'].map(status => { const report = structuredClone(base); report.manualChecks['1.4.1'] = check(status); return accessLensFeatures.reportEvidence(report, filename); });
    const report = accessLensFeatures.savedSiteReport(sources, location.origin), reversed = accessLensFeatures.savedSiteReport(sources.slice().reverse(), location.origin);
    return { report, reversed: reversed.pages[0].states[0].criteria.find(item => item.id === '1.4.1').status, html: accessLensFeatures.siteReportHTML(report) };
  });
  const state = result.report.pages[0].states[0];
  expect(state.status).toBe('needs-review'); expect(state.manualChecks['1.4.1']).toBeUndefined(); expect(state.criteria.find(item => item.id === '1.4.1').status).toBe('needs-review');
  expect(result.reversed).toBe('needs-review'); expect(result.report.summary.unresolvedReviewConflicts).toBe(1); expect(result.html).toContain('Unresolved review conflicts: 1');
  expect(result.html).toContain('No current approval'); expect(state.reviewConflicts[0].decisions.map(record => record.status).sort()).toEqual(['fail','pass']);
});

test('conflict disclosures are bounded while total unresolved count remains accurate', async ({ page }) => {
  const result = await page.evaluate(() => {
    const first = { checklist: {}, findingVerifications: [] }, second = { checklist: {}, findingVerifications: [] };
    for (let index = 0; index < 105; index++) {
      const findingId = index.toString(16).padStart(64,'0');
      first.findingVerifications.push({ findingId, ...check('verified-fixed') }); second.findingVerifications.push({ findingId, ...check('withdrawn') });
    }
    return accessLensWorkflow.readReviewEvidence([first, second]);
  });
  expect(result.reviewConflictCount).toBe(105); expect(result.reviewConflicts).toHaveLength(100); expect(result.reviewConflictsTruncated).toBe(true); expect(result.findingVerifications).toEqual([]);
});

test('inspector discloses disputed prior reviews and clears current attention only after a fresh decision', async ({ page }) => {
  await page.evaluate(async () => {
    const key = await accessLensWorkflow.state('0'); base.pageState = key;
    window.historyFilename = await accessLensFilename(location.href, key.key);
    const first = structuredClone(base), second = structuredClone(base); first.manualChecks['1.4.1'] = check('pass'); second.manualChecks['1.4.1'] = check('fail');
    await accessLensSettings.enqueue(first, historyFilename); try { await accessLensSettings.enqueue(second, historyFilename); } catch {}
    window.chrome = { runtime: { id: 'read-conflict-test', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if (message.type === 'access-lens-history') return accessLensSettings.history(message.filename, message.next);
      if (message.type === 'access-lens-save') return accessLensSettings.saveRecoverable(message.report, message.decisionsChanged ? false : message.automatic, message.filename, undefined, false, message.decisionsChanged);
      if (message.type === 'access-lens-sitemap') return { nodes: {} };
      if (message.type === 'access-lens-attribution') return { attribution: null };
      return {};
    } } };
  });
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','checks.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#scanDetails > summary')).toContainText('Review conflicts');
  await ui.locator('#scanDetails').evaluate(element => { element.open = true; });
  await expect(ui.locator('#historyConflictNotice')).toContainText('no approval was inferred');
  await ui.locator('#viewSelect').selectOption('Manual'); await expect(ui.locator('[data-check="1.4.1"]')).toHaveValue('not-tested');
  await ui.locator('[data-check="1.4.1"]').selectOption('pass'); await expect(ui.locator('#historyConflictNotice')).toBeHidden();
});

test('latest keyboard recovery cannot reinstate a withheld conflicting assessment', async ({ page }) => {
  await page.evaluate(() => {
    const id = crypto.randomUUID();
    window.recoveryRun = { id, startedAt: at, scannedAt: at, status: 'completed', reason: 'step-limit-reached', entries: [], limitations: [], repeatedFocus: [],
      assessment: { ...check('pass'), runId: id } };
    const withoutAssessment = { ...recoveryRun }; delete withoutAssessment.assessment;
    window.chrome = { runtime: { id: 'keyboard-read-conflict', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if (message.type === 'access-lens-history') return { checklist: {}, keyboardTest: withoutAssessment,
        reviewConflicts: [{ kind: 'keyboard-assessment', runId: id, startedAt: at, decisions: [check('pass'),check('fail')], decisionCount: 2 }] };
      if (message.type === 'access-lens-keyboard' && message.action === 'latest') return { run: recoveryRun };
      if (message.type === 'access-lens-save') return message.automatic ? { skipped: true } : { download: true };
      if (message.type === 'access-lens-sitemap') return { nodes: {} };
      return {};
    } } };
  });
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','checks.js','keyboard.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Keyboard test'); await expect(ui.locator('#keyboardAssessment')).toHaveValue('not-reviewed');
  const pending = page.waitForEvent('download'); await ui.locator('#export').click();
  let text = ''; for await (const chunk of await (await pending).createReadStream()) text += chunk;
  const report = JSON.parse(text); expect(report.keyboardTest.assessment).toBeUndefined(); expect(report.wcagCoverage.keyboardEvidence.reviewStatus).not.toBe('pass');
  expect(await page.evaluate(() => recoveryRun.assessment.status)).toBe('pass');
  await page.evaluate(() => {
    const id = crypto.randomUUID();
    recoveryRun = { ...recoveryRun, id, startedAt: new Date().toISOString(), assessment: { status: 'not-reviewed', runId: id } };
  });
  await ui.locator('#scan').click(); await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#historyConflictNotice')).toBeHidden();
});

test('storage-only callers refuse ambiguous multi-source restoration when the workflow catalog is absent', async ({ page }) => {
  const result = await page.evaluate(async () => {
    await accessLensSettings.write({ rememberHistory: true });
    await accessLensSettings.write({ checklist: { keyboard: { status: 'pass' } } }, 'history:' + filename);
    accessLensSettings.savedReview = async () => ({ checklist: { keyboard: { status: 'fail' } } });
    delete globalThis.accessLensWorkflow; let code;
    try { await accessLensSettings.history(filename); } catch (error) { code = error.code; }
    return { code, original: await accessLensSettings.read('history:' + filename) };
  });
  expect(result.code).toBe('HISTORY_UNAVAILABLE'); expect(result.original.checklist.keyboard.status).toBe('pass');
});

test('a truncated history notice remains visible even when none of the omitted conflicts can be displayed', async ({ page }) => {
  await page.evaluate(() => {
    window.chrome = { runtime: { id: 'bounded-history-notice', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if (message.type === 'access-lens-history') return { checklist: {}, reviewConflicts: [], reviewConflictCount: 105, reviewConflictsTruncated: true };
      if (message.type === 'access-lens-save') return { skipped: true };
      if (message.type === 'access-lens-sitemap') return { nodes: {} };
      return {};
    } } };
  });
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','checks.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#scanDetails > summary')).toContainText('Review conflicts');
  await ui.locator('#scanDetails').evaluate(element => { element.open = true; });
  await expect(ui.locator('#historyConflictNotice')).toContainText('105 additional prior conflicts');
});


test('interrupted replacement preserves fresh traversal requirement through normalization and saved choices', async ({ page }) => {
  const result = await page.evaluate(() => {
    const originals = ['pass','fail'].map(status => ({ keyboardTest: { id: crypto.randomUUID(), startedAt: at, status: 'completed', entries: [], assessment: check(status) } }));
    const run = { id: crypto.randomUUID(), startedAt: new Date().toISOString(), freshTraversalAfter: at, status: 'interrupted', entries: [], assessment: check('pass') };
    run.assessment.runId = run.id;
    const report = accessLensSettings.normalizeEvidence({ ...base, keyboardTest: run });
    const choices = accessLensSettings.reviewChoices(report);
    const interrupted = accessLensWorkflow.readReviewEvidence([...originals, choices]);
    const alone = accessLensWorkflow.readReviewEvidence([choices]);
    const complete = accessLensWorkflow.readReviewEvidence([...originals, { keyboardTest: { ...run, status: 'completed', assessment: undefined } }]);
    const malformed = structuredClone(report); malformed.keyboardTest.freshTraversalAfter = malformed.keyboardTest.startedAt;
    let rejected = false; try { accessLensSettings.normalizeEvidence(malformed); } catch { rejected = true; }
    return { interrupted, alone, complete, rejected, coverage: accessLensWorkflow.coverage(report).keyboardEvidence };
  });
  expect(result.interrupted.keyboardRunConflict.requiredAction).toBe('fresh-traversal');
  expect(result.interrupted.keyboardTest.assessment).toBeUndefined();
  expect(result.alone.keyboardRunConflict.requiredAction).toBe('fresh-traversal');
  expect(result.complete.keyboardRunConflict).toBeUndefined();
  expect(result.complete.keyboardTest.assessment).toBeUndefined();
  expect(result.coverage.reviewStatus).toBe('needs-review'); expect(result.rejected).toBe(true);
});


test('inspector requires a fresh completed traversal even when bounded conflict details omit the keyboard subject', async ({ page }) => {
  await page.evaluate(() => {
    window.recoveryRun = { id: crypto.randomUUID(), startedAt: new Date().toISOString(), freshTraversalAfter: at, scannedAt: at,
      status: 'interrupted', reason: 'stopped-by-user', entries: [], limitations: [], repeatedFocus: [] };
    window.chrome = { runtime: { id: 'fresh-traversal-ui', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if (message.type === 'access-lens-history') return { checklist: {}, keyboardTest: recoveryRun,
        keyboardRunConflict: { kind: 'keyboard-run', startedAt: at, requiredAction: 'fresh-traversal' } };
      if (message.type === 'access-lens-keyboard' && message.action === 'latest') return { run: recoveryRun, ...(recoveryRun.status !== 'completed' ? { freshTraversalRequiredAfter: at } : {}) };
      if (message.type === 'access-lens-save') return { skipped: true };
      if (message.type === 'access-lens-sitemap') return { nodes: {} };
      return {};
    } } };
  });
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','checks.js','keyboard.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Keyboard test');
  await expect(ui.locator('#keyboardFreshRequired')).toContainText('Interrupted attempts remain incomplete');
  await expect(ui.locator('#keyboardAssessment')).toBeDisabled();
  await expect(ui.locator('#runKeyboard')).toBeEnabled();
  await expect(ui.locator('#keyboardReady')).toHaveCount(0);
  await page.evaluate(() => { recoveryRun = { ...recoveryRun, status: 'completed' }; });
  await ui.locator('#scan').click(); await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#keyboardFreshRequired')).toHaveCount(0);
  await expect(ui.locator('#keyboardAssessment')).toBeEnabled();
  await expect(ui.locator('#keyboardAssessment')).toHaveValue('not-reviewed');
});
