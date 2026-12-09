const fs=require('node:fs'),path=require('node:path');
const {rows,validate}=require('../laboratory/check-inventory');
class Reporter {
  constructor(){this.records=new Map();this.tests=[];this.reflowInterruptions=[];}
  onTestEnd(test,result){
    this.tests.push({title:test.title,status:result.status});
    for(const item of result.attachments.filter(a=>a.name==='reflow-interruption-evidence'&&a.body))this.reflowInterruptions.push(JSON.parse(item.body.toString()));
    for(const item of result.attachments.filter(a=>a.name==='check-lab-result'&&a.body)){
      const record=JSON.parse(item.body.toString());
      if(this.records.get(record.key)?.execution==='real-extension'&&record.execution!=='real-extension')continue;
      this.records.set(record.key,{...record,testStatus:result.status});
    }
  }
  onEnd(result){
    const inventory=validate(),finishedAt=this.finishedAt||new Date().toISOString();
    const crypto=require('node:crypto');
    const sourceHashes=Object.fromEntries([...new Set([...require('./extension-files').filter(file=>/\.(js|json)$/.test(file)),'laboratory/check-cases.js','laboratory/check-inventory.js','tests/check-laboratory.spec.js','tests/check-laboratory-native.spec.js',...rows.flatMap(row=>['laboratory/'+row.good.fixture,'laboratory/'+row.bad.fixture])])].map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(path.resolve(__dirname,'..',file))).digest('hex')]));
    const records=rows.map(row=>({...row,...(this.records.get(row.key)||{status:'could-not-run',gap:'No completed run record.'})}));
    for(const record of records)if(record.id==='state-contrast'&&record.status==='unexpected-failure')record.gap='Expected solid-color hover/focus pass/fail measurements were not produced. All text phases were unresolved despite completed-for-scope / states-measured. Reproduced in isolation; normal engine oracle checks distinguish both fixtures. Requires manual review; no scanner fix applied.';
    const totals={};for(const record of records)totals[record.status]=(totals[record.status]||0)+1;
    const supportingPath=path.resolve(__dirname,'../laboratory/check-lab-supporting-run.json');
    const supporting=fs.existsSync(supportingPath)?JSON.parse(fs.readFileSync(supportingPath,'utf8')):null;
    const report={schemaVersion:'1.0',reportType:'check-laboratory-run',finishedAt,scannerVersion:require('../package.json').version,axeVersion:require('axe-core').version,environment:{platform:process.platform,osRelease:require('node:os').release(),playwrightVersion:require('@playwright/test/package.json').version,headless:true},inventory,totals,suiteStatus:result.status,records,tests:this.tests,reflowInterruptions:this.reflowInterruptions,sourceHashes,supporting};
    const destination=path.resolve(__dirname,'../laboratory/check-lab-results.json');
    fs.writeFileSync(destination,JSON.stringify(report,null,2)+'\n');
    const escape=text=>String(text??'—').replaceAll('|','\\|').replaceAll('\n',' ');
    const link=item=>item?`[${item.fixture.replace('fixtures/','')}](${item.fixture})`:'Missing';
    const actual=record=>['good','bad'].map(side=>{
      const value=record.actual?.[side];if(!value)return `${side}: could not run`;
      const checks=value.checks||[],observations=checks.flatMap(check=>check.observations||[]);
      let summary=value.summary;
      if(record.id==='state-contrast')summary=checks.flatMap(check=>(check.stateMeasurements||[]).map(item=>item.measurements.phase+': '+item.measurements.textStatus)).join(', ');
      if(record.id==='browser-zoom')summary=checks.map(check=>`${check.zoomFactor.toFixed(2)}×; restored ${check.zoomRestored}`).join(', ');
      if(record.id==='pointer-cancellation')summary+='; press changed '+observations.find(item=>item.measurements.phase==='press')?.measurements.stateChanged;
      if(record.id==='form-feedback')summary+='; description resolves '+observations.find(item=>item.measurements.phase==='invalid-field')?.measurements.descriptionReferenceResolved;
      if(record.id==='bypass-behavior')summary+='; destination present '+observations.find(item=>item.measurements.phase==='activation')?.measurements.fragmentTargetPresent;
      if(record.id==='page-set-comparison')summary+='; navigation differences '+observations[0]?.measurements.navigationDifferences;
      if(record.id==='dialog-behavior')summary+='; '+checks.reduce((count,check)=>count+(check.dialogMeasurements?.length||0),0)+' sequence observations';
      return `${side}: ${summary||'could not run'}`;
    }).join('; ');
    const evidenceExpectations={
      reflow:'320 CSS px; wrapping: 0 candidates; fixed-width and clipped required control: intended candidates; restore viewport',
      'browser-zoom':'Actual factors 2 and 4 (numeric tolerance); both restored; reviewer inspects loss',
      'listener-interaction':'Native control and listener-only action are both discoverable; keyboard operability remains review',
      'state-contrast':'Hover/focus text pass on good target and fail on low-contrast target; unsupported outlines remain unresolved',
      'link-cues':'Good link has underline cue; bad prose link lacks that cue in measured states',
      'tooltip-interaction':'Seven native interaction observations on each pair; dismissal/hover/persistence reviewed',
      'pointer-cancellation':'Good: no change on press; bad: change before release; outside-release evidence retained',
      'form-feedback':'Error description resolves on good field and is broken on bad field',
      'dialog-behavior':'Good: 18 native observations; bad: outside-entry candidate and interrupted sequence retained',
      'bypass-behavior':'Good fragment destination exists; broken destination absent after real Enter and Tab',
      'reading-order':'Both CSS-order specimens produce candidates; relative meaning requires review',
      'table-relationships':'Both tables are candidates; mere header/reference presence cannot decide correctness',
      'horizontal-overflow':'At 320 CSS px: no good-target candidate; bad paragraph outside viewport',
      'text-clipping':'No good-target candidate; bad clipping ancestor produces candidate',
      'video-captions':'Good has captions track; bad target produces missing-track indicator',
      'media-alternatives':'Both media are candidates; captions-track flag true/false as authored',
      'visual-content':'Both images are candidates; alternative attribute present/absent as authored'
    };
    const expected=record=>record.kind==='axe'?`good: ${record.good.bucket}, nonempty intended target; bad: ${record.bad.bucket}, ${record.bad.count} intended target(s)`:record.kind==='manual'?'Record supplied good/pass and bad/fail decisions; leave unreviewed cases unresolved':record.kind==='applicability'?'good: observed-state absence recorded; bad: media/input presence blocks absence':record.kind==='keyboard'?'Good: no named indicator; bad: named indicator in native keyboard evidence':evidenceExpectations[record.id]||'Collect scoped evidence on both specimens; retain reviewer decision authority';
    const lines=[
      '# Access Lens check-level regression report','',
      `Run: ${finishedAt}. Access Lens ${report.scannerVersion}; axe ${report.axeVersion}. Suite: **${result.status}**.`,
      '',`Inventory: **${rows.length} checks**. ${Object.entries(inventory.kinds).map(([k,n])=>`${n} ${k}`).join('; ')}. Every enabled axe rule, passive/alert ID, active evidence output, keyboard classification, helper and reviewer checklist ID has its own row.`,
      '',`Results: ${Object.entries(totals).map(([k,n])=>`**${n} ${k}**`).join('; ')}. Denominator is the entire inventory, including unavailable tools.`,
      '',supporting?`Supporting original lab run: **${supporting.passed} passed**, ${supporting.failed} failed; ${supporting.recordedScenarios} original manifest scenarios recorded. [Run metadata](check-lab-supporting-run.json).`:'Supporting original suite was not recorded.',
      '',supporting?.workflowRegressionRun?`Additional workflow regressions: **${supporting.workflowRegressionRun.passed} passed**, ${supporting.workflowRegressionRun.failed} failed. Commands and scope are in the same metadata file.`:'',
      '', 'The contrast integration mismatch is preserved as a failure, including an [isolated reproduction](check-lab-state-contrast-isolated.json) and [independent normal-engine oracle](check-lab-state-oracle.json). See [gaps and reproduction notes](CHECK-LAB-GAPS.md).',
      '', '## What this run establishes','',
      'A verified automatic engine pair requires a nonempty pass on the intended good target and the explicitly expected finding on the bad target, through `runAxe → secondPass → accessLensExport → normalizeEvidence → workflow.coverage`. Inapplicable rules, missing drivers, skipped rules and empty findings never count as a good pass. Reviewer-routing tests are reported separately and can retain incomplete results on both specimens. A scoped rule pass does not approve its WCAG criterion.',
      '', 'Reviewer tests submit synthetic decisions through the actual inspector select and verify the normalized saved record and final coverage status. This verifies decision persistence, not the correctness of a human judgment. Engine failure and scope gates can legitimately override a recorded pass. Assisted checks collect evidence; zero candidates are not a conformance pass. Native tests load the real unpacked extension into Chrome, use actual debugger/zoom APIs, and read its normalized saved reports from an isolated browser-managed directory. Unavailable tools remain disclosed.',
      '', 'Expected fixture markup and rule buckets are authored in `check-cases.js` and existing `manifest.json`, independently of scanner output. The run never rewrites oracles. Failures remain visible and scanner code is unchanged. Legacy blink/marquee specimens exercise engine heuristics, not actual flash behavior; the flash-analysis bad specimen is inert and leaves actual flash assessment unverified. Browser audio is muted by the harness; audible playback needs a separate actual-environment review.',
      '', '## Reflow first: WCAG 1.4.10','',
      'The active Reflow tool remains assisted (`reviewRequired: true`). The harness measures `innerWidth` and `documentElement.clientWidth` while the normal automatic-check stage has resized the page to 320 CSS pixels, records the document scroll width and required-control clipping, verifies restoration, and submits both reviewer outcomes through the inspector. Overflow and clipping candidates do not themselves establish a criterion failure.',
      '',...this.tests.filter(t=>t.title.startsWith('Reflow')).map(t=>`- ${t.title}: **${t.status}**`),
      '', 'See the `assisted:reflow` row and JSON `reflowStates` for measured evidence, including failed resize and cancellation.',
      '', '| Reflow state | Measured CSS width | CSS client width | Document scroll width | Recorded candidates |',
      '|---|---:|---:|---:|---:|',
      ...(records.find(record=>record.key==='assisted:reflow')?.reflowStates||[]).map(state=>`| ${state.name} | ${state.measured.innerWidth} | ${state.measured.clientWidth} | ${state.measured.scrollWidth} | ${state.check.observations.length} |`),
      '', '## Per-check results','',
      '| Check ID | WCAG | Decision / implementation | Good fixture | Bad fixture | Expected | Actual | Result / gap or defect |',
      '|---|---|---|---|---|---|---|---|',
      ...records.sort((a,b)=>(a.id==='reflow'?-1:b.id==='reflow'?1:a.key.localeCompare(b.key))).map(row=>`| ${escape(row.key)} | ${escape(row.criteria.join(', ')||'Scope / best practice')} | ${escape(row.decision)} · ${escape(row.implementation)} | ${link(row.good)} | ${link(row.bad)} | ${escape(expected(row))} | ${escape(actual(row))} | **${row.status}** ${escape([row.gap,row.note].filter(Boolean).join(' '))} |`),
      '', '## Reproduce','',
      '```powershell','node.exe scripts/build-check-fixtures.js','npm.cmd run test:lab:checks','npm.cmd run test:lab','```',
      '', 'The check-level command writes this Markdown and `check-lab-results.json`, including target counts, evaluated buckets, normalized records, measurements and failures. It returns a failed test for an unexpected engine result. `could-not-run` rows remain explicit report gaps. Existing NVDA runs are separate and have not been launched by this command. No reviewer worksheet is changed.',
      '', 'The [initial engine audit](check-lab-initial-engine.json) preserves the first mismatches. Fixture corrections were based on engine selectors/evaluator contracts: native buttons were excluded from the generic tab rule; ARIA role-description supports a bounded role set; object fallback text is not the object-name check; scroll regions require meaningful offscreen descendants; frame/header findings target their enclosing element. `reviewOnFail` rules and transcript-only audio are now explicitly reviewer-routed. Scanner implementations were not edited.',
      '', 'Sources: [inventory](check-inventory.js), [authored engine cases](check-cases.js), [original scenario manifest](manifest.json), [machine-readable results](check-lab-results.json), [runner](../tests/check-laboratory.spec.js).',''
    ];
    fs.writeFileSync(path.resolve(__dirname,'../laboratory/CHECK-REGRESSION-REPORT.md'),lines.join('\n'));
  }
}
module.exports=Reporter;
// Re-render preserved run data after editorial/metadata corrections without
// inventing observations or repeating native browser actions.
if(require.main===module){
  const input=JSON.parse(fs.readFileSync(path.resolve(process.argv[2]||'laboratory/check-lab-results.json'),'utf8'));
  if(input.reportType!=='check-laboratory-run'||input.scannerVersion!==require('../package.json').version||input.axeVersion!==require('axe-core').version)throw new Error('Run version mismatch; rerun the checks.');
  for(const [file,hash]of Object.entries(input.sourceHashes||{}).filter(([file])=>!file.startsWith('laboratory/')&&!file.startsWith('tests/'))){
    if(require('node:crypto').createHash('sha256').update(fs.readFileSync(path.resolve(file))).digest('hex')!==hash)throw new Error('Scanner source changed; rerun the checks.');
  }
  const reporter=new Reporter();reporter.finishedAt=input.finishedAt;reporter.tests=input.tests;reporter.reflowInterruptions=input.reflowInterruptions||[];
  for(const recorded of input.records){
    const row=rows.find(row=>row.key===recorded.key);if(!row)throw new Error('Inventory changed; rerun the checks.');
    for(const side of ['good','bad'])if(JSON.stringify([row[side].fixture,row[side].target,row[side].bucket,row[side].count])!==JSON.stringify([recorded[side].fixture,recorded[side].target,recorded[side].bucket,recorded[side].count]))throw new Error('Fixture oracle changed; rerun the checks.');
    const preserved=Object.fromEntries(['key','actual','status','gap','execution','environment','reflowStates','testStatus'].filter(key=>recorded[key]!==undefined).map(key=>[key,recorded[key]]));
    if(row.kind==='applicability'&&['good','bad'].every(side=>preserved.actual?.[side]?.correct)){
      preserved.status='verified-applicability';preserved.gap='Observed-state absence/presence only; unvisited and later states are outside this automatic result.';
    }
    reporter.records.set(row.key,preserved);
  }
  reporter.onEnd({status:input.suiteStatus});
}
