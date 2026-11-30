const {chromium}=require('playwright');
const path=require('node:path');
const {pathToFileURL}=require('node:url');

(async()=>{
  const browser=await chromium.launch({channel:'chrome',headless:true});
  const page=await browser.newPage({viewport:{width:1100,height:1200}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  try{
    await page.goto(pathToFileURL(path.resolve(__dirname,'access-lens-review-preview.html')).href);
    const frame=page.frameLocator('iframe'),app=frame.locator('#al-workspace');
    await app.getByRole('heading',{name:'Give this button an accessible name'}).waitFor();
    await app.getByRole('button',{name:'Locate on page',exact:true}).click();
    if(!await app.locator('.al-highlight').count())throw new Error('Element highlighting did not update.');
    await page.screenshot({path:path.resolve(__dirname,'review-workspace.png'),fullPage:true});
    await app.getByRole('button',{name:'Manual checks',exact:false}).first().click();
    await app.locator('[data-action="ack"][data-value="images"]').check();
    await app.getByRole('button',{name:'Meets this check',exact:true}).click();
    if(!await app.locator('.al-badge.al-done').count())throw new Error('Manual decision was not recorded.');
    await app.getByRole('button',{name:'Issues',exact:false}).first().click();
    await app.getByRole('button',{name:'Verify after fixing',exact:true}).click();
    if(!await app.getByText('Example recheck complete:',{exact:false}).count())throw new Error('Issue verification did not update.');
    await frame.locator('[data-variant="Review workspace"]').evaluate(element=>{element.hidden=true;});
    await frame.locator('[data-variant="On-page reviewer"]').evaluate(element=>{element.hidden=false;});
    const dock=frame.locator('#al-onpage');
    await dock.getByRole('button',{name:'Locate on page',exact:true}).click();
    await page.screenshot({path:path.resolve(__dirname,'on-page-reviewer.png'),fullPage:true});
    await dock.getByRole('button',{name:'Not applicable here',exact:true}).click();
    await dock.getByRole('combobox',{name:'Reason this check does not apply'}).selectOption({label:'Decorative; visible text supplies the information'});
    await dock.getByRole('button',{name:'Record scoped decision',exact:true}).click();
    await dock.getByRole('button',{name:'Review summary',exact:true}).click();
    await dock.getByRole('heading',{name:'Review summary',exact:true}).waitFor();
    const widths=[1024,736,375,320],overflow=[];
    for(const width of widths){
      await page.setViewportSize({width,height:1000});
      for(const variant of ['Review workspace','On-page reviewer']){
        await frame.locator('[data-variant]').evaluateAll((elements,selected)=>elements.forEach(element=>{element.hidden=element.dataset.variant!==selected;}),variant);
        const metrics=await frame.locator('#al-review-concept').evaluate(element=>({width:element.clientWidth,scrollWidth:element.scrollWidth}));
        if(metrics.scrollWidth>metrics.width+1)overflow.push({width,variant,...metrics});
      }
    }
    await page.setViewportSize({width:1100,height:1200});
    await frame.locator('html').evaluate(element=>{element.style.colorScheme='dark';});
    await page.screenshot({path:path.resolve(__dirname,'review-dark.png'),fullPage:true});
    if(overflow.length)throw new Error('Horizontal overflow: '+JSON.stringify(overflow));
    if(errors.length)throw new Error('Runtime errors: '+errors.join('; '));
    console.log('Mockup verified: navigation, element highlighting, decisions, recheck, summary, both variants at 1024/736/375/320px, and dark appearance.');
  }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
