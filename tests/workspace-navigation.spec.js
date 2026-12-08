const {test,expect}=require('@playwright/test');
const path=require('node:path');
async function setup(page){
  await page.goto('http://127.0.0.1:4178');
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','automation.js','save-settings.js','recovery.js','content.js'].map(f=>path.resolve(f))])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();await ui.locator('#viewSelect').selectOption('Review');return ui;
}

test('persistent navigation reaches a searchable catalog and opens the exact control without starting a test',async({page})=>{
  const ui=await setup(page);
  await ui.locator('[data-workspace="Test tools"]').click();
  await expect(ui.locator('.workspace-nav')).toBeVisible();await expect(ui.locator('.review-nav')).toBeVisible();
  await expect(ui.locator('#findingFilter')).toBeHidden();await expect(ui.locator('.toolbar')).toBeHidden();
  await expect(ui.locator('#toolCatalog .tool-card')).toHaveCount(38);
  await ui.locator('#toolSearch').fill('2.5.2');
  await expect(ui.locator('#toolCatalog .tool-card')).toHaveCount(1);
  await expect(ui.locator('#toolCatalog')).toContainText('Pointer cancellation');
  await ui.locator('[data-open-tool=pointer]').click();
  await expect(ui.locator('#pointerTarget')).toBeFocused();await expect(ui.locator('#pointerWatchNotice')).toHaveCount(0);
  await expect(ui.locator('[data-workspace="Test tools"]')).toHaveAttribute('aria-pressed','true');
  await ui.locator('[data-workspace="Test tools"]').click();await expect(ui.locator('#toolSearch')).toHaveValue('2.5.2');
  await ui.locator('#toolSearch').fill('no-such-tool');await expect(ui.locator('#toolCatalog')).toContainText('No matching tools');
  await ui.locator('#toolSearch').fill('');await expect(ui.locator('#toolCatalog .tool-card')).toHaveCount(38);
  await ui.locator('aside').screenshot({path:'test-results/workspace-catalog.png'});
});

test('every dropdown view shares the review queue counts and queue buttons return to review',async({page})=>{
  const ui=await setup(page);
  const counts=await ui.locator('.review-nav').textContent();
  const views=await ui.locator('#viewSelect option').evaluateAll(options=>options.map(option=>option.value));
  for(const view of views){
    await ui.locator('#viewSelect').selectOption(view);
    await expect(ui.locator('.review-nav')).toBeVisible();
    await expect(ui.locator('.review-nav')).toHaveText(counts);
    await expect(ui.locator('.stats')).toBeHidden();
  }
  await ui.locator('#viewSelect').selectOption('Details');
  await ui.locator('#evidenceCategory').selectOption('incomplete');
  await expect(ui.locator('#evidenceCategory option:checked')).toHaveText('Rule measurement gaps');
  await expect(ui.locator('.review-nav')).toHaveText(counts);
  await ui.locator('aside').screenshot({path:'test-results/shared-evidence-status.png'});
  await ui.locator('[data-queue=manual]').click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Review');
  await expect(ui.locator('[data-queue=manual]')).toHaveAttribute('aria-pressed','true');
});

test('pointer cancellation tools are directly available in both criterion review screens',async({page})=>{
  const ui=await setup(page);
  await ui.locator('[data-queue=untested]').click();await ui.locator('#reviewTask').selectOption('criterion:2.5.2');
  await expect(ui.locator('.review-card [data-open-tool=pointer]')).toBeVisible();
  await ui.locator('.review-card [data-open-tool=pointer]').click();await expect(ui.locator('#pointerTarget')).toBeFocused();
  await ui.locator('[data-workspace=Review]').click();await expect(ui.locator('#reviewTask')).toHaveValue('criterion:2.5.2');
  await ui.getByRole('button',{name:'Open guided review',exact:true}).click();
  await expect(ui.locator('.manual-item [data-open-tool=pointer]')).toBeVisible();
  await ui.locator('.manual-item [data-open-tool=pointer]').click();await expect(ui.locator('#pointerTarget')).toBeFocused();
});

test('main navigation stays visible on a narrow panel and Reports reaches saved reporting',async({page})=>{
  const ui=await setup(page);await page.setViewportSize({width:320,height:640});
  for(const workspace of ['Review','Test tools','Site report'])await expect(ui.locator(`[data-workspace="${workspace}"]`)).toBeInViewport();
  await ui.locator('[data-workspace="Test tools"]').click();await ui.locator('#toolSearch').fill('form');
  await ui.locator('#toolCatalog [data-open-tool=feedback]').click();await expect(ui.locator('#watchFeedback')).toBeInViewport();
  await ui.locator('[data-workspace="Site report"]').click();await expect(ui.locator('#viewSelect')).toHaveValue('Site report');
  await expect(ui.locator('#refreshSiteReport')).toBeVisible();
  await expect(ui.locator('[data-workspace="Site report"]')).toHaveAttribute('aria-pressed','true');
  await ui.locator('[data-workspace=Review]').click();await expect(ui.locator('.review-nav')).toBeVisible();
});

test('extended automation and process tools are discoverable without silently starting a scan or recording',async({page})=>{
  const ui=await setup(page);
  await ui.locator('[data-workspace="Test tools"]').click();
  await ui.locator('[data-open-tool="alternative-patterns"]').click();
  await expect(ui.locator('#evidence-alternative-patterns')).toHaveAttribute('open','');
  await expect(ui.locator('#scan')).toBeEnabled();
  await ui.locator('[data-workspace="Test tools"]').click();
  await ui.locator('[data-open-tool="journey"]').click();
  await expect(ui.locator('#processJourney')).toBeFocused();
  await expect(ui.locator('#processJourney')).toContainText('No process recorded for this tab');
});
