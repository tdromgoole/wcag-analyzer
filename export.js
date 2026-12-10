// The download is constructed from an allowlist, never a copy of raw axe data.
globalThis.accessLensFreshTraversalAfter = run => {
  if (run?.freshTraversalAfter === undefined) return undefined;
  const boundary = Date.parse(run.freshTraversalAfter), started = Date.parse(run.startedAt);
  if (typeof run.freshTraversalAfter !== 'string' || !Number.isFinite(boundary) || !Number.isFinite(started) || boundary >= started ||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(run.id || '')) throw new Error('Invalid fresh traversal context.');
  return new Date(boundary).toISOString();
};
globalThis.accessLensConflictSubject = (report, conflict) => {
  if (report?.scanId !== conflict.scanId) return undefined;
  if (conflict.kind === 'criterion') return report.manualChecks?.[conflict.checkId];
  if (conflict.kind === 'element') return report.manualChecks?.[conflict.checkId]?.elementReviews?.find(record => record.scanId === conflict.scanId && JSON.stringify(record.target) === JSON.stringify(conflict.target));
  if (conflict.kind === 'finding-verification') return report.findingVerifications?.find(record => record.findingId === conflict.findingId);
  if (conflict.kind === 'keyboard-assessment' && report.keyboardTest?.id === conflict.runId) return report.keyboardTest.assessment;
};
globalThis.accessLensReviewConflict = value => {
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const kinds = ['criterion','element','finding-verification','keyboard-assessment'];
  if (!value || !kinds.includes(value.kind) || !uuid.test(value.scanId || '')) throw new Error('Invalid review conflict.');
  const subject = value.kind === 'criterion' ? ['checkId'] : value.kind === 'element' ? ['checkId','target'] : value.kind === 'finding-verification' ? ['findingId'] : ['runId'];
  if (Object.keys(value).some(key => !['kind','scanId','incoming','previous','cause',...subject].includes(key)) || !['equal-time','source-changed'].includes(value.cause || 'equal-time')) throw new Error('Invalid review conflict.');
  if (subject.includes('checkId') && !/^(?:[1-4]\.\d{1,2}\.\d{1,2}|keyboard|focus|dialogs|zoom|reader|content|scope-(?:pages|processes|support|interference|set))$/.test(value.checkId || '')) throw new Error('Invalid conflict subject.');
  if (subject.includes('checkId') && globalThis.accessLensWorkflow && !accessLensWorkflow.checklist.some(([id]) => id === value.checkId)) throw new Error('Unknown conflict subject.');
  if (value.kind === 'finding-verification' && !/^[a-f0-9]{64}$/.test(value.findingId || '') || value.kind === 'keyboard-assessment' && !uuid.test(value.runId || '')) throw new Error('Invalid conflict subject.');
  const statuses = value.kind === 'finding-verification' ? ['verified-fixed','withdrawn'] : value.kind === 'keyboard-assessment' ? ['not-reviewed','pass','fail'] : ['not-tested','pass','fail','not-applicable'];
  const decision = record => {
    if (!record || Object.keys(record).some(key => !['status','checkedAt','attribution'].includes(key)) || !statuses.includes(record.status) ||
      value.checkId?.startsWith('scope-') && record.status === 'not-applicable' || !Number.isFinite(Date.parse(record.checkedAt))) throw new Error('Invalid conflict decision.');
    return { status: record.status, checkedAt: new Date(record.checkedAt).toISOString(), attribution: accessLensAttribution(record.attribution) };
  };
  const incoming = decision(value.incoming), previous = decision(value.previous);
  const cause = value.cause || 'equal-time';
  if (cause === 'equal-time' ? incoming.status === previous.status || incoming.checkedAt !== previous.checkedAt : JSON.stringify(incoming) === JSON.stringify(previous)) throw new Error('Invalid conflict chronology.');
  const result = { kind: value.kind, scanId: value.scanId, cause, ...Object.fromEntries(subject.map(key => [key, value[key]])), incoming, previous };
  if (value.kind === 'element') result.target = accessLensElementReviews([{ reviewId: value.scanId, scanId: value.scanId, target: value.target, status: 'not-tested', checkedAt: incoming.checkedAt, attribution: null }])[0].target;
  return result;
};
globalThis.accessLensListenerDiscovery = value => {
  const fields = ['id','name','runId','scanId','recordedAt','finishedAt','status','reason','criteria','inspectedElements','observations','truncated','delegatedListeners','framesPresent','reviewRequired','completeEnumeration','attribution'];
  const criteria = ['2.1.1','2.1.2','2.4.3','2.4.7','2.4.11','2.5.1','2.5.2','2.5.7'];
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  if (!value || Object.keys(value).some(key => !fields.includes(key)) || value.id !== 'listener-interaction' || value.name !== 'Additional control discovery' ||
    !uuid.test(value.runId || '') || !uuid.test(value.scanId || '') || !Number.isFinite(Date.parse(value.recordedAt)) || !Number.isFinite(Date.parse(value.finishedAt)) || Date.parse(value.finishedAt) < Date.parse(value.recordedAt) ||
    !['completed-for-scope','limited','interrupted'].includes(value.status) || !['scope-inspected','driver-unavailable','stopped-by-user','time-limit','driver-disconnected','page-navigated'].includes(value.reason) ||
    (value.status === 'interrupted' ? value.reason === 'scope-inspected' : value.reason !== 'scope-inspected') ||
    JSON.stringify(value.criteria) !== JSON.stringify(criteria) || !Number.isSafeInteger(value.inspectedElements) || value.inspectedElements < 0 || value.inspectedElements > 500 ||
    ['truncated','delegatedListeners','framesPresent'].some(key => typeof value[key] !== 'boolean') || value.reviewRequired !== true || value.completeEnumeration !== false ||
    !Array.isArray(value.observations) || value.observations.length > 100 || value.observations.length > value.inspectedElements ||
    value.status === 'completed-for-scope' && (value.truncated || value.delegatedListeners || value.framesPresent)) throw new Error('Invalid listener discovery evidence.');
  const seen = new Set();
  const observations = value.observations.map(node => {
    const flags = ['clickListener','pointerListener','touchListener','keyboardListener'];
    if (!node || Object.keys(node).some(key => !['target','measurements'].includes(key)) || !node.measurements || Object.keys(node.measurements).some(key => !flags.includes(key)) ||
      flags.some(key => typeof node.measurements[key] !== 'boolean') || !flags.some(key => node.measurements[key])) throw new Error('Invalid listener discovery observation.');
    const [review] = accessLensElementReviews([{ reviewId: value.runId, scanId: value.scanId, target: node.target, status: 'not-tested', checkedAt: value.finishedAt, attribution: null }]);
    const key = JSON.stringify(review.target); if (seen.has(key)) throw new Error('Duplicate discovery target.'); seen.add(key);
    return { target: review.target, measurements: Object.fromEntries(flags.map(key => [key, node.measurements[key]])) };
  });
  return { ...value, criteria: [...criteria], observations, attribution: accessLensAttribution(value.attribution) };
};
globalThis.accessLensDialogCheck = value => {
  const allowed=['id','name','runId','scanId','recordedAt','finishedAt','status','reason','criteria','target','triggerTarget','dialogMeasurements','observations','truncated','reviewRequired','completeEnumeration'];
  const reasons=['sequence-complete','stopped-by-user','time-limit','driver-unavailable','driver-disconnected','page-navigated','dialog-changed','not-modal','initial-focus-outside','focus-escaped','browser-boundary','frame-boundary'];
  if(!value||Object.keys(value).some(key=>!allowed.includes(key))||value.id!=='dialog-behavior'||value.name!=='Modal dialog behavior'||
      JSON.stringify(value.criteria)!=='["2.1.1","2.1.2","2.4.3"]'||!['completed-for-scope','interrupted'].includes(value.status)||!reasons.includes(value.reason)||
      !Number.isFinite(Date.parse(value.recordedAt))||!Number.isFinite(Date.parse(value.finishedAt))||Date.parse(value.finishedAt)<Date.parse(value.recordedAt)||
      value.truncated!==false||value.reviewRequired!==true||value.completeEnumeration!==false||!Array.isArray(value.dialogMeasurements)||value.dialogMeasurements.length>18)throw new Error('Invalid dialog evidence.');
  const target=target=>accessLensElementReviews([{reviewId:value.runId,scanId:value.scanId,target,status:'not-tested',checkedAt:value.recordedAt,attribution:null}])[0].target;
  target(value.target);if(value.triggerTarget!==null)target(value.triggerTarget);
  const phases=['entry',...Array(8).fill('tab'),...Array(8).fill('shift-tab'),'escape'];
  const booleans=['dialogVisible','nativeModal','declaredModal','focusInside','documentFocused','browserBoundary','frameBoundary','triggerConnected'];
  for(const [index,item] of value.dialogMeasurements.entries()){
    const m=item?.measurements;
    if(!item||Object.keys(item).some(key=>!['target','measurements'].includes(key))||!m||Object.keys(m).some(key=>!['phase','step','triggerReturned',...booleans].includes(key))||
        m.phase!==phases[index]||m.step!==index||booleans.some(key=>typeof m[key]!=='boolean')||![true,false,null].includes(m.triggerReturned)||
        !m.triggerConnected&&m.triggerReturned!==null)throw new Error('Invalid dialog observation.');
    target(item.target);
  }
  if(value.status==='completed-for-scope'&&(value.reason!=='sequence-complete'||value.dialogMeasurements.length!==18)||value.status==='interrupted'&&value.reason==='sequence-complete')throw new Error('Invalid dialog completion.');
  const observations=value.dialogMeasurements.filter(item=>item.measurements.phase==='escape'?item.measurements.dialogVisible||item.measurements.triggerReturned!==true:!item.measurements.focusInside&&!item.measurements.browserBoundary);
  if(JSON.stringify(observations)!==JSON.stringify(value.observations))throw new Error('Invalid dialog candidates.');
  return structuredClone(value);
};

