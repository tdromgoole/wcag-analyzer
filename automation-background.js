// Page labels are compared in a bounded, volatile cache, never written to disk.
globalThis.accessLensAutomationStore = {
  pageSets: new Map(),
  safePath(value, origin) { const url = new URL(value); if (url.origin !== origin) throw new Error(); return url.origin + url.pathname; },
  async compare(message, sender) {
    const pattern = message.pattern, origin = new URL(sender.url).origin;
    if (!pattern || Object.keys(pattern).some(key => !['pagePath','title','language','navigation','help','headings','truncated'].includes(key)) ||
      typeof pattern.title !== 'string' || pattern.title.length > 200 || typeof pattern.language !== 'string' || pattern.language.length > 80 ||
      !Array.isArray(pattern.navigation) || pattern.navigation.length > 200 || !Array.isArray(pattern.help) || pattern.help.length > 30 ||
      !Array.isArray(pattern.headings) || pattern.headings.length > 100 || pattern.headings.some(level => !Number.isInteger(level) || level < 1 || level > 6)) throw new Error();
    for (const item of [...pattern.navigation, ...pattern.help]) if (!item || Object.keys(item).some(key => !['destination','name','region'].includes(key)) ||
      typeof item.name !== 'string' || item.name.length > 200 || typeof item.destination !== 'string' || item.destination.length > 4000 || item.region && !['header','footer','nav','aside','main','other'].includes(item.region)) throw new Error();
    const pagePath = this.safePath(pattern.pagePath, origin);
    if (pagePath !== this.safePath(sender.url, origin)) throw new Error();
    if (!this.pageSets.has(origin)) { if (this.pageSets.size >= 30) this.pageSets.delete(this.pageSets.keys().next().value); this.pageSets.set(origin, new Map()); }
    const pages = this.pageSets.get(origin), prior = [...pages.entries()].filter(([path]) => path !== pagePath).map(([, value]) => value);
    const structure = value => JSON.stringify(value.navigation.map(item => item.destination));
    const names = value => new Map(value.navigation.map(item => [item.destination, item.name]));
    const currentNames = names(pattern), measurements = { pagesCompared: prior.length, navigationDifferences: 0, identificationDifferences: 0, helpDifferences: 0, headingDifferences: 0,
      titleRepeated: prior.some(page => pattern.title && pattern.title === page.title), pageTitlePresent: Boolean(pattern.title), languagePresent: Boolean(pattern.language) };
    for (const page of prior) {
      if (structure(page) !== structure(pattern)) measurements.navigationDifferences++;
      if ([...names(page)].some(([path, name]) => currentNames.has(path) && currentNames.get(path) !== name)) measurements.identificationDifferences++;
      if (JSON.stringify(page.help) !== JSON.stringify(pattern.help)) measurements.helpDifferences++;
      if (JSON.stringify(page.headings) !== JSON.stringify(pattern.headings)) measurements.headingDifferences++;
    }
    if (!pages.has(pagePath) && pages.size >= 100) pages.delete(pages.keys().next().value);
    pages.set(pagePath, structuredClone(pattern));
    const now = new Date().toISOString();
    return { check: { id: 'page-set-comparison', name: 'Selected-page consistency comparison', criteria: ['2.4.2','2.4.5','3.2.3','3.2.4','3.2.6'], recordedAt: now, finishedAt: now,
      status: prior.length && !pattern.truncated ? 'completed-for-scope' : 'limited', reason: 'session-only-selected-pages-differences-need-contextual-review',
      reviewRequired: true, completeEnumeration: false, truncated: Boolean(pattern.truncated), observations: [{ target: ['html:nth-child(1)'], measurements }] } };
  },
  async journey(message, sender) {
    const origin = new URL(sender.url).origin, pagePath = this.safePath(sender.url, origin);
    return navigator.locks.request('access-lens-journey', async () => {
      let state = await accessLensSettings.read('process-journey');
      const belongs = () => state.tabId === sender.tab.id && state.origin === origin;
      const archive = async value => {
        if (!value.id || !value.steps?.length) return;
        const history = await accessLensSettings.read('process-journey-history'); history.entries ||= {};
        if (!history.entries[value.id] && Object.keys(history.entries).length >= 20) throw new Error();
        history.entries[value.id] = value; await accessLensSettings.write(history, 'process-journey-history');
      };
      if (message.action === 'status') return { journey: belongs() ? state : null };
      if (message.action === 'list') {
        const history = await accessLensSettings.read('process-journey-history');
        return { journey: belongs() ? state : null, saved: Object.values(history.entries || {}).filter(item => item.origin === origin && item.id !== state.id).map(item => ({ id: item.id, startedAt: item.startedAt, steps: item.steps.length })) };
      }
      if (message.action === 'start') {
        if (state.active || state.replaying) throw new Error();
        await archive(state);
        state = { schemaVersion: '1.0', reportType: 'approved-process-journey', id: crypto.randomUUID(), tabId: sender.tab.id, origin, active: true, replaying: false, startedAt: new Date().toISOString(), steps: [] };
      } else if (message.action === 'select') {
        if (state.active || state.replaying) throw new Error();
        const selected = (await accessLensSettings.read('process-journey-history')).entries?.[message.selectedId];
        if (!selected || selected.origin !== origin) throw new Error();
        await archive(state); state = { ...selected, tabId: sender.tab.id, active: false, replaying: false };
      } else {
        if (!belongs() || !state.id || message.id !== state.id) throw new Error();
        if (message.action === 'stop') { state.active = false; state.replaying = false; state.finishedAt = new Date().toISOString(); }
        else if (message.action === 'replay') { if (state.active || !state.steps.length) throw new Error(); state.replaying = true; state.replayIndex = 0; }
        else if (message.action === 'advance') { if (!state.replaying) throw new Error(); state.replayIndex++; if (state.replayIndex >= state.steps.length) state.replaying = false; }
        else if (message.action === 'checkpoint') {
          if (!/^access-lens-[a-f0-9]{64}\.json$/.test(message.filename || '') || !state.steps.some(step => step.id === message.stepId) ||
            !Object.values(await accessLensSettings.retainedSnapshots()).some(entry => entry.filename === message.filename && entry.report.scanId === message.scanId)) throw new Error();
          state.replayEvidence ||= []; if (state.replayEvidence.length >= 100) throw new Error();
          state.replayEvidence.push({ stepId: message.stepId, filename: message.filename, scanId: message.scanId, at: new Date().toISOString() });
        }
        else if (message.action === 'record') {
          if (!state.active || state.steps.length >= 100 || !['activate','manual-input','navigation','scan'].includes(message.kind)) throw new Error();
          const step = { id: crypto.randomUUID(), action: message.kind, pagePath, at: new Date().toISOString() };
          if (['activate','manual-input'].includes(message.kind)) step.target = accessLensElementReviews([{ reviewId: step.id, scanId: state.id, target: message.target, status: 'not-tested', checkedAt: step.at, attribution: null }])[0].target;
          if (message.kind === 'scan') {
            if (!/^[a-f0-9-]{36}$/i.test(message.scanId || '') || !/^access-lens-[a-f0-9]{64}\.json$/.test(message.filename || '')) throw new Error();
            if (!Object.values(await accessLensSettings.retainedSnapshots()).some(entry => entry.filename === message.filename && entry.report.scanId === message.scanId)) throw new Error();
            step.scanId = message.scanId; step.filename = message.filename;
          }
          const previous = state.steps.at(-1);
          if (!(previous?.action === step.action && previous.pagePath === pagePath && ['manual-input','navigation'].includes(step.action) && JSON.stringify(previous.target) === JSON.stringify(step.target))) state.steps.push(step);
        } else if (message.action === 'activate') {
          const step = state.steps[state.replayIndex];
          if (!state.replaying || message.approved !== true || step?.action !== 'activate' || step.pagePath !== pagePath || message.stepId !== step.id) throw new Error();
          const begin = await accessLensStateContrastDriver.handle({ action: 'begin', target: step.target }, sender);
          if (!begin.token) throw new Error();
          // Consume approval before dispatch. An interrupted response must never
          // offer to repeat a potentially committed application action.
          state.replayIndex++; state.lastAttemptedStep = step.id;
          if (state.replayIndex >= state.steps.length) state.replaying = false;
          await accessLensSettings.write(state, 'process-journey');
          try { const result = await accessLensStateContrastDriver.handle({ action: 'approved-activate', token: begin.token }, sender, true); if (result.error) throw new Error(); }
          finally { await accessLensStateContrastDriver.end(); }
        } else throw new Error();
      }
      await accessLensSettings.write(state, 'process-journey'); return { journey: state };
    });
  }
};

