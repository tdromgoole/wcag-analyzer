const {test,expect}=require('@playwright/test');
const path=require('node:path');

async function setup(page){
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<style>body{margin:0}p{font-size:16px}#clipped{height:20px;width:180px;overflow:hidden}#flexible{max-width:400px}@media(orientation:portrait){#landscapeContent{display:none}}</style><main><h1>Layout fixture</h1><p id="clipped">Text that needs two lines after its font is enlarged.</p><p id="flexible">Flexible text remains available.</p><button id="landscapeContent">Landscape control</button></main>`);
  const original=page.viewportSize();
  await page.exposeFunction('layoutBridge',async message=>{
    if(message.action==='end'){await page.setViewportSize(original);return {ok:true};}
    const profiles={portrait:{width:600,height:900},landscape:{width:900,height:600},reflow:{width:320,height:800}};
    await page.setViewportSize(profiles[message.profile||'reflow']);return {token:'layout-token'};
  });
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','save-settings.js','recovery.js'].map(f=>path.resolve(f))])await page.addScriptTag({path:file});
  await page.evaluate(()=>{
    window.savedReports=[];
    window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if(message.type==='access-lens-reflow')return layoutBridge(message);
      if(message.type==='access-lens-save'){savedReports.push(accessLensSettings.normalizeEvidence(message.report));return {skipped:true};}
      return {};
    }}};
  });
  await page.addScriptTag({path:path.resolve('content.js')});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Additional checks');return {ui,original};
}

test('layout batch measures all five stages, restores styles and viewport, preserves safe evidence and revalidates reviews',async({page})=>{
  const {ui,original}=await setup(page);
  await ui.locator('#viewSelect').selectOption('Manual');
  for(const id of ['1.3.4','1.4.4','1.4.10','1.4.12'])await ui.locator(`[data-check="${id}"]`).selectOption('pass');
  await ui.locator('#viewSelect').selectOption('Additional checks');
  const styles=await page.locator('main').evaluate(el=>el.outerHTML);
  await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('.supplemental[data-check="text-resize"]')).toHaveCount(1);
  await expect(ui.locator('#export')).toBeEnabled();
  expect(page.viewportSize()).toEqual(original);
  expect(await page.locator('main').evaluate(el=>el.outerHTML)).toBe(styles);
  await expect.poll(()=>page.evaluate(()=>savedReports.some(r=>r.textSpacingTest && r.supplementalChecks.checks.some(c=>c.id==='text-resize')))).toBe(true);
  const report=await page.evaluate(()=>savedReports.findLast(r=>r.textSpacingTest));
  const checks=report.supplementalChecks.checks;
  for(const id of ['orientation-portrait','orientation-landscape','reflow','text-resize'])expect(checks.find(c=>c.id===id).status).toBe('completed-for-scope');
  expect(checks.find(c=>c.id==='orientation-portrait').observations.some(o=>o.measurements.hiddenAfterLayout)).toBe(true);
  expect(checks.find(c=>c.id==='text-resize').observations.length).toBeGreaterThan(0);
  expect(report.textSpacingTest.status).toBe('completed-for-scope');
  for(const id of ['1.3.4','1.4.4','1.4.10','1.4.12'])expect(report.wcagCoverage.criteria.find(c=>c.id===id).status).toBe('needs-revalidation');
});

test('Escape stops the batch, restores the page and retains interrupted evidence',async({page})=>{
  const {ui,original}=await setup(page);
  await page.evaluate(()=>{const reflow=accessLensChecks.reflow.bind(accessLensChecks);accessLensChecks.reflow=options=>reflow({...options,settle:async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))});});
  await ui.locator('#runLayoutBatch').click();
  await expect(ui.locator('#export')).toBeEnabled();
  expect(page.viewportSize()).toEqual(original);
  await expect(ui.locator('.supplemental[data-check="orientation-portrait"]')).toHaveCount(1);
  await expect(ui.locator('.supplemental[data-check="orientation-landscape"]')).toHaveCount(0);
  const status=await page.evaluate(()=>savedReports.at(-1).supplementalChecks.checks.find(c=>c.id==='orientation-portrait').status);
  expect(status).toBe('interrupted');
});


test('200% text probe distinguishes laboratory clipped and flexible specimens and restores their fonts',async({page})=>{
  for(const mode of ['clipped','flexible']){
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/extended/resize-${mode}.html`);
    await page.addScriptTag({path:path.resolve('checks.js')});
    const result=await page.evaluate(async()=>{
      const sample=document.querySelector('#sample'),before=getComputedStyle(sample).fontSize;
      let during;
      const check=await accessLensChecks.textSpacing({resizeText:true,settle:async()=>{during=getComputedStyle(sample).fontSize;}});
      const target=accessLensChecks.target(document.querySelector('#case-target'));
      return {before,during,after:getComputedStyle(sample).fontSize,status:check.status,found:check.observations.some(o=>JSON.stringify(o.target)===JSON.stringify(target))};
    });
    expect(parseFloat(result.during)).toBe(parseFloat(result.before)*2);
    expect(result.after).toBe(result.before);
    expect(result.status).toBe('completed-for-scope');
    expect(result.found).toBe(mode==='clipped');
  }
});

test('portrait probe discovers laboratory orientation-hidden content without flagging the unrestricted specimen',async({page})=>{
  const size=page.viewportSize();
  await page.exposeFunction('portraitViewport',()=>page.setViewportSize({width:600,height:900}));
  await page.exposeFunction('originalViewport',()=>page.setViewportSize(size));
  for(const mode of ['landscape-only','both-orientations']){
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/orientation/${mode}.html`);
    await page.addScriptTag({path:path.resolve('checks.js')});
    const result=await page.evaluate(async()=>{
      const target=accessLensChecks.target(document.querySelector('#case-target'));
      const check=await accessLensChecks.reflow({profile:'portrait',resize:portraitViewport,restore:originalViewport});
      return {status:check.status,hidden:check.observations.some(o=>JSON.stringify(o.target)===JSON.stringify(target)&&o.measurements.hiddenAfterLayout)};
    });
    expect(result.status).toBe('completed-for-scope');expect(result.hidden).toBe(mode==='landscape-only');
    expect(page.viewportSize()).toEqual(size);
  }
});