// Fixed technical codes only; never persist capture errors or page content.
globalThis.accessLensStateContrastTextReasons = 'no-handler module-unavailable capture-unavailable page-unavailable engine-exception unsupported-check text-run-limit unsupported-element generated-text animated-content input-geometry unsupported-css insufficient-sample-area off-screen obscured limit-reached element-removed inline-style-changed computed-style-changed capture-color-mismatch text-hide-blocked text-layout-changed changed-during-scan mixed-background shadow-dependent handler-failed'.split(' ');
globalThis.accessLensStateContrastMeasured = check => check.status === 'completed-for-scope' &&
  check.stateMeasurements.length === 3 && check.stateMeasurements.every(item => ['pass','fail'].includes(item.measurements.textStatus)) &&
  ['meets-threshold','below-threshold'].includes(check.stateMeasurements[2].measurements.indicatorStatus);

globalThis.accessLensStateContrastCheck = value => {
  const allowed=['id','name','runId','scanId','recordedAt','finishedAt','status','reason','criteria','target','observations','stateMeasurements','truncated','reviewRequired','completeEnumeration'];
  if(!value||Object.keys(value).some(key=>!allowed.includes(key))||value.id!=='state-contrast'||value.name!=='Hover and focus contrast'||
      JSON.stringify(value.criteria)!=='["1.4.3","1.4.11","2.4.7"]'||!['completed-for-scope','interrupted'].includes(value.status)||
      !['states-measured','interrupted','state-unavailable'].includes(value.reason)||!Number.isFinite(Date.parse(value.recordedAt))||!Number.isFinite(Date.parse(value.finishedAt))||Date.parse(value.finishedAt)<Date.parse(value.recordedAt)||
      value.truncated!==false||value.reviewRequired!==true||value.completeEnumeration!==false||!Array.isArray(value.stateMeasurements)||value.stateMeasurements.length>3)throw new Error('Invalid state contrast evidence.');
  const review=accessLensElementReviews([{reviewId:value.runId,scanId:value.scanId,target:value.target,status:'not-tested',checkedAt:value.recordedAt,attribution:null}])[0];
  const fields=['phase','stateActivated','textStatus','indicatorStatus','textReason','indicatorReason','contrastRatio','expectedContrastRatio','fgColor','bgColor','method','indicatorRatio','indicatorExpectedRatio','indicatorForeground','indicatorBackground','indicatorMethod'];
  const color=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value);
  const ratio=value=>typeof value==='number'&&Number.isFinite(value)&&value>=1&&value<=21;
  for(const [index,item] of value.stateMeasurements.entries()){
    const m=item?.measurements;
    if(!item||Object.keys(item).some(key=>!['target','measurements'].includes(key))||JSON.stringify(item.target)!==JSON.stringify(review.target)||!m||Object.keys(m).some(key=>!fields.includes(key))||
        m.phase!==['normal','hover','focus'][index]||typeof m.stateActivated!=='boolean'||!['pass','fail','unresolved','not-activated'].includes(m.textStatus)||
        !['not-tested','not-observed','unsupported','meets-threshold','below-threshold'].includes(m.indicatorStatus)||!m.stateActivated&&m.textStatus!=='not-activated'||
        ['fgColor','bgColor','indicatorForeground','indicatorBackground'].some(key=>m[key]!==undefined&&!color(m[key]))||
        ['contrastRatio','indicatorRatio'].some(key=>m[key]!==undefined&&!ratio(m[key]))||
        m.expectedContrastRatio!==undefined&&![3,4.5].includes(m.expectedContrastRatio)||m.indicatorExpectedRatio!==undefined&&m.indicatorExpectedRatio!==3||
        m.method!==undefined&&!['computed-css-solid-background','rendered-background-with-text-temporarily-hidden'].includes(m.method)||
        m.indicatorMethod!==undefined&&m.indicatorMethod!=='css-solid-outline-with-pixel-verification'||
        m.textReason!==undefined&&(m.textStatus!=='unresolved'||!accessLensStateContrastTextReasons.includes(m.textReason))||
        m.indicatorReason!==undefined&&(m.phase!=='focus'||m.indicatorStatus!=='unsupported'||!['capture-unavailable','unsupported-outline'].includes(m.indicatorReason)))throw new Error('Invalid state contrast measurement.');
    if(['pass','fail'].includes(m.textStatus)&&(!m.stateActivated||!ratio(m.contrastRatio)||![3,4.5].includes(m.expectedContrastRatio)||!color(m.fgColor)||!color(m.bgColor)||(m.contrastRatio>=m.expectedContrastRatio)!==(m.textStatus==='pass')))throw new Error('Invalid text contrast outcome.');
    if(['meets-threshold','below-threshold'].includes(m.indicatorStatus)&&(m.phase!=='focus'||!m.stateActivated||!ratio(m.indicatorRatio)||m.indicatorExpectedRatio!==3||!color(m.indicatorForeground)||!color(m.indicatorBackground)||(m.indicatorRatio>=3)!==(m.indicatorStatus==='meets-threshold')))throw new Error('Invalid outline contrast outcome.');
  }
  if(value.status==='completed-for-scope'&&(value.stateMeasurements.length!==3||value.reason!=='states-measured'))throw new Error('Incomplete state sequence.');
  const candidates=value.stateMeasurements.filter(item=>item.measurements.textStatus!=='pass'||item.measurements.phase==='focus'&&item.measurements.indicatorStatus!=='meets-threshold');
  if(JSON.stringify(value.observations)!==JSON.stringify(candidates))throw new Error('Inconsistent state contrast candidates.');
  return structuredClone(value);
};

