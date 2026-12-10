const { test, expect } = require('@playwright/test');
const path = require('node:path');
const fs = require('node:fs');
const vm = require('node:vm');

test('reflow uses a real 320px viewport, locates clipping/overflow, respects contained tables and restores the page', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<style>body{margin:0}main{height:1500px}#wide{width:600px}#clip{width:100px;overflow:hidden;white-space:nowrap}#nowrap{width:100px;white-space:nowrap}.scroll{width:280px;overflow:auto}table{width:700px}td{min-width:200px}</style><main><p id="plain">Readable text that wraps</p><div id="wide">PRIVATE_WIDE</div><p id="clip">PRIVATE_CLIPPED_TEXT_IN_LONG_LINE</p><p id="nowrap">PRIVATE_VISIBLE_LONG_LINE_THAT_EXTENDS_OUTSIDE_THE_VIEWPORT</p><div class="scroll"><table><tr><td>PRIVATE_TABLE</td><td>Data</td></tr></table></div><div class="scroll"><p id="scrollText" style="width:700px">Ordinary text is not exempt</p></div><table id="uncontained"><tr><td>Wide table</td></tr></table></main>`);
  for (const file of ['checks.js','export.js','workflow.js','features.js','save-settings.js','recovery.js']) await page.addScriptTag({path:path.resolve(file)});
  const size = page.viewportSize();
  await page.exposeFunction('resizeReflow',()=>page.setViewportSize({width:320,height:800}));
  await page.exposeFunction('restoreReflow',()=>page.setViewportSize(size));
  const result = await page.evaluate(async()=>{
    scrollTo(0,200); const before=scrollY;
    const check=await accessLensChecks.reflow({resize:resizeReflow,restore:restoreReflow});
    const targets=Object.fromEntries(['plain','wide','clip','uncontained','nowrap','scrollText'].map(id=>[id,accessLensChecks.target(document.getElementById(id))]));
    const contained=accessLensChecks.target(document.querySelector('.scroll table'));
    const report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:check.recordedAt,pagePath:location.origin+'/',privacy:{mode:'content-free'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{recordedAt:check.recordedAt,checks:[check]}};
    const normalized=accessLensSettings.normalizeEvidence(report);
    return {check,targets,contained,before,after:scrollY,width:innerWidth,normalized};
  });
  const found=target=>result.check.observations.find(item=>JSON.stringify(item.target)===JSON.stringify(target));
  expect(result.check.status).toBe('completed-for-scope');
  expect(found(result.targets.wide).measurements.horizontal).toBe(true);
  expect(found(result.targets.clip).measurements.excessX).toBeGreaterThan(0);
  expect(found(result.targets.uncontained).measurements.twoDimensionalCandidate).toBe(true);
  expect(found(result.targets.nowrap).measurements.horizontal).toBe(true);
  expect(found(result.targets.scrollText).measurements.twoDimensionalCandidate).toBe(false);
  expect(found(result.targets.plain)).toBeUndefined(); expect(found(result.contained)).toBeUndefined();
  expect(result.width).toBe(size.width); expect(result.after).toBe(result.before);
  expect(result.normalized.supplementalChecks.checks[0]).toEqual(result.check);
  expect(JSON.stringify(result.check)).not.toContain('PRIVATE_');
});

