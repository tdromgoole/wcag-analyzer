const { test, expect } = require('@playwright/test');
const path = require('node:path');

test('inventory snapshots distinguish shadow siblings and refresh later locators and metadata without altering earlier evidence', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.evaluate(() => {
    document.querySelector('main').innerHTML = '<h1>Shadow inventory fixture</h1><div id="host"></div>';
    document.querySelector('#host').attachShadow({ mode: 'open' }).innerHTML = '<button aria-label="First trail">First</button><span>Options</span><button aria-label="Second trail" aria-pressed="true">Second</button>';
  });
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js', 'export.js', 'workflow.js', 'features.js', 'save-settings.js', 'recovery.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const observed = await page.evaluate(() => {
    const host = document.querySelector('#host'), buttons = [...host.shadowRoot.querySelectorAll('button')];
    const resolve = target => { let scope = document, element; for (const part of target) { element = scope.querySelector(part); if (!element) return null; scope = element.shadowRoot || element; } return element; };
    const first = accessLensInventory(), retained = JSON.stringify(first);
    const nodes = first.aria.find(group => group.id === 'aria-label').nodes;
    const correctlyLocated = nodes.every((node, index) => resolve(node.target) === buttons[index]);
    const report = accessLensExport({ inventory: first, results: { violations: [], incomplete: [], passes: [], inapplicable: [] }, scannedAt: new Date().toISOString() });
    accessLensSettings.normalizeEvidence(report);
    const exported = report.inventory.aria.find(group => group.id === 'aria-label').nodes;
    const exportLocated = exported.every((node, index) => resolve(node.target) === buttons[index]);
    const beforeTargets = nodes.map(node => node.target);
    host.shadowRoot.prepend(document.createElement('button'));
    buttons[1].setAttribute('aria-label', 'Updated second trail');
    buttons[1].setAttribute('aria-pressed', 'false');
    const second = accessLensInventory();
    const updated = second.aria.find(group => group.id === 'aria-label').nodes.find(node => resolve(node.target) === buttons[1]);
    return { correctlyLocated, exportLocated, beforeTargets, updated, historicalUnchanged: retained === JSON.stringify(first),
      oldTarget: nodes[1].target, exportedSecondState: exported[1].states['aria-pressed'], contentFree: !JSON.stringify(report).includes('Second trail') };
  });
  expect(observed.correctlyLocated).toBe(true); expect(observed.exportLocated).toBe(true);
  expect(observed.beforeTargets[0]).not.toEqual(observed.beforeTargets[1]);
  expect(observed.exportedSecondState).toBe('true');
  expect(observed.updated.target).not.toEqual(observed.oldTarget);
  expect(observed.updated.attributes['aria-label']).toBe('Updated second trail');
  expect(observed.updated.attributes['aria-pressed']).toBe('false');
  expect(observed.historicalUnchanged).toBe(true); expect(observed.contentFree).toBe(true);
});