globalThis.accessLensReadTooltipInteractions = (...lists) => {
  const groups=new Map(), checks=[], conflicts=[];
  const canonical=value=>Array.isArray(value)?value.map(canonical):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(key=>[key,canonical(value[key])])):value;
  for(const input of lists.flat()){
    const value=accessLensTooltipInteraction(input), check={...value,recordedAt:new Date(value.recordedAt).toISOString(),finishedAt:new Date(value.finishedAt).toISOString()};
    const key=JSON.stringify([check.scanId,check.target]),group=groups.get(key)||[];group.push(check);groups.set(key,group);
  }
  if(groups.size>100)throw Object.assign(new Error('Current tooltip trigger capacity exceeded.'),{code:'TOOLTIP_TRIGGER_LIMIT'});
  for(const [key,group] of [...groups].sort(([a],[b])=>a.localeCompare(b))){
    const finished=Math.max(...group.map(check=>Date.parse(check.finishedAt)));
    const latest=group.filter(check=>Date.parse(check.finishedAt)===finished),started=Math.max(...latest.map(check=>Date.parse(check.recordedAt)));
    const candidates=latest.filter(check=>Date.parse(check.recordedAt)===started);
    if(new Set(candidates.map(check=>JSON.stringify(canonical(check)))).size>1){
      conflicts.push({scanId:candidates[0].scanId,target:candidates[0].target,finishedAt:new Date(finished).toISOString(),runIds:[...new Set(candidates.map(check=>check.runId))].sort()});
    }else checks.push(candidates[0]);
  }
  return {checks,conflicts};
};
globalThis.accessLensMergeTooltipInteractions = (...lists) => {
  const result=accessLensReadTooltipInteractions(...lists);
  if(result.conflicts.length)throw Object.assign(new Error('Tooltip run evidence conflicts. Run a fresh test for the affected trigger.'),{code:'TOOLTIP_RUN_CONFLICT'});
  return result.checks;
};
globalThis.accessLensWithTooltipInteraction = (checks,check) => [
  ...(checks || []).filter(item=>item.id!=='tooltip-interaction'),
  ...accessLensMergeTooltipInteractions((checks || []).filter(item=>item.id==='tooltip-interaction'),[check])
];

