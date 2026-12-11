importScripts('contrast-background.js', 'save-settings.js', 'export.js', 'auto-mode.js', 'workflow.js', 'features.js', 'recovery.js', 'compact-evidence.js', 'keyboard-background.js', 'control-discovery-background.js', 'tooltip-background.js', 'reflow-background.js', 'state-contrast-background.js', 'dialog-background.js','zoom-background.js','debugger-readiness.js');
importScripts('automation-background.js');
async function autoBadge(tabId, text, title, color) {
  if (!tabId) return;
  await Promise.allSettled([
    chrome.action.setBadgeText({ tabId, text }), chrome.action.setTitle({ tabId, title }),
    chrome.action.setBadgeBackgroundColor({ tabId, color })
  ]);
}
async function handleAuto(message, sender) {
  await browsingReady;
  if (!sender.tab?.id || sender.frameId !== 0 || !await accessLensAutoMode.enabled(sender.url)) return { enabled: false };
  let address = message.address || sender.url;
  if (new URL(address).origin !== new URL(sender.url).origin) return { enabled: false };
  const policy = accessLensFeatures.policy(await accessLensSettings.read(), address);
  if (message.type === 'access-lens-auto-check') {
    if (policy.paused || policy.excluded) await autoBadge(sender.tab.id, policy.paused ? 'P' : 'SKIP', policy.paused ? 'Access Lens: background scans paused' : 'Access Lens: this path is excluded', '#53647b');
    return { enabled: true, ...policy, attribution: await accessLensSettings.auditor?.() || null };
  }
  if (message.type === 'access-lens-auto-attempt' || message.type === 'access-lens-auto-failed') {
    if (message.sitemap) await accessLensSettings.sitemap(message.sitemap.site, { ...message.sitemap, status: message.status || 'failed' });
    if (message.type === 'access-lens-auto-failed') await autoBadge(sender.tab.id, '!', 'Access Lens: scan failed or was interrupted. Revisit this page to retry.', '#b42335');
    return { ok: true };
  }
  if (policy.paused || policy.excluded) return { skipped: true };
  if (message.type === 'access-lens-auto-progress') {
    await autoBadge(sender.tab.id, 'SCAN', 'Access Lens: scanning this page in browsing mode', '#255caa');
    return { ok: true };
  }
  try {
    if (message.type !== 'access-lens-auto-result') throw new Error();
    const previous = await accessLensSettings.history(message.filename);
    const baseline = accessLensWorkflow.baseline(message.report);
    message.report.manualChecks = previous.checklist || {};
    if (previous.keyboardTest) message.report.keyboardTest = previous.keyboardTest;
    const previousKeyboard = await accessLensSettings.read('keyboard-last-run');
    if (previousKeyboard.filename === message.filename && previousKeyboard.run && (!message.report.keyboardTest || Date.parse(previousKeyboard.run.startedAt) >= Date.parse(message.report.keyboardTest.startedAt))) message.report.keyboardTest = previousKeyboard.run;
    message.report.comparison = accessLensWorkflow.compare(previous.baseline, baseline);
    const metadata = { ...message.sitemap, ...(await accessLensFeatures.scanMetadata(message.report, policy.staleDays)),
      state: message.report.pageState.key,
      violations: baseline.issues.length,
      review: message.report.results.incomplete.reduce((sum, rule) => sum + rule.nodes.length, 0),
      manualFailures: Object.values(message.report.manualChecks).filter(check => check.status === 'fail' || check.elementReviews?.some(review => review.scanId === message.report.scanId && review.status === 'fail')).length + (message.report.keyboardTest?.assessment?.status === 'fail' ? 1 : 0)
    };
    // Record completed scans separately from file-save success.
    await accessLensSettings.history(message.filename, { baseline, checklist: message.report.manualChecks });
    const saved = await accessLensSettings.saveRecoverable(message.report, false, message.filename, metadata, true);
    await accessLensSettings.sitemap(metadata.site, { ...metadata, status: saved.saved ? 'saved' : saved.queued ? 'queued' : 'failed' });
    await accessLensSettings.write({ ok: Boolean(saved.saved), code: saved.code, at: new Date().toISOString() }, 'auto-status');
    await autoBadge(sender.tab.id, saved.saved ? 'OK' : saved.queued ? 'Q' : '!', saved.saved ? (saved.archive?.ok === false ? `Access Lens: JSON saved, but the history snapshot was kept locally. ${saved.archive.error}` : 'Access Lens: content-free JSON saved. Click to inspect findings.') : saved.queued ? 'Access Lens: report queued locally. Restore folder access in Settings; saving will retry.' : `Access Lens: ${saved.error}`, saved.saved ? '#257253' : '#956100');
    return saved;
  } catch (error) {
    const response = accessLensSettings.saveError(error);
    await accessLensSettings.write({ ok: false, code: response.code, at: new Date().toISOString() }, 'auto-status').catch(() => {});
    await autoBadge(sender.tab.id, '!', `Access Lens: ${response.error}`, '#b42335');
    return response;
  }
}
chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;
  if(message.type==='access-lens-debugger-ready'){
    accessLensDebuggerReadiness.check(sender).then(respond,()=>respond({ready:false,reason:'debugger-unavailable'}));return true;
  }
  if(globalThis.accessLensDebuggerReadiness?.busy&&(
      ['access-lens-browser-zoom','access-lens-dialog','access-lens-state-contrast','access-lens-reflow','access-lens-tooltip','access-lens-control-discovery','access-lens-keyboard'].includes(message.type)&&!['end','cancel','latest','recover'].includes(message.action)||
      message.type==='access-lens-journey'&&message.action==='activate')){
    respond({error:'Debugger setup is being checked. Retry after it finishes.'});return;
  }
  if (['access-lens-page-patterns','access-lens-journey'].includes(message.type)) {
    if (!sender.tab?.id || sender.frameId !== 0 || !/^https?:/.test(sender.url || '')) return;
    (async () => {
      const settings = await accessLensSettings.read();
      if (accessLensFeatures.policy(settings, sender.url).excluded) throw new Error();
      return message.type === 'access-lens-page-patterns' ? accessLensAutomationStore.compare(message, sender) : accessLensAutomationStore.journey(message, sender);
    })().then(respond, () => respond({ error: 'The page comparison or process step could not be recorded. Check the selected tab, origin and journey limit, then retry.' }));
    return true;
  }
  if(globalThis.accessLensZoomDriver?.session&&['access-lens-dialog','access-lens-state-contrast','access-lens-reflow','access-lens-tooltip','access-lens-control-discovery','access-lens-keyboard'].includes(message.type)&&!['end','cancel','latest'].includes(message.action)) {respond({error:'Restore browser zoom before starting another active test.'});return;}
  if (message.type === 'access-lens-sampling') {
    (async()=>{
      if(!sender.tab?.id||sender.frameId!==0)throw new Error('Sampling requires the current webpage.');
      const sitePath=new URL(sender.url).origin;
      const operation=async()=>{
        const stored=await accessLensSettings.read('component-families'),families=stored.families || [];
        if(message.action==='list')return {families:families.filter(family=>family.sitePath===sitePath)};
        if(message.action!=='approve')throw new Error('Unsupported sampling action.');
        const report=accessLensSettings.normalizeEvidence(message.report),plan=accessLensSamplingPlan(message.plan);
        const source=report.supplementalChecks?.checks?.find(check=>check.id==='layout-components'&&check.runId===plan.groupId);
        if(!source||new URL(report.pagePath).origin!==sitePath||report.scanId!==plan.scanId||report.pageIdentity?.pageKey!==plan.pageKey||report.pageState?.key!==plan.stateKey||source.truncated||source.observations.length!==plan.members.length||source.observations.some((node,index)=>JSON.stringify(node.target)!==JSON.stringify(plan.members[index].target)||node.measurements.variantIndex!==plan.members[index].variant))throw new Error('Population changed or incomplete. Rediscover before approving.');
        let family=families.find(item=>item.id===plan.familyId);
        if(family&&family.sitePath!==sitePath)throw new Error('Choose a family for this site.');
        if(!family){if(families.length>=100)throw new Error('Family capacity reached. Export existing plans before adding families.');family={id:plan.familyId,sitePath,approvals:[]};families.push(family);}
        if(family.approvals.length>=100)throw new Error('Family approval capacity reached.');
        family.approvals.push(plan);
        if(JSON.stringify({families}).length>5*1024*1024)throw new Error('Component family capacity reached. Export existing approval evidence before adding families.');
        await accessLensSettings.write({families},'component-families');return {families:families.filter(item=>item.sitePath===sitePath),plan};
      };
      return globalThis.navigator?.locks?await navigator.locks.request('access-lens-component-families',operation):await operation();
    })().then(respond,error=>respond({error:error.message || 'Sampling approval could not be saved.'}));
  } else if (message.type === 'access-lens-browser-zoom') {
    accessLensZoomDriver.handle(message,sender).then(respond,()=>respond({error:'Browser zoom was interrupted. Retry Restore browser zoom.'}));
  } else if (message.type === 'access-lens-contrast-capture') {
    accessLensContrastCapture(message, sender).then(image => respond({ image }), () => respond({ error: message.stateCapture !== undefined ? 'State screenshot was unavailable. Keep the tab active and retry the hover/focus test.' : 'Could not capture this element. Keep this page active, click the extension toolbar button to restore site access, and retry.' }));
  } else if (message.type === 'access-lens-dialog') {
    accessLensDialogDriver.handle(message,sender).then(respond,()=>respond({error:'Dialog testing was interrupted.'}));
  } else if (message.type === 'access-lens-state-contrast') {
    accessLensStateContrastDriver.handle(message,sender).then(respond,()=>respond({error:'State contrast testing was interrupted.'}));
  } else if (message.type === 'access-lens-reflow') {
    accessLensReflowDriver.handle(message, sender).then(respond, () => respond({error:'Reflow testing was interrupted. Reload the page and retry.'}));
  } else if (message.type === 'access-lens-tooltip') {
    accessLensTooltipDriver.handle(message, sender).then(respond, () => respond({ error: 'Tooltip testing could not finish or preserve its evidence. Restore evidence access and retry.' }));
  } else if (message.type === 'access-lens-control-discovery') {
    accessLensControlDiscoveryDriver.handle(message, sender).then(respond, () => respond({ error: 'Control discovery was interrupted. Refresh and retry.' }));
  } else if (message.type === 'access-lens-keyboard-disable') {
    accessLensKeyboardDriver.end('disabled-in-settings').then(() => respond({ ok: true }), () => respond({ error: true }));
  } else if (message.type === 'access-lens-keyboard') {
    accessLensKeyboardDriver.handle(message, sender).then(respond, () => respond({ error: 'Keyboard testing was interrupted. Check Settings and try again.' }));
  } else if (message.type.startsWith('access-lens-auto-')) {
    handleAuto(message, sender).then(respond, () => respond({ error: 'Automatic scanning is unavailable. Reload this page or check Settings.' }));
  } else if (message.type === 'access-lens-check-limits') {
    (async()=>{
      if(message.limits!==undefined){
        const limits={};
        for(const id of ['passive','pointer','bypass','feedback','components']){
          limits[id]={};for(const key of ['observationLimit','elementLimit','timeoutMs']){
            const value=message.limits?.[id]?.[key];if(!Number.isSafeInteger(value)||value<0||key==='timeoutMs'&&(value<1||value>30000))throw new Error('Invalid measurement budget.');limits[id][key]=value;
          }
        }
        await accessLensSettings.write(limits,'check-limits');return {limits};
      }
      return {limits:await accessLensSettings.read('check-limits')};
    })().then(respond,()=>respond({error:'Measurement limits could not be saved or loaded.'}));
  } else if (message.type === 'access-lens-layout-limits') {
    (async()=>{
      const ids=['orientation-portrait','orientation-landscape','reflow','text-resize','text-spacing'];
      if(message.limits!==undefined){
        const limits={};
        for(const id of ids){limits[id]={};for(const key of ['observationLimit','elementLimit']){
          const value=message.limits?.[id]?.[key];
          if(!Number.isSafeInteger(value)||value<0)throw new Error('Invalid layout limit');
          limits[id][key]=value;
        }}
        await accessLensSettings.write(limits,'layout-limits');return {limits};
      }
      return {limits:await accessLensSettings.read('layout-limits')};
    })().then(respond,()=>respond({error:'Layout limits could not be saved or loaded.'}));
  } else if (message.type === 'access-lens-policy') {
    accessLensSettings.read().then(settings => respond(accessLensFeatures.policy(settings, message.address || sender.url)), () => respond({ error: true }));
  } else if (message.type === 'access-lens-attribution') {
    accessLensSettings.auditor().then(attribution => respond({ attribution }), () => respond({ error: 'Auditor settings could not be read. Open Settings and retry.' }));
  } else if (message.type === 'access-lens-policy-changed') {
    refreshMenu().then(() => respond({ ok: true }), () => respond({ error: true }));
  } else if (message.type === 'access-lens-pause-toggle') {
    (async () => {
      const settings = await accessLensSettings.read(), paused = !settings.paused;
      await accessLensSettings.write({ ...settings, paused });
      await refreshMenu(); await accessLensAutoMode.retry();
      return { paused };
    })().then(respond, () => respond({ error: true }));
  } else if (message.type === 'access-lens-queue-retry') {
    recoverQueue(true).then(respond, () => respond({ error: true }));
  } else if (message.type === 'access-lens-site-report') {
    accessLensSettings.loadSiteReport(message.address || sender.url).then(respond, error => respond(accessLensSettings.saveError(error)));
  } else if (message.type === 'access-lens-save-sitemap') {
    accessLensSettings.saveSitemap(message.site).then(respond, error => respond(accessLensSettings.saveError(error)));
  } else if (message.type === 'access-lens-sitemap') {
    accessLensSettings.sitemap(message.site, message.update, message.clear === true).then(respond, () => respond({ error: true }));
  } else if (message.type === 'access-lens-history') {
    accessLensSettings.history(message.filename, message.next, message.includeArchive === true).then(respond, () => respond({ error: true }));
  } else if (message.type === 'access-lens-settings') {
    chrome.runtime.openOptionsPage().then(() => respond({ ok: true }), () => respond({ error: 'Could not open Settings.' }));
  } else if (message.type === 'access-lens-review-resolve') {
    (async () => {
      if (!sender.tab?.id || sender.frameId !== 0) throw accessLensSettings.failure('INVALID_REVIEW_RESOLUTION');
      const url = new URL(sender.url); url.username = ''; url.password = ''; url.search = ''; url.hash = '';
      if (message.report?.pagePath !== url.href) throw accessLensSettings.failure('INVALID_REVIEW_RESOLUTION');
      return accessLensSettings.resolveReviewConflict(message);
    })().then(respond, error => respond(accessLensSettings.saveError(error)));
  } else if (message.type === 'access-lens-save') {
    (async () => {
      const policy = accessLensFeatures.policy(await accessLensSettings.read(), message.report.pagePath);
      if (policy.excluded) return { error: 'This page is excluded in Settings. Remove its exclusion before saving.' };
      const response = await accessLensSettings.saveRecoverable(message.report, message.decisionsChanged ? false : message.automatic === true, message.filename, message.metadata, false, message.decisionsChanged === true);
      if (!response.skipped && !response.download && message.metadata?.site) await accessLensSettings.sitemap(message.metadata.site, { ...message.metadata, status: response.saved ? 'saved' : response.queued ? 'queued' : 'failed' });
      return response;
    })()
      .then(respond, error => respond(accessLensSettings.saveError(error)));
  } else return;
  return true;
});
chrome.action.onClicked.addListener(async (tab) => {
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['vendor/axe.min.js', 'inspection.js', 'checks.js', 'export.js', 'workflow.js', 'features.js', 'automation.js', 'contrast.js', 'state-contrast.js', 'keyboard.js', 'dialog.js', 'content.js'] });
    await chrome.action.setBadgeText({ tabId: tab.id, text: '' });
  } catch (error) {
    console.warn('Access Lens could not open on this page.');
    await chrome.action.setBadgeText({ tabId: tab.id, text: '!' });
    await chrome.action.setBadgeBackgroundColor({ tabId: tab.id, color: '#b42335' });
    await chrome.action.setTitle({ tabId: tab.id, title: 'Cannot analyze this page. Open a regular website; browser settings and store pages are restricted.' });
  }
});
let menuRefresh = Promise.resolve();
function refreshMenu() {
  menuRefresh = menuRefresh.catch(() => {}).then(async () => {
    if (!chrome.contextMenus) return;
    await chrome.contextMenus.removeAll();
    const checked = Boolean((await accessLensSettings.read()).paused);
    await new Promise((resolve, reject) => {
      chrome.contextMenus.create({ id: 'access-lens-pause', title: 'Pause background scans', contexts: ['action'], type: 'checkbox', checked }, () => {
        const error = chrome.runtime.lastError;
        if (error) reject(new Error(error.message)); else resolve();
      });
    });
  });
  return menuRefresh;
}
async function ensureRecoveryAlarm() {
  if (chrome.alarms && !await chrome.alarms.get('access-lens-recovery')) await chrome.alarms.create('access-lens-recovery', { periodInMinutes: 1 });
}
async function recoverQueue(explicit = false) {
  const result = await accessLensSettings.flushQueue(explicit);
  if (result.saved) await accessLensAutoMode.retry();
  return result;
}
chrome.alarms?.onAlarm.addListener(alarm => { if (alarm.name === 'access-lens-recovery') recoverQueue().catch(() => {}); });
chrome.contextMenus?.onClicked.addListener(async info => {
  if (info.menuItemId !== 'access-lens-pause') return;
  const settings = await accessLensSettings.read();
  await accessLensSettings.write({ ...settings, paused: info.checked });
  await accessLensAutoMode.retry();
});
chrome.runtime.onInstalled?.addListener(async () => {
  await ensureRecoveryAlarm(); await refreshMenu();
  await restoreBrowsing(true);
});
async function restoreBrowsing(retry = false) {
  try { await (retry ? accessLensAutoMode.retry() : accessLensAutoMode.restore()); }
  catch { console.warn('Access Lens could not restore browsing scans.'); }
}
chrome.runtime.onStartup?.addListener(() => { ensureRecoveryAlarm().catch(() => {}); restoreBrowsing(true); });
const browsingReady = restoreBrowsing();
ensureRecoveryAlarm().catch(() => {});
refreshMenu().catch(() => {});



