const {test,expect}=require('@playwright/test');
const path=require('node:path');
async function load(page,mode='working'){
  await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/bypass/${mode}.html`);
  for(const file of ['checks.js','workflow.js','features.js','export.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(file)});
}
async function start(page){
  await page.evaluate(()=>{window.bypassPhase='waiting';window.bypassResult=accessLensChecks.watchBypass({element:document.querySelector('#skip'),onProgress:phase=>{bypassPhase=phase;}});});
}
for(const mode of ['working','broken']){
  test(`bypass tool measures native Enter and next-Tab behavior for the ${mode} laboratory link`,async({page})=>{
    await load(page,mode);await page.locator('#skip').focus();await start(page);
    await page.keyboard.press('Enter');await expect.poll(()=>page.evaluate(()=>bypassPhase)).toBe('activated');
    await page.keyboard.press('Tab');
    const result=await page.evaluate(async()=>{
      const check=await bypassResult;
      const report={schemaVersion:'2.1',privacy:{mode:'content-free'},scannedAt:check.recordedAt,pagePath:location.origin+location.pathname,
        results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{recordedAt:check.recordedAt,checks:[check]}};
      return {check,normalized:accessLensSettings.normalizeEvidence(report),active:document.activeElement.id};
    });
    expect(result.check.status).toBe('completed-for-scope');expect(result.check.observations).toHaveLength(2);
    expect(result.check.observations[0].measurements).toMatchObject({observedKeyboardActivation:true,fragmentTargetPresent:mode==='working',focusWithinDestination:mode==='working',defaultPrevented:false});
    expect(result.check.observations[1].measurements).toMatchObject({phase:'next-tab',focusWithinDestination:mode==='working'});
    if(mode==='working')expect(result.active).toBe('task-action');
    expect(result.normalized.supplementalChecks.checks[0]).toEqual(result.check);
    expect(JSON.stringify(result.check)).not.toMatch(/primary|missing-content|Skip to main content|working.html|broken.html/);
  });
}

test('a prevented activation is observed without moving focus or treating a present destination as a successful bypass',async({page})=>{
  await load(page);await page.evaluate(()=>document.querySelector('#skip').addEventListener('click',event=>event.preventDefault()));
  await page.locator('#skip').focus();await start(page);await page.keyboard.press('Enter');
  await expect.poll(()=>page.evaluate(()=>bypassPhase)).toBe('activated');await page.keyboard.press('Tab');
  const result=await page.evaluate(()=>bypassResult);
  expect(result.observations[0].measurements).toMatchObject({fragmentTargetPresent:true,defaultPrevented:true,focusWithinDestination:false});
  expect(result.observations[1].measurements.focusWithinDestination).toBe(false);
});

test('synthetic activation is ignored and missing activation, missing next Tab, and cancellation are incomplete',async({page})=>{
  await load(page);
  const result=await page.evaluate(async()=>{
    const element=document.querySelector('#skip');element.addEventListener('click',event=>event.preventDefault());
    const synthetic=accessLensChecks.watchBypass({element,timeout:10});element.click();const ignored=await synthetic;
    const controller=new AbortController();const stopped=accessLensChecks.watchBypass({element,signal:controller.signal});controller.abort();
    return {ignored,stopped:await stopped};
  });
  expect(result.ignored).toMatchObject({status:'limited',reason:'activation-not-observed',observations:[]});
  expect(result.stopped).toMatchObject({status:'interrupted',reason:'stopped-by-user'});
  await page.locator('#skip').focus();
  await page.evaluate(()=>{window.noTab=accessLensChecks.watchBypass({element:document.querySelector('#skip'),timeout:250});});
  await page.keyboard.press('Enter');const noTab=await page.evaluate(()=>noTab);
  expect(noTab).toMatchObject({status:'limited',reason:'next-tab-not-observed'});
  expect(noTab.observations).toHaveLength(1);
});

test('chooser excludes external, routed, downloaded and new-window links and resolves encoded destinations',async({page})=>{
  await load(page);
  const result=await page.evaluate(()=>{
    document.body.insertAdjacentHTML('beforeend','<a href="https://external.example/#target">External</a><a href="#/route">Route</a><a href="#primary" download>Download</a><a href="#primary" target="_blank">New window</a><a id="encoded" href="#private%20destination">Encoded</a><p id="private destination">PRIVATE_CONTENT</p>');
    const candidates=accessLensChecks.bypassLinks();
    return {count:candidates.elements.length,resolved:accessLensChecks.bypassDestination(document.querySelector('#encoded'))===document.getElementById('private destination')};
  });
  expect(result).toEqual({count:2,resolved:true});
});

test('inspector preserves bypass evidence across a native fragment change and revalidates old reviews',async({page})=>{
  await load(page);
  for(const file of [require.resolve('axe-core/axe.min.js'),path.resolve('inspection.js')])await page.addScriptTag({path:file});
  await page.evaluate(()=>{window.savedBypass=[];window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
    if(message.type==='access-lens-save'){savedBypass.push(accessLensSettings.normalizeEvidence(message.report));return {skipped:true};}return {};
  }}};});
  await page.addScriptTag({path:path.resolve('content.js')});const ui=page.locator('#access-lens-extension');
  await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Manual');await ui.locator('[data-check="2.4.1"]').selectOption('pass');
  await ui.locator('#viewSelect').selectOption('Additional checks');await ui.locator('#watchBypass').click();
  await page.locator('#skip').focus();await page.keyboard.press('Enter');
  await expect(ui.locator('#bypassWatchNotice')).toContainText('Activation observed');await page.keyboard.press('Tab');
  await expect(ui.locator('.supplemental[data-check="bypass-behavior"]')).toHaveCount(1);
  await expect(ui.locator('#export')).toBeEnabled();
  await expect.poll(()=>page.evaluate(()=>savedBypass.some(r=>r.supplementalChecks.checks.some(c=>c.id==='bypass-behavior')))).toBe(true);
  const report=await page.evaluate(()=>savedBypass.at(-1));
  expect(report.wcagCoverage.criteria.find(c=>c.id==='2.4.1').status).toBe('needs-revalidation');
  expect(report.pagePath).not.toContain('#');
  await ui.locator('.supplemental[data-check="bypass-behavior"] > summary').click();
  await expect(ui.locator('.supplemental[data-check="bypass-behavior"]')).toContainText('focus within destination');
});


test('pointer activation is distinguished and changed selected destinations interrupt the tool',async({page})=>{
  await load(page);await start(page);await page.locator('#skip').click();
  await expect.poll(()=>page.evaluate(()=>bypassPhase)).toBe('activated');await page.keyboard.press('Tab');
  const pointer=await page.evaluate(()=>bypassResult);
  expect(pointer.observations[0].measurements.observedKeyboardActivation).toBe(false);
  expect(pointer.observations[0].target[0]).toContain('a:nth-child(1)');
  await page.locator('#skip').focus();await start(page);
  await page.evaluate(()=>document.querySelector('#skip').setAttribute('href','#changed-target'));
  await page.keyboard.press('Enter');const changed=await page.evaluate(()=>bypassResult);
  expect(changed).toMatchObject({status:'interrupted',reason:'link-changed'});
});