globalThis.accessLensTooltipInteraction = value => {
  const keys = ['id','name','runId','scanId','recordedAt','finishedAt','status','reason','criteria','target','popupTarget','observations','windowMs','initialPopupVisible','reviewRequired','completeEnumeration','attribution','selectionSource'];
  const phases = ['hover-trigger','hover-popup','hover-dwell','hover-escape','focus-trigger','focus-dwell','focus-escape'];
  const reasons = ['observation-window-complete','checkpoint','stopped-by-user','preparation-canceled','time-limit','page-navigated','driver-disconnected','browser-or-worker-restarted','driver-unavailable','page-unavailable','target-changed','target-unavailable','preservation-failed'];
  if (!value || Object.keys(value).some(key => !keys.includes(key)) || value.id !== 'tooltip-interaction' || value.name !== 'Tooltip interaction observations' ||
    JSON.stringify(value.criteria) !== '["1.4.13"]' || !['completed-for-scope','limited','interrupted'].includes(value.status) || !reasons.includes(value.reason) ||
    !Number.isFinite(Date.parse(value.recordedAt)) || !Number.isFinite(Date.parse(value.finishedAt)) || Date.parse(value.finishedAt) < Date.parse(value.recordedAt) ||
    value.selectionSource !== undefined && !['declared-association','auditor-selected-pair'].includes(value.selectionSource) ||
    value.windowMs !== 3000 || ![null,true,false].includes(value.initialPopupVisible) || value.reviewRequired !== true || value.completeEnumeration !== false || !Array.isArray(value.observations) || value.observations.length > 7 ||
    value.status === 'completed-for-scope' && (value.reason !== 'observation-window-complete' || value.observations.length !== 7) ||
    value.status !== 'completed-for-scope' && value.reason === 'observation-window-complete') throw new Error('Invalid tooltip interaction evidence.');
  const review = accessLensElementReviews([{reviewId:value.runId,scanId:value.scanId,target:value.target,status:'not-tested',checkedAt:value.recordedAt,attribution:value.attribution}])[0];
  const popupTarget=value.popupTarget===null?null:accessLensElementReviews([{reviewId:value.runId,scanId:value.scanId,target:value.popupTarget,status:'not-tested',checkedAt:value.recordedAt,attribution:null}])[0].target;
  if (value.selectionSource === 'auditor-selected-pair' && (!popupTarget || JSON.stringify(popupTarget)===JSON.stringify(review.target))) throw new Error('Invalid explicit tooltip pair.');
  if (value.observations.length && !popupTarget) throw new Error('Missing tooltip observation target.');
  const observations = value.observations.map((record,index) => {
    const flags = ['popupVisible','triggerFocused','triggerConnected','actionAttempted'];
    if (!record || Object.keys(record).some(key => !['target','measurements'].includes(key)) || JSON.stringify(record.target) !== JSON.stringify(review.target) ||
      !record.measurements || Object.keys(record.measurements).some(key => !['phase',...flags].includes(key)) || record.measurements.phase !== phases[index] ||
      flags.some(key => typeof record.measurements[key] !== 'boolean')) throw new Error('Invalid tooltip observation.');
    return {target:[...review.target],measurements:{phase:phases[index],...Object.fromEntries(flags.map(key=>[key,record.measurements[key]]))}};
  });
  if (value.observations.length && typeof value.initialPopupVisible !== 'boolean' || value.status === 'completed-for-scope' && observations.some(item=>!item.measurements.actionAttempted)) throw new Error('Invalid tooltip completion evidence.');
  return {...value,target:review.target,popupTarget,observations,attribution:review.attribution};
};

