const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const manifest = require('./manifest.json');
const authored = require('./check-cases');
const context = { axe: require('axe-core') }; vm.createContext(context);
for (const file of ['workflow.js', 'features.js']) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
const workflow = context.accessLensWorkflow;
const engineRules = context.accessLensFeatures.scanOptions().runOnly.values;
const criteriaFor = rule => workflow.criteria.filter(c => rule.tags.includes('wcag' + c.id.replaceAll('.', ''))).map(c => c.id);
const fixture = item => item && ({ fixture: item.fixture, target: item.expected.target, steps: item.steps, viewport: item.viewport,
  evaluatedFixture: item.evaluatedFixture, bucket: item.expected.bucket, count: item.expected.count, condition: item.knownCondition, caseId: item.id });
function pairFor(criteria) {
  const relevant = manifest.cases.filter(item => item.criterionIds.some(id => criteria.includes(id)));
  return { good: fixture(relevant.find(item => item.knownCondition === 'pass-example')), bad: fixture(relevant.find(item => item.knownCondition === 'fail')) };
}
const rows = engineRules.map(id => {
  const rule = context.axe.getRules().find(rule => rule.ruleId === id);
  const existing = manifest.cases.filter(item => item.expected.method === 'axe' && item.expected.ruleId === id);
  const good = existing.find(item => item.expected.bucket === 'passes' && item.expected.count > 0);
  const bad = existing.find(item => ['violations','incomplete'].includes(item.expected.bucket) && item.expected.count > 0 && item.knownCondition === 'fail');
  const spec = authored[id];
  if ((!good || !bad) && !spec) throw new Error('Missing authored engine oracle: ' + id);
  const side = (name, old) => old ? fixture(old) : ({ fixture: `fixtures/checks/${id}-${name}.html`, target: spec.target,
    bucket: spec[name + 'Bucket'], count: 1, condition: name === 'good' ? 'pass-example' : 'fail', steps: [] });
  return { key: 'axe:' + id, id, criteria: criteriaFor(rule), kind: 'axe', decision: spec?.decision || (bad?.expected.bucket === 'incomplete' ? 'reviewer' : 'code (scoped rule)'), implementation: 'features.js:runAxe → secondPass; vendor/axe.min.js (' + id + '); export.js',
    good: side('good', good), bad: side('bad', bad), note: spec?.note || '', executor: 'axe' };
});
const passiveSource = fs.readFileSync(path.join(root, 'checks.js'), 'utf8').split('const definitions = [')[1].split('];')[0];
for (const match of passiveSource.matchAll(/\['([^']+)','([^']+)',(\[[^\]]*\])\]/g)) {
  const criteria = JSON.parse(match[3].replaceAll("'", '"'));
  rows.push({ key: 'passive:' + match[1], id: match[1], criteria, kind: 'passive', executor: 'passive', decision: 'reviewer', implementation: 'checks.js:snapshot → accessLensExport → workflow.coverage', ...pairFor(criteria) });
}
for (const id of ['alt-empty','alt-suspicious','alt-redundant']) rows.push({ key: 'inventory:' + id, id, criteria: ['1.1.1'], kind: 'inventory', executor: 'inventory', decision: 'reviewer', implementation: 'inspection.js:accessLensInventory → export.js',
  good: {fixture:`fixtures/checks/${id}-good.html`,target:'#case-target',steps:[]},bad:{fixture:`fixtures/checks/${id}-bad.html`,target:'#case-target',steps:[]} });