// A recorded process may span documents. Resume only the selected tab and origin.
chrome.tabs.onUpdated.addListener((tabId, change, tab) => {
  if (change.status !== 'complete') return;
  (async () => {
    const state = await accessLensSettings.read('process-journey');
    if (state.tabId !== tabId || !(state.active || state.replaying)) return;
    if (!tab.url || state.origin !== new URL(tab.url).origin) {
      await navigator.locks.request('access-lens-journey', async () => {
        const current = await accessLensSettings.read('process-journey'); if (current.id !== state.id) return;
        await accessLensSettings.write({ ...current, active: false, replaying: false, finishedAt: new Date().toISOString(), reason: 'left-recorded-origin' }, 'process-journey');
      }); return;
    }
    if (!await chrome.permissions.contains({ origins: [state.origin + '/*'] })) return;
    const [existing] = await chrome.scripting.executeScript({ target: { tabId }, func: () => Boolean(globalThis.__accessLens || document.getElementById('access-lens-extension')) });
    if (existing?.result) return;
    await chrome.scripting.executeScript({ target: { tabId }, files: ['vendor/axe.min.js','inspection.js','checks.js','export.js','workflow.js','features.js','automation.js','contrast.js','state-contrast.js','keyboard.js','dialog.js','content.js'] });
  })().catch(() => {});
});
chrome.tabs.onRemoved?.addListener(tabId => {
  navigator.locks.request('access-lens-journey', async () => {
    const state = await accessLensSettings.read('process-journey'); if (state.tabId !== tabId || !(state.active || state.replaying)) return;
    await accessLensSettings.write({ ...state, active: false, replaying: false, finishedAt: new Date().toISOString(), reason: 'selected-tab-closed' }, 'process-journey');
  }).catch(() => {});
});
