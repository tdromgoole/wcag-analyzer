const {test,expect}=require('@playwright/test');
const path=require('node:path');

test('scan progress reports processed stages and background mode works while another tab is active',async({page,context})=>{
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<!doctype html><html lang="en"><head><title>Background fixture</title></head><body><main><h1>Scan fixture</h1><button>Test control</button><p>Text for layout checks</p></main></body></html>');
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js','automation.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  await page.evaluate(()=>{
    window.messages=[];window.progressEvents=[];window.secondPasses=0;window.holdBackground=null;
    window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};messages.push(message);if(message.type==='access-lens-save')return {download:true};return {};}}};
    const secondPass=accessLensFeatures.secondPass;accessLensFeatures.secondPass=async function(...args){secondPasses++;return secondPass.apply(this,args);};
    const run=accessLensFeatures.runAutomaticChecks;
    accessLensFeatures.runAutomaticChecks=async function(report,options){
      if(options.background)await new Promise(resolve=>{window.holdBackground=resolve;});
      return run.call(this,report,{...options,onProgress:(id,progress)=>{progressEvents.push({id,...progress});options.onProgress(id,progress);}});
    };
  });
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  const initial=await page.evaluate(()=>secondPasses);
  await page.evaluate(()=>{messages=[];progressEvents=[];});
  await ui.locator('#scanDetails > summary').click();await ui.locator('#scanMode').selectOption('background');
  await ui.locator('#scan').click();
  await expect(ui.locator('#scanProgressPanel')).toBeVisible();
  await expect(ui.locator('#scanProgress')).toHaveAccessibleName(/Analyzing page rules/);
  await expect(ui.locator('#scanProgressPanel')).toContainText('You can work in other tabs');
  await expect(ui.locator('#scanMode')).toBeDisabled();
  await expect.poll(()=>page.evaluate(()=>typeof holdBackground)).toBe('function');
  const working=await context.newPage();await working.goto('http://127.0.0.1:4178');await working.bringToFront();
  await page.evaluate(()=>holdBackground());
  await expect(ui.locator('#scan')).toBeEnabled();
  await expect(ui.locator('#scanProgressPanel')).toBeHidden();
  expect(await page.evaluate(()=>secondPasses)).toBe(initial);
  const result=await page.evaluate(()=>({events:progressEvents,active:messages.filter(message=>['access-lens-reflow','access-lens-keyboard','access-lens-state-contrast','access-lens-tooltip','access-lens-control-discovery','access-lens-browser-zoom'].includes(message.type)&&message.action!=='recover')}));
  expect(result.active).toEqual([]);
  expect(result.events.filter(event=>event.phase==='finished').map(event=>event.completed)).toEqual(Array.from({length:16},(_,i)=>i+1));
  expect(result.events.every(event=>event.total===16)).toBe(true);
  await expect(ui.locator('[data-automatic-status=unavailable]')).toContainText('requires focused scan');
  await expect(ui.locator('#scanMode')).toBeEnabled();
  await working.close();
  await page.evaluate(()=>{accessLensFeatures.runAutomaticChecks=async(report,options)=>{
    options.onProgress('components',{completed:0,total:16,phase:'started'});
    await new Promise((resolve,reject)=>options.signal.addEventListener('abort',()=>reject(new DOMException('Stopped','AbortError')),{once:true}));
  };});
  await ui.locator('#scan').click();
  await expect(ui.locator('#scanProgress')).toHaveAttribute('max','18');
  await expect(ui.locator('#scanProgress')).toHaveAttribute('value','1');
  await expect(ui.locator('#scanProgress')).toHaveAccessibleName(/0 of 16 additional check groups processed/);
  await ui.getByRole('button',{name:'Stop scan',exact:true}).click();
  await expect(ui.locator('#scanProgressPanel')).toBeHidden();
  await expect(ui.locator('#scan')).toBeEnabled();
  await expect(ui.locator('#scanNotice')).toContainText('Scan cancelled');
  await expect(ui.locator('#export')).toBeEnabled();

});
