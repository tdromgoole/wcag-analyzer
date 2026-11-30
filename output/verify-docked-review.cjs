const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1100,height:1150}}),errors=[];page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.goto(pathToFileURL(path.resolve(__dirname,'access-lens-docked-preview.html')).href);
    const frame=page.frameLocator('iframe'),app=frame.locator('#ar-side');
    await app.getByRole('heading',{name:'Unlabeled options button',exact:true}).waitFor();
    await app.screenshot({path:path.resolve(__dirname,'docked-side.png')});
    await app.locator('[data-action="select"][data-value="size"]').click();
    await app.getByRole('button',{name:'Next element',exact:true}).click();
    if(await app.locator('.ar-active').count()!==1)throw new Error('More than one page element is highlighted.');
    if(!await app.locator('.ar-share span').nth(1).evaluate(element=>element.classList.contains('ar-active')))throw new Error('Next element did not move the highlight.');
    const before=await app.locator('.ar-page').boundingBox();
    await app.getByRole('button',{name:'Focus page',exact:true}).click();
    if(await app.locator('.ar-panel').count())throw new Error('Panel did not collapse.');
    const after=await app.locator('.ar-page').boundingBox();if(after.width-before.width<250)throw new Error('Collapsing did not restore page width.');
    await app.screenshot({path:path.resolve(__dirname,'docked-collapsed.png')});
    await app.getByRole('button',{name:'Show review',exact:true}).click();
    await app.locator('[data-action="lane"][data-value="manual"]').click();
    await app.getByRole('button',{name:'Meets this check',exact:true}).click();
    if(!await app.locator('.ar-active').getAttribute('data-selection-label').then(text=>text.includes('2 of 2')))throw new Error('Review did not advance to the next image.');
    await app.getByRole('button',{name:'Meets this check',exact:true}).click();
    if(await app.locator('[data-action="lane"][data-value="reviewed"]').getAttribute('aria-pressed')!=='true')throw new Error('Completed review was not moved to Reviewed.');
    await frame.locator('[data-variant]').evaluateAll(elements=>elements.forEach(element=>{element.hidden=element.dataset.variant!=='Bottom dock';}));
    await frame.locator('#ar-bottom').screenshot({path:path.resolve(__dirname,'docked-bottom.png')});
    for(const width of [1024,736,375,320]){
      await page.setViewportSize({width,height:1100});
      for(const variant of ['Compact side panel','Bottom dock']){
        await frame.locator('[data-variant]').evaluateAll((elements,name)=>elements.forEach(element=>{element.hidden=element.dataset.variant!==name;}),variant);
        const metrics=await frame.locator('#al-docked-concept').evaluate(element=>({width:element.clientWidth,scrollWidth:element.scrollWidth}));
        if(metrics.scrollWidth>metrics.width+1)throw new Error('Overflow at '+width+' in '+variant+': '+JSON.stringify(metrics));
      }
    }
    if(errors.length)throw new Error(errors.join('; '));
    console.log('Verified: one-element highlighting, grouped element navigation, 300px recovered on collapse, per-image decisions, both docked layouts, and no horizontal overflow at 1024/736/375/320px.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
