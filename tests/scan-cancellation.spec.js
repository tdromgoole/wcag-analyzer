const { test, expect } = require('@playwright/test');
const path = require('node:path');

async function inspector(page, { blockInitial = false } = {}) {
  await page.goto('http://127.0.0.1:4178');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js', 'export.js', 'workflow.js', 'features.js', 'save-settings.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  await page.evaluate(block => {
    window.messages = []; window.initialWarning = console.warn;
    window.chrome = { runtime: { id: 'synthetic-extension', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      messages.push(structuredClone(message));
      if (message.type === 'access-lens-sitemap') return accessLensSettings.sitemap(message.site, message.update, message.clear);
      if (message.type === 'access-lens-policy') return accessLensFeatures.policy({}, message.address);
      if (message.type === 'access-lens-attribution') return { attribution: null };
      if (message.type === 'access-lens-history') {
        if (window.blockHistory) return new Promise(resolve => { window.releaseHistory = resolve; window.historyEntered = true; });
        return {};
      }
      if (message.type === 'access-lens-save') return { skipped: true };
      return {};
    } } };
    window.blockEngine = () => {
      const original = axe.run.bind(axe);
      axe.run = async (...args) => { window.engineEntered = true; await new Promise(resolve => { window.releaseEngine = resolve; }); return original(...args); };
    };
    if (block) blockEngine();
  }, blockInitial);
  await page.addScriptTag({ path: path.resolve('content.js') });
  const ui = page.locator('#access-lens-extension');
  if (!blockInitial) await expect(ui.locator('#scan')).toBeEnabled();
  return ui;
}
async function saved(page) {
  return page.evaluate(() => messages.filter(message => message.type === 'access-lens-save'));
}
async function map(page) {
  return page.evaluate(async () => accessLensSettings.sitemap((await accessLensWorkflow.sitemap()).site));
}
async function toolbarClick(page) {
  // Match the installed extension's complete toolbar reinjection, including axe.
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js', 'checks.js', 'export.js', 'workflow.js', 'features.js', 'contrast.js', 'keyboard.js', 'content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
}

for (const changeState of [false, true]) {
  test(`toolbar cancellation during hidden axe measurement preserves the completed ${changeState ? 'previous state' : 'scan'}`, async ({ page }) => {
    const ui = await inspector(page);
    await ui.locator('#viewSelect').selectOption('Manual');
    await ui.locator('[data-check="keyboard"]').selectOption('pass');
    await expect.poll(async () => (await saved(page)).length).toBe(2);
    const before = await saved(page), beforeMap = await map(page);
    const states = Object.fromEntries(Object.entries(beforeMap.nodes).map(([id, node]) => [id, node.states]));
    await page.evaluate(() => { document.querySelector('img').alt = 'Mountain'; document.querySelector('main > button').textContent = 'Choose trail'; blockEngine(); });
    if (changeState) {
      await ui.locator('#scanDetails > summary').click();
      await ui.locator('#stateSlot').selectOption('1');
    } else await ui.locator('#scan').click();
    await expect.poll(() => page.evaluate(() => Boolean(window.engineEntered))).toBe(true);
    await expect(ui.locator('aside')).not.toBeVisible();
    await toolbarClick(page);
    await expect(ui).toHaveCount(1);
    await page.evaluate(() => releaseEngine());
    await expect(ui.locator('#scan')).toBeEnabled();
    await expect(ui.locator('aside')).toBeVisible();
    await expect(ui.locator('#export')).toBeEnabled();
    await expect(ui.locator('#stateSlot')).toHaveValue('0');
    await expect(ui.locator('[data-check="keyboard"]')).toHaveValue('pass');
    await expect(ui.locator('#scanNotice')).toContainText('last completed scan');
    expect(await saved(page)).toEqual(before);
    const afterMap = await map(page);
    expect(Object.fromEntries(Object.entries(afterMap.nodes).map(([id, node]) => [id, node.states]))).toEqual(states);
    expect(Object.values(afterMap.nodes).flatMap(node => Object.values(node.attempts || {})).some(attempt => attempt.status === 'interrupted')).toBe(true);
    expect(await page.evaluate(() => !__accessLensScanLock && !globalThis.__accessLensMeasuring && console.warn === initialWarning)).toBe(true);
    await ui.locator('#export').click();
    const after = await saved(page);
    expect(after.at(-1).filename).toBe(before.at(-1).filename);
    expect(after.at(-1).report).toEqual(before.at(-1).report);
  });
}

test('cancelling an initial hidden scan records interruption without creating a report', async ({ page }) => {
  const ui = await inspector(page, { blockInitial: true });
  await expect.poll(() => page.evaluate(() => Boolean(window.engineEntered))).toBe(true);
  await toolbarClick(page);
  await page.evaluate(() => releaseEngine());
  await expect(ui.locator('#scan')).toBeEnabled();
  await expect(ui.locator('#export')).toBeDisabled();
  await expect(ui.locator('#scanNotice')).toContainText('No completed scan was replaced');
  expect(await saved(page)).toEqual([]);
  const after = await map(page);
  expect(Object.values(after.nodes).flatMap(node => Object.values(node.states || {}))).toEqual([]);
  expect(Object.values(after.nodes).flatMap(node => Object.values(node.attempts || {})).some(attempt => attempt.status === 'interrupted')).toBe(true);
});

