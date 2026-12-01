const {test,expect}=require('@playwright/test');
const path=require('node:path');
const base='http://127.0.0.1:4178/laboratory/fixtures/sampling/';
async function load(page,name){await page.goto(base+name+'.html');for(const f of ['checks.js','workflow.js','features.js','inspection.js','export.js','save-settings.js','recovery.js'])await page.addScriptTag({path:path.resolve(f)});}
async function discover(page){return page.evaluate(()=>accessLensChecks.repeatedComponents());}

test('detects div-based article cards without source markers and excludes their repeated nested divs',async({page})=>{
  await load(page,'cards-nested');
  await page.evaluate(()=>{for(const element of document.querySelectorAll('[data-lab-family],[data-lab-card]')){element.removeAttribute('data-lab-family');element.removeAttribute('data-lab-card');}});
  const result=await discover(page),groups=result.groups.filter(g=>g.reason==='article-card');
  expect(groups).toHaveLength(1);expect(groups[0].observations).toHaveLength(3);
  for(const observation of groups[0].observations){expect(observation.measurements.componentKind).toBe('article-card');}
  expect(JSON.stringify(result)).not.toMatch(/Forest trail|news-card-v1|data-lab|card-copy|card-title/);
});

test('optional images and metadata stay in one suggestion but produce separate variants',async({page})=>{
  await load(page,'cards-optional');const result=await discover(page),group=result.groups.find(g=>g.reason==='article-card');
  expect(group.observations).toHaveLength(3);
  expect(new Set(group.observations.map(o=>o.measurements.variantIndex)).size).toBe(3);
  expect(group.observations.map(o=>o.measurements.imageCount)).toEqual([0,1,1]);
  expect(group.observations.map(o=>o.measurements.linkCount)).toEqual([3,1,3]);
});

test('long content is distinguished and a missing alternative in instance 137 remains in the discovered population',async({page})=>{
  await load(page,'cards-long-headline');let group=(await discover(page)).groups.find(g=>g.reason==='article-card');
  expect(group.observations[0].measurements.contentSize).toBe('long');
  expect(group.observations[1].measurements.contentSize).not.toBe('long');
  await load(page,'cards-late-defect');group=(await discover(page)).groups.find(g=>g.reason==='article-card');
  expect(group.observations).toHaveLength(150);expect(group.observations[136].measurements.missingAlternativeCount).toBe(1);
  expect(group.observations[0].measurements.missingAlternativeCount).toBe(0);
});

test('table rows retain every sampled instance and selection creates a state variant',async({page})=>{
  await load(page,'many-rows');let group=(await discover(page)).groups.find(g=>g.reason==='table-row');
  expect(group.observations).toHaveLength(240);
  await page.locator('#select-first').check();group=(await discover(page)).groups.find(g=>g.reason==='table-row');
  expect(group.observations[0].measurements.checkedControlCount).toBe(1);
  expect(new Set(group.observations.map(o=>o.measurements.variantIndex)).size).toBe(2);
});

test('discovery is bounded, marks partial scope and serializes only supported technical evidence',async({page})=>{
  await load(page,'cards-standard');
  const result=await page.evaluate(()=>{
    const original=accessLensChecks.elements.bind(accessLensChecks);accessLensChecks.elements=()=>original(40);
    const result=accessLensChecks.repeatedComponents();
    const report={schemaVersion:'2.1',privacy:{mode:'content-free'},scannedAt:new Date().toISOString(),pagePath:location.origin+location.pathname,
      results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{recordedAt:new Date().toISOString(),checks:result.groups}};
    return {result,normalized:accessLensSettings.normalizeEvidence(report)};
  });
  expect(result.result.truncated).toBe(true);expect(result.result.inspectedElements).toBe(40);
  expect(result.result.groups.every(g=>g.truncated&&g.completeEnumeration===false)).toBe(true);
  expect(result.normalized.manualChecks).toBeUndefined();
});

test('open shadow roots are inspected while hidden instances and the inspector are excluded',async({page})=>{
  await load(page,'cards-standard');
  const result=await page.evaluate(()=>{
    const host=document.createElement('section');document.body.append(host);const shadow=host.attachShadow({mode:'open'});
    shadow.innerHTML='<div><article><h2><a href="#">One</a></h2></article><article><h2><a href="#">Two</a></h2></article><article hidden><h2><a href="#">Hidden</a></h2></article></div>';
    return accessLensChecks.repeatedComponents();
  });
  const group=result.groups.find(g=>g.observations[0]?.target.length===2);
  expect(group.observations).toHaveLength(2);
});

test('div-styled titles and a text-only sibling variant can be discovered without heading semantics',async({page})=>{
  await load(page,'cards-standard');await page.evaluate(()=>{
    for(const title of document.querySelectorAll('.card-title')){const div=document.createElement('div');div.className=title.className;div.append(...title.childNodes);title.replaceWith(div);}
    document.querySelector('.news-card img').remove();
  });
  const group=(await discover(page)).groups.find(g=>g.reason==='article-card');
  expect(group.observations).toHaveLength(3);
  expect(group.observations.every(o=>o.measurements.headingCount===0)).toBe(true);
  expect(group.observations.map(o=>o.measurements.imageCount)).toEqual([0,1,1]);
});

