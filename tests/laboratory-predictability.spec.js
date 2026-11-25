const {test,expect}=require('@playwright/test');
const manifest=require('../laboratory/manifest.json');
const path=require('node:path');
const root='http://127.0.0.1:4178/laboratory/fixtures/';

test('sensory examples distinguish ambiguous shape-only instructions from visible control names and scoped non-applicability',async({page},testInfo)=>{
  for(const mode of ['shape-only','named-controls']){
    await page.goto(root+'sensory/'+mode+'.html');
    const named=mode==='named-controls';
    await expect(page.locator('#lake')).toHaveAccessibleName(named?'Lake route':'Choose');
    await expect(page.locator('#hill')).toHaveAccessibleName(named?'Hill route':'Choose');
    const shapes=await page.evaluate(()=>['lake','hill'].map(id=>{
      const element=document.getElementById(id),box=element.getBoundingClientRect(),style=getComputedStyle(element);
      return {width:box.width,height:box.height,radius:style.borderRadius,color:style.backgroundColor};
    }));
    expect(shapes[0]).toMatchObject({width:100,height:100,radius:'50%'});expect(shapes[1].radius).toBe('0px');expect(shapes[0].color).toBe(shapes[1].color);
    await expect(page.locator('#instructions')).toHaveText(named?'Choose Lake route (the round control) to take the path beside the water.':'Use the round control to take the path beside the water.');
    await page.locator('#lake').focus();await page.keyboard.press('Enter');await expect(page.locator('#outcome')).toHaveText('Lake route selected.');
    await page.keyboard.press('Tab');await expect(page.locator('#hill')).toBeFocused();await page.keyboard.press('Space');await expect(page.locator('#outcome')).toHaveText('Hill route selected.');
    await page.screenshot({path:testInfo.outputPath('sensory-'+mode+'.png')});
    await page.locator('#reset').click();await expect(page.locator('#outcome')).toHaveText('No route selected.');
  }
  await page.goto(root+'sensory/no-instructions.html');await expect(page.locator('#case-target button,#case-target input,#case-target a')).toHaveCount(0);
  await expect(page.locator('#case-target')).toContainText('The lake trail passes a reed bed.');
  expect(manifest.cases.find(item=>item.id==='sensory-no-instructions')).toMatchObject({knownCondition:'not-applicable',expected:{method:'manual',outcome:'manual'}});
});

for(const mode of ['landscape-only','both-orientations']){
  test(`orientation fixture ${mode} follows the author restriction and preserves task state across viewport changes`,async({page})=>{
    await page.setViewportSize({width:390,height:844});await page.goto(root+'orientation/'+mode+'.html');
    expect(await page.evaluate(()=>matchMedia('(orientation:portrait)').matches)).toBe(true);
    if(mode==='landscape-only'){
      await expect(page.locator('#case-target')).toBeHidden();await expect(page.locator('#rotation-message')).toBeVisible();
      expect(await page.locator('#case-target').evaluate(element=>getComputedStyle(element).display)).toBe('none');
    }else{
      await expect(page.locator('#case-target')).toBeVisible();await expect(page.locator('#rotation-message')).toBeHidden();
      await page.locator('#trigger').focus();await page.keyboard.press('Space');await expect(page.locator('#outcome')).toHaveText('Route available.');
    }
    await page.setViewportSize({width:844,height:390});expect(await page.evaluate(()=>matchMedia('(orientation:landscape)').matches)).toBe(true);
    await expect(page.locator('#case-target')).toBeVisible();await expect(page.locator('#rotation-message')).toBeHidden();
    if(mode==='both-orientations')await expect(page.locator('#outcome')).toHaveText('Route available.');
    await page.locator('#trigger').focus();await page.keyboard.press('Enter');await expect(page.locator('#outcome')).toHaveText('Route available.');
    await page.setViewportSize({width:390,height:844});
    if(mode==='landscape-only')await expect(page.locator('#case-target')).toBeHidden();else await expect(page.locator('#trigger')).toBeVisible();
    expect(await page.locator('#outcome').textContent()).toBe('Route available.');
  });
}

