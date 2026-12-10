const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

function worker({permission=true,attachError=false}={}){
  const calls=[],context=vm.createContext({chrome:{
    permissions:{contains:async()=>permission},tabs:{query:async()=>[{id:7}],get:async()=>({url:'https://example.com/'})},
    debugger:{attach:async()=>{calls.push('attach');if(attachError)throw new Error('PRIVATE_BROWSER_ERROR');},
      sendCommand:async(_,method)=>{calls.push(method);return {frameTree:{frame:{url:'https://example.com/'}}};},detach:async()=>{calls.push('detach');}}
  }});
  vm.runInContext(fs.readFileSync(path.resolve('debugger-readiness.js'),'utf8'),context);
  return {readiness:context.accessLensDebuggerReadiness,calls,context,sender:{tab:{id:7,windowId:1},frameId:0,documentId:'doc',url:'https://example.com/'}};
}
test('debugger preflight distinguishes missing permission, blocked attachment and a cleaned-up successful probe',async()=>{
  for(const [options,ready,reason] of [[{permission:false},false,'permission-missing'],[{attachError:true},false,'debugger-unavailable'],[{},true,undefined]]){
    const app=worker(options),result=await app.readiness.check(app.sender);
    expect(result.ready).toBe(ready);expect(result.reason).toBe(reason);expect(app.readiness.busy).toBe(false);
    expect(app.calls).toEqual(options.permission===false?[]:options.attachError?['attach']:['attach','Page.getFrameTree','detach']);
    expect(JSON.stringify(result)).not.toContain('PRIVATE_');
  }
});
test('debugger preflight refuses other frames, inactive pages, active tests and concurrent probes',async()=>{
  const app=worker();
  expect((await app.readiness.check({...app.sender,frameId:1})).ready).toBe(false);expect(app.calls).toEqual([]);
  app.context.accessLensStateContrastDriver={session:{}};
  expect((await app.readiness.check(app.sender)).reason).toBe('active-test');expect(app.calls).toEqual([]);
  delete app.context.accessLensStateContrastDriver;
  app.context.chrome.tabs.query=async()=>[{id:8}];
  expect((await app.readiness.check(app.sender)).reason).toBe('page-unavailable');expect(app.calls).toEqual([]);
  app.readiness.busy=true;expect((await app.readiness.check(app.sender)).reason).toBe('active-test');
});
test('debugger preflight detaches after navigation and never treats failed cleanup as ready',async()=>{
  const app=worker();app.context.chrome.debugger.sendCommand=async()=>({frameTree:{frame:{url:'https://example.com/changed'}}});
  expect((await app.readiness.check(app.sender)).ready).toBe(false);expect(app.calls).toEqual(['attach','detach']);
  const failed=worker();failed.context.chrome.debugger.detach=async()=>{throw new Error('PRIVATE_CLEANUP_ERROR');};
  expect((await failed.readiness.check(failed.sender)).ready).toBe(false);expect(failed.readiness.busy).toBe(false);
});

async function setup(page,response={ready:false,reason:'permission-missing'}){
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>Setup fixture</title></head><body><main><h1>Setup fixture</h1><img src="/laboratory/assets/mountain.svg" width="50" height="40"></main></body></html>');
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.evaluate(response=>{
    window.setupResponse=response;window.setupCalls=0;window.ruleCalls=0;window.savedReports=[];
    const run=accessLensFeatures.runAxe;accessLensFeatures.runAxe=async function(...args){ruleCalls++;return run.apply(this,args);};
    window.chrome={runtime:{id:'setup-test',sendMessage:async message=>{
      if(message.type==='access-lens-debugger-ready'){setupCalls++;return setupResponse;}
      if(message.type==='access-lens-save'){savedReports.push(message.report);return {download:true};}
      return {};
    }}};
  },response);
  await page.addScriptTag({path:path.resolve('content.js')});return page.locator('#access-lens-extension');
}
test('missing debugger access shows instructions before any scan or save, supports Escape and retries only on request',async({page})=>{
  const ui=await setup(page),dialog=ui.getByRole('dialog',{name:'Enable debugger access before scanning'});
  await expect(dialog).toBeVisible();await expect(dialog.locator('#debuggerSetupTitle')).toBeFocused();
  await expect(dialog).toContainText('chrome://extensions');await expect(dialog).toContainText('edge://extensions');await expect(dialog).toContainText('Close DevTools');
  expect(await page.evaluate(()=>({scans:ruleCalls,saves:savedReports.length}))).toEqual({scans:0,saves:0});
  await dialog.getByRole('button',{name:'Retry full scan'}).click();await expect(dialog).toBeVisible();
  expect(await page.evaluate(()=>ruleCalls)).toBe(0);
  await page.setViewportSize({width:320,height:640});
  expect(await dialog.evaluate(element=>element.scrollWidth<=element.clientWidth)).toBe(true);
  await expect(dialog.getByRole('button',{name:'Retry full scan'})).toBeInViewport();await expect(dialog.getByRole('button',{name:'Cancel',exact:true})).toBeInViewport();
  await dialog.screenshot({path:'test-results/debugger-setup-dialog.png'});
  await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();await expect(ui.locator('#scan')).toBeFocused();
  await page.evaluate(()=>{setupResponse={ready:true};});await ui.locator('#scan').click();
  await expect(ui.locator('#export')).toBeEnabled();expect(await page.evaluate(()=>ruleCalls)).toBe(1);
});
test('unknown setup response blocks a full scan while background scans remain available without debugger access',async({page})=>{
  const ui=await setup(page,{}),dialog=ui.locator('#debuggerSetupDialog');await expect(dialog).toBeVisible();
  expect(await page.evaluate(()=>ruleCalls)).toBe(0);await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  const calls=await page.evaluate(()=>setupCalls);
  await ui.locator('#scanDetails > summary').click();await ui.locator('#scanMode').selectOption('background');await ui.locator('#scan').click();await expect(ui.locator('#export')).toBeEnabled();
  expect(await page.evaluate(()=>setupCalls)).toBe(calls);expect(await page.evaluate(()=>ruleCalls)).toBe(1);
});
test('blocked rescans preserve the existing findings and reviewer evidence',async({page})=>{
  const ui=await setup(page,{ready:true});await expect(ui.locator('#export')).toBeEnabled();
  const before=await ui.locator('#reviewTask').inputValue();const saves=await page.evaluate(()=>savedReports.length);
  await page.evaluate(()=>{setupResponse={ready:false,reason:'debugger-unavailable'};});await ui.locator('#scan').click();
  await expect(ui.locator('#debuggerSetupDialog')).toBeVisible();expect(await page.evaluate(()=>ruleCalls)).toBe(1);
  await ui.getByRole('button',{name:'Cancel',exact:true}).click();await expect(ui.locator('#reviewTask')).toHaveValue(before);
  expect(await page.evaluate(()=>savedReports.length)).toBe(saves);await expect(ui.locator('#export')).toBeEnabled();
});
