const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');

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
  let detached=0;
  const context=vm.createContext({crypto:require('node:crypto').webcrypto,setTimeout,clearTimeout,
    accessLensSettings:{read:async()=>({})},accessLensFeatures:{policy:()=>({})},
    chrome:{tabs:{query:async()=>[{id:7}]},permissions:{contains:async()=>true},debugger:{attach:async()=>{},detach:async()=>{detached++;},sendCommand:async(_,method,params)=>{commands.push(method);return cdp.send(method,params);},onDetach:{addListener(){}},onEvent:{addListener(){}}}}});
  vm.runInContext(fs.readFileSync(path.resolve('state-contrast-background.js'),'utf8'),context);
  const driver=context.accessLensStateContrastDriver,sender={tab:{id:7,windowId:1},frameId:0,documentId:'doc',url:page.url()};
  await page.exposeFunction('stateDriver',message=>driver.handle(message,sender));
  await page.exposeFunction('stateScreenshot',async()=>'data:image/png;base64,'+(await page.screenshot()).toString('base64'));
  await page.evaluate(()=>{
    window.nativeInputs=[];for(const type of ['mouseover','focusin','keydown','click','input'])document.addEventListener(type,event=>nativeInputs.push({type,trusted:event.isTrusted,x:event.clientX,y:event.clientY,tag:event.target.id}));
    window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if(message.type==='access-lens-state-contrast')return stateDriver(message);
      if(message.type==='access-lens-contrast-capture')return {image:await accessLensContrastCapture(message,{id:'test',frameId:0,tab:{id:7,windowId:1},url:location.href})};
      if(message.type==='access-lens-save')return message.automatic?{skipped:true}:{download:true};
      return {};
    }},tabs:{query:async()=>[{id:7}],get:async()=>({url:location.href}),captureVisibleTab:()=>stateScreenshot()}};
  });
  return {driver,commands,detached:()=>detached,cdp};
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
        states.push(await accessLensStateContrast.measure(target,phase,response.activated));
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
