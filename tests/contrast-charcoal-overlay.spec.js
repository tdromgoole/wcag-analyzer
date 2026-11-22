const { test, expect } = require('@playwright/test');
const path = require('node:path');

for (const deviceScaleFactor of [1, 2]) {
  test(`white text over a charcoal image overlay keeps measured passing evidence at DPR ${deviceScaleFactor}`, async ({ browser }) => {
    const context = await browser.newContext({ deviceScaleFactor, viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    try {
      await page.goto('http://127.0.0.1:4178');
      await page.setContent(`<style>
        .card{position:relative;isolation:isolate;width:260px;padding:20px;margin:12px;background:url('/laboratory/assets/mountain.svg') center/cover}
        .card::before{content:"";position:absolute;inset:0;z-index:-1;background:rgba(43,43,43,.92)}
        .pale::before{background:rgba(238,238,238,.98)}
        h2{margin:0;color:#fff;font:400 18px/1.4 Arial}
      </style><main><h1>Synthetic image overlay checks</h1>
        <section class="card"><h2 id="charcoal">White text over a charcoal image overlay wraps onto several lines.</h2></section>
        <section class="card pale"><h2 id="pale">White text over a pale image overlay intentionally lacks contrast.</h2></section>
      </main>`);
      for (const file of [require.resolve('axe-core/axe.min.js'), ...['workflow.js', 'features.js', 'contrast.js', 'contrast-background.js', 'export.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
      await page.exposeFunction('overlayScreenshot', async () => 'data:image/png;base64,' + (await page.screenshot()).toString('base64'));
      const observed = await page.evaluate(async () => {
        const baseline = await axe.run(document, { runOnly: ['color-contrast'] });
        const host = document.createElement('div'); host.id = 'access-lens-extension';
        host.style.cssText = 'position:fixed;inset:0;z-index:2147483647';
        host.attachShadow({ mode: 'open' }).innerHTML = '<div id="overlay"><div style="position:fixed;inset:0;background:magenta">Synthetic marker</div></div>';
        document.documentElement.append(host);
        const before = [...document.querySelectorAll('h2')].map(element => element.getAttribute('style'));
        window.chrome = { runtime: { id: 'synthetic-extension', sendMessage: async message => ({ image: await accessLensContrastCapture(message,
          { id: 'synthetic-extension', frameId: 0, tab: { id: 1, windowId: 2 }, url: location.href }) }) },
          tabs: { query: async () => [{ id: 1 }], get: async () => ({ url: location.href }), captureVisibleTab: () => overlayScreenshot() } };
        const results = await accessLensFeatures.runAxe({ exclude: [host] });
        const report = accessLensExport({ results, inventory: {}, scannedAt: results.timestamp });
        const find = (bucket, id) => report.results[bucket].find(rule => rule.id === 'color-contrast')?.nodes.find(node => document.querySelector(node.target[0])?.id === id);
        return { initialReviews: baseline.incomplete.filter(rule => rule.id === 'color-contrast').flatMap(rule => rule.nodes.map(node => node.target[0])),
          pass: find('passes', 'charcoal'), fail: find('violations', 'pale'),
          before, after: [...document.querySelectorAll('h2')].map(element => element.getAttribute('style')),
          overlayRestored: host.shadowRoot.querySelector('#overlay').children.length === 1 && getComputedStyle(host).display !== 'none',
          contentFree: !JSON.stringify(report).includes('mountain.svg') && !JSON.stringify(report).includes('base64') };
      });
      expect(observed.initialReviews).toEqual(expect.arrayContaining(['#charcoal', '#pale']));
      expect(observed.pass).toBeDefined(); expect(observed.fail).toBeDefined();
      const passed = observed.pass.any.find(check => check.contrastDebug);
      const failed = observed.fail.any.find(check => check.contrastDebug);
      expect(passed.automaticBackground.textRegions).toBeGreaterThan(1);
      expect(passed.contrastDebug.expectedContrastRatio).toBe(4.5);
      expect(passed.contrastDebug.minimumContrastRatio).toBeGreaterThanOrEqual(4.5);
      expect(passed.contrastDebug.belowThresholdPixels).toBe(0);
      expect(passed.contrastDebug.screenshotScaleX).toBe(deviceScaleFactor);
      expect(failed.contrastDebug.maximumContrastRatio).toBeLessThan(4.5);
      expect(failed.contrastDebug.belowThresholdPixels).toBe(failed.contrastDebug.sampledPixels);
      expect(observed.after).toEqual(observed.before);
      expect(observed.overlayRestored).toBe(true); expect(observed.contentFree).toBe(true);
    } finally { await context.close(); }
  });
}