test('focus alone opens the negative dialog, while dismissal and reload provide bounded recovery',async({page})=>{
  const url=root+'context/focus-auto.html';await page.goto(url);await expect(page.locator('#context-dialog')).not.toBeVisible();
  await page.locator('#before-target').focus();await page.keyboard.press('Tab');await expect(page.locator('#dialog-field')).toBeFocused();await expect(page.locator('#context-dialog')).toBeVisible();
  await page.keyboard.press('Escape');await expect(page.locator('#context-dialog')).not.toBeVisible();await expect(page.locator('#trigger')).toBeFocused();
  await page.keyboard.press('Shift+Tab');await expect(page.locator('#before-target')).toBeFocused();await page.keyboard.press('Tab');await expect(page.locator('#trigger')).toBeFocused();await expect(page.locator('#context-dialog')).not.toBeVisible();
  await page.locator('#reset').click();await page.locator('#before-target').focus();await page.keyboard.press('Tab');await expect(page.locator('#dialog-field')).toBeFocused();
  await page.locator('#close-dialog').click();await expect(page.locator('#trigger')).toBeFocused();await expect(page.locator('#context-dialog')).not.toBeVisible();await expect(page).toHaveURL(url);
});

for(const key of ['Enter','Space']){
  test(`focus-request fixture waits for explicit ${key} activation`,async({page})=>{
    await page.goto(root+'context/focus-request.html');await page.locator('#before-target').focus();await page.keyboard.press('Tab');
    await expect(page.locator('#trigger')).toBeFocused();await expect(page.locator('#context-dialog')).not.toBeVisible();
    await page.keyboard.press(key);await expect(page.locator('#dialog-field')).toBeFocused();
    await page.keyboard.press('Escape');await expect(page.locator('#trigger')).toBeFocused();await expect(page.locator('#context-dialog')).not.toBeVisible();
  });
}

for(const mode of ['input-auto','input-apply','input-warned']){
  test(`${mode} distinguishes changing a setting, explicit Apply and advice before use`,async({page})=>{
    await page.goto(root+'context/'+mode+'.html');await page.locator('#trigger').focus();await expect(page.locator('#context-dialog')).not.toBeVisible();await expect(page.locator('#trigger')).not.toBeChecked();
    if(mode==='input-warned'){
      await expect(page.locator('#advance-warning')).toBeVisible();await expect(page.locator('#trigger')).toHaveAttribute('aria-describedby','advance-warning');await expect(page.locator('#trigger')).toHaveAccessibleDescription('Checking this option opens a Route options dialog and moves keyboard focus into it.');
    }else{await expect(page.locator('#advance-warning')).toHaveCount(0);await expect(page.locator('#trigger')).not.toHaveAttribute('aria-describedby');}
    await page.keyboard.press('Space');await expect(page.locator('#trigger')).toBeChecked();
    if(mode==='input-apply'){
      await expect(page.locator('#trigger')).toBeFocused();await expect(page.locator('#context-dialog')).not.toBeVisible();
      await page.keyboard.press('Tab');await expect(page.locator('#apply')).toBeFocused();await page.keyboard.press('Enter');
    }
    await expect(page.locator('#dialog-field')).toBeFocused();await expect(page.locator('#context-dialog')).toBeVisible();
    await page.keyboard.press('Escape');await expect(page.locator(mode==='input-apply'?'#apply':'#trigger')).toBeFocused();await expect(page.locator('#context-dialog')).not.toBeVisible();
    await page.locator('#reset').click();await expect(page.locator('#trigger')).not.toBeChecked();await expect(page.locator('#context-dialog')).not.toBeVisible();
  });
}

test('new contextual examples remain manual and cannot become criterion passes from engine checks',async({page})=>{
  for(const [fixture,criterion]of [['sensory/named-controls.html','1.3.3'],['orientation/both-orientations.html','1.3.4'],['context/focus-request.html','3.2.1'],['context/input-warned.html','3.2.2']]){
    await page.goto(root+fixture);for(const file of [require.resolve('axe-core/axe.min.js'),...['workflow.js','features.js','checks.js'].map(name=>path.resolve(name))])await page.addScriptTag({path:file});
    const status=await page.evaluate(async criterion=>{
      const results=await accessLensFeatures.runAxe(document);return accessLensWorkflow.coverage({results,supplementalChecks:accessLensChecks.snapshot(),scannedAt:new Date().toISOString(),completeness:{status:'completed-for-scope'}}).criteria.find(item=>item.id===criterion).status;
    },criterion);expect(['not-tested','needs-review']).toContain(status);
    expect(manifest.cases.filter(item=>item.criterionIds.includes(criterion)).every(item=>item.expected.method==='manual' && item.expected.count===null)).toBe(true);
  }
});