const definitions = [
  ['orientation-rules',['1.3.4'],'automation.js:orientationRules','extended'],
  ['scope-evidence',[],'automation.js:snapshot','extended'],
  ['alternative-patterns',['1.1.1'],'automation.js:snapshot','extended'],
  ['media-readiness',['1.2.1','1.2.2','1.2.3','1.2.4','1.2.5','1.4.2'],'automation.js:snapshot','extended'],
  ['timing-motion',['2.2.1','2.2.2','2.3.1'],'automation.js:snapshot','extended'],
  ['reflow',['1.4.10'],'checks.js:reflow; reflow-background.js; features.js:runAutomaticChecks','layout'],
  ['orientation-portrait',['1.3.4'],'checks.js:reflow(profile=portrait); reflow-background.js','layout'],
  ['orientation-landscape',['1.3.4'],'checks.js:reflow(profile=landscape); reflow-background.js','layout'],
  ['text-resize',['1.4.4'],'checks.js:textSpacing(resizeText=true); features.js:runAutomaticChecks','layout'],
  ['text-spacing',['1.4.12'],'checks.js:textSpacing; features.js:runAutomaticChecks','layout'],
  ['browser-zoom',['1.4.4','1.4.10'],'zoom-background.js; content.js:automaticDrivers.zoom (2× and 4×)','native'],
  ['listener-interaction',['2.1.1','2.1.2','2.4.3','2.4.7','2.4.11','2.5.1','2.5.2','2.5.7'],'control-discovery-background.js; features.js:runAutomaticChecks','native'],
  ['state-contrast',['1.4.3','1.4.11','2.4.7'],'state-contrast-background.js; state-contrast.js; content.js','native'],
  ['link-cues',['1.4.1'],'automation.js:linkCue; automation-background.js; content.js','native'],
  ['tooltip-interaction',['1.4.13'],'tooltip-background.js; export.js:accessLensTooltipInteraction','native'],
  ['bypass-behavior',['2.4.1','2.4.3'],'checks.js:watchBypass; automation-background.js','native'],
  ['pointer-cancellation',['2.5.2'],'checks.js:watchPointerCancellation; content.js','guided'],
  ['form-feedback',['3.3.1','3.3.2','3.3.3','4.1.3'],'checks.js:watchFeedback; content.js','guided'],
  ['dialog-behavior',['2.1.1','2.1.2','2.4.3'],'dialog-background.js; dialog.js; export.js','native'],
  ['layout-components',[],'checks.js:repeatedComponents; content.js sampling and approval','components'],
  ['keyboard-changes',['3.2.1','4.1.3'],'automation.js:keyboardObserver; content.js:automaticDrivers.keyboard','native'],
  ['page-set-comparison',['2.4.2','2.4.5','3.2.3','3.2.4','3.2.6'],'automation.js:pagePattern; automation-background.js:comparePages','native'],
  ['process-journey',[],'automation-background.js:journey; content.js:processJourney','native']
];
for (const [id, criteria, implementation, executor] of definitions) rows.push({ key: 'assisted:' + id, id, criteria, kind: 'assisted', executor, decision: 'reviewer', implementation, ...pairFor(criteria) });
for (const [id, criteria] of [['covered',['2.4.11']],['partial',['2.4.11']],['outside',['2.4.7','2.4.11']],['hidden',['2.4.7']],['indicator',['2.4.7']],['repeat',['2.1.2','2.4.3']],['uncertain',['2.4.11']]]) {
  rows.push({ key: 'keyboard:keyboard-' + id, id: 'keyboard-' + id, criteria, kind: 'keyboard', executor: 'native', decision: 'reviewer', implementation: 'keyboard.js; keyboard-background.js → features.js:keyboardReview', ...pairFor(criteria) });
}
const legacyCriteria = {keyboard:['2.1.1','2.1.2'],focus:['2.4.7','2.4.11'],dialogs:['2.1.2','2.4.3','4.1.2'],zoom:['1.4.4','1.4.10'],reader:['1.3.2','4.1.2','4.1.3'],content:['1.1.1','2.4.4','2.4.6'],
  'scope-pages':['1.4.10'],'scope-processes':['3.3.7'],'scope-support':['4.1.3'],'scope-interference':['2.1.2'],'scope-set':['3.2.3']};
