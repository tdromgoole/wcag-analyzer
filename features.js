globalThis.accessLensFeatures = {
  reviewRecovery(test) {
    if (!test || test.status === 'completed' || test.status === 'limited' && !/unverified|unavailable|limit|interrupt|restor|driver|requires|focus|module|timeout/.test(test.reason || '')) return null;
    const reason=({'style-overrides-unverified':'The requested text settings could not be verified','driver-unavailable':'The browser measurement driver was unavailable','requires-focused-scan':'This check needs a full scan with the page focused','measurement-unavailable':'The measurement was unavailable','stopped-by-user':'The measurement was stopped'})[test.reason]||(test.reason || 'measurement-unavailable').replaceAll('-', ' ');
    return {id:test.id,status:test.status,reason,
      instruction:/style.*unverified/.test(test.reason || '')?'Open the text preview, verify that the requested settings take effect, and inspect clipping and usable controls. Retry after removing conflicting page changes.':
        /limit/.test(test.reason || '')?'Review the measured sample and its limits. Increase the related test limit or use an explicitly approved representative sample before retrying.':
        'Keep the page focused and restore any active preview. Retry this measurement; if it remains unavailable, use the related test tool and record what you could verify manually.'};
  },
  effectivePageMutations(records, isInspectorNode) {
    // Compare the first old value in this delivery with the final value. Setting
    // an unchanged value or restoring it in the same batch is not a new state.
    const seen=new WeakMap();
    return records.filter(record=>{
      if(isInspectorNode(record.target))return false;
      if(record.type==='childList'){
        const added=[...record.addedNodes],removed=[...record.removedNodes];
        if(added.length===1&&removed.length===1&&added[0].nodeType===3&&removed[0].nodeType===3&&added[0].data===removed[0].data)return false;
        return ![...added,...removed].every(isInspectorNode);
      }
      if(!['attributes','characterData'].includes(record.type))return true;
      const key=record.type+':'+(record.attributeName||''),keys=seen.get(record.target)||new Set();
      if(keys.has(key))return false;keys.add(key);seen.set(record.target,keys);
      return record.oldValue !== (record.type==='attributes'?record.attributeNamespace?record.target.getAttributeNS(record.attributeNamespace,record.attributeName):record.target.getAttribute(record.attributeName):record.target.data);
    });
  },
  reviewGroups(nodes, targetFor=node=>node.target) {
    const groups=new Map();
    nodes.forEach((node,index)=>{
      const pattern=JSON.stringify((targetFor(node)||[]).map(part=>String(part).replace(/:nth-child\(\d+\)/g,':nth-child(*)')));
      const key=JSON.stringify([pattern,node.measurements||null]);
      if(!groups.has(key))groups.set(key,{key,indices:[]});groups.get(key).indices.push(index);
    });
    return [...groups.values()];
  },
  async sendRuntime(message) {
    // An async boundary also catches synchronous "Extension context invalidated" throws.
    return await chrome.runtime.sendMessage(message);
  },
  contextInvalid(error) { return /Extension context invalidated|EXTENSION_CONTEXT_UNAVAILABLE/i.test(error?.message || ''); },
  keyboardReview(report) {
    const run=report?.keyboardTest;
    if(!run || !['completed','interrupted'].includes(run.status) || run.scannedAt!==report.scannedAt ||
      !report.pageState?.key || run.pageStateKey!==report.pageState.key || !Number.isFinite(Date.parse(run.finishedAt)) || !Array.isArray(run.entries))return {groups:[],checks:[],current:false};
    const definitions=[
      ['covered','Focused controls covered in the visibility sample',['2.4.11'],'Every sampled point was covered by opaque content. Review the control in context; hit testing is bounded and does not establish a complete WCAG failure.'],
      ['partial','Partially covered focus targets',['2.4.11'],'Some sampled points were covered. Partial obstruction alone does not fail Focus Not Obscured (Minimum). Review the actual focused component.'],
      ['outside','Focus targets outside the viewport',['2.4.7','2.4.11'],'Focus was recorded outside the viewport. Review scrolling, author overlays, and whether the control and focus indication can be perceived.'],
      ['hidden','Focus targets not visibly rendered',['2.4.7'],'A focused target was recorded without visible rendering. Review the current page state and possible dynamic changes.'],
      ['indicator','Focus targets without an outline or shadow',['2.4.7'],'No outline or box shadow was observed. Background, border, text, pseudo-elements, and other valid indicators are not assessed by this observation.'],
      ['repeat','Consecutive repeated focus stops',['2.1.2','2.4.3'],'Consecutive Tab presses in the same direction stayed on the same target. Composite widgets, event handlers, and intentional behavior require review; this is not proof of a keyboard trap.'],
      ['uncertain','Focus visibility measurements needing review',['2.4.11'],'Some sampled points could not be classified. Inspect transparent overlays, stacking, and the visible focused component.']
    ];
    const groups=new Map(definitions.map(([code,help,criteria,description])=>[code,{id:'keyboard-'+code,help,criteria,description,icon:'⌨',nodes:[]}]));
    const seen=new Set();let count=0,truncated=run.entries.length>201;
    const add=(code,entry)=>{
      const group=groups.get(code),key=code+JSON.stringify(entry.target);if(seen.has(key))return;seen.add(key);
      if(count>=100){truncated=true;return;}
      group.nodes.push({target:[...entry.target],step:entry.step,html:'',text:''});count++;
    };
    for(const [index,entry] of run.entries.slice(0,201).entries()){
      if(entry.boundary || entry.documentFocused!==true || !['forward','reverse'].includes(entry.direction) ||
        !Array.isArray(entry.target) || !entry.target.length || entry.target.some(part=>typeof part!=='string') || entry.flags?.includes('frame-requires-separate-review'))continue;
      const flags=entry.flags||[],v=entry.visibility;
      if(flags.includes('not-visibly-rendered'))add('hidden',entry);
      if(flags.includes('outside-viewport'))add('outside',entry);
      if(v?.sampledPoints>0 && v.coveredPoints===v.sampledPoints)add('covered',entry);
      else if(v?.coveredPoints>0)add('partial',entry);
      if(v?.unknownPoints>0)add('uncertain',entry);
      if(v?.visiblePoints>0 && entry.indicator && (entry.indicator.outlineStyle==='none'||entry.indicator.outlineWidth===0) && entry.indicator.boxShadowPresent===false)add('indicator',entry);
      const previous=run.entries[index-1];
      if(previous && previous.direction===entry.direction && previous.documentFocused===true && !previous.boundary && entry.key===previous.key &&
        ['Tab','Shift+Tab'].includes(entry.key) && JSON.stringify(previous.target)===JSON.stringify(entry.target))add('repeat',entry);
    }
    const found=[...groups.values()].filter(group=>group.nodes.length);
    return {current:true,groups:found,truncated,checks:[...groups.values()].map(group=>({id:group.id,name:group.help,criteria:group.criteria,recordedAt:run.startedAt,
      finishedAt:run.finishedAt,status:run.status==='interrupted'?'interrupted':truncated?'limited':'completed-for-scope',truncated,completeEnumeration:false,reviewRequired:true,
      observations:group.nodes.map(node=>({target:node.target,measurements:{phase:group.id,step:node.step}}))}))};
  },
  scanOptions() {
    // Select rules mapped to active WCAG 2.2 A/AA criteria. Some legacy
    // engine rules still carry the removed 4.1.1 tag; tags alone are insufficient.
    const levels = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa'];
    const criteria = new Set(accessLensWorkflow.criteria.map(criterion => 'wcag' + criterion.id.replaceAll('.', '')));
    const rules = axe.getRules(levels).filter(rule => rule.tags.some(tag => criteria.has(tag)));
    // Include the requested dialog-name best practice with its original engine tags.
    // It is not a WCAG criterion result and does not establish conformance.
    return { runOnly: { type: 'rule', values: [...rules.map(rule => rule.ruleId), 'aria-dialog-name'] }, iframes: false };
  },
  async runAxe(context, options = {}) {
    const { signal, allowScroll = true, background = false, ...engineOptions } = options;
    signal?.throwIfAborted();
    // Excluding our DOM from axe does not exclude it from browser hit testing.
    // Remove the fixed inspector and all shadow overlays from rendering while
    // axe measures the page, including when markers are enabled during a rescan.
    const inspector = document.getElementById('access-lens-extension');
    const wasMeasuring = globalThis.__accessLensMeasuring;
    globalThis.__accessLensMeasuring = true;
    const overlay = inspector?.shadowRoot?.querySelector('#overlay');
    const annotations = document.createDocumentFragment();
    if (overlay) while (overlay.firstChild) annotations.append(overlay.firstChild);
    const display = inspector?.style.getPropertyValue('display');
    const priority = inspector?.style.getPropertyPriority('display');
    inspector?.style.setProperty('display', 'none', 'important');
    const original = console.warn;
    const diagnostics = { assetPreloadFailed: false, mediaMetadataUnavailable: false };
    let active = true;
    // Axe logs nonfatal preload failures instead of returning them. Preserve them as
    // explicit scan diagnostics, without copying native events or asset URLs.
    const capture = function (...args) {
      if (active && typeof args[0] === 'string') {
        if (args[0].startsWith("Couldn't load preload assets:")) { diagnostics.assetPreloadFailed = true; return; }
        if (args[0] === 'axe.utils.preloadMedia did not load metadata') { diagnostics.mediaMetadataUnavailable = true; return; }
      }
      return Reflect.apply(original, console, args);
    };
    console.warn = capture;
    try {
      const results = await axe.run(context, { ...engineOptions, ...this.scanOptions() });
      signal?.throwIfAborted();
      if (!background) await this.secondPass(results, { signal, allowScroll });
      signal?.throwIfAborted();
      results.accessLensEngineDiagnostics = diagnostics;
      return results;
    } finally {
      if (inspector?.style.getPropertyValue('display') === 'none' && inspector.style.getPropertyPriority('display') === 'important') {
        if (display) inspector.style.setProperty('display', display, priority);
        else inspector.style.removeProperty('display');
      }
      if (overlay) overlay.append(annotations);
      if (wasMeasuring === undefined) delete globalThis.__accessLensMeasuring; else globalThis.__accessLensMeasuring = wasMeasuring;
      active = false;
      if (console.warn === capture) console.warn = original;
    }
  },
  async runAutomaticChecks(report, { signal, limits = {}, drivers = {}, onProgress = () => {}, background = false, only = null } = {}) {
    const checks = globalThis.accessLensChecks;
    if (!checks) return;
    report.supplementalChecks ||= { checks: [] };
    const supportedStages=new Set('extended-inventory components orientation-portrait orientation-landscape reflow text-resize text-spacing browser-zoom-2 browser-zoom-4 listener-interaction state-contrast link-cues declared-tooltips bypass-behavior page-set-comparison keyboard'.split(' '));
    if(only&&(!Array.isArray(only)||!only.length||only.length>16||only.some(id=>!supportedStages.has(id))))throw new Error('Unsupported automatic check selection.');
    const previousRun = only ? structuredClone(report.supplementalChecks.automaticRun) : null;
    const selected = only ? new Set(only) : null;
    let activeStage; const replaced = new Set();
    const run = report.supplementalChecks.automaticRun = { startedAt: new Date().toISOString(), status: 'running', tests: [] };
    const address = location.href;
    const guard = () => { signal?.throwIfAborted(); if (location.href !== address) throw new Error('Page changed during automatic checks.'); };
    const keep = check => {
      if (selected && !replaced.has(activeStage)) {
        const outputs = {'extended-inventory':['orientation-rules','scope-evidence','alternative-patterns','media-readiness','timing-motion'],components:['layout-components'],'declared-tooltips':['tooltip-interaction']};
        const ids=outputs[activeStage] || [check.id];
        report.supplementalChecks.checks=report.supplementalChecks.checks.filter(item=>{
          if (!ids.includes(item.id)) return true;
          if (item.id==='browser-zoom') return item.zoomFactor!==check.zoomFactor;
          if (activeStage==='declared-tooltips') return item.selectionSource==='auditor-selected-pair';
          return false;
        });
        replaced.add(activeStage);
      }
      if (check.id === 'text-spacing') report.textSpacingTest = check;
      else {
        // Text resize shares the supplemental observation format used by the layout batch.
        if (check.id === 'text-resize') check = { id: check.id, name: check.name, criteria: check.criteria,
          recordedAt: check.startedAt, finishedAt: check.finishedAt, status: check.status, reason: check.reason,
          observations: [...check.observations, ...check.overrideProblems], truncated: check.truncated,
          observationLimit: check.observationLimit, elementLimit: check.elementLimit,
          inspectedElements: check.sampledElements, reviewRequired: true, completeEnumeration: false };
        report.supplementalChecks.checks.push(check);
      }
      return check;
    };
    const total = selected ? selected.size : globalThis.accessLensAutomation ? 16 : 11;
    const focusedChecks = new Set(['orientation-portrait','orientation-landscape','reflow','browser-zoom-2','browser-zoom-4','listener-interaction','state-contrast','link-cues','declared-tooltips','bypass-behavior','keyboard']);
    const task = async (id, action) => {
      if (selected && !selected.has(id)) return;
      activeStage=id;
      guard(); onProgress(id, {completed:run.tests.length,total,phase:'started'});
      const entry = { id, status: 'unavailable', reason: 'driver-unavailable' }; run.tests.push(entry);
      try {
        if (background && focusedChecks.has(id)) { entry.reason = 'requires-focused-scan'; return; }
        if (!action) return;
        const result = await action(); guard();
        entry.status = result?.status === 'interrupted' ? 'interrupted' : result?.status === 'limited' || result?.truncated ? 'limited' : 'completed';
        entry.reason = result?.reason || 'measurements-recorded';
        if (result?.reason === 'restoration-failed') throw Object.assign(new Error('Restore the test viewport before scanning again.'), { code: 'RESTORATION_FAILED' });
      } catch (error) {
        if (signal?.aborted || location.href !== address || error.code === 'RESTORATION_FAILED') { entry.status='interrupted';entry.reason=signal?.aborted?'stopped-by-user':'measurement-interrupted';throw error; }
        entry.status = 'unavailable'; entry.reason = 'measurement-unavailable';
      } finally {
        onProgress(id, {completed:run.tests.length,total,phase:'finished'});
      }
    };
    try {
      if (globalThis.accessLensAutomation) await task('extended-inventory', () => {
        const additions = accessLensAutomation.snapshot();
        for (const check of additions) keep(check);
        return { status: additions.some(check => check.status === 'limited') ? 'limited' : 'completed-for-scope', reason: 'orientation-alternatives-media-and-timing-recorded' };
      });
      await task('components', () => {
        const result = checks.repeatedComponents(checks.budget('components'));
        for (const group of result.groups) keep({ ...group, id: 'layout-components' });
        return result;
      });
      for (const profile of ['portrait', 'landscape', 'reflow']) {
        const id = profile === 'reflow' ? profile : 'orientation-' + profile;
        await task(id, drivers.resize && (() => checks.reflow({ ...limits[id], signal, profile,
          resize: () => drivers.resize(profile), restore: drivers.restoreViewport }).then(keep)));
      }
      await task('text-resize', () => checks.textSpacing({ ...limits['text-resize'], signal, resizeText: true }).then(keep));
      await task('text-spacing', () => checks.textSpacing({ ...limits['text-spacing'], signal }).then(keep));
      for (const factor of [2, 4]) await task('browser-zoom-' + factor, drivers.zoom && (() => drivers.zoom(factor).then(keep)));
      await task('listener-interaction', drivers.discover && (async () => keep(accessLensListenerDiscovery(await drivers.discover()))));
      await task('state-contrast', drivers.stateContrast && (async () => {
        const sampled = checks.elements(checks.budget('passive').elementLimit);
        const candidates = sampled.elements.filter(el => el.matches('a[href],button,input,select,textarea,[tabindex],[role="button"],[role="link"]') && !el.disabled && el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
        let incomplete = false;
        for (const element of candidates.slice(0, 100)) { guard(); const check = accessLensStateContrastCheck(await drivers.stateContrast(checks.target(element))); keep(check); incomplete ||= !accessLensStateContrastMeasured(check); }
        return { status: incomplete || sampled.truncated || candidates.length > 100 ? 'limited' : 'completed-for-scope', reason: candidates.length > 100 ? 'control-limit' : incomplete ? 'state-measurements-unavailable' : candidates.length ? 'states-measured' : 'no-controls-observed' };
      }));
      if (globalThis.accessLensAutomation) {
        await task('link-cues', drivers.linkCues && (async () => {
          const sampled = accessLensAutomation.linkCandidates(), observations = [];
          let interrupted = false;
          for (const element of sampled.elements) { guard(); const result = await drivers.linkCues(accessLensChecks.target(element)); observations.push(...result.observations); interrupted ||= result.status === 'interrupted'; }
          const check = accessLensAutomation.check('link-cues', 'Link distinction in normal, hover and focus states', ['1.4.1'], observations,
            { truncated: sampled.truncated, status: interrupted ? 'limited' : sampled.truncated ? 'limited' : 'completed-for-scope', reason: 'visual-cues-and-context-need-review', inspectedElements: sampled.elements.length, observationLimit:300,elementLimit:100 });
          keep(check); return check;
        }));
        await task('declared-tooltips', drivers.tooltip && (async () => {
          const sampled = accessLensAutomation.tooltipCandidates(); let interrupted = false;
          for (const element of sampled.elements) { guard(); const check = accessLensTooltipInteraction(await drivers.tooltip(accessLensChecks.target(element))); keep(check); interrupted ||= check.status !== 'completed-for-scope'; }
          return { status: sampled.truncated || interrupted ? 'limited' : 'completed-for-scope', reason: sampled.truncated ? 'trigger-limit' : sampled.elements.length ? 'declared-associations-tested' : 'no-declared-tooltip-associations' };
        }));
        await task('bypass-behavior', drivers.bypass && (async () => {
          const sampled = accessLensAutomation.skipCandidates(); let limited = false;
          for (const element of sampled.elements) { guard(); const check = await drivers.bypass(accessLensChecks.target(element)); keep(check); limited ||= check.status !== 'completed-for-scope'; }
          return { status: sampled.truncated || limited ? 'limited' : 'completed-for-scope', reason: sampled.elements.length ? 'landmark-bypass-links-tested' : 'no-landmark-bypass-links-observed' };
        }));
        await task('page-set-comparison', drivers.comparePages && (async () => keep(await drivers.comparePages(accessLensAutomation.pagePattern()))));
      }
      // Traversal can reach browser chrome; run it after focus-dependent measurements.
      await task('keyboard', drivers.keyboard && (async () => {
        const run = await drivers.keyboard(); report.keyboardTest = run; return run;
      }));
      run.status = run.tests.some(test => test.status !== 'completed') ? 'limited' : 'completed';
    } finally {
      if (run.status === 'running') run.status = 'interrupted';
      run.finishedAt = new Date().toISOString();
      run.guidedChecks = ['pointer-cancellation', 'form-feedback', 'dialog-behavior', 'custom-tooltip-pairs', 'complete-process-scope', 'manual-review'];
      if (previousRun) {
        for(const id of selected)if(!run.tests.some(test=>test.id===id))run.tests.push({id,status:'unavailable',reason:'module-unavailable'});
        const attempts=new Map(run.tests.map(test=>[test.id,test]));
        run.tests=[...(previousRun.tests || []).map(test=>attempts.get(test.id)||test),...run.tests.filter(test=>!previousRun.tests?.some(prior=>prior.id===test.id))];
        if (run.status!=='interrupted') run.status=run.tests.some(test=>test.status!=='completed')?'limited':'completed';
      }
    }
  },
  async resolveLinks(results) {
    const rule = results.incomplete.find(rule => rule.id === 'link-in-text-block');
    if (!rule) return;
    const block = el => ['block','list-item','flex','grid','inline-block'].includes(getComputedStyle(el).display) || getComputedStyle(el).display.startsWith('table');
    for (const node of [...rule.nodes]) {
      const check = [...node.any,...node.all,...node.none].find(check => check.id === 'link-in-text-block');
      if (!check) continue;
      if (node.secondPass) Object.assign(node.secondPass,{attempted:true,reason:'link-context-unsupported'});
      try {
        let scope=document, link;
        for (const selector of node.target.flat(20)) { link=scope.querySelector(selector); scope=link?.shadowRoot || link; }
        if (!link || link.localName !== 'a' || !link.getClientRects().length || getComputedStyle(link).visibility !== 'visible') continue;
        let context=link.parentElement;
        while(context && !['li','p','nav','td','th','h1','h2','h3','h4','h5','h6'].includes(context.localName) && !block(context)) context=context.parentElement;
        if (!context) continue;
        const staticOwners=new Set(), walker=document.createTreeWalker(context,NodeFilter.SHOW_TEXT);
        let text, count=0, limited=false;
        while((text=walker.nextNode())) {
          if (++count>200) { limited=true; break; }
          const owner=text.parentElement;
          if (!text.textContent.trim() || owner.closest('a,script,style,noscript,template') || !owner.getClientRects().length || getComputedStyle(owner).visibility !== 'visible') continue;
          const range=document.createRange(); range.selectNodeContents(text);
          if ([...range.getClientRects()].some(rect=>rect.width && rect.height)) staticOwners.add(owner);
        }
        // Generated prose must not be mistaken for an isolated label.
        let generated=false;
        for(const element of [context,...context.querySelectorAll('*')].slice(0,201)) for(const pseudo of ['::before','::after']) {
          const content=getComputedStyle(element,pseudo).content;
          if(!['none','normal'].includes(content) && content.slice(1,-1).trim()) generated=true;
        }
        const style=getComputedStyle(link), parentStyle=getComputedStyle(context);
        let ancestorUnderlined=false;
        for(let ancestor=link.parentElement;ancestor;ancestor=ancestor.parentElement || ancestor.getRootNode().host) if(getComputedStyle(ancestor).textDecorationLine.includes('underline')) ancestorUnderlined=true;
        const readabilityPassed=results.passes.some(rule=>rule.id==='color-contrast'&&rule.nodes.some(item=>JSON.stringify(item.target)===JSON.stringify(node.target)));
        const underline=readabilityPassed && !link.matches(':hover,:focus,:focus-visible') && style.textDecorationLine.includes('underline') && !ancestorUnderlined && style.textDecorationStyle !== 'none' && style.textDecorationThickness !== '0px' && style.textDecorationColor === style.color && Number(style.opacity)===1;
        limited ||= context.querySelectorAll('*').length>200;
        const isolated=!limited && !generated && !staticOwners.size;
        const evidence={method:isolated?'isolated-link-context':underline?'persistent-underline':'unverified-link-cue',contextType:['li','p','nav','td','th','h1','h2','h3','h4','h5','h6'].includes(context.localName)?context.localName:'block',staticTextStyles:staticOwners.size,limited,hoverFocusVerified:false};
        if(globalThis.accessLensContrast) try {
          const foreground=accessLensContrast.foreground(link,{allowTextShadow:true}).fgColor;
          const ratios=[...staticOwners].map(owner=>accessLensContrast.ratio(foreground,accessLensContrast.foreground(owner,{allowTextShadow:true}).fgColor));
          if(ratios.length) { evidence.minimumLinkToTextRatio=Math.min(...ratios); evidence.requiredLinkToTextRatio=3; }
        } catch { /* The context/underline checks do not depend on a guessed color. */ }
        check.data={...check.data,linkDistinction:evidence};
        if(!isolated && !underline) { if(node.secondPass) node.secondPass.reason='link-cue-unverified'; continue; }
        let destination=results.passes.find(result=>result.id===rule.id);
        if(!destination){destination={...rule,nodes:[]};results.passes.push(destination);}
        destination.nodes.push(node);rule.nodes=rule.nodes.filter(item=>item!==node);
      } catch { /* Keep original review if its context cannot be inspected. */ }
    }
    results.incomplete=results.incomplete.filter(rule=>rule.nodes.length);
  },
  async finishScan(results) {
    const started = performance.now();
    for (let batch = 0; batch < 6 && performance.now() - started < 90000; batch++) {
      const pending = () => results.incomplete.filter(rule => rule.id === 'color-contrast').flatMap(rule => rule.nodes).filter(node => ['off-screen','limit-reached'].includes(node.secondPass?.reason)).length;
      if (!pending()) break;
      const before = results.accessLensScanPasses?.second?.unresolved;
      await this.continueScan(results);
      if (results.accessLensContrastAnalysis?.interrupted || results.accessLensScanPasses?.second?.unresolved >= before) break;
    }
  },
  async continueScan(results) {
    if (globalThis.__accessLensScanLock) throw new Error('A scan is already running.');
    const inspector = document.getElementById('access-lens-extension'), overlay = inspector?.shadowRoot?.querySelector('#overlay');
    const annotations = document.createDocumentFragment();
    const display = inspector?.style.getPropertyValue('display'), priority = inspector?.style.getPropertyPriority('display'), measuring = globalThis.__accessLensMeasuring;
    const previous = results.accessLensScanPasses ? structuredClone(results.accessLensScanPasses) : null;
    globalThis.__accessLensScanLock = true; globalThis.__accessLensMeasuring = true;
    if (overlay) while (overlay.firstChild) annotations.append(overlay.firstChild);
    inspector?.style.setProperty('display','none','important');
    try {
      await this.secondPass(results);
      if (previous) {
        const nodes = ['violations','passes','incomplete'].flatMap(bucket => results[bucket].flatMap(rule => rule.nodes)).filter(node => node.secondPass);
        results.accessLensScanPasses.first = previous.first;
        const second = results.accessLensScanPasses.second;
        second.considered = previous.second.considered; second.attempted = nodes.filter(node => node.secondPass.attempted).length;
        second.passed = nodes.filter(node => node.secondPass.status === 'pass').length; second.failed = nodes.filter(node => node.secondPass.status === 'fail').length;
        second.unresolved = second.considered - second.passed - second.failed; second.handlerFailures += previous.second.handlerFailures;
        second.continuations = (previous.second.continuations || 0) + 1;
      }
    } finally {
      if (display) inspector.style.setProperty('display',display,priority); else inspector?.style.removeProperty('display');
      if (overlay) overlay.append(annotations);
      if (measuring === undefined) delete globalThis.__accessLensMeasuring; else globalThis.__accessLensMeasuring = measuring;
      globalThis.__accessLensScanLock = false;
    }
  },
  secondPassReasons: {
    'link-context-unsupported': 'The surrounding link context could not be assessed automatically.',
    'link-cue-unverified': 'This is a link-identification check, not text/background contrast. A persistent non-color cue or appropriate hover/focus behavior still needs verification.',
    'no-handler': 'No reliable automatic resolver exists for this rule; human evaluation is required.',
    'module-unavailable': 'The automatic measurement module is unavailable. Reload the extension and page.',
    'capture-unavailable': 'Screenshot capture was unavailable or failed. Keep the tab active and invoke the extension toolbar button.',
    'page-unavailable': 'This measurement requires an active visible page without pinch zoom.',
    'engine-exception': 'The sampled background does not establish a pass, but axe returned a special-case review. A failure was not inferred from that exception.',
    'unsupported-check': 'This contrast case is not supported by the rendered-background measurement.',
    'text-run-limit': 'The nested parent exceeds the supported number of text runs. Split the inspection into smaller regions.',
    'unsupported-element': 'This element has nested or unsupported text rendering.',
    'generated-text': 'The selected text element itself contains generated text that cannot be hidden independently for this measurement.',
    'animated-content': 'An animation or transition is currently running on the text or its ancestor. Rescan after it stops.',
    'input-geometry': 'The native input text has unsupported spacing, alignment, or dimensions for automatic measurement.',
    'unsupported-css': 'CSS effects, generated content, animation, or font settings prevent a reliable measurement.',
    'insufficient-sample-area': 'A text region is too small to contain a complete screenshot pixel. It cannot be measured reliably.',
    'off-screen': 'Some text is outside the current viewport. Scroll it fully into view and rescan.',
    'obscured': 'Another element covers part of this text.',
    'limit-reached': 'The automatic measurement limit was reached. Unmeasured items remain unresolved.',
    'element-removed': 'The text element was removed during capture.',
    'inline-style-changed': 'Page scripts changed the element inline styles during capture.',
    'computed-style-changed': 'Computed CSS or animation state changed during capture. The background measurement was discarded.',
    'capture-color-mismatch': 'The screenshot background differs slightly from the opaque CSS background and changes the contrast decision. Screenshot color conversion may be involved; verify the CSS color pair manually. No pass or failure was confirmed.',
    'text-hide-blocked': 'The browser did not hide the text fill as requested, so the background could not be measured separately.',
    'text-layout-changed': 'The text position, size, or line wrapping changed during capture.',
    'changed-during-scan': 'The element or page changed during measurement. Rescan the stable page.',
    'mixed-background': 'The background includes both passing and failing color pairs; a reliable whole-text decision was not established.',
    'shadow-dependent': 'Text may depend on a shadow for contrast, so a background-only failure cannot be confirmed.',
    'handler-failed': 'The second-pass resolver failed. The original axe review was preserved.',
    'resolved': 'Access Lens resolved the original axe review using additional automatic measurement.'
  },
  reviewReason(code) { return this.secondPassReasons[code] || this.secondPassReasons['unsupported-check']; },
  async secondPass(results, { signal, allowScroll = true, stateCapture } = {}) {
    signal?.throwIfAborted();
    const buckets = ['violations','incomplete','passes','inapplicable'];
    if (!buckets.every(bucket => Array.isArray(results[bucket]))) return;
    const count = bucket => results[bucket].reduce((sum, rule) => sum + rule.nodes.length, 0);
    const first = Object.fromEntries(buckets.map(bucket => [bucket, count(bucket)]));
    const summary = results.accessLensScanPasses = { first: { engine: 'axe-core', elements: first },
      second: { engine: 'Access Lens', considered: first.incomplete, attempted: 0, passed: 0, failed: 0, unresolved: first.incomplete, unsupported: 0, handlerFailures: 0 },
      limitations: ['The second pass considers axe incomplete results only. Missing automated coverage still requires criterion review.', 'A rule or element pass is not a full WCAG criterion pass.'] };
    let next = Math.max(0, ...buckets.flatMap(bucket => results[bucket].flatMap(rule => rule.nodes.map(node => Number.isInteger(node.secondPass?.id) ? node.secondPass.id : 0))));
    const originals = [];
    for (const rule of results.incomplete) for (const node of rule.nodes) {
      node.secondPass = { id: ++next, engine: 'Access Lens', initialEngine: 'axe-core', initialStatus: 'incomplete', status: 'unresolved', attempted: false,
        reason: rule.id === 'color-contrast' ? 'module-unavailable' : 'no-handler' };
      originals.push({ rule, node });
    }
    // Providers receive copies. Only original incomplete nodes may change buckets;
    // confirmed axe failures, passes, and inapplicable results stay intact.
    const handlers = [{ rule: 'color-contrast', run: globalThis.accessLensContrast?.automatic?.bind(globalThis.accessLensContrast) }, { rule:'link-in-text-block', run:this.resolveLinks.bind(this) }];
    for (const handler of handlers) {
      signal?.throwIfAborted();
      const group = originals.filter(item => item.rule.id === handler.rule);
      if (!group.length || !handler.run) continue;
      const working = Object.fromEntries(buckets.map(bucket => [bucket, structuredClone(results[bucket])]));
      try {
        await handler.run(working, { signal, allowScroll, stateCapture });
        signal?.throwIfAborted();
        const found = new Map();
        for (const bucket of buckets) for (const rule of working[bucket]) if (rule.id === handler.rule) for (const node of rule.nodes) {
          if (!node.secondPass?.id) continue;
          if (found.has(node.secondPass.id)) throw new Error('Ambiguous second-pass result');
          found.set(node.secondPass.id, { bucket, node });
        }
        const updates = group.map(item => { const update = found.get(item.node.secondPass.id); if (!update || !['violations','incomplete','passes'].includes(update.bucket)) throw new Error('Missing second-pass result'); return { ...item, ...update, initial: item.node }; });
        for (const item of updates) {
          const { rule, node, bucket } = item;
          const initial = item.initial;
          node.secondPass.status = bucket === 'incomplete' ? 'unresolved' : bucket === 'passes' ? 'pass' : 'fail';
          if (bucket !== 'incomplete') { node.secondPass.attempted = true; node.secondPass.reason = 'resolved'; summary.second[bucket === 'passes' ? 'passed' : 'failed']++; }
          Object.assign(initial, node);
          if (bucket !== 'incomplete') {
            rule.nodes = rule.nodes.filter(current => current !== initial);
            let destination = results[bucket].find(current => current.id === rule.id);
            if (!destination) { destination = { ...rule, nodes: [] }; results[bucket].push(destination); }
            destination.nodes.push(initial);
          }
        }
        if (working.accessLensContrastAnalysis) results.accessLensContrastAnalysis = working.accessLensContrastAnalysis;
      } catch (error) {
        if (signal?.aborted) throw error;
        summary.second.handlerFailures++;
        for (const { node } of group) { node.secondPass.reason = 'handler-failed'; node.secondPass.attempted = true; }
      }
    }
    results.incomplete = results.incomplete.filter(rule => rule.nodes.length);
    for (const { node } of originals) {
      if (node.secondPass.attempted) summary.second.attempted++;
      if (['no-handler','module-unavailable','unsupported-check','unsupported-element','unsupported-css','generated-text','input-geometry'].includes(node.secondPass.reason)) summary.second.unsupported++;
    }
    summary.second.unresolved = summary.second.considered - summary.second.passed - summary.second.failed;
  },
  targetEvidence(check) {
    if(!['target-size','target-offset'].includes(check?.id))return null;
    const raw=check.data || {},evidence={source:'axe-core',kind:check.id==='target-size'?'size':'spacing'};
    const fields=check.id==='target-size'?['width','height','minSize']:['closestOffset','minOffset'];
    for(const field of fields)if(typeof raw[field]==='number'&&Number.isFinite(raw[field])&&raw[field]>=0&&(!field.startsWith('min')||raw[field]>0))evidence[field]=raw[field];
    const reasons=['large','obscured','contentOverflow','partiallyObscured','partiallyObscuredNonTabbable','tooManyRects','nonTabbableNeighbor'];
    evidence.reason=reasons.includes(raw.messageKey)?raw.messageKey:raw.messageKey?'unavailable':fields.some(field=>evidence[field]!==undefined)?'measured':'unavailable';
    return evidence;
  },
  contrastDebug(check) {
    const raw = check?.data?.contrastDebug;
    if (!raw || raw.schemaVersion !== 1 || raw.method !== 'css-text-against-hidden-text-background-regions') return null;
    const debug = { schemaVersion: 1, method: raw.method, foregroundSource: 'computed-css', ...(raw.samplingBounds === 'fully-contained-device-pixels' ? { samplingBounds: raw.samplingBounds } : {}), textShadowSuppressed: raw.textShadowSuppressed === true };
    const color = value => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value);
    if (color(raw.fgColor)) debug.fgColor = raw.fgColor;
    const number = value => typeof value === 'number' && Number.isFinite(value) && value >= 0;
    for (const key of ['expectedContrastRatio','minimumContrastRatio','maximumContrastRatio','sampledPixels','belowThresholdPixels','edgeBandBelowThresholdPixels','interiorBelowThresholdPixels','minimumInteriorRatio','edgeBandCssPixels','screenshotScaleX','screenshotScaleY']) if (number(raw[key])) debug[key] = raw[key];
    const safeRows = (rows, keys, limit) => (Array.isArray(rows) ? rows : []).slice(0,limit).map(row => Object.fromEntries(keys.filter(key => number(row?.[key]) || key === 'color' && color(row?.color) || key === 'nearRegionEdge' && typeof row?.nearRegionEdge === 'boolean').map(key => [key,row[key]])));
    debug.regions = safeRows(raw.regions, ['index','width','height','pixelWidth','pixelHeight','leftInsetCss','topInsetCss','rightInsetCss','bottomInsetCss'],30);
    debug.histogram = safeRows(raw.histogram, ['color','count','ratio'],8);
    debug.worstSamples = safeRows(raw.worstSamples, ['region','x','y','color','ratio','nearRegionEdge'],8);
    return debug;
  },
  contrastEvidence(check) {
    const source = check?.data || {}, measurements = {};
    if (typeof source.contrastRatio === 'number' && Number.isFinite(source.contrastRatio) && source.contrastRatio >= 1) measurements.contrastRatio = source.contrastRatio;
    const threshold = source.expectedContrastRatio;
    const ratio = typeof threshold === 'number' ? threshold : typeof threshold === 'string' && /^(?:3|4\.5|7):1$/.test(threshold) ? Number.parseFloat(threshold) : null;
    if ([3, 4.5, 7].includes(ratio)) measurements.expectedContrastRatio = ratio;
    for (const name of ['fgColor', 'bgColor']) if (typeof source[name] === 'string' && /^#[0-9a-f]{6}$/i.test(source[name])) measurements[name] = source[name];
    const reasons = {
      equalRatio: 'The engine measured identical foreground/background colors; verify whether the text is intended to be visible.',
      emptyValue: 'The input is empty. Check placeholder styling separately and retest entered text.',
      bgGradient: 'A gradient prevents a reliable automatic background measurement.',
      bgImage: 'A background image prevents a reliable automatic background measurement.'
    };
    return { measurements, reason: reasons[source.messageKey] || null };
  },
  policy(settings = {}, address) {
    const url = new URL(address);
    const exclusions = Array.isArray(settings.exclusions) ? settings.exclusions : [];
    const paths = [url.pathname];
    try { paths.push(decodeURIComponent(url.pathname)); } catch { /* Keep malformed encodings literal. */ }
    return {
      paused: Boolean(settings.paused),
      excluded: exclusions.some(path => typeof path === 'string' && path.startsWith('/') && paths.some(candidate => path.endsWith('*') ? candidate.startsWith(path.slice(0, -1)) : candidate === path)),
      identity: { queryKeys: (settings.queryKeys || []).filter(key => typeof key === 'string').slice(0, 20), hashRoutes: Boolean(settings.hashRoutes) },
      staleDays: Math.max(1, Math.min(365, Number(settings.staleDays) || 7))
    };
  },
  stale(at, days = 7, now = Date.now()) { return !Number.isFinite(Date.parse(at)) || now - Date.parse(at) > days * 86400000; },
  completeness() {
    let frames = 0, sameOriginFrames = 0, hiddenTabPanels = 0, openShadowRoots = 0;
    function walk(scope) {
      for (const el of scope.querySelectorAll('*')) {
        if (el.id === 'access-lens-extension') continue;
        if (el.shadowRoot) { openShadowRoots++; walk(el.shadowRoot); }
        if (['iframe', 'frame'].includes(el.localName)) {
          frames++;
          try { if (el.contentDocument?.documentElement) sameOriginFrames++; } catch { /* Cross-origin or sandboxed frame. */ }
        }
        if (el.getAttribute('role') === 'tabpanel' && (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden' || el.hidden || el.getAttribute('aria-hidden') === 'true')) hiddenTabPanels++;
      }
    }
    walk(document);
    return { status: frames || hiddenTabPanels ? 'limited' : 'completed-for-scope', scanCompleted: true,
      excludedFrames: frames, sameOriginFrames, hiddenTabPanels, openShadowRoots,
      closedShadowRoots: 'not-detectable', manualInteractionTestingRequired: true,
      limitations: ['Embedded frames are excluded, including same-origin frames. Audit independently openable frame pages separately; separate scans do not verify embedding interactions or clear this parent scope limitation.', 'Hidden tab panels must be opened and scanned separately.', 'Closed shadow roots cannot be detected or inspected.', 'Automated checks do not evaluate full keyboard or screen-reader usability.'] };
  },
  summary(map, days = 7) {
    const pages = Object.values(map?.nodes || {}).filter(node => node.linked || Object.keys(node.states || {}).length);
    const result = { discovered: pages.length, scanned: 0, unscanned: 0, failed: 0, queued: 0, interrupted: 0, excluded: 0, stale: 0, limited: 0, lastScan: null };
    for (const page of pages) {
      const states = Object.values(page.states || {});
      if (states.length) result.scanned++; else result.unscanned++;
      const attempts = Object.values(page.attempts || {});
      for (const key of ['failed', 'queued', 'interrupted', 'excluded']) if (attempts.some(attempt => attempt.status === key || (key === 'interrupted' && attempt.status === 'scanning' && Date.now() - Date.parse(attempt.at) > 120000))) result[key]++;
      if (states.some(state => this.stale(state.scannedAt, days))) result.stale++;
      if (states.some(state => state.limited)) result.limited++;
      for (const state of states) if (!result.lastScan || state.scannedAt > result.lastScan) result.lastScan = state.scannedAt;
    }
    return result;
  },
  complianceAt(page, days = 7) {
    if (page.complianceAt) return page.complianceAt;
    const states = Object.values(page.states || {});
    if (!states.length || states.some(state => state.violations || state.review || state.manualFailures || (state.wcagPending ?? 60) || state.manualStale || state.limited !== false || this.stale(state.scannedAt, days))) return null;
    if (Object.values(page.attempts || {}).some(attempt => ['failed', 'interrupted', 'queued', 'scanning'].includes(attempt.status))) return null;
    return states.map(state => state.scannedAt).sort().at(-1);
  },
  sitemapExport(map, days = 7) {
    return { schemaVersion: '1.0', generatedAt: new Date().toISOString(), coverage: this.summary(map, days),
      nodes: Object.values(map.nodes || {}).map(page => ({ ...page, path: page.path || null, dateAdded: page.dateAdded || null, complianceAt: this.complianceAt(page, days) })),
      limitations: ['complianceAt retains the last recorded scan time when all recorded states had no detected issues or pending review, even after later issues. It does not establish WCAG conformance.', 'Page identifiers are hashes; coverage includes recorded pages only.'] };
  },
  siteReport(map, days = 7) {
    const rules = new Map(), patterns = new Map();
    const pages = Object.values(map?.nodes || {}).filter(node => node.linked || Object.keys(node.states || {}).length);
    for (const page of pages) for (const [stateId, state] of Object.entries(page.states || {})) {
      for (const [id, count] of Object.entries(state.rules || {})) {
        const group = rules.get(id) || { id, occurrences: 0, pages: new Set(), states: 0 };
        group.occurrences += count; group.pages.add(page.id); group.states++; rules.set(id, group);
      }
      for (const pattern of state.patterns || []) {
        const group = patterns.get(pattern.key) || { rule: pattern.rule, key: pattern.key, pages: new Set(), states: new Set() };
        group.pages.add(page.id); group.states.add(page.id + stateId); patterns.set(pattern.key, group);
      }
    }
    return { schemaVersion: '1.0', generatedAt: new Date().toISOString(), coverage: this.summary(map, days),
      rules: [...rules.values()].map(group => ({ ...group, pages: [...group.pages] })).sort((a, b) => b.pages.length - a.pages.length || b.occurrences - a.occurrences),
      possibleSharedFixes: [...patterns.values()].filter(group => group.pages.size > 1).map(group => ({ ...group, pages: [...group.pages], states: group.states.size })),
      pages: pages.map(page => ({ id: page.id, complianceAt: this.complianceAt(page, days), states: page.states, attempts: page.attempts || {} })),
      limitations: ['Repeated rule/structural patterns are candidates for a shared fix, not proof of a shared source component.', 'Counts cover recorded states, not a complete site crawl. Page identifiers are hashes.'] };
  },
  automationName(id) {
    return ({ 'extended-inventory':'Orientation, image alternatives, media and timing',components:'Component discovery','orientation-portrait':'Portrait layout','orientation-landscape':'Landscape layout',reflow:'Reflow at 320px','text-resize':'Text at 200%','text-spacing':'Text spacing','browser-zoom-2':'Browser zoom at 200%','browser-zoom-4':'Browser zoom at 400%','browser-zoom':'Browser zoom','listener-interaction':'Interactive control discovery','state-contrast':'Hover and focus contrast','link-cues':'Active link distinction','declared-tooltips':'Declared tooltip behavior','tooltip-interaction':'Tooltip observations','bypass-behavior':'Skip-link activation and focus','page-set-comparison':'Selected-page comparison',keyboard:'Keyboard traversal','keyboard-changes':'Changes during keyboard navigation','alternative-patterns':'Grouped image alternatives','orientation-rules':'Orientation CSS evidence','media-readiness':'Media tracks and controls','timing-motion':'Timing and motion inventory','scope-evidence':'Scope and technology inventory','process-journey':'Process checkpoints','layout-components':'Repeated component evidence','form-feedback':'Form and status feedback','dialog-behavior':'Modal dialog behavior' })[id] || 'Unrecognized automatic check';
  },
  automationEvidence(report) {
    const stages = new Set('extended-inventory components orientation-portrait orientation-landscape reflow text-resize text-spacing browser-zoom-2 browser-zoom-4 listener-interaction state-contrast link-cues declared-tooltips bypass-behavior page-set-comparison keyboard'.split(' '));
    const checkIDs = new Set([...stages,'form-feedback','dialog-behavior','browser-zoom','tooltip-interaction','keyboard-changes','alternative-patterns','orientation-rules','media-readiness','timing-motion','scope-evidence','process-journey','layout-components']);
    const rank = {completed:0,limited:1,unavailable:2,interrupted:3}, tests = new Map(), measurements = new Map();
    const source = report.supplementalChecks?.automaticRun, batchRecorded = Array.isArray(source?.tests);
    let unsupportedEntries = 0;
    for (const test of (batchRecorded ? source.tests : []).slice(0,100)) {
      if (!stages.has(test?.id)) { unsupportedEntries++; continue; }
      const status = Object.hasOwn(rank,test.status) ? test.status : 'unavailable';
      const previous = tests.get(test.id); if (previous) unsupportedEntries++;
      if (!previous || rank[status] > rank[previous.status]) tests.set(test.id,{id:test.id,status});
    }
    if (batchRecorded && source.tests.length > 100) unsupportedEntries += source.tests.length - 100;
    const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0;
    const counters = {alternativeImages:0,alternativePatterns:0,mediaElements:0,mediaWithTrackErrors:0,orientationRules:0,unreadableStylesheets:0,journeyCheckpoints:0,replayedCheckpoints:0};
    let pageComparison;
    for (const check of [...(Array.isArray(report.supplementalChecks?.checks) ? report.supplementalChecks.checks : []), ...(report.textSpacingTest ? [report.textSpacingTest] : [])]) {
      if (!checkIDs.has(check?.id)) continue;
      const observations = Array.isArray(check.observations) ? check.observations : [];
      const group = measurements.get(check.id) || {id:check.id,completed:0,limited:0,interrupted:0,observations:0,truncated:false};
      group[check.status === 'completed-for-scope' ? 'completed' : check.status === 'interrupted' ? 'interrupted' : 'limited']++;
      group.observations += observations.length; group.truncated ||= check.truncated === true; measurements.set(check.id,group);
      if (check.id === 'alternative-patterns') {
        counters.alternativeImages += observations.length;
        counters.alternativePatterns += new Set(observations.map(item=>item.measurements?.alternativePattern).filter(value=>Number.isSafeInteger(value)&&value>0)).size;
      }
      if (check.id === 'media-readiness') { counters.mediaElements += observations.length; counters.mediaWithTrackErrors += observations.filter(item=>count(item.measurements?.trackLoadErrors)>0).length; }
      if (check.id === 'orientation-rules') for (const item of observations) { counters.orientationRules += count(item.measurements?.orientationRules); counters.unreadableStylesheets += count(item.measurements?.unreadableSheets); }
      if (check.id === 'process-journey') { counters.journeyCheckpoints += observations.length; counters.replayedCheckpoints += observations.filter(item=>item.measurements?.replayApproved===true).length; }
      if (check.id === 'page-set-comparison' && observations.length) {
        const data = observations[0].measurements || {};
        pageComparison = Object.fromEntries(['pagesCompared','navigationDifferences','identificationDifferences','helpDifferences','headingDifferences'].map(key=>[key,count(data[key])]));
        pageComparison.titleRepeated = data.titleRepeated === true;
      }
    }
    if (!batchRecorded && !measurements.size) return undefined;
    const status = !batchRecorded ? 'not-recorded' : ['running','interrupted'].includes(source.status) ? 'interrupted'
      : source.status !== 'completed' || !tests.size || unsupportedEntries || [...tests.values()].some(test=>test.status!=='completed') ? 'limited' : 'completed';
    return {batchRecorded,status,tests:[...tests.values()],unsupportedEntries,measurements:[...measurements.values()],counters,...(pageComparison?{pageComparison}:{})};
  },
  automationSummaryText(automation) {
    if (!automation) return 'No expanded automatic batch was recorded for this state.';
    const completed = automation.tests.filter(test=>test.status==='completed').length;
    return automation.batchRecorded ? 'Automatic batch: ' + automation.status + '. ' + completed + ' of ' + automation.tests.length + ' recorded stages completed. Execution results do not approve WCAG criteria.'
      : 'No expanded automatic batch was recorded. Separately recorded measurements are listed below; unrecorded tests remain unknown.';
  },
  // Reduce disk inputs to evidence needed for reporting; never forward page
  // content, alternative text, arbitrary HTML, or cached coverage claims.
  reportEvidence(report, filename) {
    const match = /^(access-lens-([a-f0-9]{64}))(?: \(\d+\))?\.json$/.exec(filename);
    if (!match || !['2.0', '2.1'].includes(report?.schemaVersion) || !['content-free', 'alternative-text-included'].includes(report?.privacy?.mode) || !Number.isFinite(Date.parse(report.scannedAt))) throw new Error('Invalid saved report');
    const address = new URL(report.pagePath);
    if (!['http:', 'https:'].includes(address.protocol) || address.username || address.password) throw new Error('Invalid page address');
    address.search = ''; address.hash = '';
    const structuralTags = new Set('html head title body main header footer nav section article aside div span p a button input select option textarea label img svg path ul ol li dl dt dd table caption thead tbody tfoot tr th td h1 h2 h3 h4 h5 h6 form fieldset legend video audio source iframe dialog details summary br hr strong em b i canvas slot *'.split(' '));
    const locationEvidence = node => {
      const target = node?.target;
      const valid = node?.locatorAvailable !== false && Array.isArray(target) && target.length > 0 && target.length <= 30 && target.every(part=>typeof part==='string' && part.length<=4000 && part.split(' > ').every(segment=>{
        const match = /^([a-z*][a-z0-9-]*)(?::nth-child\([1-9]\d*\))?$/.exec(segment);return match && structuralTags.has(match[1]);
      }));
      return valid ? {target:[...target]} : {target:[],locatorAvailable:false};
    };
    const results = {};
    for (const bucket of ['violations', 'incomplete', 'passes', 'inapplicable']) {
      if (!Array.isArray(report.results?.[bucket]) || report.results[bucket].length > 2000) throw new Error('Invalid scan results');
      results[bucket] = report.results[bucket].map(rule => {
        if (typeof rule.id !== 'string' || !/^[a-z][a-z0-9-]{0,100}$/.test(rule.id) || !Array.isArray(rule.nodes) || rule.nodes.length > 20000 || ['violations','incomplete'].includes(bucket) && !rule.nodes.length) throw new Error('Invalid rule');
        return { id: rule.id, tags: (Array.isArray(rule.tags) ? rule.tags : []).filter(tag => typeof tag === 'string' && /^wcag[0-9a-z]+$/.test(tag)),
          nodes: rule.nodes.map(locationEvidence) };
      });
    }
    const manualChecks = {};
    for (const [id] of accessLensWorkflow.checklist) {
      const check = report.manualChecks?.[id];
      if (!check) continue;
      if (!['not-tested','pass','fail','not-applicable'].includes(check.status) || !Number.isFinite(Date.parse(check.checkedAt)) || (id.startsWith('scope-') && check.status === 'not-applicable')) throw new Error('Invalid manual decision');
      if (check.applicabilityDecision && check.status !== 'not-applicable') throw new Error('Invalid applicability decision');
      manualChecks[id] = { status: check.status, checkedAt: new Date(check.checkedAt).toISOString(),
        ...(check.applicabilityDecision ? {applicabilityDecision:accessLensApplicabilityDecision(check.applicabilityDecision,id)} : {}),
        ...(check.elementReviews ? { elementReviews: accessLensElementReviews(check.elementReviews) } : {}) };
    }
    if((report.supplementalChecks?.checks || []).some(check=>!check || Object.hasOwn(check,'selectionSource') && (check.id!=='tooltip-interaction' || !['declared-association','auditor-selected-pair'].includes(check.selectionSource))))throw new Error('Invalid tooltip selection provenance');
    const activeTooltips=(report.supplementalChecks?.checks || []).filter(check=>check.id==='tooltip-interaction');
    if(activeTooltips.length>100 || activeTooltips.some(check=>check.scanId!==report.scanId) || new Set(activeTooltips.map(check=>JSON.stringify(check.target))).size!==activeTooltips.length || new Set(activeTooltips.map(check=>check.runId)).size!==activeTooltips.length)throw new Error('Invalid saved tooltip evidence');
    const checks = (Array.isArray(report.supplementalChecks?.checks) ? report.supplementalChecks.checks : []).slice(0, 150).map(check => check.id === 'tooltip-interaction' ? accessLensTooltipInteraction(check) : ({
      ...(['completed-for-scope','limited','interrupted'].includes(check.status) ? { status: check.status } : {}),
      ...(Number.isFinite(Date.parse(check.finishedAt || check.recordedAt)) ? { recordedAt: check.finishedAt || check.recordedAt } : {}),
      id: typeof check.id === 'string' ? check.id.slice(0, 100) : 'additional-check',
      truncated: check.truncated === true || check.observations?.length > (Number.isSafeInteger(check.observationLimit)?check.observationLimit||Infinity:check.id==='layout-components'?Infinity:100),
      ...(Number.isSafeInteger(check.observationLimit)?{observationLimit:check.observationLimit,elementLimit:check.elementLimit}:{}),
      criteria: (Array.isArray(check.criteria) ? check.criteria : []).filter(id => accessLensWorkflow.criteria.some(criterion => criterion.id === id)),
      observations: Array.isArray(check.observations) ? check.observations.slice(0, Number.isSafeInteger(check.observationLimit)?check.observationLimit||Infinity:check.id==='layout-components'?Infinity:100).map(locationEvidence) : []
    }));
    checks.push(...this.keyboardReview(report).checks);
    const keyboard = report.keyboardTest;
    const keyboardTest = keyboard && { id: typeof keyboard.id === 'string' ? keyboard.id.slice(0, 100) : 'unknown',
      status: ['completed','interrupted'].includes(keyboard.status) ? keyboard.status : 'interrupted',
      ...(keyboard.freshTraversalAfter !== undefined ? { freshTraversalAfter: accessLensFreshTraversalAfter(keyboard) } : {}),
      scannedAt: keyboard.scannedAt, startedAt: keyboard.startedAt, finishedAt: keyboard.finishedAt,
      entries: Array.isArray(keyboard.entries) ? keyboard.entries.slice(0, 201).map(() => ({})) : [],
      assessment: ['not-reviewed','pass','fail'].includes(keyboard.assessment?.status) && keyboard.assessment.runId === keyboard.id
        ? { status: keyboard.assessment.status, checkedAt: keyboard.assessment.checkedAt, runId: keyboard.id } : { status: 'not-reviewed' } };
    const pageKey = /^[a-f0-9]{64}$/.test(report.pageIdentity?.pageKey || '') ? report.pageIdentity.pageKey : null;
    const automation = this.automationEvidence(report);
    const evidence = { schemaVersion: '2.0', pagePath: address.href, scannedAt: new Date(report.scannedAt).toISOString(), results, manualChecks,
      ...(automation ? {automation} : {}),
      ...(report.findingVerifications ? { findingVerifications: accessLensFindingVerifications(report.findingVerifications) } : {}),
      ...(/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(report.scanId || '') ? { scanId: report.scanId } : {}),
      completeness: { status: report.completeness?.status === 'completed-for-scope' ? 'completed-for-scope' : 'limited' },
      supplementalChecks: { recordedAt: report.supplementalChecks?.recordedAt, truncated: report.supplementalChecks?.truncated === true || report.supplementalChecks?.checks?.length > 150, checks },
      ...(keyboardTest ? { keyboardTest } : {}),
      comparison: report.comparison ? Object.fromEntries(['new','remaining','noLongerDetected'].map(key => [key, Array.isArray(report.comparison[key]) ? report.comparison[key].length : 0])) : null
    };
    if (report.textSpacingTest) evidence.textSpacingTest = { ...(Number.isSafeInteger(report.textSpacingTest.observationLimit)?{observationLimit:report.textSpacingTest.observationLimit,elementLimit:report.textSpacingTest.elementLimit}:{}), criteria: ['1.4.12'], finishedAt: report.textSpacingTest.finishedAt,
      status: ['completed-for-scope','limited','interrupted'].includes(report.textSpacingTest.status) ? report.textSpacingTest.status : undefined,
      truncated: report.textSpacingTest.truncated === true || (Number.isSafeInteger(report.textSpacingTest.observationLimit)?(report.textSpacingTest.observations?.length||0)+(report.textSpacingTest.overrideProblems?.length||0) > (report.textSpacingTest.observationLimit||Infinity):report.textSpacingTest.observations?.length > 100 || report.textSpacingTest.overrideProblems?.length > 100),
      overrideProblems: Array.isArray(report.textSpacingTest.overrideProblems) ? report.textSpacingTest.overrideProblems.slice(0, Number.isSafeInteger(report.textSpacingTest.observationLimit)?report.textSpacingTest.observationLimit||Infinity:100).map(locationEvidence) : [],
      observations: Array.isArray(report.textSpacingTest.observations) ? report.textSpacingTest.observations.slice(0, Number.isSafeInteger(report.textSpacingTest.observationLimit)?report.textSpacingTest.observationLimit||Infinity:100).map(locationEvidence) : [] };
    return { filename: match[1] + '.json', sourceFile: filename, pageKey: pageKey || address.href, explicitPageKey: Boolean(pageKey), pagePath: address.href, origin: address.origin, report: evidence };
  },
  siteReportCollection() {
    return { latest: new Map(), decisions: new Map(), identities: new Map(), duplicates: 0 };
  },
  collectSiteReportRecord(collection, item, origin) {
    const { latest, decisions, identities } = collection;
    if (item.origin !== origin) return;
    const previous = latest.get(item.filename);
    if (previous) collection.duplicates++;
    // Copies with inconsistent page identity cannot silently share a state.
    const identity = identities.get(item.filename);
    if (identity && (identity.pagePath !== item.pagePath || identity.explicitPageKey && item.explicitPageKey && identity.pageKey !== item.pageKey)) throw new Error('Conflicting page identities in saved reports');
    if (!identity || item.explicitPageKey) identities.set(item.filename, { pagePath: item.pagePath, pageKey: item.pageKey, explicitPageKey: item.explicitPageKey });
    if (!previous || Date.parse(item.report.scannedAt) > Date.parse(previous.report.scannedAt)) latest.set(item.filename, item);
    const sources = decisions.get(item.filename) || [];
    sources.push({ checklist: item.report.manualChecks, findingVerifications: item.report.findingVerifications, keyboardTest: item.report.keyboardTest, sourceScanId:item.report.scanId, tooltipChecks:(item.report.supplementalChecks?.checks || []).filter(check=>check.id==='tooltip-interaction') });
    decisions.set(item.filename, sources);
  },
  savedSiteReport(records, origin, knownMap = { nodes: {} }, days = 7, sources = {}, collection = this.siteReportCollection()) {
    for (const item of records) this.collectSiteReportRecord(collection, item, origin);
    const { latest, decisions, identities, duplicates } = collection;
    const pages = new Map(), rules = new Map(), patterns = new Map();
    const criteria = accessLensWorkflow.criteria.map(criterion => ({ id: criterion.id, name: criterion.title, counts: {} }));
    for (const selected of latest.values()) {
      const item = { ...selected, pageKey: identities.get(selected.filename).pageKey };
      const restored = accessLensWorkflow.readReviewEvidence(decisions.get(item.filename), item.report.scanId);
      const report = { ...item.report, manualChecks: restored.checklist, findingVerifications: restored.findingVerifications, keyboardTest: restored.keyboardTest };
      const tooltipSources=(decisions.get(item.filename) || []).filter(source=>source.sourceScanId===report.scanId).flatMap(source=>source.tooltipChecks || []);
      const tooltipRead=tooltipSources.length?accessLensReadTooltipInteractions(tooltipSources):{checks:[],conflicts:[]};
      if(tooltipSources.length)report.supplementalChecks={...(report.supplementalChecks || {}),checks:[...(report.supplementalChecks?.checks || []).filter(check=>check.id!=='tooltip-interaction'),...tooltipRead.checks]};
      const wcag = accessLensWorkflow.coverage(report, days);
      if(tooltipRead.conflicts.length){const criterion=wcag.criteria.find(item=>item.id==='1.4.13');if(criterion.status!=='fail')criterion.status='needs-review';wcag.reviewComplete=false;}
      for (const criterion of wcag.criteria) if (restored.blockedChecks.includes(criterion.id) && criterion.status !== 'fail') criterion.status = 'needs-review';
      const manual = { pass: 0, fail: 0, notApplicable: 0, notTested: 0, needsRevalidation: 0 }, manualReview = {};
      for (const [id] of accessLensWorkflow.checklist) {
        const check = report.manualChecks[id];
        const criterion = wcag.criteria.find(criterion => criterion.id === id);
        const needsRevalidation = check && check.status !== 'not-tested' &&
          (this.stale(check.checkedAt, days) || Date.parse(check.checkedAt) < Date.parse(report.scannedAt) || criterion?.status === 'needs-revalidation');
        if (needsRevalidation) manual.needsRevalidation++;
        manualReview[id] = { status: criterion?.status || (needsRevalidation ? 'needs-revalidation' : check?.status || 'not-tested'), needsRevalidation: Boolean(needsRevalidation) };
        const elementFailed = check?.elementReviews?.some(review => review.scanId === report.scanId && review.status === 'fail');
        const key = { pass: 'pass', fail: 'fail', 'not-applicable': 'notApplicable', 'not-tested': 'notTested' }[elementFailed ? 'fail' : check?.status] || 'notTested';
        manual[key]++;
      }
      for (const criterion of wcag.criteria) {
        const aggregate = criteria.find(row => row.id === criterion.id);
        aggregate.counts[criterion.status] = (aggregate.counts[criterion.status] || 0) + 1;
      }
      const count = bucket => report.results[bucket].reduce((sum, rule) => sum + rule.nodes.length, 0);
      const testedRules = ['violations','incomplete','passes'].reduce((sum, bucket) => sum + report.results[bucket].length, 0);
      const automated = { violations: count('violations'), needsReview: count('incomplete'), passedRules: report.results.passes.length, testedRules,
        status: count('violations') ? 'issues-found' : count('incomplete') ? 'needs-review' : !testedRules ? 'not-tested' : 'no-detected-violations' };
      const limited = report.completeness.status !== 'completed-for-scope' || Boolean(report.automation?.batchRecorded && report.automation.status !== 'completed'), stale = this.stale(report.scannedAt, days);
      const status = automated.violations || manual.fail || wcag.keyboardEvidence?.assessment.status === 'fail' ? 'issues-found'
        : restored.reviewConflictCount || tooltipRead.conflicts.length || !testedRules || automated.needsReview || manual.notTested || manual.needsRevalidation || !wcag.reviewComplete || limited || stale ? 'needs-review' : 'recorded-review-complete';
      const state = { ...(tooltipRead.checks.length?{tooltipInteractions:tooltipRead.checks}:{}), ...(tooltipRead.conflicts.length?{tooltipRunConflicts:tooltipRead.conflicts}:{}), filename: item.filename, sourceFile: item.sourceFile, scannedAt: report.scannedAt, automated, manual, status, stale, limited,
        ...(report.automation ? {automation:report.automation} : {}),
        ...(report.findingVerifications ? { findingVerifications: report.findingVerifications } : {}),
        ...(restored.keyboardRunConflict ? { keyboardRunConflict: restored.keyboardRunConflict } : {}),
        ...(restored.reviewConflictCount ? { reviewConflicts: restored.reviewConflicts, reviewConflictCount: restored.reviewConflictCount, reviewConflictsTruncated: restored.reviewConflictsTruncated } : {}),
        keyboard: wcag.keyboardEvidence, criteria: wcag.criteria.map(c => ({ id: c.id, status: c.status, manual: c.manual, elementCoverage:c.elementCoverage })),
        manualChecks: report.manualChecks, manualReview, comparison: report.comparison };
      const page = pages.get(item.pageKey) || { id: item.pageKey, pagePath: item.pagePath, states: [] };
      page.states.push(state); pages.set(item.pageKey, page);
      for (const rule of report.results.violations) {
        const group = rules.get(rule.id) || { id: rule.id, occurrences: 0, pages: new Set(), states: 0 };
        group.occurrences += rule.nodes.length; group.pages.add(item.pageKey); group.states++; rules.set(rule.id, group);
        for (const node of rule.nodes) {
          if (!node.target.length) continue;
          const key = JSON.stringify([rule.id, node.target]);
          const pattern = patterns.get(key) || { rule: rule.id, pages: new Set() };
          pattern.pages.add(item.pageKey); patterns.set(key, pattern);
        }
      }
    }
    const pageList = [...pages.values()].sort((a, b) => a.pagePath.localeCompare(b.pagePath));
    for (const page of pageList) page.status = page.states.some(state => state.status === 'issues-found') ? 'issues-found' : page.states.every(state => state.status === 'recorded-review-complete') ? 'recorded-review-complete' : 'needs-review';
    const knownPages = Object.values(knownMap.nodes || {}).filter(node => node.linked);
    // Legacy reports lack a hashed page identity. Only those use a path fallback;
    // matching one configured route must not mark every route at that path scanned.
    const legacyPaths = new Set(pageList.filter(page => page.id === page.pagePath).map(page => new URL(page.pagePath).pathname));
    const unscanned = knownPages.filter(node => !pages.has(node.id) && (!node.path || !legacyPaths.has(node.path)));
    const states = pageList.flatMap(page => page.states);
    const summary = { pages: pageList.length, states: states.length,
      statesWithAutomaticBatch: states.filter(state=>state.automation?.batchRecorded).length,
      statesWithIncompleteAutomaticBatch: states.filter(state=>state.automation?.batchRecorded&&state.automation.status!=='completed').length,
      statesWithoutAutomaticBatch: states.filter(state=>!state.automation?.batchRecorded).length,
      pagesWithAutomatedIssues: pageList.filter(page => page.states.some(state => state.automated.violations)).length,
      pagesWithNoDetectedViolations: pageList.filter(page => page.states.every(state => state.automated.status === 'no-detected-violations')).length,
      statesWithoutAutomatedChecks: states.filter(state => !state.automated.testedRules).length,
      pagesWithManualFailures: pageList.filter(page => page.states.some(state => state.manual.fail || state.keyboard?.assessment.status === 'fail')).length,
      pagesNeedingReview: pageList.filter(page => page.status === 'needs-review').length,
      pagesWithReviewGaps: pageList.filter(page => page.states.some(state => state.reviewConflictCount || state.tooltipRunConflicts?.length || !state.automated.testedRules || state.manual.notTested || state.manual.needsRevalidation || state.automated.needsReview || state.limited || state.stale || state.keyboard && state.keyboard.reviewStatus !== 'pass')).length,
      unresolvedReviewConflicts: states.reduce((sum, state) => sum + (state.reviewConflictCount || 0), 0),
      recordedReviewComplete: pageList.filter(page => page.status === 'recorded-review-complete').length,
      staleStates: states.filter(state => state.stale).length, limitedStates: states.filter(state => state.limited).length,
      knownUnscannedPages: unscanned.length,
      noLongerDetected: states.reduce((sum, state) => sum + (state.comparison?.noLongerDetected || 0), 0) };
    const partial = Boolean(sources.invalid || sources.unreadable || sources.oversized || sources.limitReached);
    return { schemaVersion: '2.0', reportType: 'site-review', sitePath: origin, generatedAt: new Date().toISOString(), conformanceEstablished: false,
      sources: { ...sources, selectedStates: states.length, duplicateSnapshots: duplicates, partial }, summary, pages: pageList, criteria,
      knownUnscannedPages: unscanned.map(node => ({ id: node.id, path: node.path || null })),
      recordedCoverage: this.summary(knownMap, days),
      rules: [...rules.values()].map(group => ({ ...group, pages: [...group.pages] })).sort((a, b) => b.pages.length - a.pages.length || b.occurrences - a.occurrences),
      possibleSharedFixes: [...patterns.values()].filter(group => group.pages.size > 1).map(group => ({ rule: group.rule, pages: [...group.pages] })),
      limitations: ['This report describes recorded accessibility evidence, not a compliance percentage or conformance certification.',
        'Expanded automatic batch results describe execution, not criterion approval. Missing batch evidence remains unknown; preserved running batches are reported as interrupted.',
        'Automatic measurement summaries omit page text and labels. Selected-page comparisons are session-only; process checkpoints do not establish complete-process coverage.',
        'Only saved pages and states are included. Known unscanned pages come from the local sitemap; other unvisited pages and hidden states are unknown.',
        'Automated passes apply only to tested rules. Manual decisions are self-reported and require revalidation after new scans or evidence.',
        'No longer detected is not proof of a fix. Repeated structural patterns suggest possible shared fixes, not a shared source component.',
        'Unreadable, invalid, oversized, or unprocessed files make this a partial report. Exports include page paths and review metadata, but omit page content and alternative text.'] };
  },
  siteReportHTML(report) {
    const escape = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]));
    const summary = report.summary;
    const automationDetails = state => {
      const automation = state.automation; if (!automation) return '';
      const tests = automation.tests.map(test=>'<tr><th scope="row">'+escape(this.automationName(test.id))+'</th><td>'+escape(test.status)+'</td></tr>').join('');
      const measurements = automation.measurements.map(check=>'<li>'+escape(this.automationName(check.id))+': '+escape(check.completed)+' completed, '+escape(check.limited)+' limited, '+escape(check.interrupted)+' interrupted; '+escape(check.observations)+' observation(s)'+(check.truncated?' (recorded limit)':'')+'.</li>').join('');
      const c = automation.counters, comparison = automation.pageComparison;
      return '<details><summary>Automatic checks and measurement evidence</summary><p>'+escape(this.automationSummaryText(automation))+'</p>'+(automation.unsupportedEntries?'<p>'+escape(automation.unsupportedEntries)+' unsupported or ambiguous stage entries remain unresolved.</p>':'')+
        (tests?'<table><thead><tr><th scope="col">Automatic check</th><th scope="col">Execution result</th></tr></thead><tbody>'+tests+'</tbody></table>':'')+
        '<p>'+escape(c.alternativeImages)+' image observations in '+escape(c.alternativePatterns)+' alternative-text patterns; '+escape(c.mediaElements)+' media observations, '+escape(c.mediaWithTrackErrors)+' with track-loading errors; '+escape(c.orientationRules)+' orientation rules; '+escape(c.unreadableStylesheets)+' unreadable stylesheets; '+escape(c.journeyCheckpoints)+' process checkpoints ('+escape(c.replayedCheckpoints)+' replayed).</p>'+
        (comparison?'<p>Selected-page comparison: '+escape(comparison.pagesCompared)+' earlier page(s); '+escape(comparison.navigationDifferences)+' navigation differences, '+escape(comparison.identificationDifferences)+' naming differences, '+escape(comparison.helpDifferences)+' help differences and '+escape(comparison.headingDifferences)+' heading differences. Repeated page title: '+(comparison.titleRepeated?'observed':'not observed')+'. Session-only comparisons and differences require contextual review.</p>':'')+
        '<ul>'+measurements+'</ul></details>';
    };
    const conflictDetails = state => !state.reviewConflictCount ? '' : `<details open><summary>Unresolved review conflicts: ${escape(state.reviewConflictCount)}</summary><p>No current approval or finding confirmation was inferred from contradictory latest decisions. Original evidence remains unchanged; record a new explicit review.</p>${state.keyboardRunConflict ? '<p>Complete a fresh keyboard traversal. Selecting or reassessing earlier transcripts cannot resolve this ambiguity.</p>' : ''}<ul>${state.reviewConflicts.map(conflict => `<li>${escape(conflict.checkId || conflict.kind)}: ${conflict.decisions.map(record=>`${escape(record.status)} · ${escape(record.checkedAt)} · ${escape(record.attribution ? record.attribution.firstName + ' ' + record.attribution.lastName + ' (self-declared)' : 'Unknown auditor')}`).join('; ')}${conflict.decisionsTruncated ? ' · Additional original decisions not listed.' : ''}</li>`).join('')}</ul>${state.reviewConflictsTruncated ? '<p>Conflict details are bounded; inspect original records for the remaining conflicts.</p>' : ''}</details>`;
    const tooltipDetails = state => {
      if(!state.tooltipInteractions?.length && !state.tooltipRunConflicts?.length)return '';
      const rows=(state.tooltipInteractions || []).map(check=>'<li><details><summary>'+escape(check.target.join(' → '))+' · '+escape(check.status)+' · '+escape(check.finishedAt)+'</summary><p>Run '+escape(check.runId)+'; selection: '+escape(check.selectionSource || 'not recorded (legacy)')+'; popup: '+escape(check.popupTarget?.join(' → ') || 'not bound')+'; configured wait '+escape(check.windowMs)+' ms. Endpoint observations only.</p><ul>'+check.observations.map(item=>'<li>'+escape(item.measurements.phase)+' · attempted: '+escape(item.measurements.actionAttempted)+' · popup visible: '+escape(item.measurements.popupVisible)+' · trigger focused: '+escape(item.measurements.triggerFocused)+'</li>').join('')+'</ul></details></li>').join('');
      return '<details><summary>Active tooltip results per trigger</summary><p>Latest bounded observations for each trigger; these are not criterion Pass decisions.</p><ul>'+rows+'</ul>'+(state.tooltipRunConflicts?.length?'<p>Equal-time tooltip evidence is ambiguous for '+escape(state.tooltipRunConflicts.length)+' trigger(s). Original runs remain in history; run a fresh test.</p>':'')+'</details>';
    };
    const verificationDetails = state => !state.findingVerifications?.length ? '' : `<details><summary>Specific finding confirmations</summary><p>Historical auditor confirmations only; criterion approval and current failures remain separate.</p><ul>${state.findingVerifications.map(record => `<li>${escape(record.rule)}: ${escape(record.target.join(' → '))} · ${record.status === 'verified-fixed' ? 'Verified fixed by explicit auditor confirmation' : 'Confirmation withdrawn'} · ${escape(record.checkedAt)} · ${escape(record.attribution ? record.attribution.firstName + ' ' + record.attribution.lastName : 'Unknown auditor')} · source scan ${escape(record.sourceScanId)} · verification scan ${escape(record.verificationScanId)}</li>`).join('')}</ul></details>`;
    const coverageDetails = state => {
      const rows = (state.criteria || []).filter(item=>item.elementCoverage && (item.elementCoverage.uniqueObservedTargets || item.elementCoverage.additionalCandidateChecks || item.elementCoverage.unlocatedRuleElementChecks || item.elementCoverage.unavailableNodeLists));
      if (!rows.length) return '';
      return `<details><summary>Observed element coverage</summary><p>Recorded rule and review-candidate targets only; overlapping targets count once in the total. Missing locators do not mean no relevant elements. Complete enumeration and criterion conformance are not established by these counts.</p><table><thead><tr><th scope="col">Criterion</th><th scope="col">Rule targets</th><th scope="col">Review candidates</th><th scope="col">Observed total</th><th scope="col">Unlocated checks</th><th scope="col">Known limit</th></tr></thead><tbody>${rows.map(item=>{const c=item.elementCoverage;return `<tr><th scope="row">${escape(item.id)}</th><td>${escape(c.uniqueLocatedTargets)}</td><td>${escape(c.uniqueCandidateTargets)}</td><td>${escape(c.uniqueObservedTargets)}</td><td>${escape((c.unlocatedRuleElementChecks||0)+(c.unlocatedCandidateChecks||0))}</td><td>${c.candidateEnumerationLimited?'Yes':'No recorded limit'}</td></tr>`;}).join('')}</tbody></table></details>`;
    };
    const pages = report.pages.map(page => `<section><h2>${escape(page.pagePath)}</h2><p>${escape(page.status)}</p>${page.states.map(state => `<h3>State ${escape(state.filename.slice(12, 24))}</h3><p>Scanned ${escape(state.scannedAt)} · ${state.stale ? 'Stale' : 'Recent'} · ${state.limited ? 'Limited scope' : 'Completed automated scope'}</p><p>Automated: ${state.automated.violations} issue occurrences; ${state.automated.needsReview} checks needing review. Manual: ${state.manual.pass} pass; ${state.manual.fail} fail; ${state.manual.notApplicable} not applicable; ${state.manual.notTested} not tested; ${state.manual.needsRevalidation} need revalidation.</p>${automationDetails(state)}${coverageDetails(state)}${tooltipDetails(state)}${conflictDetails(state)}${verificationDetails(state)}${state.keyboard ? `<p>Keyboard assessment: ${escape(state.keyboard.reviewStatus)}</p>` : ''}<details><summary>Manual decisions and review dates</summary><table><thead><tr><th scope="col">Check</th><th scope="col">Decision</th><th scope="col">Reviewed</th></tr></thead><tbody>${accessLensWorkflow.checklist.map(([id, name]) => `<tr><th scope="row">${escape(name)}</th><td>${escape(state.manualChecks[id]?.status || 'not-tested')}</td><td>${escape(state.manualChecks[id]?.checkedAt || '—')}</td></tr>`).join('')}</tbody></table></details>`).join('')}</section>`).join('');
    return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'"><title>Access Lens site review</title><style>body{font:16px/1.6 system-ui;color:#172b48;background:#fff;max-width:1050px;margin:auto;padding:24px}section{border-top:1px solid #aaa;margin-top:24px}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:8px;border:1px solid #aaa;overflow-wrap:anywhere}h2,p{overflow-wrap:anywhere}summary{cursor:pointer} .notice{padding:16px;background:#fff3cd;color:#382900}</style><main><h1>Site accessibility review</h1><p>${escape(report.sitePath)} · Generated ${escape(report.generatedAt)}</p><p class="notice">${report.sources.partial ? 'Partial report: some files could not be included. ' : ''}Recorded evidence only. This report does not establish WCAG conformance.</p><h2>Coverage and results</h2><p>${escape(summary.statesWithAutomaticBatch || 0)} states with an expanded automatic batch; ${escape(summary.statesWithIncompleteAutomaticBatch || 0)} with limited or interrupted batches; ${escape(summary.statesWithoutAutomaticBatch || 0)} without a recorded expanded batch. Missing batch evidence is not proof that tests ran.</p><p>${summary.pages} saved pages; ${summary.states} page states; ${summary.knownUnscannedPages} known pages without saved reports. ${summary.staleStates} stale states; ${summary.limitedStates} limited states.</p><p>${summary.pagesWithAutomatedIssues} pages with automated issues; ${summary.pagesWithNoDetectedViolations} pages with no detected automated violations or incomplete checks; ${summary.pagesWithManualFailures} pages with manual failures; ${summary.pagesWithReviewGaps} pages with review gaps. ${summary.recordedReviewComplete} pages with recorded review complete.</p><p>${summary.noLongerDetected} previous issue occurrences no longer detected in the latest comparisons; verify fixes manually.</p><details><summary>File coverage</summary><pre>${escape(JSON.stringify(report.sources, null, 2))}</pre></details><h2>Recurring automated issues</h2><ul>${report.rules.map(rule => `<li>${escape(rule.id)}: ${rule.pages.length} pages, ${rule.occurrences} occurrences. ${escape(accessLensWorkflow.guidance(rule.id).fix)}</li>`).join('') || '<li>No automated violations in included reports.</li>'}</ul><h2>Known pages without saved reports</h2><ul>${report.knownUnscannedPages.map(page => `<li>${escape(page.path || page.id)}</li>`).join('') || '<li>None recorded; unvisited pages and states remain unknown.</li>'}</ul>${pages}<h2>Limits</h2><ul>${report.limitations.map(text => `<li>${escape(text)}</li>`).join('')}</ul></main></html>`;
  },
  async scanMetadata(report, days = 7) {
    const rules = {}, patterns = [];
    for (const rule of report.results.violations) {
      rules[rule.id] = rule.nodes.length;
      for (const node of rule.nodes) {
        if (patterns.length >= 1000) break;
        if (!node.target.length) continue;
        const source = JSON.stringify([rule.id, node.target]);
        const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
        const key = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
        patterns.push({ rule: rule.id, key });
      }
    }
    const manualStale = Object.values(report.manualChecks || {}).filter(check => check.status !== 'not-tested' && (!Number.isFinite(Date.parse(check.checkedAt)) || Date.parse(check.checkedAt) < Date.parse(report.scannedAt))).length;
    const wcagCoverage = globalThis.accessLensWorkflow?.coverage?.(report, days);
    if (wcagCoverage) report.wcagCoverage = wcagCoverage;
    const wcagPending = wcagCoverage ? wcagCoverage.criteria.filter(c => !['pass','not-applicable'].includes(c.status)).length + wcagCoverage.scopeChecks.filter(c => c.status !== 'pass').length + (wcagCoverage.keyboardEvidence && wcagCoverage.keyboardEvidence.reviewStatus !== 'pass' ? 1 : 0) : 60;
    return { rules, patterns, manualStale, wcagPending, limited: report.completeness?.status === 'limited', scannedAt: report.scannedAt };
  }
};