globalThis.accessLensAttribution = value => {
  if (value == null) return null;
  const keys = ['auditorId', 'firstName', 'lastName', 'identityType', 'authenticated'];
  if (typeof value !== 'object' || Array.isArray(value) || Object.keys(value).some(key => !keys.includes(key)) ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value.auditorId || '') ||
      value.identityType !== 'self-declared' || value.authenticated !== false ||
      [value.firstName, value.lastName].some(name => typeof name !== 'string' || !name.trim() || name.length > 100 || /[\u0000-\u001f\u007f]/.test(name))) throw new Error('Invalid auditor attribution.');
  return { auditorId: value.auditorId, firstName: value.firstName.trim(), lastName: value.lastName.trim(), identityType: 'self-declared', authenticated: false };
};
globalThis.accessLensApplicabilityDecision = (value, criterionId) => {
  const sources = {'native-media-absence':['1.2.1','1.2.2','1.2.3','1.2.4','1.2.5'],'input-absence':['1.3.5']};
  if (!value || Object.keys(value).some(key => !['suggestionId','reasonCode','scanId'].includes(key)) || !Object.hasOwn(sources,value.suggestionId) ||
      criterionId && !sources[value.suggestionId].includes(criterionId) || value.reasonCode !== 'auditor-confirmed-not-applicable' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value.scanId || '')) throw new Error('Invalid applicability decision.');
  return { suggestionId: value.suggestionId, reasonCode: value.reasonCode, scanId: value.scanId };
};
globalThis.accessLensElementReviews = value => {
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const tags = new Set('html head title body main header footer nav section article aside div span p a button input select option textarea label img svg path ul ol li dl dt dd table caption thead tbody tfoot tr th td h1 h2 h3 h4 h5 h6 form fieldset legend video audio source iframe dialog details summary br hr strong em b i canvas slot *'.split(' '));
  if (!Array.isArray(value) || value.length > 1000) throw new Error('Element review capacity exceeded or invalid records.');
  const seen = new Set();
  return value.map(review => {
    if (!review || Object.keys(review).some(key => !['reviewId','scanId','target','status','checkedAt','attribution','notApplicableReason'].includes(key)) ||
        !uuid.test(review.reviewId || '') || !uuid.test(review.scanId || '') || !['pass','fail','not-tested','not-applicable'].includes(review.status) ||
        (review.status === 'not-applicable' ? review.notApplicableReason !== 'auditor-confirmed-element-not-applicable' : review.notApplicableReason !== undefined) ||
        !Number.isFinite(Date.parse(review.checkedAt)) || !Array.isArray(review.target) || !review.target.length || review.target.length > 30 ||
        !review.target.every(selector => typeof selector === 'string' && selector.length <= 4000 && selector.split(' > ').every(segment => {
          const match = /^([a-z*][a-z0-9-]*):nth-child\([1-9]\d*\)$/.exec(segment); return match && tags.has(match[1]);
        }))) throw new Error('Invalid element review.');
    const key = JSON.stringify([review.scanId, review.target]);
    if (seen.has(key)) throw new Error('Duplicate element review.'); seen.add(key);
    return { reviewId: review.reviewId, scanId: review.scanId, target: [...review.target], status: review.status,
      checkedAt: new Date(review.checkedAt).toISOString(), attribution: accessLensAttribution(review.attribution),
      ...(review.status === 'not-applicable' ? { notApplicableReason: review.notApplicableReason } : {}) };
  });
};

globalThis.accessLensFindingVerifications = value => {
  if (!Array.isArray(value) || value.length > 1000) throw new Error('Invalid finding verification records or capacity exceeded.');
  const identities = new Set(), findingIds = new Set();
  return value.map(record => {
    if (!record || Object.keys(record).some(key => !['verificationId','findingId','sourceScanId','sourceScannedAt','verificationScanId','rule','target','status','checkedAt','attribution'].includes(key)) ||
        !/^[a-f0-9]{64}$/.test(record.findingId || '') || !/^[a-z][a-z0-9-]{0,100}$/.test(record.rule || '') ||
        !['verified-fixed','withdrawn'].includes(record.status) || !Number.isFinite(Date.parse(record.sourceScannedAt))) throw new Error('Invalid finding verification.');
    const review = accessLensElementReviews([{ reviewId: record.verificationId, scanId: record.sourceScanId, target: record.target,
      status: 'pass', checkedAt: record.checkedAt, attribution: record.attribution }])[0];
    accessLensElementReviews([{ ...review, scanId: record.verificationScanId }]);
    if (record.sourceScanId === record.verificationScanId || Date.parse(record.checkedAt) < Date.parse(record.sourceScannedAt)) throw new Error('Invalid verification chronology.');
    if (identities.has(record.verificationId) || findingIds.has(record.findingId)) throw new Error('Duplicate finding verification.');
    identities.add(record.verificationId); findingIds.add(record.findingId);
    return { verificationId: record.verificationId, findingId: record.findingId, sourceScanId: record.sourceScanId,
      sourceScannedAt: new Date(record.sourceScannedAt).toISOString(), verificationScanId: record.verificationScanId,
      rule: record.rule, target: review.target, status: record.status, checkedAt: review.checkedAt, attribution: review.attribution };
  });
};