test('cancelling lock waiting leaves the other scan lock and completed evidence intact', async ({ page }) => {
  const ui = await inspector(page); const before = await saved(page);
  await page.evaluate(() => { window.__accessLensScanLock = true; });
  await ui.locator('#scan').click();
  await expect.poll(() => page.evaluate(() => messages.filter(message => message.update?.status === 'scanning').length)).toBe(2);
  await ui.locator('#cancelScan').click();
  await expect(ui.locator('#scan')).toBeEnabled();
  expect(await page.evaluate(() => __accessLensScanLock)).toBe(true);
  expect(await saved(page)).toEqual(before);
  await expect(ui.locator('#export')).toBeEnabled();
  await page.evaluate(() => { window.__accessLensScanLock = false; });
});

test('cancelling before history restoration finishes never commits the provisional state', async ({ page }) => {
  const ui = await inspector(page); const before = await saved(page);
  await page.evaluate(() => { window.blockHistory = true; });
  await ui.locator('#scanDetails > summary').click();
  await ui.locator('#stateSlot').selectOption('1');
  await expect.poll(() => page.evaluate(() => Boolean(window.historyEntered))).toBe(true);
  await expect(ui.locator('#export')).toBeDisabled();
  await expect(ui.locator('#viewSelect')).toBeDisabled();
  await ui.locator('#cancelScan').click();
  await page.evaluate(() => releaseHistory({ checklist: { focus: { status: 'fail', checkedAt: new Date().toISOString() } } }));
  await expect(ui.locator('#scan')).toBeEnabled();
  await expect(ui.locator('#stateSlot')).toHaveValue('0');
  await expect(ui.locator('#export')).toBeEnabled();
  expect(await saved(page)).toEqual(before);
  await ui.locator('#export').click();
  expect((await saved(page)).at(-1).report).toEqual(before.at(-1).report);
});

test('failure to record interruption is visible without losing the completed scan', async ({ page }) => {
  const ui = await inspector(page); const before = await saved(page);
  await page.evaluate(() => {
    window.__accessLensScanLock = true;
    const send = chrome.runtime.sendMessage;
    chrome.runtime.sendMessage = message => message.update?.status === 'interrupted' ? Promise.resolve({ error: true }) : send(message);
  });
  await ui.locator('#scan').click();
  await expect.poll(() => page.evaluate(() => messages.filter(message => message.update?.status === 'scanning').length)).toBe(2);
  await ui.locator('#cancelScan').click();
  await expect(ui.locator('#scan')).toBeEnabled();
  await expect(ui.locator('#scanNotice')).toContainText('interrupted attempt could not be recorded');
  await expect(ui.locator('#export')).toBeEnabled();
  expect(await saved(page)).toEqual(before);
  await page.evaluate(() => { window.__accessLensScanLock = false; });
});

test('abort during offscreen contrast capture restores text, scroll, overlays and warning interception', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<main style="height:2400px"><p id="sample" style="position:absolute;top:1600px;left:30px;color:white;font:24px Arial">Synthetic contrast sample</p></main><div id="access-lens-extension"></div>');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['workflow.js', 'features.js', 'contrast.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  await page.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 1; const context = canvas.getContext('2d'); context.fillStyle = '#172b46'; context.fillRect(0, 0, 1, 1);
    const text = document.querySelector('#sample'); text.style.backgroundImage = `url("${canvas.toDataURL()}")`; window.originalStyle = text.getAttribute('style');
    document.querySelector('#access-lens-extension').attachShadow({ mode: 'open' }).innerHTML = '<div id="overlay"><span>Marker</span></div>';
    window.controller = new AbortController(); window.initialWarning = console.warn;
    window.chrome = { runtime: { id: 'synthetic-extension', sendMessage: () => new Promise(resolve => { window.releaseCapture = resolve; window.captureStarted = true; }) } };
  });
  const operation = page.evaluate(async () => { try { await accessLensFeatures.runAxe({ exclude: [document.querySelector('#access-lens-extension')] }, { signal: controller.signal }); return false; } catch (error) { return error.name === 'AbortError'; } });
  await expect.poll(() => page.evaluate(() => Boolean(window.captureStarted))).toBe(true);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('#sample')).webkitTextFillColor)).toBe('rgba(0, 0, 0, 0)');
  await page.evaluate(() => { controller.abort(); releaseCapture({ error: true }); });
  expect(await operation).toBe(true);
  expect(await page.evaluate(() => document.querySelector('#sample').getAttribute('style') === originalStyle)).toBe(true);
  expect(await page.evaluate(() => scrollY)).toBe(0);
  expect(await page.evaluate(() => document.querySelector('#access-lens-extension').shadowRoot.querySelector('#overlay').children.length)).toBe(1);
  expect(await page.evaluate(() => !globalThis.__accessLensMeasuring && console.warn === initialWarning)).toBe(true);
});
