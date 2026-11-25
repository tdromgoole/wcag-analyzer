const { test, expect } = require('@playwright/test');
const path = require('node:path');

async function inject(page) {
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','export.js','workflow.js','features.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
}

async function exported(page, ui) {
  const pending = page.waitForEvent('download'); await ui.locator('#export').click();
  let text = ''; for await (const chunk of await (await pending).createReadStream()) text += chunk;
  return JSON.parse(text);
}

test('excluded frames retain separate-audit guidance and parent scope without importing child evidence', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.evaluate(() => {
    document.querySelector('main').innerHTML = '<h1>Parent trail</h1><button>Parent action</button>';
    const frame = document.createElement('iframe'); frame.title = 'Synthetic embedded content';
    frame.srcdoc = '<html lang="en"><title>PRIVATE_CHILD_TITLE</title><body><button></button><p>PRIVATE_CHILD_TEXT</p></body></html>';
    document.querySelector('main').append(frame);
  });
  await expect.poll(() => page.frames().length).toBe(2);
  await inject(page);
  const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled();
  const before = await exported(page, ui);
  expect(before.completeness).toMatchObject({ status: 'limited', excludedFrames: 1 });
  expect(before.results.violations.some(rule => rule.id === 'button-name')).toBe(false);
  expect(JSON.stringify(before)).not.toContain('PRIVATE_CHILD');
  await expect(ui.locator('#frameAuditGuidance summary')).toContainText('separate audits required');
  await ui.locator('#frameAuditGuidance summary').click();
  await expect(ui.locator('#frameAuditGuidance')).toContainText('does not verify how the frame behaves when embedded');
  await expect(ui.locator('#frameAuditGuidance')).toContainText('srcdoc');
  await ui.locator('#reviewFrameScope').click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Manual');
  await expect(ui.locator('[data-check="scope-pages"]')).toBeFocused();
  expect(await exported(page, ui)).toEqual(before);
  await ui.locator('[data-check="scope-pages"]').selectOption('pass');
  await expect(ui.locator('#frameAuditGuidance summary')).toContainText('1 excluded frame');
  const after = await exported(page, ui);
  expect(after.completeness.status).toBe('limited');
  expect(after.manualChecks['scope-pages'].status).toBe('pass');
  expect(after.scanId).toBe(before.scanId);
});

test('frame-free scans do not show the frame workflow', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await inject(page);
  const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#frameAuditGuidance')).toHaveCount(0);
});
