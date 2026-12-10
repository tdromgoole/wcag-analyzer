const {test,expect}=require('@playwright/test');
const path=require('node:path');
async function setup(page){
  await page.goto('http://127.0.0.1:4178');
  for(const f of ['workflow.js','features.js','export.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(f)});
  await page.evaluate(()=>{
    window.makeEntry=(step,target='button:nth-child(1)',extra={})=>({step,key:'Tab',direction:'forward',target:[target],boundary:false,documentFocused:true,flags:[],
      visibility:{sampledPoints:49,visiblePoints:49,coveredPoints:0,unknownPoints:0,outsideViewportPoints:0},indicator:{outlineStyle:'solid',outlineWidth:2,boxShadowPresent:false},...extra});
    window.makeReport=entries=>{const scannedAt=new Date(Date.now()-20000).toISOString(),finishedAt=new Date().toISOString();return {
      schemaVersion:'2.1',privacy:{mode:'content-free'},pagePath:location.origin+'/',scannedAt,scanId:crypto.randomUUID(),pageState:{key:'0'.repeat(64)},
      completeness:{status:'completed-for-scope'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},manualChecks:{},
      supplementalChecks:{recordedAt:scannedAt,checks:[]},keyboardTest:{id:crypto.randomUUID(),status:'completed',scannedAt,startedAt:scannedAt,finishedAt,pageStateKey:'0'.repeat(64),entries}};};
  });
}

test('automatic triage groups supported focus observations and retains the original transcript',async({page})=>{
  await setup(page);
  const result=await page.evaluate(()=>{
    const entries=[makeEntry(1,'button:nth-child(1)',{visibility:{sampledPoints:49,visiblePoints:0,coveredPoints:49,unknownPoints:0}}),
      makeEntry(2,'button:nth-child(2)',{flags:['outside-viewport','not-visibly-rendered']}),
      makeEntry(3,'button:nth-child(3)',{indicator:{outlineStyle:'none',outlineWidth:0,boxShadowPresent:false}}),
      makeEntry(4,'button:nth-child(4)',{visibility:{sampledPoints:49,visiblePoints:30,coveredPoints:10,unknownPoints:9}}),
      makeEntry(5,'button:nth-child(4)')];
    const report=makeReport(entries),before=JSON.stringify(report),triage=accessLensFeatures.keyboardReview(report);
    return {triage,unchanged:JSON.stringify(report)===before};
  });
  expect(result.unchanged).toBe(true);
  expect(result.triage.groups.map(g=>g.id).sort()).toEqual(['keyboard-covered','keyboard-hidden','keyboard-indicator','keyboard-outside','keyboard-partial','keyboard-repeat','keyboard-uncertain']);
  expect(result.triage.checks.every(c=>c.reviewRequired&&c.completeEnumeration===false)).toBe(true);
});

test('reversing direction, browser boundaries and frames do not become repeated focus or indicator findings',async({page})=>{
  await setup(page);
  const result=await page.evaluate(()=>{
    const indicator={outlineStyle:'none',outlineWidth:0,boxShadowPresent:false};
    const report=makeReport([makeEntry(1),makeEntry(2,undefined,{key:'Shift+Tab',direction:'reverse'}),
      makeEntry(3,undefined,{boundary:true,indicator}),makeEntry(4,undefined,{documentFocused:false,indicator}),
      makeEntry(5,undefined,{flags:['frame-requires-separate-review'],indicator})]);
    return accessLensFeatures.keyboardReview(report);
  });
  expect(result.groups).toEqual([]);
});

test('deduplication bounds results and older scans/states never create current keyboard tasks',async({page})=>{
  await setup(page);
  const result=await page.evaluate(()=>{
    const entries=Array.from({length:201},(_,index)=>makeEntry(index,`button:nth-child(${index+1})`,{flags:['outside-viewport']}));
    const report=makeReport(entries),bounded=accessLensFeatures.keyboardReview(report);
    report.keyboardTest.scannedAt=new Date(0).toISOString();const oldScan=accessLensFeatures.keyboardReview(report);
    report.keyboardTest.scannedAt=report.scannedAt;report.keyboardTest.pageStateKey='different';const oldState=accessLensFeatures.keyboardReview(report);
    const repeat=makeReport([makeEntry(1),makeEntry(2),makeEntry(3)]);const grouped=accessLensFeatures.keyboardReview(repeat);
    return {bounded,oldScan,oldState,grouped};
  });
  expect(result.bounded.truncated).toBe(true);expect(result.bounded.groups[0].nodes).toHaveLength(100);
  expect(result.oldScan.current).toBe(false);expect(result.oldState.current).toBe(false);
  expect(result.grouped.groups.find(g=>g.id==='keyboard-repeat').nodes).toHaveLength(1);
});

test('keyboard measurements revalidate earlier decisions and survive site-report reduction without approving criteria',async({page})=>{
  await setup(page);
  const result=await page.evaluate(()=>{
    const report=makeReport([makeEntry(1,undefined,{flags:['outside-viewport']})]);
    report.manualChecks['2.4.7']={status:'pass',checkedAt:new Date(Date.now()-10000).toISOString()};
    const coverage=accessLensWorkflow.coverage(report);
    const filename=`access-lens-${'a'.repeat(64)}.json`;
    const reduced=accessLensFeatures.reportEvidence(report,filename).report;
    const reducedCoverage=accessLensWorkflow.coverage(reduced);
    const normalized=accessLensSettings.normalizeEvidence({...report,wcagCoverage:coverage});
    return {coverage,reducedCoverage,normalized};
  });
  for(const coverage of [result.coverage,result.reducedCoverage]){
    const criterion=coverage.criteria.find(c=>c.id==='2.4.7');expect(criterion.status).toBe('needs-revalidation');
    expect(criterion.supplemental.some(c=>c.check==='keyboard-outside')).toBe(true);
    expect(coverage.conformanceEstablished).toBe(false);
  }
  expect(result.normalized.keyboardTest.entries).toHaveLength(1);
});


test('real traversal automatically creates grouped tasks that locate controls and open the transcript',async({page})=>{
  await page.goto('http://127.0.0.1:4178');
  await page.setContent('<style>button{outline:none;box-shadow:none}main{margin-left:430px}</style><main><h1>Focus review</h1><button id="first">First action</button><button id="second">Second action</button></main>');
  const driver=await page.context().newCDPSession(page);
  await page.exposeFunction('triageBridge',async message=>{
    if(message.action==='begin')return {token:'triage-session'};
    if(message.action==='key'){
      const params={key:'Tab',code:'Tab',windowsVirtualKeyCode:9,modifiers:message.reverse?8:0};
      await driver.send('Input.dispatchKeyEvent',{...params,type:'rawKeyDown'});await driver.send('Input.dispatchKeyEvent',{...params,type:'keyUp'});
    }
    return {ok:true};
  });
  await page.evaluate(()=>{window.savedKeyboard=[];window.chrome={runtime:{id:'test',sendMessage:async message=>{
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
    if(message.type==='access-lens-keyboard')return triageBridge(message);
    if(message.type==='access-lens-save'){savedKeyboard.push(structuredClone(message.report));return {skipped:true};}
    return {};
  }}};});
  for(const file of [require.resolve('axe-core/axe.min.js'),...['inspection.js','export.js','workflow.js','features.js','keyboard.js','content.js'].map(f=>path.resolve(f))])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  await ui.locator('#viewSelect').selectOption('Keyboard test');await ui.locator('#keyboardSteps').fill('2');
  await ui.locator('#runKeyboard').click();await ui.locator('#beginKeyboardTraversal').click();
  await expect(ui.locator('#keyboardTriage')).toBeVisible();
  const topic=ui.locator('#keyboardTriage').getByRole('button',{name:/Focus targets without an outline or shadow/});
  await expect(topic).toHaveText('Focus targets without an outline or shadow: 2');await topic.click();
  await expect(ui.locator('#reviewTask')).toHaveValue('keyboard-indicator');
  await expect(ui.locator('.element-navigation')).toContainText('Element 1 of 2');
  await expect(ui.locator('.review-card')).toContainText('other valid indicators are not assessed');
  await ui.getByRole('button',{name:'Locate on page',exact:true}).click();
  await expect(ui.locator('#overlay .highlight')).toHaveCount(1);
  if(await ui.locator('aside').isHidden())await ui.getByRole('button',{name:'Show review panel',exact:true}).click();
  await ui.locator('.review-card details > summary').filter({hasText:'Developer details'}).click();await ui.getByRole('button',{name:'Open full evidence',exact:true}).click();
  await expect(ui.locator('#viewSelect')).toHaveValue('Keyboard test');
  await expect.poll(()=>page.evaluate(()=>savedKeyboard.some(report=>report.keyboardTest?.entries.length>0))).toBe(true);
});
