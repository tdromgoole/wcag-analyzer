const { test, expect } = require('@playwright/test');
const path = require('node:path');

for (const [background, effect] of [['#0d6efd', ''], ['#0f6efd', ''], ['#0d6efd', 'image'], ['#0d6efd', 'overlay']]) {
  test(`solid button ${background} ${effect} uses its CSS color only when unobstructed`, async ({ page }) => {
    await page.goto('http://127.0.0.1:4178');
    await page.setContent(`<a id="watch" style="display:inline-block;background:${background};color:white;font:500 14px Arial;padding:8px 20px">Watch Recording</a>`);
    if (effect === 'image') await page.addStyleTag({ content: '#watch { background-image:linear-gradient(#0f6efd,#0f6efd) !important }' });
    if (effect === 'overlay') await page.addStyleTag({ content: '#watch { position:relative } #watch::before { content:"";position:absolute;inset:0;background:#0f6efd;pointer-events:none }' });
    await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
    for (const file of ['workflow.js', 'features.js', 'contrast.js', 'export.js']) await page.addScriptTag({ path: path.resolve(file) });
    const result = await page.evaluate(async () => {
      const canvas = document.createElement('canvas'); canvas.width = innerWidth; canvas.height = innerHeight;
      const ctx = canvas.getContext('2d'); ctx.fillStyle = '#0f6efd'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      window.chrome = { runtime: { id: 'test', sendMessage: async () => ({ image: { dataUrl: canvas.toDataURL() } }) } };
      const results = { violations: [], passes: [], inapplicable: [], incomplete: [{ id: 'color-contrast', tags: [], nodes: [{ target: ['#watch'], any: [{ id: 'color-contrast', data: { messageKey: 'bgOverlap' } }], all: [], none: [] }] }] };
      results.incomplete[0].nodes[0].secondPass = { status: 'unresolved', attempted: false, reason: 'no-handler' };
      await accessLensContrast.automatic(results);
      return accessLensExport({ results, inventory: {}, scannedAt: new Date().toISOString() });
    });
    if (effect === 'overlay') {
      expect(result.results.violations).toHaveLength(0);
      expect(result.results.passes).toHaveLength(0);
      expect(result.results.incomplete[0].nodes[0].secondPass.reason).toBe('capture-color-mismatch');
    } else if (background === '#0d6efd' && !effect) {
      expect(result.results.violations).toHaveLength(0);
      expect(result.results.incomplete).toHaveLength(0);
      const check = result.results.passes[0].nodes[0].any[0];
      expect(check.measurements.bgColor).toBe('#0d6efd');
      expect(check.measurements.contrastRatio).toBeCloseTo(4.5007827874, 9);
      expect(check.automaticBackground.method).toBe('computed-css-solid-background');
      expect(check.contrastDebug.histogram[0].color).toBe('#0f6efd');
    } else {
      expect(result.results.violations[0].nodes[0].any[0].measurements.contrastRatio).toBeLessThan(4.5);
      expect(result.results.incomplete).toHaveLength(0);
    }
  });
}
