const { test, expect } = require('@playwright/test');
const path = require('node:path');

async function setup(page) {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>Review design</title></head><body><main style="margin-left:420px"><h1>Review images</h1><img id="first" src="/laboratory/assets/mountain.svg" width="100" height="60"><img id="second" src="/laboratory/assets/mountain.svg" width="100" height="60"></main></body></html>');
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','export.js','workflow.js','features.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({path:file});
  const ui = page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled(); await ui.locator('#viewSelect').selectOption('Review'); return ui;
}

test('compact review locates one actual element and keeps navigation available while collapsed', async ({page}) => {
  const ui = await setup(page);
  await expect(ui.locator('#viewSelect')).toHaveValue('Review');
  const panel=await ui.locator('aside').boundingBox();expect(panel.width).toBeGreaterThan(320);expect(panel.width).toBeLessThanOrEqual(page.viewportSize().width/2);
  await expect(ui.locator('.stats')).toBeHidden();
  await ui.locator('#reviewTask').selectOption('issue:image-alt');
  await expect(ui.locator('.element-navigation')).toContainText('Element 1 of 2');
  await expect(ui.locator('.review-card')).toContainText('img (child 2)');
  await expect(ui.locator('#overlay .marker')).toHaveCount(0);
  await expect(ui.locator('#overlay .highlight')).toHaveCount(1);
  await expect.poll(()=>ui.locator('.highlight').boundingBox()).toEqual(await page.locator('#first').boundingBox());
  await ui.getByRole('button',{name:'Next element',exact:true}).click();
  await expect(ui.locator('.review-card')).toContainText('img (child 3)');
  await expect.poll(()=>ui.locator('.highlight').boundingBox()).toEqual(await page.locator('#second').boundingBox());
  await ui.getByRole('button',{name:'Focus page',exact:true}).click();
  await expect(ui.locator('aside')).toBeHidden();
  await expect(ui.locator('#pageReviewBar')).toBeVisible();
  await ui.locator('#pageReviewBar').getByRole('button',{name:'Next element',exact:true}).click();
  await expect(ui.locator('aside')).toBeHidden();
  await expect.poll(()=>ui.locator('.highlight').boundingBox()).toEqual(await page.locator('#first').boundingBox());
  await ui.getByRole('button',{name:'Show review panel'}).click();
  await expect(ui.locator('aside')).toBeVisible();
  await expect(ui.locator('#pageReviewBar')).toBeHidden();
  await expect(ui.locator('#reviewTask')).toHaveValue('issue:image-alt');
});

test('manual queue opens the real saved checklist and reviewed decisions reflect coverage', async ({page}) => {
  const ui = await setup(page);
  await ui.locator('[data-queue=untested]').click();
  await ui.locator('#reviewTask').selectOption('criterion:1.3.3');
  await ui.getByRole('button',{name:'Open guided review'}).click();
  await expect(ui.locator('.manual-item')).toHaveCount(1);
  await expect(ui.locator('[data-check="1.3.3"]')).toBeFocused();
  await ui.locator('[data-check="1.3.3"]').selectOption('not-applicable');
  await ui.locator('[data-workspace=Review]').click();
  await ui.locator('[data-queue=reviewed]').click();
  await expect(ui.locator('#reviewTask')).toContainText('1.3.3');
  await expect(ui.locator('.review-status')).toHaveText('Recorded not applicable');
  await ui.locator('[data-queue=issues]').click();
  await expect(ui.locator('#reviewTask')).toContainText('alternative text');
  await ui.getByRole('button',{name:'Rescan after fixing'}).click();
  await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#reviewTask')).toContainText('alternative text');
  await ui.locator('[data-queue=reviewed]').click();
  await expect(ui.locator('.results')).toContainText('No current recorded outcomes yet');
  await ui.locator('[data-queue=manual]').click();
  await ui.locator('#reviewTask').selectOption('criterion:1.3.3');
  await ui.getByRole('button',{name:'Open guided review'}).click();
  await ui.locator('[data-check="1.3.3"]').selectOption('fail');
  await ui.locator('[data-workspace=Review]').click();
  await ui.locator('[data-queue=issues]').click();
  await ui.locator('#reviewTask').selectOption('criterion:1.3.3');
  await expect(ui.locator('.review-status')).toHaveText('Recorded manual failure');
});