globalThis.accessLensFilename = async (address, stateKey = '', configuration = globalThis.accessLensIdentity || {}) => {
  const url = new URL(address);
  // Ignore query strings and fragments, which often contain tokens or transient state.
  const parts = [url.protocol, url.host, url.pathname, stateKey];
  const keys = [...new Set(configuration.queryKeys || [])].sort();
  if (keys.length || configuration.hashRoutes) parts.push(keys.map(key => [key, url.searchParams.getAll(key)]), configuration.hashRoutes ? url.hash : '');
  const identity = JSON.stringify(parts);
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(identity));
  const key = [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, '0')).join('');
  return `access-lens-${key}.json`;
};
globalThis.accessLensExport = (report, address = report.page?.url || location.href) => {
  const page = new URL(address);
  page.username = ''; page.password = ''; page.search = ''; page.hash = '';
  const completeness = globalThis.accessLensFeatures?.completeness();
  if (completeness) {
    const diagnostics = report.results.accessLensEngineDiagnostics || {};
    completeness.assetPreloadStatus = diagnostics.assetPreloadFailed ? 'failed' : 'no-failure-reported';
    completeness.mediaMetadataUnavailable = Boolean(diagnostics.mediaMetadataUnavailable);
    if (diagnostics.assetPreloadFailed || diagnostics.mediaMetadataUnavailable) {
      completeness.status = 'limited';
      completeness.limitations.push('Some stylesheet/media assets could not be preloaded. Related checks need review.');
    }
  }
  const catalog = new Map(axe.getRules().map(rule => [rule.ruleId, rule]));
  const safeTags = new Set('html head title body main header footer nav section article aside div span p a button input select option textarea label img svg path ul ol li dl dt dd table caption thead tbody tfoot tr th td h1 h2 h3 h4 h5 h6 form fieldset legend video audio source iframe dialog details summary br hr strong em b i canvas slot'.split(' '));
  // One synchronous export represents one DOM snapshot. Never reuse these caches across exports.
  const siblingIndexes = new WeakMap(), structuralTargets = new WeakMap(), elementEvidence = new WeakMap();
  function segment(el) {
    // Custom element names can themselves contain identifiers.
    const tag = safeTags.has(el.localName) ? el.localName : '*';
    const parent = el.parentNode;
    if (parent?.children && !siblingIndexes.has(parent)) {
      siblingIndexes.set(parent, new Map([...parent.children].map((child, index) => [child, index + 1])));
    }
    return tag + ':nth-child(' + (parent?.children ? siblingIndexes.get(parent).get(el) : 1) + ')';
  }
  function structural(el) {
    if (structuralTargets.has(el)) return structuralTargets.get(el);
    const original = el;
    const parts = [];
    while (el?.nodeType === 1) {
      parts.unshift(segment(el));
      if (el.parentElement) el = el.parentElement;
      else {
        const host = el.getRootNode().host;
        const target = host ? [...structural(host), parts.join(' > ')] : [parts.join(' > ')];
        structuralTargets.set(original, target);
        return target;
      }
    }
    return [];
  }
  function element(node) {
    let el;
    try {
      let scope = document;
      for (const selector of (node.target || []).flat(20)) {
        if (typeof selector !== 'string') throw new Error();
        el = scope.querySelector(selector);
        if (!el) break;
        scope = el.shadowRoot || el;
      }
    } catch { el = null; }
    if (!el) return { target: [], locatorAvailable: false };
    if (elementEvidence.has(el)) return elementEvidence.get(el);
    const roles = new Set('alert alertdialog application article banner button cell checkbox columnheader combobox complementary contentinfo definition dialog document feed figure form grid gridcell group heading img link list listbox listitem log main marquee math menu menubar menuitem menuitemcheckbox menuitemradio meter navigation none note option presentation progressbar radio radiogroup region row rowgroup rowheader scrollbar search searchbox separator slider spinbutton status switch tab table tablist tabpanel term textbox timer toolbar tooltip tree treegrid treeitem'.split(' '));
    const role = (el.getAttribute('role') || '').split(/\s+/).find(value => roles.has(value));
    function references(name) {
      const raw = el.getAttribute(name);
      const ids = raw?.trim().split(/\s+/).filter(Boolean) || [];
      const scope = el.getRootNode();
      const matched = ids.map(id => scope.getElementById?.(id));
      return { present: raw !== null, count: ids.length, valid: ids.length > 0 && matched.every(Boolean), targets: matched.filter(Boolean).map(structural) };
    }
    const style = getComputedStyle(el), box = el.getBoundingClientRect();
    const measurements = { width: box.width, height: box.height };
    for (const property of ['fontSize', 'fontWeight', 'lineHeight', 'outlineWidth']) {
      const number = Number.parseFloat(style[property]);
      if (Number.isFinite(number)) measurements[property] = number;
    }
    const states = {};
    for (const name of ['aria-hidden', 'aria-expanded', 'aria-selected', 'aria-checked', 'aria-disabled', 'aria-required', 'aria-invalid', 'aria-busy', 'aria-pressed', 'aria-modal', 'aria-multiselectable', 'aria-readonly']) {
      const value = el.getAttribute(name);
      if (['true', 'false', 'mixed'].includes(value)) states[name] = value;
    }
    const evidence = {
      target: structural(el), locatorAvailable: true,
      elementType: safeTags.has(el.localName) ? el.localName : 'custom-or-other',
      labelPresent: el.hasAttribute('aria-label'),
      labelReferencePresent: el.hasAttribute('aria-labelledby'),
      descriptionReferencePresent: el.hasAttribute('aria-describedby'),
      altPresent: el.hasAttribute('alt'),
      states
      , role: role || null,
      relationships: { parent: el.parentElement ? structural(el.parentElement) : [],
        labels: [...(el.labels || [])].map(structural),
        labelledBy: references('aria-labelledby'), describedBy: references('aria-describedby'),
        controls: references('aria-controls'), owns: references('aria-owns') },
      measurements, focusable: el.tabIndex >= 0, disabled: Boolean(el.disabled)
    };
    elementEvidence.set(el, evidence);
    return evidence;
  }
  function check(c) {
    const data = {};
    if(['target-size','target-offset'].includes(c.id)&&globalThis.accessLensFeatures?.targetEvidence){
      const targetSize=accessLensFeatures.targetEvidence(c),related=Array.isArray(c.relatedNodes)?c.relatedNodes:[];
      const located=related.slice(0,10).map(node=>element(node)).filter(node=>node.locatorAvailable!==false&&node.target.length&&node.target.length<=30&&node.target.every(part=>part.length<=4000));
      targetSize.nearbyTargets=[...new Map(located.map(node=>[JSON.stringify(node.target),node.target])).values()];
      targetSize.neighborsTruncated=related.length>10;targetSize.unlocatedNeighbors=Math.min(related.length,10)-located.length;
      return {id:c.id,impact:c.impact,measurements:{},targetSize};
    }
    if (c.id === 'link-in-text-block') {
      const raw=c.data?.linkDistinction, evidence={};
      if(raw && ['isolated-link-context','persistent-underline','unverified-link-cue'].includes(raw.method)) { evidence.method=raw.method; evidence.contextType=['li','p','nav','td','th','h1','h2','h3','h4','h5','h6'].includes(raw.contextType)?raw.contextType:'block'; evidence.staticTextStyles=Number.isInteger(raw.staticTextStyles)&&raw.staticTextStyles>=0?Math.min(raw.staticTextStyles,200):0; evidence.limited=raw.limited===true; evidence.hoverFocusVerified=false; if(typeof raw.minimumLinkToTextRatio==='number'&&Number.isFinite(raw.minimumLinkToTextRatio)) { evidence.minimumLinkToTextRatio=raw.minimumLinkToTextRatio; evidence.requiredLinkToTextRatio=3; } }
      return { id:c.id,impact:c.impact,measurements:{},...(evidence.method?{linkDistinction:evidence}:{}) };
    }
    // No arbitrary strings, nested objects, relatedNodes, or check messages.
    for (const key of ['contrastRatio', 'fontSize', 'fontWeight', 'expectedContrastRatio']) {
      if (typeof c.data?.[key] === 'number' && Number.isFinite(c.data[key])) data[key] = c.data[key];
    }
    if (c.id === 'color-contrast' && globalThis.accessLensFeatures?.contrastEvidence) {
      const evidence = accessLensFeatures.contrastEvidence(c);
      delete data.contrastRatio;
      delete data.expectedContrastRatio;
      Object.assign(data, evidence.measurements);
      const debug = accessLensFeatures.contrastDebug(c);
      const debugField = debug ? { contrastDebug: debug } : {};
      if (Array.isArray(c.data?.supplementaryIcons)) {
        const kinds = [...new Set(c.data.supplementaryIcons.filter(kind => ['calendar','clock'].includes(kind)))];
        if (kinds.length) debugField.supplementaryIcons = { kinds, reason: 'visible-text-provides-date-or-time', assessment: 'adjacent-text-contrast' };
      }
      const reasonKeys = new Set(['bgImage','bgGradient','pseudoContent','bgOverlap','elmPartiallyObscuring','outsideViewport','equalRatio','emptyValue','elmPartiallyObscured','imgNode','fgOnShadowColor','shadowOnBgColor']);
      const originalCode = c.data?.originalReviewCode ?? c.data?.messageKey;
      if (reasonKeys.has(originalCode)) debugField.engineReviewCode = originalCode; else if (typeof originalCode === 'string') debugField.engineReviewCode = 'other';
      const occlusion=c.data?.occlusion;
      if (occlusion && Number.isInteger(occlusion.region) && occlusion.region >= 0 && ['none','descendant','ancestor','unrelated'].includes(occlusion.relation)) debugField.occlusion = { region:occlusion.region, relation:occlusion.relation, blockerTag:['div','span','a','p','section','header','footer','nav','iframe','button','img','body','html'].includes(occlusion.blockerTag) ? occlusion.blockerTag : 'other' };
      const runs = c.data?.textRunSummary;
      if (runs && ['total','passed','failed','unresolved'].every(key => Number.isInteger(runs[key]) && runs[key] >= 0 && runs[key] <= 80)) debugField.textRunSummary = { total:runs.total, passed:runs.passed, failed:runs.failed, unresolved:runs.unresolved, limited:runs.limited === true };
      if (debugField.textRunSummary && runs.unresolvedReasons) debugField.textRunSummary.unresolvedReasons = Object.fromEntries(Object.entries(runs.unresolvedReasons).filter(([reason,count]) => accessLensFeatures.secondPassReasons[reason] && Number.isInteger(count) && count >= 0 && count <= 80));
      const automatic = c.data?.automaticBackground;
      if (['rendered-background-with-text-temporarily-hidden','computed-css-solid-background'].includes(automatic?.method) && ['minimumContrastRatio','maximumContrastRatio','sampledPixels'].every(key => typeof automatic[key] === 'number' && Number.isFinite(automatic[key]))) {
        return { id: c.id, impact: c.impact, measurements: data, ...debugField, automaticBackground: { method: automatic.method, minimumContrastRatio: automatic.minimumContrastRatio, maximumContrastRatio: automatic.maximumContrastRatio, sampledPixels: automatic.sampledPixels, ...(Number.isInteger(automatic.textRegions) && automatic.textRegions > 0 ? { textRegions: automatic.textRegions } : {}) } };
      }
      return { id: c.id, impact: c.impact, measurements: data, ...debugField, reviewReason: evidence.reason };
    }
    return { id: c.id, impact: c.impact, measurements: data };
  }
  const results = {};
  for (const category of ['violations', 'incomplete', 'passes', 'inapplicable']) {
    results[category] = report.results[category].map(rule => {
      const reference = catalog.get(rule.id);
      return {
        id: rule.id, impact: rule.impact,
        help: reference?.help, description: reference?.description, tags: reference?.tags,
        guidance: globalThis.accessLensWorkflow?.guidance(rule.id),
        nodes: rule.nodes.map(node => ({ ...element(node), impact: node.impact,
          ...(node.secondPass ? { secondPass: { engine: 'Access Lens', initialEngine: 'axe-core', initialStatus: 'incomplete', status: ['pass','fail'].includes(node.secondPass.status) ? node.secondPass.status : 'unresolved', attempted: node.secondPass.attempted === true, reason: globalThis.accessLensFeatures?.secondPassReasons[node.secondPass.reason] ? node.secondPass.reason : 'unsupported-check', explanation: globalThis.accessLensFeatures?.reviewReason(node.secondPass.reason) } } : {}),
          any: node.any.map(check), all: node.all.map(check), none: node.none.map(check) }))
      };
    });
  }
  const exported = {
    schemaVersion: '2.1', pagePath: page.href, scanId: crypto.randomUUID(), attribution: accessLensAttribution(report.attribution),
    privacy: { mode: 'content-free', alternativeTextIncluded: false, structuralLocatorsOnly: true, pagePathIncluded: true, queryAndFragmentIncluded: false },
    tool: report.tool, scannedAt: report.scannedAt, scope: report.scope, summary: report.summary,
    completeness,
    ...(report.results.accessLensContrastAnalysis ? { contrastAnalysis: { status: report.results.accessLensContrastAnalysis.status, candidates: report.results.accessLensContrastAnalysis.candidates, resolved: report.results.accessLensContrastAnalysis.resolved, viewports: report.results.accessLensContrastAnalysis.viewports || 0, pageSweep: report.results.accessLensContrastAnalysis.pageSweep, interrupted: report.results.accessLensContrastAnalysis.interrupted === true } } : {}),
    ...(report.results.accessLensScanPasses ? { scanPasses: structuredClone(report.results.accessLensScanPasses) } : {}),
    ...(globalThis.accessLensChecks ? { supplementalChecks: accessLensChecks.snapshot() } : {}),
    pageIdentity: { queryKeysUsed: (globalThis.accessLensIdentity?.queryKeys || []).length, hashRouteUsed: Boolean(globalThis.accessLensIdentity?.hashRoutes), routeValuesExported: false },
    inventory: Object.fromEntries(Object.entries(report.inventory).map(([category, groups]) => [category,
      groups.map(group => ({ id: group.id, help: group.help, nodes: group.nodes.map(element) }))])),
    results
  };
  if (globalThis.accessLensWorkflow?.coverage) exported.wcagCoverage = accessLensWorkflow.coverage(exported);
  return exported;
};