test('inspector runs reflow, restores the viewport, exports evidence and revalidates older manual decisions',async({page})=>{
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<main style="margin-left:420px"><h1>Reflow fixture</h1><p style="width:600px">PRIVATE_CONTENT</p></main>');
  const size=page.viewportSize();
  await page.exposeFunction('reflowBridge',async action=>{await page.setViewportSize(action==='begin'?{width:320,height:800}:size);return action==='begin'?{token:'test-reflow'}:{ok:true};});
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.evaluate(()=>{
    window.savedReports=[];
    window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if(message.type==='access-lens-reflow')return reflowBridge(message.action);
      if(message.type==='access-lens-save'){savedReports.push(accessLensSettings.normalizeEvidence(message.report));return message.automatic?{skipped:true}:{download:true};}
      return {};
    }}};
  });
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Wizard');
  await expect(ui.locator('#wizardReflowResults')).toContainText('320 CSS pixels');
  await ui.getByRole('button',{name:'Run reflow scan',exact:true}).click();
  await expect(ui.locator('#scan')).toBeEnabled();
  await expect(ui.locator('#wizardReflowResults')).toContainText('overflow/clipping candidates');
  await expect(ui.locator('#wizardReflow')).toBeFocused();
  expect(page.viewportSize()).toEqual(size);
  await ui.getByRole('button',{name:'Review reflow findings',exact:true}).click();
  await expect(ui.locator('#additionalTechnicalEvidence')).toHaveAttribute('open','');
  await expect(ui.locator('.supplemental[data-check="reflow"]')).toBeFocused();
  await ui.locator('#viewSelect').selectOption('Manual');await ui.locator('[data-check="1.4.10"]').selectOption('pass');
  await ui.locator('#viewSelect').selectOption('Additional checks');await ui.locator('#runReflow').click();
  await expect(ui.locator('#export')).toBeEnabled();
  await expect(ui.locator('.supplemental[data-check="reflow"]')).toHaveCount(1);
  expect(page.viewportSize()).toEqual(size);await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#additionalTechnicalEvidence > summary').click();
  await ui.locator('.supplemental[data-check="reflow"] > summary').click();
  await expect(ui.locator('.supplemental[data-check="reflow"]')).toContainText('Viewport restored');
  const download=page.waitForEvent('download');await ui.locator('#export').click();
  let data='';for await(const chunk of await(await download).createReadStream())data+=chunk;
  const report=JSON.parse(data),check=report.supplementalChecks.checks.find(item=>item.id==='reflow');
  expect(check.observations.length).toBeGreaterThan(0);expect(check.status).toBe('completed-for-scope');
  expect(report.wcagCoverage.criteria.find(item=>item.id==='1.4.10').status).toBe('needs-revalidation');
  expect(data).not.toContain('PRIVATE_CONTENT');
});

test('reflow reports content hidden by narrow-screen CSS without treating it as a pass', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<style>@media(max-width:400px){#vanishing{display:none}}</style><main><h1>Reflow</h1><p id="vanishing">Essential content</p><p>Still visible</p></main>');
  await page.addScriptTag({path:path.resolve('checks.js')});
  const size = page.viewportSize();
  await page.exposeFunction('hiddenResize', () => page.setViewportSize({width:320,height:800}));
  await page.exposeFunction('hiddenRestore', () => page.setViewportSize(size));
  const result = await page.evaluate(async () => {
    const target = accessLensChecks.target(document.querySelector('#vanishing'));
    const check = await accessLensChecks.reflow({resize:hiddenResize,restore:hiddenRestore});
    return {check,target};
  });
  expect(result.check.observations).toContainEqual({target:result.target,measurements:{hiddenAfterLayout:true,viewportWidth:320}});
  expect(result.check.reviewRequired).toBe(true);
  expect(page.viewportSize()).toEqual(size);
  await expect(page.locator('#vanishing')).toBeVisible();
});

test('reflow restores viewport after cancellation and never treats an unsuccessful resize as a completed test',async({page})=>{
  await page.goto('http://127.0.0.1:4178'); await page.addScriptTag({path:path.resolve('checks.js')});
  const size=page.viewportSize(); let restored=0;
  await page.exposeFunction('resizeReflow',()=>page.setViewportSize({width:320,height:800}));
  await page.exposeFunction('restoreReflow',async()=>{restored++;await page.setViewportSize(size);});
  const result=await page.evaluate(async()=>{
    const controller=new AbortController();
    const interrupted=await accessLensChecks.reflow({resize:resizeReflow,restore:restoreReflow,signal:controller.signal,settle:async()=>controller.abort()});
    const unavailable=await accessLensChecks.reflow({resize:async()=>{},restore:restoreReflow});
    return {interrupted,unavailable};
  });
  expect(result.interrupted.status).toBe('interrupted'); expect(result.unavailable.status).toBe('limited');
  expect(restored).toBe(2); expect(page.viewportSize()).toEqual(size);
});

