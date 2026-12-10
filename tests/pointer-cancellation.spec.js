const {test,expect}=require('@playwright/test');
const path=require('node:path');
async function load(page,mode){
  await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/cancellation/${mode}.html`);
  for(const f of ['checks.js','workflow.js','features.js','export.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(f)});
}
async function watch(page){
  await page.evaluate(()=>{window.pointerPhase='waiting';window.pointerResult=accessLensChecks.watchPointerCancellation({element:document.querySelector('#action'),onProgress:phase=>{pointerPhase=phase;}});});
}
async function press(page){
  const box=await page.locator('#action').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
  await expect.poll(()=>page.evaluate(()=>pointerPhase)).toBe('pressed');return box;
}
for(const mode of ['down','release','reversal']){
  test(`native outside-release observation distinguishes the ${mode} laboratory behavior`,async({page})=>{
    await load(page,mode);await watch(page);const box=await press(page);
    await page.mouse.move(box.x+box.width+100,box.y);await page.mouse.up();
    const result=await page.evaluate(async()=>{
      const check=await pointerResult;
      const report={schemaVersion:'2.1',privacy:{mode:'content-free'},pagePath:location.origin+location.pathname,scannedAt:check.recordedAt,
        results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{recordedAt:check.recordedAt,checks:[check]}};
      return {check,normalized:accessLensSettings.normalizeEvidence(report)};
    });
    expect(result.check.status).toBe('completed-for-scope');expect(result.check.observations).toHaveLength(2);
    const [down,up]=result.check.observations.map(o=>o.measurements);
    expect(down.stateChanged).toBe(mode!=='release');
    expect(up).toMatchObject({phase:'release',releasedInside:false,clickObserved:false,pressObservationAvailable:true,stateChanged:mode==='down'});
    expect(up.returnedToBaseline).toBe(mode==='reversal'?true:mode==='down'?false:null);
    expect(result.normalized.supplementalChecks.checks[0]).toEqual(result.check);
    expect(JSON.stringify(result)).not.toMatch(/Trail|Cedar Loop|Choose trail|action|case-target/);
  });
}

test('release inside records a real click after an unchanged press',async({page})=>{
  await load(page,'release');await watch(page);await press(page);await page.mouse.up();
  const check=await page.evaluate(()=>pointerResult);
  expect(check.reason).toBe('released-inside-control');
  expect(check.observations[0].measurements.stateChanged).toBe(false);
  expect(check.observations[1].measurements).toMatchObject({releasedInside:true,clickObserved:true,stateChanged:true});
});

test('missing press, synthetic events and cancellation never become a completed gesture',async({page})=>{
  await load(page,'release');
  const result=await page.evaluate(async()=>{
    const element=document.querySelector('#action');
    const synthetic=accessLensChecks.watchPointerCancellation({element,timeout:10});
    element.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1,isPrimary:true,button:0}));
    element.dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1,isPrimary:true,button:0}));
    const ignored=await synthetic,controller=new AbortController();
    const canceled=accessLensChecks.watchPointerCancellation({element,signal:controller.signal});controller.abort();
    return {ignored,canceled:await canceled};
  });
  expect(result.ignored).toMatchObject({status:'limited',reason:'press-not-observed',observations:[]});
  expect(result.canceled).toMatchObject({status:'interrupted',reason:'stopped-by-user'});
});

test('inspector saves pointer observations and revalidates an older manual cancellation decision',async({page})=>{
  await load(page,'reversal');
  for(const file of [require.resolve('axe-core/axe.min.js'),path.resolve('inspection.js')])await page.addScriptTag({path:file});
  await page.evaluate(()=>{window.savedPointer=[];window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
    if(message.type==='access-lens-save'){savedPointer.push(accessLensSettings.normalizeEvidence(message.report));return {skipped:true};}return {};
  }}};});
  await page.addScriptTag({path:path.resolve('content.js')});const ui=page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();await ui.locator('#viewSelect').selectOption('Manual');
  await ui.locator('[data-check="2.5.2"]').selectOption('pass');await ui.locator('#viewSelect').selectOption('Additional checks');
  await ui.locator('#pointerTarget').selectOption({label:'2: Preview trail'});await ui.locator('#watchPointer').click();
  const box=await page.locator('#action').boundingBox();await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
  await expect(ui.locator('#pointerWatchNotice')).toContainText('Press observed');
  await page.mouse.move(box.x+box.width+100,box.y);await page.mouse.up();
  await expect(ui.locator('.supplemental[data-check="pointer-cancellation"]')).toHaveCount(1);await expect(ui.locator('#export')).toBeEnabled();
  await expect.poll(()=>page.evaluate(()=>savedPointer.some(r=>r.supplementalChecks.checks.some(c=>c.id==='pointer-cancellation')))).toBe(true);
  const report=await page.evaluate(()=>savedPointer.at(-1));expect(report.wcagCoverage.criteria.find(c=>c.id==='2.5.2').status).toBe('needs-revalidation');
  await ui.locator('.supplemental[data-check="pointer-cancellation"] > summary').click();
  await expect(ui.locator('.supplemental[data-check="pointer-cancellation"]')).toContainText('sampled state returned to baseline: yes');
});


test('a short native press is limited rather than inventing a before-release measurement',async({page})=>{
  await load(page,'release');await watch(page);await page.locator('#action').click();
  const check=await page.evaluate(()=>pointerResult);
  expect(check).toMatchObject({status:'limited',reason:'press-too-short'});
  expect(check.observations).toHaveLength(1);expect(check.observations[0].measurements.pressObservationAvailable).toBe(false);
});

test('browser-generated pointer cancellation records the final reversible state',async({page})=>{
  await load(page,'reversal');await watch(page);
  const driver=await page.context().newCDPSession(page),box=await page.locator('#action').boundingBox();
  try{
    await driver.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:box.x+box.width/2,y:box.y+box.height/2,id:1}]});
    await expect.poll(()=>page.evaluate(()=>pointerPhase)).toBe('pressed');
    await driver.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]});
    const check=await page.evaluate(()=>pointerResult);
    expect(check).toMatchObject({status:'completed-for-scope',reason:'pointer-cancel-observed'});
    expect(check.observations[1].measurements).toMatchObject({phase:'cancel',stateChanged:false,returnedToBaseline:true,clickObserved:false});
  }finally{await driver.detach();}
});
