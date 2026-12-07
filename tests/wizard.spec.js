const {test,expect}=require('@playwright/test');
const path=require('node:path');
async function setup(page){
  await page.goto('http://127.0.0.1:4178');
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js','content.js'].map(f=>path.resolve(f))])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();await ui.locator('#viewSelect').selectOption('Wizard');return ui;
}
test('optional wizard guides issues, individual checks, scope and incomplete summary without inventing decisions',async({page})=>{
  const ui=await setup(page);
  await expect(ui.locator('#wizardHeading')).toHaveText('Step 1 of 4: Scan page');
  await expect(ui.getByRole('button',{name:'Back',exact:true})).toBeDisabled();
  await ui.getByRole('button',{name:'Next',exact:true}).click();
  await expect(ui.locator('#wizardHeading')).toBeFocused();
  await expect(ui.locator('#wizardHeading')).toHaveText('Step 2 of 4: Detected issues');
  await ui.getByRole('button',{name:'Back',exact:true}).click();
  await expect(ui.locator('#wizardHeading')).toHaveText('Step 1 of 4: Scan page');
  await ui.getByRole('button',{name:'Next',exact:true}).click();
  await ui.getByRole('button',{name:'Next',exact:true}).click();
  await expect(ui.locator('.manual-item')).toHaveCount(1);
  const first=await ui.locator('#wizardCheck').inputValue();
  await ui.getByRole('button',{name:'Next check / leave pending',exact:true}).click();
  await expect(ui.locator('#wizardCheck')).not.toHaveValue(first);
  await ui.locator('#wizardCheck').selectOption('scope-pages');
  await expect(ui.locator('.manual-item')).toHaveCount(1);
  await ui.getByRole('button',{name:'Next',exact:true}).click();
  await expect(ui.locator('#auditWizard')).toContainText('Review incomplete');
  await expect(ui.locator('#auditWizard')).toContainText('0 of');
  await expect(ui.getByRole('button',{name:'Save report',exact:true})).toBeVisible();
  await expect(ui.getByRole('button',{name:'Next',exact:true})).toBeDisabled();
  await ui.getByRole('button',{name:'Back',exact:true}).click();
  await expect(ui.locator('#wizardHeading')).toHaveText('Step 3 of 4: Manual checks');
  await expect(ui.locator('#wizardCheck')).toHaveValue('scope-pages');
});
test('advanced workspaces remain available and wizard resumes its position',async({page})=>{
  const ui=await setup(page);
  await ui.getByRole('button',{name:'Next',exact:true}).click();
  await ui.getByRole('button',{name:'Advanced workspaces',exact:true}).click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Review');
  await ui.locator('[data-workspace="Test tools"]').click();
  await expect(ui.locator('#toolCatalog')).toBeVisible();
  await ui.locator('#viewSelect').selectOption('Wizard');
  await expect(ui.locator('#wizardHeading')).toHaveText('Step 2 of 4: Detected issues');
  await page.setViewportSize({width:320,height:640});
  await expect(ui.locator('#wizardHeading')).toBeVisible();
});

test('wizard records an explicit decision and restarts after a new scan',async({page})=>{
  const ui=await setup(page);
  await ui.getByRole('button',{name:'Next',exact:true}).click();
  await ui.getByRole('button',{name:'Next',exact:true}).click();
  await ui.locator('#wizardCheck').selectOption('scope-pages');
  await ui.locator('[data-check="scope-pages"]').selectOption('pass');
  await expect(ui.locator('#saveStatus')).not.toHaveText('');
  await ui.getByRole('button',{name:'Next',exact:true}).click();
  await expect(ui.locator('#auditWizard')).toContainText('1 of');
  await ui.locator('#scan').click();
  await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('#wizardHeading')).toHaveText('Step 1 of 4: Scan page');
});
