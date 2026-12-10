const { test, expect } = require('@playwright/test');
const path = require('node:path');

async function downloadReport(page, ui) {
  const event = page.waitForEvent('download'); await ui.locator('#export').click();
  let text = ''; for await (const chunk of await (await event).createReadStream()) text += chunk;
  return JSON.parse(text);
}

test('inventory review icons reveal their DOM selector and visible selection details', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<main style="margin-left:420px"><h1>Image review</h1><img src="/laboratory/assets/mountain.svg" alt="image" width="120" height="70"></main>');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js', 'export.js', 'workflow.js', 'features.js', 'content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled(); await ui.locator('#viewSelect').selectOption('Details');
  await ui.locator('#evidenceCategory').selectOption('features');
  await ui.locator('.icon').first().click();
  await expect(ui.locator('.element-detail')).toBeVisible();
  await expect(ui.locator('.element-selector')).toContainText('img');
  await expect(ui.locator('.element-detail')).toContainText('alt="image"');
  await expect.poll(() => ui.locator('.results').evaluate(el => el.scrollTop)).toBe(0);
  await expect(ui.locator('#overlay .highlight')).toHaveCount(1);
  await ui.locator('#markers').uncheck();
  await expect(ui.locator('#overlay .marker')).toHaveCount(0);
  await expect(ui.locator('#overlay .highlight')).toBeVisible();
  await expect(ui.locator('#overlay .highlight')).toContainText('img (child 2)');
  const bounds = await page.locator('main img').boundingBox();
  const highlight = await ui.locator('#overlay .highlight').boundingBox();
  expect(highlight).toEqual(bounds);
  await page.locator('main img').evaluate(el => el.remove());
  await ui.locator('.icon').first().click();
  await expect(ui.locator('.element-detail')).toContainText('no longer available in the current DOM');
});

test('attention filtering applies across findings, ARIA and inventory views without changing evidence', async ({ page }, testInfo) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>Attention filter fixture</title></head><body><main><h1>Trail options</h1><div role="not-a-role">Invalid role</div><div role="note" aria-label="Trail guidance">Valid note</div><img src="/laboratory/assets/mountain.svg" alt="image" width="120" height="70"><img src="/laboratory/assets/mountain.svg" alt="Mountain at the end of the trail" width="120" height="70"><label for="note">Trail note</label><input id="note"><button>Choose trail</button><button></button></main></body></html>');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js', 'export.js', 'workflow.js', 'features.js', 'content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled(); await ui.locator('#viewSelect').selectOption('Details');
  await expect(ui.locator('#findingFilter')).toHaveValue('attention');
  const before = await downloadReport(page, ui);
  const totals = await ui.locator('.review-nav').textContent();
  await expect(ui.locator('.results')).toContainText('ARIA roles');
  for (const category of ['features', 'structure', 'aria', 'passes']) {
    await ui.locator('#evidenceCategory').selectOption(category);
    const attentionCount = await ui.locator('.results .icon, .results details.rule').count();
    await ui.locator('#findingFilter').selectOption('all');
    const allCount = await ui.locator('.results .icon, .results details.rule').count();
    expect(allCount).toBeGreaterThan(attentionCount);
    await ui.locator('#findingFilter').selectOption('attention');
    expect(await ui.locator('.results .icon, .results details.rule').count()).toBe(attentionCount);
    if (category === 'aria') {
      await expect(ui.locator('.icon')).toHaveCount(1);
      await expect(ui.locator('.icon')).toHaveAttribute('aria-label', /ARIA attributes \/ role.*div \(child 2\)/);
    }
  }
  await ui.locator('#evidenceCategory').selectOption('alerts');
  await expect(ui.locator('.icon')).toHaveCount(1);
  await ui.locator('#viewSelect').selectOption('Reference');
  await expect(ui.locator('.review-nav')).toHaveText(totals);
  await ui.locator('#viewSelect').selectOption('Structure');
  await expect(ui.locator('.icon')).toHaveCount(0);
  await ui.locator('#findingFilter').selectOption('all');
  await expect(ui.locator('.icon')).toHaveCount(2);
  await ui.locator('#viewSelect').selectOption('Order');
  const completeOrder = await ui.locator('.icon').allTextContents();
  await ui.locator('#findingFilter').selectOption('attention');
  const filteredOrder = await ui.locator('.icon').allTextContents();
  expect(filteredOrder.length).toBeLessThan(completeOrder.length);
  for (const number of filteredOrder) expect(completeOrder).toContain(number);
  await ui.locator('#viewSelect').selectOption('Manual');
  await expect(ui.locator('.manual-item')).toHaveCount(66);
  await expect(ui.locator('[data-criterion]')).toHaveCount(55);
  expect(await ui.locator('.review-nav').textContent()).toBe(totals);
  expect(await downloadReport(page, ui)).toEqual(before);
  await ui.locator('#viewSelect').selectOption('Details');
  await page.screenshot({ path: testInfo.outputPath('attention-filter.png') });
});