// Separate machine observation; never a human criterion decision.
globalThis.accessLensAutomaticApplicability = value => {
  if (!Array.isArray(value) || value.length > 2) throw new Error('Invalid automatic applicability.');
  const seen=new Set();
  return value.map(item => {
    const current=item?.source==='automatic-dom-scan',input=current&&item.reasonCode==='no-input-fields-in-scanned-dom';
    const criteria=input?['1.3.5']:['1.2.1','1.2.2','1.2.3','1.2.4','1.2.5',...(current?['1.4.2']:[])];
    const reason=input?'no-input-fields-in-scanned-dom':current?'no-media-in-scanned-dom':'no-media-in-inert-document';
    if (!item || Object.keys(item).some(key => !['source','scope','status','reasonCode','recordedAt','criteria'].includes(key)) || !['automatic-static-document','automatic-dom-scan'].includes(item.source) || item.scope !== (current ? 'observed-page-state' : 'observed-static-page-state') || !['no-media-observed','not-applicable'].includes(item.status) || item.reasonCode !== reason || !Number.isFinite(Date.parse(item.recordedAt)) || JSON.stringify(item.criteria) !== JSON.stringify(criteria) || seen.has(input?'input':'media')) throw new Error('Invalid automatic applicability.');
    seen.add(input?'input':'media');
    return {source:item.source,scope:item.scope,status:item.status,reasonCode:item.reasonCode,recordedAt:new Date(item.recordedAt).toISOString(),criteria:[...criteria]};
  });
};

