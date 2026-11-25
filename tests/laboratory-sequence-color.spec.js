const {test,expect}=require('@playwright/test');
const manifest=require('../laboratory/manifest.json');
const path=require('node:path');
const root='http://127.0.0.1:4178/laboratory/fixtures/';

test('dependent instructions distinguish source/accessibility order from CSS visual order',async({page})=>{
  for(const mode of ['visual-only','source-order']){
    await page.goto(root+'sequence/'+mode+'.html');
    const order=await page.locator('#case-target').evaluate(element=>({
      dom:[...element.children].map(node=>node.id),visual:[...element.children].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(node=>node.id)
    }));
    expect(order.visual).toEqual(['step-open','step-fill','step-send']);expect(order.dom).toEqual(mode==='visual-only'?['step-fill','step-open','step-send']:order.visual);
    const accessibility=await page.locator('#case-target').ariaSnapshot();
    const open=accessibility.indexOf('Open the route form.'),fill=accessibility.indexOf('In that form, enter Cedar Loop.'),send=accessibility.indexOf('Then send the completed form.');
    expect([open,fill,send].every(index=>index>=0)).toBe(true);expect(fill<open).toBe(mode==='visual-only');expect(send).toBeGreaterThan(Math.max(open,fill));
    await page.addStyleTag({content:'#case-target > p{order:0!important}'});
    expect(await page.locator('#case-target').evaluate(element=>[...element.children].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(node=>node.id))).toEqual(order.dom);
  }
});

test('independent cards preserve internally meaningful content despite a different relative visual order',async({page})=>{
  await page.goto(root+'sequence/independent-cards.html');
  const order=await page.locator('#case-target').evaluate(element=>({dom:[...element.children].map(node=>node.id),visual:[...element.children].sort((a,b)=>a.getBoundingClientRect().top-b.getBoundingClientRect().top).map(node=>node.id)}));
  expect(order.dom).toEqual(['hill','lake','meadow']);expect(order.visual).toEqual(['lake','hill','meadow']);
  for(const [id,title,distance]of [['lake','Lake route','one'],['hill','Hill route','two'],['meadow','Meadow route','three']]){
    await expect(page.locator('#'+id+' h3')).toHaveText(title);await expect(page.locator('#'+id+' p')).toHaveText('Distance: '+distance+' kilometer'+(distance==='one'?'':'s')+'.');
  }
  expect(manifest.cases.find(item=>item.id==='sequence-independent-cards')).toMatchObject({knownCondition:'not-applicable',expected:{method:'manual',outcome:'manual'}});
});

test('color examples separate visible alternatives from color coding and an ARIA-only repair',async({page},testInfo)=>{
  const luminance=color=>{const [r,g,b]=color.match(/\d+/g).slice(0,3).map(Number).map(channel=>{const value=channel/255;return value<=0.04045?value/12.92:((value+0.055)/1.055)**2.4;});return 0.2126*r+0.7152*g+0.0722*b;};
  for(const mode of ['color-only','visible-status','aria-only','decorative']){
    await page.goto(root+'color/'+mode+'.html');
    const colors=await page.locator('#case-target .route').evaluateAll(elements=>elements.map(element=>({color:getComputedStyle(element).borderTopColor,width:getComputedStyle(element).borderTopWidth,text:element.innerText})));
    expect(colors.every(item=>item.width==='8px')).toBe(true);
    if(mode==='decorative')expect(colors[0].color).toBe(colors[1].color);
    else{
      expect(colors[0].color).not.toBe(colors[1].color);const values=colors.map(item=>luminance(item.color));expect((Math.max(...values)+0.05)/(Math.min(...values)+0.05)).toBeLessThan(3);
    }
    if(mode==='aria-only')await expect(page.getByRole('group',{name:'Lake route: Closed',exact:true})).toBeVisible();
    if(mode==='visible-status'){
      await expect(page.locator('#lake .status')).toHaveText('Closed');await expect(page.locator('#hill .status')).toHaveText('Open');
    }else{await expect(page.locator('#case-target .status')).toHaveCount(0);expect(colors.map(item=>item.text)).toEqual(['Lake route','Hill route']);}
    await page.screenshot({path:testInfo.outputPath('color-'+mode+'.png')});
    await page.addStyleTag({content:'#case-target .route{border-color:#333!important}'});
    const neutral=await page.locator('#case-target .route').evaluateAll(elements=>elements.map(element=>({color:getComputedStyle(element).borderTopColor,text:element.innerText})));
    expect(neutral[0].color).toBe(neutral[1].color);expect(neutral.map(item=>item.text)).toEqual(colors.map(item=>item.text));
  }
});

test('sequence and color examples retain manual verdicts independently of engine results',async({page})=>{
  for(const [fixture,criterion]of [['sequence/source-order.html','1.3.2'],['color/visible-status.html','1.4.1']]){
    await page.goto(root+fixture);for(const file of [require.resolve('axe-core/axe.min.js'),...['workflow.js','features.js','checks.js'].map(name=>path.resolve(name))])await page.addScriptTag({path:file});
    const status=await page.evaluate(async criterion=>{
      const results=await accessLensFeatures.runAxe(document);return accessLensWorkflow.coverage({results,supplementalChecks:accessLensChecks.snapshot(),scannedAt:new Date().toISOString(),completeness:{status:'completed-for-scope'}}).criteria.find(item=>item.id===criterion).status;
    },criterion);expect(['not-tested','needs-review']).toContain(status);
    expect(manifest.cases.filter(item=>item.criterionIds.includes(criterion)).every(item=>item.expected.method==='manual' && item.expected.count===null)).toBe(true);
  }
});
