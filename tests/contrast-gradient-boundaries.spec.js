const { test, expect } = require('@playwright/test');
const path = require('node:path');

test('static gradient measurements resolve only fully passing/failing samples and retain mixed or unsupported reviews', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<style>p{width:340px;margin:20px;font:400 16px/1.4 Arial;color:white}#dark{background:linear-gradient(90deg,#111,#444)}#light{background:linear-gradient(90deg,#ddd,#fff)}#mixed{background:linear-gradient(90deg,#000,#fff)}#unsupported{background:linear-gradient(90deg,#111,#444);opacity:.5}</style>
    <main><h1>Gradient measurement boundaries</h1><p id="dark">Synthetic white text spans this complete gradient sample.</p><p id="light">Synthetic white text spans this complete gradient sample.</p><p id="mixed">Synthetic white text spans this complete gradient sample.</p><p id="unsupported">Synthetic white text spans this complete gradient sample.</p></main>`);
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['workflow.js', 'features.js', 'contrast.js', 'contrast-background.js', 'export.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  await page.exposeFunction('gradientScreenshot', async () => 'data:image/png;base64,' + (await page.screenshot()).toString('base64'));
  const observed = await page.evaluate(async () => {
    window.chrome = { runtime: { id: 'synthetic-extension', sendMessage: async message => ({ image: await accessLensContrastCapture(message,
      { id: 'synthetic-extension', frameId: 0, tab: { id: 1, windowId: 2 }, url: location.href }) }) },
      tabs: { query: async () => [{ id: 1 }], get: async () => ({ url: location.href }), captureVisibleTab: () => gradientScreenshot() } };
    const before = [...document.querySelectorAll('p')].map(element => element.getAttribute('style'));
    const results = await accessLensFeatures.runAxe(document);
    const report = accessLensExport({ results, inventory: {}, scannedAt: results.timestamp });
    const samples = {};
    for (const bucket of ['passes', 'violations', 'incomplete']) for (const rule of results[bucket].filter(rule => rule.id === 'color-contrast')) for (const node of rule.nodes) {
      const id = document.querySelector(node.target[0])?.id;
      samples[id] = { bucket, reason: node.secondPass?.reason, debug: [...node.any, ...node.all, ...node.none].find(check => check.data?.contrastDebug)?.data.contrastDebug };
    }
    return { samples, before, after: [...document.querySelectorAll('p')].map(element => element.getAttribute('style')), contentFree: !JSON.stringify(report).includes('base64') };
  });
  expect(observed.samples.dark.bucket).toBe('passes');
  expect(observed.samples.dark.debug.minimumContrastRatio).toBeGreaterThanOrEqual(4.5);
  expect(observed.samples.light.bucket).toBe('violations');
  expect(observed.samples.light.debug.maximumContrastRatio).toBeLessThan(4.5);
  expect(observed.samples.mixed).toMatchObject({ bucket: 'incomplete', reason: 'mixed-background' });
  expect(observed.samples.mixed.debug.belowThresholdPixels).toBeGreaterThan(0);
  expect(observed.samples.mixed.debug.belowThresholdPixels).toBeLessThan(observed.samples.mixed.debug.sampledPixels);
  expect(observed.samples.unsupported).toMatchObject({ bucket: 'incomplete', reason: 'unsupported-css' });
  expect(observed.samples.unsupported.debug).toBeUndefined();
  expect(observed.after).toEqual(observed.before); expect(observed.contentFree).toBe(true);
});
