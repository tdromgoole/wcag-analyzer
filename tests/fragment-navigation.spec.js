const { test, expect } = require('@playwright/test');
const path = require('node:path');

test.beforeEach(async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  for (const file of ['export.js','workflow.js','features.js','checks.js','save-settings.js','recovery.js','compact-evidence.js']) await page.addScriptTag({ path: path.resolve(file) });
});

test('fragment discovery respects native target forms and excludes other documents, routes and browser directives', async ({ page }) => {
  await page.setContent(`<main><h1>Fragment scenarios</h1>
    <a href="#PRIVATE_MISSING">PRIVATE_LABEL</a><a href="#PRIVATE%20VALID">Valid encoded ID</a><div id="PRIVATE VALID">Target</div>
    <a href="#PRIVATE%20RAW">Literal encoded ID</a><div id="PRIVATE%20RAW">Target</div><a href="#%ZZPRIVATE_VALID">Literal percent ID</a><div id="%ZZPRIVATE_VALID">Target</div><a href="#%FFPRIVATE_VALID">Replacement decoding</a><div id="�PRIVATE_VALID">Target</div><a href="#PRIVATE_NAME">Named anchor</a><a name="PRIVATE_NAME"></a>
    <a href="#PRIVATE_INPUT">Input name is not an anchor destination</a><input name="PRIVATE_INPUT">
    <a href="#%FFPRIVATE">Malformed encoding</a><a href="#top">Top</a><a href="#">Empty</a>
    <a href="#/PRIVATE_ROUTE">Route</a><a href="#!/PRIVATE_ROUTE">Hashbang</a>
    <a href="#:~:text=PRIVATE_TEXT">Text directive</a><a href="#PRIVATE%20VALID:~:text=PRIVATE_TEXT">Target and text directive</a>
    <a href="/other#PRIVATE_OTHER">Other document</a><a href="https://example.invalid/#PRIVATE_FOREIGN">Other site</a>
    <a href="?changed=PRIVATE_QUERY#PRIVATE_QUERY_TARGET">Other query</a>
    <a hidden href="#PRIVATE_HIDDEN">Hidden</a><div id="shadow"></div></main>`);
  await page.evaluate(() => {
    document.getElementById('shadow').attachShadow({ mode: 'open' }).innerHTML = '<a href="#PRIVATE_SHADOW">Shadow-only destination</a><div id="PRIVATE_SHADOW">Shadow target</div>';
  });
  const check = await page.evaluate(() => accessLensChecks.snapshot().checks.find(item => item.id === 'fragment-navigation'));
  expect(check.status).toBe('needs-review'); expect(check.criteria).toEqual(['2.4.1']);
  expect(check.observations).toHaveLength(4); // Missing ID, input name, malformed ID, shadow-only ID; a different query is excluded.
  expect(check.observations.filter(item => item.measurements.fragmentDecodingFailed)).toHaveLength(1);
  expect(check.observations.every(item => item.measurements.sameDocumentFragment && item.measurements.fragmentTargetPresent === false)).toBe(true);
  expect(JSON.stringify(check)).not.toContain('PRIVATE');
});

test('base URLs and new scan snapshots determine current destination evidence without modifying earlier records', async ({ page }) => {
  await page.setContent('<main><a href="#later">Skip to later</a></main>');
  const result = await page.evaluate(() => {
    const candidate = () => accessLensChecks.snapshot().checks.find(item => item.id === 'fragment-navigation');
    const first = candidate();
    document.querySelector('main').insertAdjacentHTML('beforeend','<div id="later">Later target</div>');
    const resolved = candidate();
    document.getElementById('later').remove();
    const base = document.createElement('base'); base.href = 'https://example.invalid/other/'; document.head.append(base);
    return { first, resolved, differentBase: candidate() };
  });
  expect(result.first.observations).toHaveLength(1);
  expect(result.resolved.observations).toHaveLength(0);
  expect(result.resolved.status).toBe('no-indicators-detected');
  expect(result.differentBase.observations).toHaveLength(0);
});

test('candidate limits stay visible and never turn another working mechanism into an automatic failure or approval', async ({ page }) => {
  await page.setContent('<main><h1>Working landmark</h1>' + '<a href="#missing">Review link</a>'.repeat(105) + '</main>');
  const result = await page.evaluate(() => {
    const snapshot = accessLensChecks.snapshot(), check = snapshot.checks.find(item => item.id === 'fragment-navigation');
    const coverage = accessLensWorkflow.coverage({ scannedAt: snapshot.recordedAt, results: {}, supplementalChecks: snapshot, completeness: { status: 'completed-for-scope' } });
    return { check, criterion: coverage.criteria.find(item => item.id === '2.4.1') };
  });
  expect(result.check.observations).toHaveLength(100); expect(result.check.truncated).toBe(true);
  expect(result.criterion.status).toBe('needs-review');
  expect(result.criterion.elementCoverage.candidateEnumerationLimited).toBe(true);
});

test('fragment review survives strict normalization, compact evidence and reduced reporting without raw destinations', async ({ page }) => {
  await page.setContent('<main><a href="#PRIVATE_DESTINATION">PRIVATE_LABEL</a></main>');
  const result = await page.evaluate(async () => {
    const report = { schemaVersion: '2.1', scanId: crypto.randomUUID(), pagePath: location.href, scannedAt: new Date().toISOString(),
      privacy: { mode: 'content-free' }, supplementalChecks: accessLensChecks.snapshot(), results: { violations: [], incomplete: [], passes: [], inapplicable: [] }, completeness: { status: 'completed-for-scope' } };
    const filename = `access-lens-${'a'.repeat(64)}.json`;
    await accessLensSettings.retainSnapshot(report, filename);
    const expanded = await accessLensSettings.expandCompactBundle(await accessLensSettings.compactEvidence());
    const restored = expanded[0].report;
    const projected = accessLensFeatures.reportEvidence(restored, filename);
    return { restored, coverage: accessLensWorkflow.coverage(projected.report).criteria.find(item => item.id === '2.4.1') };
  });
  expect(result.restored.supplementalChecks.checks.find(item => item.id === 'fragment-navigation').observations).toHaveLength(1);
  expect(result.coverage.status).toBe('needs-review');
  expect(JSON.stringify(result)).not.toContain('PRIVATE');
});

test('inspector exposes the candidate and explains why it is manual even when a main landmark exists', async ({ page }) => {
  await page.setContent('<main><h1>Trail information</h1><a href="#PRIVATE_MISSING">Skip to trail details</a></main>');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Additional checks');
  const card = ui.locator('[data-check="fragment-navigation"]');
  await expect(card.locator('summary')).toContainText('1 review candidate');
  await card.locator('summary').click();
  await expect(card).toContainText('not a confirmed WCAG failure');
  await ui.locator('#viewSelect').selectOption('Manual');
  await expect(ui.locator('.criterion-evidence[data-criterion="2.4.1"]')).toContainText(/^needs-review/);
  await expect(ui.locator('[data-check="2.4.1"]')).toHaveValue('not-tested');
});