test('review panel fits narrow viewports and developer details stay secondary', async ({page}) => {
  const ui = await setup(page);
  await expect(ui.locator('.review-card details').filter({has:page.locator('summary').filter({hasText:'Developer details'})})).not.toHaveAttribute('open','');
  await page.setViewportSize({width:320,height:640});
  const panel = await ui.locator('aside').boundingBox();
  expect(panel.x).toBe(0); expect(panel.width).toBeLessThanOrEqual(320);
  await expect(ui.locator('#viewSelect')).toBeVisible();
  await page.setViewportSize({width:1365,height:900});
  await ui.locator('#reviewTask').selectOption('issue:image-alt');
  await page.locator('#first').evaluate(el => el.remove());
  await ui.locator('[data-queue=issues]').click();
  await ui.locator('#reviewTask').selectOption('issue:image-alt');
  await expect(ui.locator('.review-card')).toContainText('The page has changed');
});


test('review queues distinguish candidates, unevaluated criteria and passed rules without implying conformance',async({page})=>{
  const ui=await setup(page);
  await ui.locator('[data-queue=manual]').click();
  await expect(ui.locator('#reviewTask option[value="criterion:1.3.3"]')).toHaveCount(0);
  await ui.locator('[data-queue=untested]').click();
  await expect(ui.locator('#reviewTask option[value="criterion:1.3.3"]')).toHaveCount(1);
  await expect(ui.locator('#reviewTask option[value="criterion:1.1.1"]')).toHaveCount(0);
  await ui.locator('[data-queue=automated]').click();
  await expect(ui.locator('.review-status')).toHaveText('Automated rule passed');
  await expect(ui.locator('.review-summary')).toContainText('do not establish a complete WCAG criterion pass');
  await ui.getByRole('button',{name:'View automated evidence'}).click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Details');
});


test('criterion review decisions can be recorded in place without opening a separate checklist',async({page})=>{
  const ui=await setup(page);await ui.locator('[data-queue=untested]').click();await ui.locator('#reviewTask').selectOption('criterion:1.3.3');
  await ui.locator('[data-manual-decision="1.3.3"]').selectOption('not-applicable');await ui.locator('[data-save-review="1.3.3"]').click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Review');
  await expect(ui.locator('#reviewSaveNotice')).toContainText('Manual review saved');
  await ui.locator('[data-queue=reviewed]').click();await ui.locator('#reviewTask').selectOption('criterion:1.3.3');
  await expect(ui.locator('[data-manual-decision="1.3.3"]')).toHaveValue('not-applicable');
  await expect(ui.locator('.review-status')).toHaveText('Recorded not applicable');
  await ui.locator('[data-queue=issues]').click();await expect(ui.locator('#reviewTask')).toContainText('alternative text');
});

test('criteria with automated evidence stay out of Not evaluated without receiving a criterion pass',async({page})=>{
  const ui=await setup(page);
  await ui.locator('[data-queue=untested]').click();
  await expect(ui.locator('#reviewTask option[value="criterion:4.1.2"]')).toHaveCount(0);
  await ui.locator('[data-queue=manual]').click();await ui.locator('#reviewTask').selectOption('criterion:4.1.2');
  await expect(ui.locator('.review-card')).toContainText('Automatic checks already run');
  await expect(ui.locator('.review-status')).toContainText('manual review remains');
  await expect(ui.locator('[data-manual-decision="4.1.2"]')).toHaveValue('not-tested');
});