for (const scopeReviewed of [false, true]) {
  test(`manual filtering retains stale/failing reviews and ${scopeReviewed ? 'hides confirmed' : 'retains scope-limited'} Not Applicable criteria`, async ({ page }) => {
    await page.goto('http://127.0.0.1:4178');
    await page.evaluate(reviewed => {
      const frame = document.createElement('iframe'); frame.hidden = true; frame.src = 'about:blank'; document.body.append(frame);
      window.chrome = { runtime: { id: 'synthetic-extension', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
        if (message.type === 'access-lens-history') {
          const checkedAt = new Date(Date.now() + 60000).toISOString();
          return { checklist: { '1.2.2': { status: 'not-applicable', checkedAt },
            '1.2.3': { status: 'not-applicable', checkedAt: '2026-01-01T00:00:00Z' },
            '1.1.1': { status: 'not-applicable', checkedAt },
            ...(reviewed ? { 'scope-pages': { status: 'pass', checkedAt } } : {}) } };
        }
        if (message.type === 'access-lens-save') return message.automatic ? { skipped: true } : { download: true };
        if (message.type === 'access-lens-sitemap') return { nodes: {} };
        return {};
      } } };
    }, scopeReviewed);
    for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js', 'export.js', 'workflow.js', 'features.js', 'content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
    const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled(); await ui.locator('#viewSelect').selectOption('Details');
    const before = await downloadReport(page, ui);
    await ui.locator('#viewSelect').selectOption('Manual');
    await expect(ui.locator('[data-check="1.2.2"]')).toHaveCount(scopeReviewed ? 0 : 1);
    await expect(ui.locator('[data-check="1.2.3"]')).toHaveCount(1);
    await expect(ui.locator('[data-check="1.1.1"]')).toHaveCount(1);
    await expect(ui.locator('[data-check="scope-pages"]')).toHaveCount(1);
    await expect(ui.locator('#manualFilterNote')).toHaveCount(scopeReviewed ? 1 : 0);
    await ui.locator('#findingFilter').selectOption('all');
    await expect(ui.locator('.manual-item')).toHaveCount(66);
    await expect(ui.locator('[data-check="1.2.2"]')).toHaveValue('not-applicable');
    expect(await downloadReport(page, ui)).toEqual(before);
    await ui.locator('#findingFilter').selectOption('attention');
    expect(await downloadReport(page, ui)).toEqual(before);
  });
}

test('element filtering hides only fresh confirmed Not Applicable rows and preserves exports and failures',async({page})=>{
 await page.goto('http://127.0.0.1:4178');
 for(const file of [require.resolve('axe-core/axe.min.js'),...['inspection.js','export.js','workflow.js','features.js','checks.js'].map(name=>path.resolve(name))])await page.addScriptTag({path:file});
 await page.evaluate(()=>{
  const original=accessLensExport;window.accessLensExport=(...args)=>{const report=original(...args);window.currentScanId=report.scanId;return report;};
  window.chrome={runtime:{id:'element-filter-test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
   if(message.type==='access-lens-history'){
    const target=accessLensChecks.target(document.querySelector('img')),fresh=new Date(Date.now()+1000).toISOString(),stale=new Date(Date.now()-8*86400000).toISOString();
    return {checklist:Object.fromEntries([['1.1.1',fresh],['1.4.5',fresh],['1.4.11',stale]].map(([id,checkedAt])=>[id,{status:'not-tested',checkedAt,elementReviews:[{reviewId:crypto.randomUUID(),scanId:currentScanId,target,status:'not-applicable',notApplicableReason:'auditor-confirmed-element-not-applicable',checkedAt,attribution:null}]}]))};
   }
   if(message.type==='access-lens-save')return message.automatic?{skipped:true}:{download:true};if(message.type==='access-lens-sitemap')return{nodes:{}};return{};
  }}};
 });
 await page.addScriptTag({path:path.resolve('content.js')});const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled(); await ui.locator('#viewSelect').selectOption('Details');const before=await downloadReport(page,ui);
 await ui.locator('#viewSelect').selectOption('Manual');
 const open=async id=>{const details=ui.locator(`[data-element-criterion="${id}"]`);await details.locator('summary').click();return details;};
 const fresh=await open('1.4.5'),failed=await open('1.1.1'),stale=await open('1.4.11');
 await expect(fresh.locator('[data-element-review]').first()).toBeHidden();await expect(fresh.locator('.element-filter-note')).toContainText('Show All');
 await expect(failed.locator('[data-element-review]').first()).toBeVisible();await expect(stale.locator('[data-element-review]').first()).toBeVisible();
 await expect(stale).toContainText('Needs revalidation');expect(await downloadReport(page,ui)).toEqual(before);
 await ui.locator('#findingFilter').selectOption('all');const all=await open('1.4.5');await expect(all.locator('[data-element-review]').first()).toBeVisible();expect(await downloadReport(page,ui)).toEqual(before);
 await ui.locator('#findingFilter').selectOption('attention');const again=await open('1.4.5');await expect(again.locator('[data-element-review]').first()).toBeHidden();expect(await downloadReport(page,ui)).toEqual(before);
});
