const { test, expect } = require('@playwright/test');
const path = require('node:path');

test('criterion element drilldown locates recorded failures without changing evidence or claiming complete coverage', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','export.js','workflow.js','features.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();
  const download = async () => {
    const pending = page.waitForEvent('download'); await ui.locator('#export').click();
    let text = ''; for await (const chunk of await (await pending).createReadStream()) text += chunk;
    return JSON.parse(text);
  };
  const before = await download();
  await ui.locator('#viewSelect').selectOption('Manual');
  const images = ui.locator('[data-element-criterion="1.1.1"]');
  await expect(images.locator('button')).toHaveCount(0);
  await images.locator('summary').click();
  await expect(images).toContainText('image-alt: Failing check');
  await expect(images).toContainText('not a complete inventory');
  const target = images.locator('button').first();
  await expect(target).toContainText('img:nth-child(');
  await target.click();
  await expect(ui).toBeVisible();
  expect(await download()).toEqual(before);
  await images.locator('summary').click(); await images.locator('summary').click();
  const count = await images.locator('button').count();
  await images.locator('summary').click(); await images.locator('summary').click();
  await expect(images.locator('button')).toHaveCount(count);
  const absent = ui.locator('[data-element-criterion="3.3.8"]');
  await absent.locator('summary').click();
  await expect(absent).toContainText('Human evaluation is still required');
});

test('criterion review exposes unavailable measurement and missing reasons without exporting source content', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>Reason fixture</title></head><body><main><h1>Reason fixture</h1><p style="color:white;background:linear-gradient(black,white)">Private synthetic text</p><img src="/laboratory/assets/mountain.svg" width="80" height="60"></main></body></html>');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','export.js','workflow.js','features.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  // Reproduce a legacy incomplete node that has no structured reason, alongside a real unresolved contrast check.
  await page.evaluate(() => {
    const run = accessLensFeatures.runAxe.bind(accessLensFeatures);
    accessLensFeatures.runAxe = async (...args) => {
      const results = await run(...args);
      const image = results.violations.find(rule => rule.id === 'image-alt');
      results.violations = results.violations.filter(rule => rule !== image);
      for (const node of image.nodes) delete node.secondPass;
      results.incomplete.push(image);
      return results;
    };
  });
  await page.addScriptTag({ path: path.resolve('content.js') });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');
  const contrast = ui.locator('[data-element-criterion="1.4.3"]');
  await contrast.locator('summary').click();
  await expect(contrast).toContainText('Reason (module-unavailable)');
  await expect(contrast).toContainText('was not attempted');
  const image = ui.locator('[data-element-criterion="1.1.1"]');
  await image.locator('summary').click();
  await expect(image).toContainText('Evaluation reason was not recorded');
  await expect(image.locator('button.node')).toHaveCount(1);
  const pending = page.waitForEvent('download'); await ui.locator('#export').click();
  let text = ''; for await (const chunk of await (await pending).createReadStream()) text += chunk;
  expect(text).not.toContain('Private synthetic text');
  const report = JSON.parse(text);
  expect(report.wcagCoverage.criteria.find(item => item.id === '1.4.3').status).toBe('needs-review');
  expect(report.results.incomplete.find(rule => rule.id === 'color-contrast').nodes[0].secondPass.reason).toBe('module-unavailable');
});

test('scope-limited criterion leads to scope revalidation and refreshes all criterion statuses', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','export.js','workflow.js','features.js','checks.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  await page.evaluate(() => {
    const spacing = accessLensChecks.textSpacing.bind(accessLensChecks);
    accessLensChecks.textSpacing = async options => ({ ...await spacing(options), status: 'limited' });
  });
  await page.addScriptTag({ path: path.resolve('content.js') });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');
  await ui.locator('[data-check="scope-pages"]').selectOption('pass');
  await ui.locator('#viewSelect').selectOption('Additional checks');
  await ui.locator('#runTextSpacing').click();
  await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');
  await ui.locator('[data-check="1.4.12"]').selectOption('pass');
  const evidence = ui.locator('.criterion-evidence[data-criterion="1.4.12"]');
  await expect(evidence).toContainText('scope-limited');
  const action = ui.locator('[data-review-scope-for="1.4.12"]');
  await expect(action).toBeVisible();
  await action.click();
  const revalidate = ui.locator('[data-revalidate-check="scope-pages"]');
  await expect(revalidate).toBeFocused();
  await revalidate.click();
  await expect(evidence).not.toContainText('scope-limited');
  await expect(evidence).toContainText('pass');
  await expect(action).toBeHidden();
  await expect(evidence).toContainText('evaluation was limited');
});