test('work areas and review queues expose their purpose and count units',async({page})=>{
  const ui=await setup(page);
  await expect(ui.getByLabel('Work area',{exact:true})).toHaveValue('Review');
  await expect(ui.locator('#workAreaHelp')).toBeVisible();
  await expect(ui.locator('#workAreaHelp')).toHaveText('Switch between review, test tools, evidence, and reports.');
  for(const [key,label,unit] of [['issues','Detected failures','groups'],['manual','Needs a reviewer','tasks'],['untested','Not yet evaluated','checks'],['automated','Automatic passes','rules'],['reviewed','Recorded outcomes','records']]){
    await expect(ui.locator(`[data-queue="${key}"]`)).toContainText(label);
    await expect(ui.locator(`[data-queue="${key}"] .queue-count`)).toHaveText(new RegExp('^\\d+ '+unit.slice(0,-1)+'s?$'));
  }
  await ui.locator('[data-queue=manual]').click();
  await expect(ui.locator('.review-summary')).toBeVisible();
  await expect(ui.locator('.review-summary')).toContainText('This count is not a count of detected failures.');
  await ui.getByLabel('Work area',{exact:true}).selectOption('Details');
  await expect(ui.locator('[data-workspace="Test tools"]')).toHaveAttribute('aria-pressed','true');
  await ui.locator('[data-workspace=Review]').click();
  await expect(ui.getByLabel('Work area',{exact:true})).toHaveValue('Review');
  await expect(ui.locator('[data-workspace=Review]')).toHaveAttribute('aria-pressed','true');
  await ui.locator('[data-queue=reviewed]').click();
  await expect(ui.locator('.results')).toContainText('No current recorded outcomes yet. Pending checks still need evaluation.');
  await ui.getByRole('button',{name:'Continue reviewing',exact:true}).click();
  await expect(ui.locator('[data-queue=issues]')).toHaveAttribute('aria-pressed','true');
});

test('docked list and detail stay synchronized by keyboard and retain selection at narrow sizes',async({page})=>{
  await page.setViewportSize({width:1440,height:1000});const ui=await setup(page);
  const pageLayout=await page.locator('main').boundingBox();
  await expect(ui.locator('.review-task-list')).toBeVisible();
  await ui.locator('aside').screenshot({path:'test-results/review-navigation-wide.png'});
  await ui.locator('[data-queue=untested]').click();
  const current=ui.locator('[data-review-task-key][aria-current=true]');await expect(current).toHaveCount(1);
  const first=await current.getAttribute('data-review-task-key');
  await current.focus();await page.keyboard.press('End');
  const key=await current.getAttribute('data-review-task-key');
  expect(key).not.toBe(first);
  await expect(ui.locator('#reviewTask')).toHaveValue(key);
  await expect(current).toBeFocused();await expect(ui.locator('aside')).toBeVisible();
  await expect(current).toBeInViewport();
  const list=await ui.locator('.review-task-pane').boundingBox(),detail=await ui.locator('.review-detail').boundingBox();
  expect(list.x+list.width).toBeLessThanOrEqual(detail.x);expect(list.y).toBe(detail.y);
  expect(await page.locator('main').boundingBox()).toEqual(pageLayout);
  const listScroll=await ui.locator('.review-task-pane').evaluate(element=>element.scrollTop);
  await ui.locator('.review-detail').evaluate(element=>{element.scrollTop=300;});
  expect(await ui.locator('.review-task-pane').evaluate(element=>element.scrollTop)).toBe(listScroll);
  await page.setViewportSize({width:320,height:720});
  await expect(ui.locator('.review-task-list')).toBeHidden();await expect(ui.locator('#reviewTask')).toBeVisible();
  await expect(ui.locator('#reviewTask')).toHaveValue(key);
  expect(await ui.locator('aside').evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  await ui.locator('[data-queue=manual]').click();
  await expect(ui.locator('.review-summary')).toContainText('This count is not a count of detected failures.');
  await ui.locator('aside').screenshot({path:'test-results/review-navigation-narrow.png'});
});