test('reflow debugger driver binds sessions to documents and clears emulation on failure/navigation',async()=>{
  const commands=[]; let navigation,detached=0,fail=false;
  const context=vm.createContext({crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,
    accessLensSettings:{read:async()=>({})},accessLensFeatures:{policy:()=>({})},
    chrome:{tabs:{query:async()=>[{id:7}]},permissions:{contains:async()=>true},debugger:{
      attach:async()=>{},detach:async()=>{detached++;},sendCommand:async(target,method,params)=>{commands.push({method,params});if(method==='Page.getFrameTree')return {frameTree:{frame:{url:'https://example.com/'}}};if(fail&&method==='Emulation.setDeviceMetricsOverride')throw new Error();},
      onDetach:{addListener(){}},onEvent:{addListener(fn){navigation=fn;}}
    }}});
  vm.runInContext(fs.readFileSync(path.resolve('reflow-background.js'),'utf8'),context);
  const driver=context.accessLensReflowDriver,sender={tab:{id:7,windowId:1},frameId:0,documentId:'one',url:'https://example.com/'};
  const begin=await driver.handle({action:'begin'},sender);
  try {
    expect(begin.token).toBeTruthy();
    expect(commands.find(item=>item.method==='Emulation.setDeviceMetricsOverride').params).toMatchObject({width:320,mobile:false});
    expect((await driver.handle({action:'end',token:begin.token},{...sender,documentId:'two'})).error).toBeTruthy();
    expect((await driver.handle({action:'begin'},sender)).error).toBeTruthy();
    navigation({tabId:7},'Page.frameNavigated',{frame:{}}); await driver.end();
    expect(commands.at(-1).method).toBe('Emulation.clearDeviceMetricsOverride'); expect(detached).toBe(1);
    fail=true; expect((await driver.handle({action:'begin'},sender)).error).toBeTruthy();
    expect(commands.at(-1).method).toBe('Emulation.clearDeviceMetricsOverride'); expect(detached).toBe(2);
  } finally {await driver.end();}
});

test('production reflow driver emulates and restores a native Chrome viewport through the real browser protocol',async({browser})=>{
  const browserContext=await browser.newContext({viewport:null});
  const page=await browserContext.newPage();
  let protocol,driver;
  try {
    await page.goto('http://127.0.0.1:4178');
    const before=await page.evaluate(()=>({width:innerWidth,height:innerHeight}));
    const context=vm.createContext({crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,
      accessLensSettings:{read:async()=>({})},accessLensFeatures:{policy:()=>({})},
      chrome:{tabs:{query:async()=>[{id:7}]},permissions:{contains:async()=>true},debugger:{
        attach:async()=>{protocol=await browserContext.newCDPSession(page);},
        sendCommand:async(target,method,params)=>protocol.send(method,params),detach:async()=>protocol.detach(),
        onDetach:{addListener(){}},onEvent:{addListener(){}}
      }}});
    vm.runInContext(fs.readFileSync(path.resolve('reflow-background.js'),'utf8'),context);
    driver=context.accessLensReflowDriver;
    const sender={tab:{id:7,windowId:1},frameId:0,documentId:'native',url:page.url()};
    expect((await driver.handle({action:'begin',profile:'arbitrary'},sender)).error).toBeTruthy();
    for(const [profile,width,height] of [['reflow',320,800],['portrait',600,900],['landscape',900,600]]){
      const result=await driver.handle({action:'begin',profile},sender);expect(result.token).toBeTruthy();
      expect(await page.evaluate(()=>({width:innerWidth,height:innerHeight}))).toEqual({width,height});
      await driver.handle({action:'end',token:result.token},sender);
      await expect.poll(()=>page.evaluate(()=>({width:innerWidth,height:innerHeight}))).toEqual(before);
    }
  } finally {await driver?.end();await browserContext.close();}
});


test('an observation cap reports the actual visited elements rather than the full inventory',async({page})=>{
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<main>'+Array.from({length:160},()=>'<div style="width:2000px">Wide test content</div>').join('')+'</main>');
  await page.addScriptTag({path:path.resolve('checks.js')});
  const size=page.viewportSize();await page.exposeFunction('capResize',()=>page.setViewportSize({width:320,height:800}));
  await page.exposeFunction('capRestore',()=>page.setViewportSize(size));
  const check=await page.evaluate(()=>accessLensChecks.reflow({resize:capResize,restore:capRestore}));
  expect(check.observations).toHaveLength(100);
  expect(check).toMatchObject({status:'limited',reason:'observation-limit',truncated:true});
  expect(check.inspectedElements).toBeLessThan(160);expect(check.inspectedElements).toBeGreaterThanOrEqual(100);
  expect(page.viewportSize()).toEqual(size);
});
