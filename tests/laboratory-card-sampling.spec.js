const {test,expect}=require('@playwright/test');
const path=require('node:path');
const base='http://127.0.0.1:4178/laboratory/fixtures/sampling/';
async function open(page,variant){await page.goto(base+variant+'.html');}
async function scanner(page){for(const file of [require.resolve('axe-core/axe.min.js'),...['workflow.js','features.js','checks.js','inspection.js','export.js','save-settings.js','recovery.js'].map(f=>path.resolve(f))])await page.addScriptTag({path:file});}
async function scan(page){return page.evaluate(async()=>{const results=await accessLensFeatures.runAxe(document);return accessLensSettings.normalizeEvidence(accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp}));});}
const shape=page=>page.locator('.news-card').first().evaluate(element=>{const visit=node=>[node.localName,...[...node.children].map(visit)];return JSON.stringify(visit(element));});

test('cards use repeated div boundaries and nested divs do not become independent article cards',async({page})=>{
  await open(page,'cards-standard');await expect(page.locator('#case-target > .news-card')).toHaveCount(3);
  expect(await page.locator('.news-card').first().evaluate(el=>el.localName)).toBe('div');
  const baseline=await shape(page);for(const variant of ['cards-missing-alt','cards-empty-link']){await open(page,variant);expect(await shape(page)).toBe(baseline);}
  await open(page,'cards-nested');await expect(page.locator('#case-target > .news-card')).toHaveCount(3);
  expect(await page.locator('#case-target div').count()).toBeGreaterThan(20);
  await expect(page.locator('.nested-decoration > div')).toHaveCount(9);
  const contract=require('../laboratory/sampling-contract.json');expect(contract.requirements.preserveComponentBoundaries).toBe(true);
});

test('optional thumbnail and metadata subtrees are variants of the declared fixture family',async({page})=>{
  await open(page,'cards-optional');await expect(page.locator('.news-card')).toHaveCount(3);
  await expect(page.locator('.card-thumbnail')).toHaveCount(2);await expect(page.locator('.card-meta')).toHaveCount(2);
  expect(await page.locator('.news-card').evaluateAll(cards=>new Set(cards.map(el=>el.dataset.labFamily)).size)).toBe(1);
  await scanner(page);const report=await scan(page);expect(report.results.violations.some(rule=>['image-alt','link-name'].includes(rule.id))).toBe(false);
});

test('long headlines wrap on a narrow viewport while the deliberate clipped variant loses visible text',async({page})=>{
  await page.setViewportSize({width:320,height:800});await open(page,'cards-responsive');
  const measured=await page.evaluate(()=>({page:document.documentElement.scrollWidth,width:innerWidth,title:document.querySelector('.card-title').scrollHeight,box:document.querySelector('.card-title').clientHeight}));
  expect(measured.page).toBeLessThanOrEqual(measured.width+1);expect(measured.title).toBeLessThanOrEqual(measured.box+1);
  await page.setViewportSize({width:1280,height:800});await open(page,'cards-clipped');await scanner(page);
  const clip=await page.locator('.card-title').first().evaluate(element=>accessLensChecks.clipping(element));expect(clip.vertical).toBe(true);
});

for(const [variant,ruleId] of [['cards-missing-alt','image-alt'],['cards-empty-link','link-name']]){
  test(`production scanner retains the individual ${ruleId} defect among otherwise similar cards`,async({page})=>{
    await open(page,variant);await scanner(page);const report=await scan(page);
    const failure=report.results.violations.find(rule=>rule.id===ruleId);expect(failure.nodes).toHaveLength(1);
    const id=await page.evaluate(target=>{let element=document;for(const part of target)element=element.querySelector(part);return element.id;},failure.nodes[0].target);
    expect(id).toBe('card-defect');expect(report.wcagCoverage.conformanceEstablished).toBe(false);
    expect(JSON.stringify(report)).not.toMatch(/news-card-v1|data-lab-card|Forest trail access|Synthetic mountain landscape/);
  });
}

test('repeated headline alternatives remain a content judgment rather than an inferred pass or failure',async({page})=>{
  await open(page,'cards-repeated-alt');
  const pairs=await page.locator('.news-card').evaluateAll(cards=>cards.map(card=>({alt:card.querySelector('img').alt,title:card.querySelector('h3').textContent})));
  expect(pairs.every(pair=>pair.alt===pair.title)).toBe(true);
  await scanner(page);const report=await scan(page);
  expect(report.results.violations.some(rule=>rule.id==='image-alt')).toBe(false);
  expect(report.wcagCoverage.criteria.find(c=>c.id==='1.1.1').status).not.toBe('pass');
});

test('a missing thumbnail alternative in card 137 is not hidden by a first-hundred sample',async({page})=>{
  await open(page,'cards-late-defect');await expect(page.locator('.news-card')).toHaveCount(150);await scanner(page);
  const report=await scan(page),failure=report.results.violations.find(rule=>rule.id==='image-alt');expect(failure.nodes).toHaveLength(1);
  const card=await page.evaluate(target=>{let element=document;for(const part of target)element=element.querySelector(part);return element.closest('.news-card').dataset.labCard;},failure.nodes[0].target);
  expect(Number(card)).toBe(137);
});

test('keyboard order traverses each card headline and metadata links without confusing their purposes',async({page})=>{
  await open(page,'cards-standard');const first=page.locator('.news-card').first();
  await first.locator('h3 a').focus();await page.keyboard.press('Tab');await expect(first.locator('.card-meta a').first()).toBeFocused();
  await page.keyboard.press('Tab');await expect(first.locator('.card-meta a').last()).toBeFocused();
  await expect(first.locator('.card-meta a').last()).toHaveAccessibleName(/comments on Forest trail access improvements announced/);
  await page.keyboard.press('Tab');await expect(page.locator('.news-card').nth(1).locator('h3 a')).toBeFocused();
});
