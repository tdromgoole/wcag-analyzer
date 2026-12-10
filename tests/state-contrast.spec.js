const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');

test('native hover changes computed CSS without forced pseudo states',async({page})=>{
  await page.setContent('<style>button{margin:100px;color:black}button:hover{color:rgb(204,204,204)}</style><button>Test</button>');
  const cdp=await page.context().newCDPSession(page),box=await page.locator('button').boundingBox();
  await cdp.send('Input.dispatchMouseEvent',{type:'mouseMoved',x:box.x+box.width/2,y:box.y+box.height/2,button:'none',buttons:0});
  await expect(page.locator('button')).toHaveCSS('color','rgb(204, 204, 204)');
  await cdp.detach();
});

async function setup(page){
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<style>main{padding:40px;margin-left:420px;background:white;width:650px}button{font:14px Arial;color:black;background:white;border:1px solid black;padding:12px 30px;margin-right:20px}button:hover{color:#ccc}button:focus-visible{outline:3px solid black;outline-offset:2px}#poorOutline:focus-visible{outline-color:#ddd}</style><main><h1>State fixture</h1><button id="control">PRIVATE_BUTTON_TEXT</button><button id="poorOutline">Other control</button></main>`);
  for(const file of [require.resolve('axe-core/axe.min.js'),...['inspection.js','checks.js','export.js','workflow.js','features.js','contrast.js','contrast-background.js','state-contrast.js','save-settings.js','recovery.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.bringToFront();
  const cdp=await page.context().newCDPSession(page),commands=[];
  let detached=0,activeId=7;
  const context=vm.createContext({crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,
    accessLensSettings:{read:async()=>({})},accessLensFeatures:{policy:()=>({})},
    chrome:{tabs:{query:async()=>[{id:activeId}]},permissions:{contains:async()=>true},debugger:{attach:async()=>{},detach:async()=>{detached++;},sendCommand:async(_,method,params)=>{commands.push(method);return cdp.send(method,params);},onDetach:{addListener(){}},onEvent:{addListener(){}}}}});
  vm.runInContext(fs.readFileSync(path.resolve('state-contrast-background.js'),'utf8'),context);
  const driver=context.accessLensStateContrastDriver,sender={tab:{id:7,windowId:1},frameId:0,documentId:'doc',url:page.url()};
  await page.exposeFunction('stateDriver',message=>driver.handle(message,sender));
  await page.exposeFunction('nativeStateCapture',request=>driver.capture(request,sender));
  await page.exposeFunction('stateScreenshot',async()=>'data:image/png;base64,'+(await page.screenshot()).toString('base64'));
  await page.evaluate(()=>{
    window.accessLensStateContrastDriver={capture:request=>nativeStateCapture(request)};
    window.nativeInputs=[];for(const type of ['mouseover','focusin','keydown','click','input'])document.addEventListener(type,event=>nativeInputs.push({type,trusted:event.isTrusted,x:event.clientX,y:event.clientY,tag:event.target.id}));
    window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if(message.type==='access-lens-state-contrast')return stateDriver(message);
      if(message.type==='access-lens-contrast-capture'){
        if(globalThis.captureFailure)return {error:globalThis.captureFailure};
        return {image:await accessLensContrastCapture(message,{id:'test',frameId:0,tab:{id:7,windowId:1},url:location.href})};
      }
      if(message.type==='access-lens-save')return message.automatic?{skipped:true}:{download:true};
      return {};
    }},tabs:{query:async()=>[{id:7}],get:async()=>({url:location.href}),captureVisibleTab:()=>stateScreenshot()}};
  });
  return {driver,commands,sender,setActive:id=>{activeId=id;},detached:()=>detached,cdp};
}

test('native control state contrast catches hover failures and measures a visible solid keyboard focus outline',async({page})=>{
  const app=await setup(page);
  try{
    const result=await page.evaluate(async()=>{
      const target=accessLensChecks.target(document.querySelector('#control'));
      const begin=await accessLensFeatures.sendRuntime({type:'access-lens-state-contrast',action:'begin',target});
      if(!begin.token)throw new Error(begin.error);
      const states=[];
      try{for(const phase of ['normal','hover','focus']){
        const response=await accessLensFeatures.sendRuntime({type:'access-lens-state-contrast',action:'state',phase,token:begin.token});
        if(response.error)throw new Error(response.error);
        states.push(await accessLensStateContrast.measure(target,phase,response.activated,undefined,begin.token));
      }}finally{await accessLensFeatures.sendRuntime({type:'access-lens-state-contrast',action:'end',token:begin.token});}
      return {states,inputs:nativeInputs};
    });
    expect(result.states.map(item=>item.measurements.stateActivated),JSON.stringify(result)).toEqual([true,true,true]);
    expect(result.states.map(item=>item.measurements.textStatus)).toEqual(['pass','fail','pass']);
    expect(result.states[2].measurements.indicatorStatus).toBe('meets-threshold');
    expect(result.states[2].measurements.indicatorRatio).toBe(21);
    expect(result.inputs.some(item=>item.type==='mouseover'&&item.trusted)).toBe(true);
    expect(result.inputs.some(item=>item.type==='keydown'&&item.trusted)).toBe(true);
    expect(result.inputs.some(item=>['click','input'].includes(item.type))).toBe(false);
    expect(JSON.stringify(result.states)).not.toContain('PRIVATE_');
    expect(app.detached()).toBe(1);
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('inspector exports separate state observations, preserves measured outcomes and rejects unsafe evidence',async({page})=>{
  const app=await setup(page);
  try{
    await page.addScriptTag({path:path.resolve('content.js')});
    const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
    await ui.locator('#viewSelect').selectOption('Additional checks');
    const priorCount=await ui.locator('.supplemental[data-check="state-contrast"]').count();
    await ui.locator('#stateContrastTarget').selectOption('1');
    await ui.locator('#runStateContrast').click();
    // Retesting this control replaces its result; other initial scan targets remain.
    await expect(ui.locator('.supplemental[data-check="state-contrast"]')).toHaveCount(priorCount);
    const pending=page.waitForEvent('download');await ui.locator('#export').click();let text='';for await(const chunk of await(await pending).createReadStream())text+=chunk;
    const report=JSON.parse(text),check=report.supplementalChecks.checks.filter(check=>check.id==='state-contrast').at(-1);
    expect(check.status).toBe('completed-for-scope');expect(check.stateMeasurements).toHaveLength(3);
    expect(check.stateMeasurements[2].measurements.indicatorStatus).toBe('below-threshold');
    const validation=await page.evaluate(report=>{
      const normalized=accessLensSettings.normalizeEvidence(report),bad=structuredClone(report);
      bad.supplementalChecks.checks.find(check=>check.id==='state-contrast').stateMeasurements[0].measurements.privateText='PRIVATE_SENTINEL';
      let rejected=false;try{accessLensSettings.normalizeEvidence(bad);}catch{rejected=true;}
      return {same:JSON.stringify(normalized)===JSON.stringify(report),rejected};
    },report);
    expect(validation).toEqual({same:true,rejected:true});expect(text).not.toContain('PRIVATE_BUTTON_TEXT');
    expect(app.commands).not.toContain('Input.insertText');
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('unavailable state captures survive guided export and recovery without approving the control',async({page})=>{
  const app=await setup(page);
  try{
    await page.evaluate(()=>{window.captureFailure='PRIVATE_CAPTURE_ERROR';});
    await page.addScriptTag({path:path.resolve('content.js')});
    const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
    await ui.locator('#viewSelect').selectOption('Additional checks');
    await ui.locator('#stateContrastTarget').selectOption('0');await ui.locator('#runStateContrast').click();
    await expect(ui.locator('#export')).toBeEnabled();
    const pending=page.waitForEvent('download');await ui.locator('#export').click();let text='';for await(const chunk of await(await pending).createReadStream())text+=chunk;
    const report=JSON.parse(text),check=report.supplementalChecks.checks.filter(check=>check.id==='state-contrast').at(-1);
    expect(check.status).toBe('completed-for-scope');expect(check.reviewRequired).toBe(true);expect(check.observations).toHaveLength(3);
    expect(check.stateMeasurements.map(item=>item.measurements.textReason)).toEqual(['capture-unavailable','capture-unavailable','capture-unavailable']);
    expect(check.stateMeasurements[2].measurements).toMatchObject({textStatus:'unresolved',indicatorStatus:'unsupported',indicatorReason:'capture-unavailable'});
    await expect(ui.locator('.supplemental[data-check="state-contrast"]').last()).toContainText('Some contrast measurements are unavailable; manual review required.');
    const validation=await page.evaluate(report=>{
      const normalized=accessLensSettings.normalizeEvidence(report);
      const old=structuredClone(report);
      for(const check of old.supplementalChecks.checks.filter(check=>check.id==='state-contrast'))for(const item of [...check.stateMeasurements,...check.observations]){delete item.measurements.textReason;delete item.measurements.indicatorReason;}
      const oldRestored=accessLensSettings.normalizeEvidence(old);
      const rejects=mutate=>{const bad=structuredClone(report),check=bad.supplementalChecks.checks.filter(check=>check.id==='state-contrast').at(-1);mutate(check);check.observations=check.stateMeasurements.filter(item=>item.measurements.textStatus!=='pass'||item.measurements.phase==='focus'&&item.measurements.indicatorStatus!=='meets-threshold');try{accessLensSettings.normalizeEvidence(bad);return false;}catch{return true;}};
      return {same:JSON.stringify(normalized)===JSON.stringify(report),oldSame:JSON.stringify(oldRestored)===JSON.stringify(old),
        unsafe:rejects(check=>{check.stateMeasurements[0].measurements.textReason='PRIVATE_CAPTURE_ERROR';}),
        inconsistent:rejects(check=>{check.stateMeasurements[0].measurements.textReason='resolved';}),
        unsafeOutline:rejects(check=>{check.stateMeasurements[2].measurements.indicatorReason='PRIVATE_OUTLINE_ERROR';}),
        measured:accessLensStateContrastMeasured(normalized.supplementalChecks.checks.filter(check=>check.id==='state-contrast').at(-1))};
    },report);
    expect(validation).toEqual({same:true,oldSame:true,unsafe:true,inconsistent:true,unsafeOutline:true,measured:false});
    expect(text).not.toContain('PRIVATE_CAPTURE_ERROR');expect(report.manualChecks||{}).toEqual({});
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('capture quota errors and aborted measurements do not synthesize a state pass',async({page})=>{
  const app=await setup(page);
  try{
    const result=await page.evaluate(async()=>{
      const element=document.querySelector('#control'),target=accessLensChecks.target(element),before=element.getAttribute('style');
      window.captureFailure='This request exceeds the MAX_CAPTURE_VISIBLE_TAB_CALLS_PER_SECOND quota.';
      const measurement=await accessLensStateContrast.measure(target,'normal',true);
      const controller=new AbortController();controller.abort();let aborted=false;
      try{await accessLensStateContrast.measure(target,'hover',true,controller.signal);}catch(error){aborted=error.name==='AbortError';}
      const inactive=await accessLensStateContrast.measure(target,'focus',false);
      return {measurement,aborted,inactive,restored:element.getAttribute('style')===before};
    });
    expect(result.measurement.measurements).toMatchObject({textStatus:'unresolved',textReason:'capture-unavailable'});
    expect(result.measurement.measurements.contrastRatio).toBeUndefined();
    expect(result.aborted).toBe(true);expect(result.restored).toBe(true);
    expect(result.inactive.measurements).toEqual({phase:'focus',stateActivated:false,textStatus:'not-activated',indicatorStatus:'not-tested'});
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('changed controls stop native input and complex or covered focus outlines remain unverified',async({page})=>{
  const app=await setup(page);
  try{
    const result=await page.evaluate(async()=>{
      const element=document.querySelector('#control'),target=accessLensChecks.target(element);
      const begin=await accessLensFeatures.sendRuntime({type:'access-lens-state-contrast',action:'begin',target});
      await accessLensFeatures.sendRuntime({type:'access-lens-state-contrast',action:'state',phase:'focus',token:begin.token});
      element.style.boxShadow='0 0 2px black';
      const complex=await accessLensStateContrast.outline(element);
      element.style.boxShadow='none';
      const box=element.getBoundingClientRect(),cover=document.createElement('div');
      cover.style.cssText=`position:fixed;left:${box.left-8}px;top:${box.top-8}px;width:${box.width+16}px;height:${box.height+16}px;background:white;pointer-events:none;z-index:999`;
      document.body.append(cover);const covered=await accessLensStateContrast.outline(element);cover.remove();
      element.replaceWith(element.cloneNode(true));
      const before=nativeInputs.length;
      const changed=await accessLensFeatures.sendRuntime({type:'access-lens-state-contrast',action:'state',phase:'hover',token:begin.token});
      return {complex,covered,changed,before,after:nativeInputs.length};
    });
    expect(result.complex.indicatorStatus).toBe('unsupported');expect(result.covered.indicatorStatus).toBe('unsupported');
    expect(result.changed.error).toBeTruthy();expect(result.after).toBe(result.before);expect(app.driver.session).toBeNull();
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('state screenshots reject stale phase, token, document, tab and changed control without fallback',async({page})=>{
  const app=await setup(page);
  try{
    const target=await page.evaluate(()=>accessLensChecks.target(document.querySelector('#control')));
    const begin=await app.driver.handle({action:'begin',target},app.sender),request={token:begin.token,phase:'focus'};
    expect((await app.driver.handle({action:'state',phase:'focus',token:begin.token},app.sender)).activated).toBe(true);
    const captures=()=>app.commands.filter(command=>command==='Page.captureScreenshot').length;
    for(const [invalid,sender] of [
      [{...request,token:'expired'},app.sender],[{...request,phase:'hover'},app.sender],
      [request,{...app.sender,documentId:'different'}],[request,{...app.sender,frameId:1}],
      [request,{...app.sender,tab:{id:8,windowId:1}}],[request,{...app.sender,url:app.sender.url+'other'}]
    ])await assert.rejects(async()=>app.driver.capture(invalid,sender));
    expect(captures()).toBe(0);
    app.setActive(8);await assert.rejects(async()=>app.driver.capture(request,app.sender));app.setActive(7);
    expect(captures()).toBe(0);
    expect(await app.driver.capture(request,app.sender)).toMatch(/^data:image\/png;base64,/);
    expect(captures()).toBe(1);
    await app.driver.handle({action:'verify',phase:'focus',token:begin.token},app.sender);
    await assert.rejects(async()=>app.driver.capture(request,app.sender));
    await app.driver.handle({action:'state',phase:'focus',token:begin.token},app.sender);
    await page.evaluate(()=>{const element=document.querySelector('#control');element.replaceWith(element.cloneNode(true));});
    await assert.rejects(async()=>app.driver.capture(request,app.sender));expect(captures()).toBe(1);
    await app.driver.end();await assert.rejects(async()=>app.driver.capture(request,app.sender));
  }finally{await app.driver.end();await app.cdp.detach();}
});

test('stopping an in-flight state screenshot retains ownership and discards late pixels before detach',async()=>{
  let release,started;const entered=new Promise(resolve=>{started=resolve;}),commands=[];
  const context=vm.createContext({setTimeout,clearTimeout,chrome:{tabs:{query:async()=>[{id:7}]},debugger:{
    detach:async()=>{commands.push('detach');},onDetach:{addListener(){}},onEvent:{addListener(){}},
    sendCommand:async(_,method)=>{
      commands.push(method);
      if(method==='Page.getFrameTree')return {frameTree:{frame:{url:'https://example.com/'}}};
      if(method==='Runtime.callFunctionOn')return {result:{value:{valid:true,available:true,focused:true,focusVisible:true,hovered:false}}};
      if(method==='Page.captureScreenshot'){started();await new Promise(resolve=>{release=resolve;});return {data:'late-pixels'};}
      return {};
    }
  }}});
  vm.runInContext(fs.readFileSync(path.resolve('state-contrast-background.js'),'utf8'),context);
  const driver=context.accessLensStateContrastDriver,sender={tab:{id:7,windowId:1},frameId:0,documentId:'doc',url:'https://example.com/'};
  driver.session={tabId:7,windowId:1,documentId:'doc',url:sender.url,token:'token',phase:'focus',attached:true,objectId:'binding'};
  const pending=driver.capture({token:'token',phase:'focus'},sender).then(()=>false,()=>true);
  await entered;const cleanup=driver.end();
  expect(driver.session).not.toBeNull();expect(commands).not.toContain('detach');
  await assert.rejects(async()=>driver.capture({token:'token',phase:'focus'},sender));
  release();expect(await pending).toBe(true);await cleanup;
  expect(commands.at(-1)).toBe('detach');expect(driver.session).toBeNull();
});

test('cancellation during native keyboard modality releases Shift and retains ownership until cleanup',async()=>{
  let release,shiftStarted;const started=new Promise(resolve=>{shiftStarted=resolve;}),commands=[];
  const context=vm.createContext({crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,
    accessLensSettings:{read:async()=>({})},accessLensFeatures:{policy:()=>({})},
    chrome:{tabs:{query:async()=>[{id:7}]},permissions:{contains:async()=>true},debugger:{
      attach:async()=>{},detach:async()=>{commands.push('detach');},
      sendCommand:async(_,method,params)=>{
        commands.push(method+(params?.type?':'+params.type:''));
        if(method==='Page.getFrameTree')return {frameTree:{frame:{url:'https://example.com/'}}};
        if(method==='Runtime.evaluate')return {result:{objectId:'binding'}};
        if(method==='Runtime.callFunctionOn')return {result:{value:{valid:true,available:true,hit:true,x:100,y:100,parkX:0,parkY:0,width:800,height:600},objectId:'control'}};
        if(method==='Input.dispatchKeyEvent'&&params.type==='rawKeyDown'){shiftStarted();await new Promise(resolve=>{release=resolve;});}
      },onDetach:{addListener(){}},onEvent:{addListener(){}}
    }}});
  vm.runInContext(fs.readFileSync(path.resolve('state-contrast-background.js'),'utf8'),context);
  const driver=context.accessLensStateContrastDriver,sender={tab:{id:7,windowId:1},frameId:0,documentId:'doc',url:'https://example.com/'};
  const begin=await driver.handle({action:'begin',target:['button:nth-child(1)']},sender);
  try{
    const pending=driver.handle({action:'state',phase:'focus',token:begin.token},sender);await started;
    const cleanup=driver.end();expect((await driver.handle({action:'begin',target:['button:nth-child(1)']},sender)).error).toBeTruthy();
    expect(commands).not.toContain('detach');release();await cleanup;expect((await pending).error).toBeTruthy();
    expect(commands.indexOf('Input.dispatchKeyEvent:keyUp')).toBeLessThan(commands.indexOf('detach'));
    expect(driver.session).toBeNull();
  }finally{release?.();await driver.end();}
});