globalThis.accessLensSamplingPlan = value => {
  const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
  const digest=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);
  if(!value||Object.keys(value).some(key=>!['id','familyId','groupId','scanId','pageKey','stateKey','approvedAt','source','scope','members','attribution'].includes(key))||
    !['id','familyId','groupId','scanId'].every(key=>uuid.test(value[key]||''))||!digest(value.pageKey)||!digest(value.stateKey)||
    !Number.isFinite(Date.parse(value.approvedAt))||value.source!=='reviewer-approved-sample'||value.scope!=='observed-population-only'||
    !Array.isArray(value.members)||!value.members.length||value.members.length>5000)throw new Error('Invalid sampling approval.');
  const seen=new Set(),variants=new Set(),selectedVariants=new Set();
  const members=value.members.map(member=>{
    if(!member||Object.keys(member).some(key=>!['target','variant','selected'].includes(key))||!Number.isSafeInteger(member.variant)||member.variant<1||typeof member.selected!=='boolean')throw new Error('Invalid sample member.');
    const target=accessLensElementReviews([{reviewId:value.id,scanId:value.scanId,target:member.target,status:'not-tested',checkedAt:value.approvedAt,attribution:null}])[0].target;
    const key=JSON.stringify(target);if(seen.has(key))throw new Error('Duplicate sample member.');seen.add(key);variants.add(member.variant);if(member.selected)selectedVariants.add(member.variant);
    return {target,variant:member.variant,selected:member.selected};
  });
  if([...variants].some(variant=>!selectedVariants.has(variant)))throw new Error('Select at least one representative from every observed variant.');
  return {id:value.id,familyId:value.familyId,groupId:value.groupId,scanId:value.scanId,pageKey:value.pageKey,stateKey:value.stateKey,approvedAt:new Date(value.approvedAt).toISOString(),source:value.source,scope:value.scope,members,attribution:accessLensAttribution(value.attribution)};
};

globalThis.accessLensApplicabilityScope = value => {
  if(!value||Object.keys(value).some(key=>!['scanId','source','status','checkedAt','attribution'].includes(key))||
    !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value.scanId || '')||
    value.source!=='auditor-scope-confirmation'||value.status!=='no-additional-media'||!Number.isFinite(Date.parse(value.checkedAt)))throw new Error('Invalid media scope confirmation.');
  return {...value,checkedAt:new Date(value.checkedAt).toISOString(),attribution:accessLensAttribution(value.attribution)};
};
