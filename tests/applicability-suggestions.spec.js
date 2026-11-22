const { test, expect } = require('@playwright/test');
const path = require('node:path');
async function scripts(page, files) { for (const file of files) await page.addScriptTag({ path: path.resolve(file) }); }

test('media suggestions stay unverified and are suppressed by observed media or unresolved containers and limits', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await scripts(page, ['checks.js', 'workflow.js']);
  const result = await page.evaluate(() => {
    const snapshot = accessLensChecks.snapshot(), report = { scannedAt: new Date().toISOString(), results: {}, supplementalChecks: snapshot };
    const initial = accessLensWorkflow.coverage(report).criteria.find(item => item.id === '1.2.2');
    report.results.violations = [{ id: 'video-caption', tags: ['wcag122'], nodes: [] }];
    const failing = accessLensWorkflow.coverage(report).criteria.find(item => item.id === '1.2.2');
    const suppressed = [];
    for (const tag of ['video', 'audio', 'iframe', 'canvas', 'synthetic-widget']) {
      const element = document.createElement(tag); document.body.append(element);
      suppressed.push(accessLensChecks.snapshot().applicabilitySuggestions.length === 0); element.remove();
    }
    const host = document.createElement('div'); document.body.append(host); host.attachShadow({ mode: 'open' }).innerHTML = '<video></video>';
    suppressed.push(accessLensChecks.snapshot().applicabilitySuggestions.length === 0); host.remove();
    const original = accessLensChecks.elements; accessLensChecks.elements = () => ({ elements: [], truncated: true });
    suppressed.push(accessLensChecks.snapshot().applicabilitySuggestions.length === 0); accessLensChecks.elements = original;
    return { initial, failing, suppressed };
  });
  expect(result.initial.applicabilitySuggestion.requiresAuditorConfirmation).toBe(true);
  expect(result.initial.status).toBe('not-tested');
  expect(result.initial.manual.status).toBe('not-tested');
  expect(result.failing.status).toBe('fail'); expect(result.failing.applicabilitySuggestion).toBeUndefined();
  expect(result.suppressed).toEqual(Array(7).fill(true));
});

test('explicit applicability confirmation records a human decision with actor, scan and history provenance', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  await scripts(page, ['export.js', 'save-settings.js', 'workflow.js', 'features.js', 'recovery.js', 'checks.js', 'inspection.js']);
  const actor = await page.evaluate(() => accessLensSettings.saveAuditor('Ada', 'Example'));
  await scripts(page, ['content.js']);
  const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');
  await expect(ui.locator('[data-check="1.2.2"]')).toHaveValue('not-tested');
  await ui.locator('[data-confirm-applicability="1.2.2"]').click();
  await expect(ui.locator('#saveStatus')).toContainText('Review preserved');
  await expect(ui.locator('[data-check="1.2.2"]')).toHaveCount(0);
  await expect(ui.locator('#findingFilter')).toBeFocused();
  await ui.locator('#findingFilter').selectOption('all');
  await expect(ui.locator('[data-check="1.2.2"]')).toHaveValue('not-applicable');
  const event = page.waitForEvent('download'); await ui.locator('#export').click();
  let text = ''; for await (const chunk of await (await event).createReadStream()) text += chunk;
  const report = JSON.parse(text), decision = report.manualChecks['1.2.2'];
  expect(decision.attribution).toEqual(actor);
  expect(decision.applicabilityDecision).toEqual({ suggestionId: 'native-media-absence', reasonCode: 'auditor-confirmed-not-applicable', scanId: report.scanId });
  expect(Date.parse(decision.checkedAt)).toBeGreaterThanOrEqual(Date.parse(report.scannedAt));
  const observed = await page.evaluate(async report => {
    const normalized = accessLensSettings.normalizeEvidence(report), restored = accessLensSettings.reviewChoices(normalized);
    // Direct injection bypasses the worker; exercise its actual preservation boundary explicitly.
    await accessLensSettings.retainSnapshot(normalized, await accessLensFilename(location.href, report.pageState.key));
    const bundle = await accessLensSettings.preservedEvidence();
    let rejected = false;
    try { accessLensSettings.normalizeEvidence({ ...report, manualChecks: { '1.2.2': { ...report.manualChecks['1.2.2'], applicabilityDecision: { ...report.manualChecks['1.2.2'].applicabilityDecision, notes: 'PRIVATE' } } } }); } catch { rejected = true; }
    return { restored: restored.checklist['1.2.2'], events: bundle.events.filter(event => event.checkId === '1.2.2'), rejected };
  }, report);
  expect(observed.restored).toEqual(decision);
  expect(observed.events.map(event => ({ scanId: event.applicabilityDecision?.scanId, auditorId: event.attribution?.auditorId }))).toContainEqual({ scanId: report.scanId, auditorId: actor.auditorId });
  expect(observed.rejected).toBe(true);
});