for (const [id, title] of workflow.checklist) {
  const criteria = legacyCriteria[id] || [id];
  rows.push({key:'manual:'+id,id,criteria,title,kind:'manual',executor:'manual',decision:'reviewer',implementation:'workflow.js:checklist → content.js:recordCheck → save-settings.js:normalizeEvidence → workflow.coverage',...pairFor(criteria)});
}
for (const id of Object.keys(workflow.reviewGuides)) {
  const criteria = legacyCriteria[id] || [id];
  rows.push({ key:'helper:review-helper-'+id,id:'review-helper-'+id,reviewId:id,criteria,kind:'helper',executor:'helper',decision:'reviewer',implementation:'workflow.js:reviewGuides → checks.js:reviewAssistant → content.js',...pairFor(criteria) });
}
for (const [id, criteria] of [['no-media-in-scanned-dom',['1.2.1','1.2.2','1.2.3','1.2.4','1.2.5','1.4.2']],['no-input-fields-in-scanned-dom',['1.3.5']]]) {
  rows.push({key:'applicability:'+id,id,criteria,kind:'applicability',executor:'applicability',decision:'code (observed-state applicability only)',implementation:'checks.js:snapshot → export.js:accessLensAutomaticApplicability → workflow.coverage',
    good:{fixture:'fixtures/checks/applicability-empty.html',steps:[],target:'main'},bad:{fixture:`fixtures/checks/applicability-${id.startsWith('no-media')?'media':'input'}.html`,steps:[],target:'#case-target'}});
}
const overrides = {
  'horizontal-overflow':['responsive/reflow-pass.html','responsive/reflow-fail.html'],
  'text-clipping':['responsive/reflow-pass.html','checks/reflow-clipped-control.html'],
  'positive-tabindex':['checks/tabindex-good.html','checks/tabindex-bad.html'],
  'reading-order':['sequence/source-order.html','sequence/visual-only.html'],
  'video-captions':['media/captions.html','media/missing.html'],
  'autoplay-media':['checks/autoplay-good.html','checks/autoplay-bad.html'],
  'input-purpose':['purpose/declared.html','purpose/missing.html'],
  'long-animation':['checks/animation-good.html','checks/animation-bad.html'],
  'keyboard-interaction':['keyboard/pass.html','keyboard/fail.html'],
  'media-alternatives':['media/captions.html','media/missing.html'],
  'visual-content':['images/pass.html','images/fail.html'],
  'form-review':['forms/errors-pass.html','forms/errors-fail.html'],
  'table-relationships':['tables/pass.html','tables/fail.html'],
  'fragment-navigation':['bypass/working.html','bypass/broken.html'],
  'tooltip-content':['hover/complete.html','hover/non-dismissible.html'],
  'tooltip-interaction':['hover/complete.html','hover/non-dismissible.html'],
  'listener-interaction':['keyboard/pass.html','keyboard/fail.html'],
  'state-contrast':['checks/state-control-good.html','checks/state-control-bad.html'],
  'link-cues':['checks/link-in-text-block-good.html','checks/link-in-text-block-bad.html'],
  'bypass-behavior':['bypass/working.html','bypass/broken.html'],
  'pointer-cancellation':['cancellation/release.html','cancellation/down.html'],
  'form-feedback':['forms/errors-pass.html','forms/errors-fail.html'],
  'dialog-behavior':['checks/dialog-managed-good.html','modals/fail.html'],
  'page-set-comparison':['extended/sets-navigation-pass.html','extended/sets-navigation-fail.html'],
  'reflow':['responsive/reflow-pass.html','responsive/reflow-fail.html'],
  'orientation-rules':['orientation/both-orientations.html','orientation/landscape-only.html'],
  'orientation-landscape':['orientation/both-orientations.html','checks/orientation-landscape-bad.html'],
  'alternative-patterns':['checks/alt-redundant-good.html','checks/alt-redundant-bad.html'],
  'timing-motion':['checks/animation-good.html','checks/animation-bad.html'],
  'layout-components':['sampling/standard.html','sampling/late-defect.html'],
  'scope-evidence':['sampling/process-start.html','sampling/process-review.html'],
  'process-journey':['process/start-pass.html','process/start-fail.html']
};
// Resolve fixture aliases by actual manifest filenames; never replace an expected
// result with scanner output. Missing aliases are surfaced by validate().
for (const row of rows) if (overrides[row.id] && row.kind !== 'axe') {
  for (const [index, side] of ['good','bad'].entries()) {
    const name = overrides[row.id][index];
    row[side] = {fixture:'fixtures/'+name,target:'#case-target',steps:[]};
  }
}
for(const row of rows.filter(row=>row.kind==='keyboard'))for(const side of ['good','bad'])row[side]={fixture:`fixtures/checks/${row.id}-${side}.html`,target:'#case-target',steps:[]};
for (const row of rows.filter(row => row.kind !== 'axe')) {
  if(row.id==='dialog-behavior')row.note='Additional native-only good fixture allowed Tab to browser chrome and remained interrupted, not a pass. See check-lab-native-dialog-boundary.json. The focused good specimen explicitly loops focus and allows Escape. Emitted evidence maps 2.1.1/2.1.2/2.4.3; the UI tool also links 4.1.2, whose names are checked separately.';
  if(row.kind==='passive'&&['horizontal-overflow','text-clipping'].includes(row.id))for(const side of ['good','bad'])row[side].viewport={width:320,height:800};
  if(row.kind==='passive'&&row.id==='horizontal-overflow')for(const side of ['good','bad'])row[side].target='#case-target > p';
  if(row.kind==='passive'&&row.id==='text-clipping')row.bad.target='#clip-region';
  if(row.kind==='passive'&&['reading-order','fragment-navigation','tooltip-content'].includes(row.id))for(const side of ['good','bad'])row[side].target=({'reading-order':'#step-open','fragment-navigation':'#skip','tooltip-content':'#trigger'})[row.id];
  if(row.kind==='manual'&&row.id.startsWith('scope-'))row.criteria=[];
  if(row.kind==='helper'&&row.reviewId.startsWith('scope-'))row.criteria=[];
  // These are explicit standalone specimens for the three previously unpaired
  // review criteria; the flash bad case is inert analysis data, not a strobe.
  if (row.id === '1.2.4') { row.good={fixture:'fixtures/extended/live-captions-provided.html',target:'#case-target',steps:[]};row.bad={fixture:'fixtures/extended/live-captions-missing.html',target:'#case-target',steps:[]}; }
  if (row.id === '1.4.2') { row.good={fixture:'fixtures/checks/autoplay-good.html',target:'#case-target',steps:[]};row.bad={fixture:'fixtures/checks/autoplay-bad.html',target:'#case-target',steps:[]}; }
  if (row.id === '2.3.1') { row.good={fixture:'fixtures/extended/flash-analysis-static.html',target:'#case-target',steps:[]};row.bad={fixture:'fixtures/checks/flash-analysis-bad.html',target:'#case-target',steps:[]};row.note='Bad fixture is inert threshold-analysis data; no actual flashing-content verdict is verified.'; }
}
function validate() {
  if (new Set(rows.map(row=>row.key)).size !== rows.length) throw new Error('Duplicate check inventory ID');
  const missing=[];
  for(const row of rows)for(const side of ['good','bad'])if(!row[side]||!fs.existsSync(path.join(__dirname,row[side].fixture)))missing.push({key:row.key,side,fixture:row[side]?.fixture});
  return {checks:rows.length,kinds:Object.fromEntries([...new Set(rows.map(row=>row.kind))].map(kind=>[kind,rows.filter(row=>row.kind===kind).length])),missing};
}
module.exports={rows,validate,root,engineRules};
if(require.main===module)console.log(JSON.stringify({validation:validate(),rows},null,2));
