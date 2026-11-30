const {chromium}=require('playwright');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
  const page=await browser.newPage({viewport:{width:1365,height:900}});
  await page.goto('http://127.0.0.1:4178');
  for(const file of [require.resolve('axe-core/axe.min.js'),...['inspection.js','export.js','workflow.js','features.js','content.js'].map(f=>path.resolve(f))])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');
  await page.waitForFunction(()=>!document.querySelector('#access-lens-extension').shadowRoot.querySelector('#export').disabled);
  await page.screenshot({path:'output/review-production.png'});
  await ui.getByRole('button',{name:'Focus page',exact:true}).click();
  await page.screenshot({path:'output/review-production-collapsed.png'});
  await ui.getByRole('button',{name:'Show review panel'}).click();
  await ui.locator('[data-queue=manual]').click();
  await ui.locator('#reviewTask').selectOption('criterion:1.1.1');
  await ui.getByRole('button',{name:'Open guided review'}).click();
  await page.screenshot({path:'output/review-production-manual.png'});
 } finally {await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
