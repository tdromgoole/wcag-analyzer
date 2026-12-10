const { test, expect } = require('@playwright/test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { webcrypto: crypto } = require('node:crypto');
const filename = `access-lens-${'a'.repeat(64)}.json`;
const sender = { tab: { id: 7 }, frameId: 0, documentId: 'document-one', url: 'http://127.0.0.1:4178/' };
const report = () => ({ schemaVersion: '2.1', privacy: { mode: 'content-free' }, scanId: crypto.randomUUID(), pagePath: sender.url,
  scannedAt: new Date(Date.now() - 1000).toISOString(), completeness: { status: 'completed-for-scope' },
  results: { violations: [], incomplete: [], passes: [], inapplicable: [] },
  supplementalChecks: { recordedAt: new Date().toISOString(), checks: [] } });

function worker(cdp, options = {}) {
  const callbacks = {}, snapshots = [], commands = [];
  let attaches = 0, detaches = 0;
  const context = vm.createContext({ crypto, URL, setTimeout: (fn, ms) => { options.timer?.(fn, ms); return setTimeout(fn, ms); }, clearTimeout, TextEncoder, structuredClone,
    accessLensSettings: { read: async () => ({}), auditor: async () => null, failure: code => new Error(code) },
    chrome: { permissions: { contains: async () => true }, debugger: {
      attach: async () => { attaches++; if (options.attachError) throw new Error('PRIVATE_DRIVER_ERROR'); },
      detach: async () => { detaches++; },
      sendCommand: async (target, method, params) => { commands.push(method); return options.send ? options.send(method, params, cdp) : cdp.send(method, params); },
      onDetach: { addListener(fn) { callbacks.detach = fn; } }, onEvent: { addListener(fn) { callbacks.event = fn; } }
    } } });
  for (const file of ['export.js', 'workflow.js', 'features.js', 'recovery.js', 'control-discovery-background.js']) vm.runInContext(fs.readFileSync(path.resolve(file), 'utf8'), context);
  context.accessLensSettings.retainSnapshot = async (value, key) => { if (!/^access-lens-[a-f0-9]{64}\.json$/.test(key)) throw new Error(); snapshots.push(structuredClone(context.accessLensSettings.normalizeEvidence(value))); };
  return { context, driver: context.accessLensControlDiscoveryDriver, callbacks, snapshots, commands, get attaches() { return attaches; }, get detaches() { return detaches; } };
}

test('explicit discovery finds direct and shadow listeners without activating controls or persisting private metadata', async ({ page }) => {
  await page.goto(sender.url);
  await page.setContent('<main><div id="PRIVATE_ID" class="PRIVATE_CLASS">PRIVATE_TEXT</div><div id="shadow"></div><div hidden id="hidden">Hidden</div><div id="access-lens-extension"></div></main>');
  await page.evaluate(() => {
    window.activations = 0;
    document.querySelector('#PRIVATE_ID').addEventListener('click', () => activations++);
    document.querySelector('#hidden').addEventListener('click', () => activations++);
    const root = document.querySelector('#shadow').attachShadow({ mode: 'open' }); root.innerHTML = '<div>PRIVATE_SHADOW</div>';
    root.firstChild.addEventListener('pointerdown', () => activations++);
    const inspector = document.querySelector('#access-lens-extension').attachShadow({ mode: 'open' }); inspector.innerHTML = '<button>Inspector</button>'; inspector.firstChild.addEventListener('click', () => activations++);
    document.addEventListener('click', () => activations++);
  });
  const cdp = await page.context().newCDPSession(page), app = worker(cdp);
  try {
    const result = await app.driver.handle({ action: 'run', filename, report: report() }, sender);
    expect(result.error).toBeUndefined();
    expect(result.check).toMatchObject({ status: 'limited', delegatedListeners: true, reviewRequired: true, completeEnumeration: false });
    expect(result.check.observations).toHaveLength(2);
    expect(result.check.observations.some(node => node.target.length === 2 && node.measurements.pointerListener)).toBe(true);
    expect(await page.evaluate(() => activations)).toBe(0);
    expect(JSON.stringify([result, app.snapshots])).not.toMatch(/PRIVATE_|scriptId|lineNumber|columnNumber|function\s*\(/);
    expect(app.snapshots).toHaveLength(2); expect(app.detaches).toBe(1); expect(app.driver.session).toBeNull();
    expect(app.commands).toContain('Runtime.releaseObjectGroup'); expect(app.commands.some(method => method.startsWith('Input.'))).toBe(false);
  } finally { await cdp.detach(); }
});

test('discovery caps candidates and rendered elements while disclosing frame and delegation limits', async ({ page }) => {
  await page.goto(sender.url); await page.setContent('<main></main><iframe title="Excluded frame" src="about:blank"></iframe>');
  await page.evaluate(() => {
    for (let index = 0; index < 120; index++) { const node = document.createElement('div'); node.textContent = 'Synthetic action'; node.addEventListener('click', () => {}); document.querySelector('main').append(node); }
  });
  const cdp = await page.context().newCDPSession(page), app = worker(cdp);
  try {
    const result = await app.driver.handle({ action: 'run', filename, report: report() }, sender);
    expect(result.check).toMatchObject({ status: 'limited', truncated: true, framesPresent: true });
    expect(result.check.observations).toHaveLength(100);
    await page.evaluate(() => { for (let i = 0; i < 600; i++) { const node = document.createElement('p'); node.textContent = 'Another element'; document.body.append(node); } });
    const collected = await page.evaluate(`(function ${app.driver.collect.toString()})()`);
    expect(collected.targets).toHaveLength(500); expect(collected.truncated).toBe(true);
  } finally { await cdp.detach(); }
});

for (const reason of ['stopped-by-user','page-navigated','driver-disconnected','time-limit']) {
  test(`discovery preserves incomplete evidence and releases ownership after ${reason}`, async ({ page }) => {
    await page.goto(sender.url); let reached; const ready = new Promise(resolve => { reached = resolve; });
    const cdp = await page.context().newCDPSession(page);
    let timeout;
    const app = worker(cdp, { timer: (fn, ms) => { if (ms === 15000) timeout = fn; }, send: async (method, params, driver) => {
      if (method === 'DOMDebugger.getEventListeners') { reached(); return new Promise(() => {}); }
      return driver.send(method, params);
    } });
    try {
      const pending = app.driver.handle({ action: 'run', filename, report: report() }, sender);
      await ready;
      expect((await app.driver.handle({ action: 'run' }, sender)).error).toContain('running');
      await app.driver.handle({ action: 'cancel' }, { ...sender, documentId: 'wrong-document' }); expect(app.driver.session.reason).toBeUndefined();
      if (reason === 'page-navigated') app.callbacks.event({ tabId: 7 }, 'Page.navigatedWithinDocument', {});
      else if (reason === 'driver-disconnected') app.callbacks.detach({ tabId: 7 });
      else if (reason === 'time-limit') { expect(typeof timeout).toBe('function'); timeout(); }
      else await app.driver.handle({ action: 'cancel' }, sender);
      const result = await pending;
      expect(result.check).toMatchObject({ status: 'interrupted', reason, inspectedElements: 0, observations: [] });
      expect(app.snapshots).toHaveLength(2); expect(app.driver.session).toBeNull();
      const coverage = app.context.accessLensWorkflow.coverage(app.snapshots[1]);
      expect(coverage.criteria.find(item => item.id === '2.1.1').status).toBe('needs-review');
    } finally { await cdp.detach(); }
  });
}

test('discovery rejects wrong pages, unsupported actions, keyboard contention and attachment failures without detaching another owner', async () => {
  const app = worker(null, { attachError: true });
  expect((await app.driver.handle({ action: 'arbitrary-command' }, sender)).error).toContain('Unsupported');
  expect((await app.driver.handle({ action: 'run', filename, report: { ...report(), pagePath: 'https://elsewhere.test/' } }, sender)).error).toContain('Scan');
  app.context.accessLensKeyboardDriver = { session: {} };
  expect((await app.driver.handle({ action: 'run', filename, report: report() }, sender)).error).toContain('running');
  app.context.accessLensKeyboardDriver.session = null;
  expect((await app.driver.handle({ action: 'run', filename, report: report() }, sender)).error).toContain('Could not start');
  expect(app.attaches).toBe(1); expect(app.detaches).toBe(0); expect(app.driver.session).toBeNull();
});

test('discovery evidence validation rejects source metadata, unsafe locators and cross-scan evidence', () => {
  const app = worker(null), source = report(), time = new Date().toISOString();
  const check = { id: 'listener-interaction', name: 'Additional control discovery', runId: crypto.randomUUID(), scanId: source.scanId, recordedAt: time, finishedAt: time,
    status: 'completed-for-scope', reason: 'scope-inspected', criteria: ['2.1.1','2.1.2','2.4.3','2.4.7','2.4.11','2.5.1','2.5.2','2.5.7'], inspectedElements: 1,
    observations: [{ target: ['div:nth-child(1)'], measurements: { clickListener: true, pointerListener: false, touchListener: false, keyboardListener: false } }],
    truncated: false, delegatedListeners: false, framesPresent: false, reviewRequired: true, completeEnumeration: false, attribution: null };
  source.supplementalChecks.checks = [check];
  expect(() => app.context.accessLensSettings.normalizeEvidence(source)).not.toThrow();
  for (const mutate of [item => { item.scriptId = 'PRIVATE_SOURCE'; }, item => { item.observations[0].target = ['#PRIVATE_ID']; }, item => { item.scanId = crypto.randomUUID(); }, item => { item.completeEnumeration = true; }]) {
    const copy = structuredClone(source); mutate(copy.supplementalChecks.checks[0]); expect(() => app.context.accessLensSettings.normalizeEvidence(copy)).toThrow();
  }
});

test('discovery stops when navigation occurred before debugger event observation began', async () => {
  const app = worker(null, { send: async method => method === 'Page.getFrameTree' ? { frameTree: { frame: { url: 'https://changed.test/?PRIVATE_QUERY' } } } : {} });
  const result = await app.driver.handle({ action: 'run', filename, report: report() }, sender);
  expect(result.check).toMatchObject({ status: 'interrupted', reason: 'page-navigated', inspectedElements: 0 });
  expect(app.commands).not.toContain('Runtime.evaluate'); expect(app.detaches).toBe(1);
  expect(JSON.stringify(app.snapshots)).not.toContain('PRIVATE_QUERY');
});

test('discovery freshness and limited zero-candidate evidence survive saved projection and compact history', async ({ page }) => {
  await page.goto(sender.url);
  for (const file of ['export.js','workflow.js','features.js','save-settings.js','recovery.js','compact-evidence.js']) await page.addScriptTag({ path: path.resolve(file) });
  const result = await page.evaluate(async filename => {
    const now = Date.now(), at = offset => new Date(now + offset).toISOString();
    const report = { schemaVersion: '2.1', privacy: { mode: 'content-free' }, scanId: crypto.randomUUID(), pagePath: location.href, scannedAt: at(-3000), completeness: { status: 'completed-for-scope' },
      results: { violations: [], incomplete: [], passes: [], inapplicable: [] }, manualChecks: { '2.1.1': { status: 'pass', checkedAt: at(-2000) } },
      supplementalChecks: { recordedAt: at(-3000), checks: [] } };
    const check = { id: 'listener-interaction', name: 'Additional control discovery', runId: crypto.randomUUID(), scanId: report.scanId, recordedAt: at(-1500), finishedAt: at(-1000),
      status: 'interrupted', reason: 'stopped-by-user', criteria: ['2.1.1','2.1.2','2.4.3','2.4.7','2.4.11','2.5.1','2.5.2','2.5.7'], inspectedElements: 0, observations: [],
      truncated: false, delegatedListeners: false, framesPresent: false, reviewRequired: true, completeEnumeration: false, attribution: null };
    report.supplementalChecks.checks.push(check);
    const status = input => accessLensWorkflow.coverage(input).criteria.find(item => item.id === '2.1.1').status;
    const stale = status(report); report.manualChecks['2.1.1'].checkedAt = at(0);
    const limited = status(report), projected = accessLensFeatures.reportEvidence(report, filename).report;
    await accessLensSettings.retainSnapshot(report, filename);
    const bundle = await accessLensSettings.compactEvidence(), expanded = await accessLensSettings.expandCompactBundle(bundle);
    return { stale, limited, saved: status(projected), restored: expanded[0].report.supplementalChecks.checks[0], original: check, events: bundle.events };
  }, filename);
  expect(result.stale).toBe('needs-revalidation'); expect(result.limited).toBe('scope-limited'); expect(result.saved).toBe('scope-limited'); expect(result.restored).toEqual(result.original);
  expect(result.events.find(event => event.eventType === 'control-discovery-evidence-preserved')).toMatchObject({ runId: result.original.runId, status: 'interrupted', candidates: 0, completeEnumeration: false });
});

test('keyboard cleanup keeps debugger ownership until detach completes and rejects discovery overlap', async () => {
  let releaseDetach, enteredDetach;
  const waiting = new Promise(resolve => { enteredDetach = resolve; });
  const app = worker(null);
  app.context.chrome.debugger.detach = async () => { enteredDetach(); await new Promise(resolve => { releaseDetach = resolve; }); };
  app.context.accessLensSettings.write = async () => {};
  vm.runInContext(fs.readFileSync(path.resolve('keyboard-background.js'), 'utf8'), app.context);
  const keyboard = app.context.accessLensKeyboardDriver;
  keyboard.session = { tabId: 7, token: 'synthetic', attached: true };
  const ending = keyboard.end('stopped-by-user'); await waiting;
  expect((await app.driver.handle({ action: 'run', filename, report: report() }, sender)).error).toContain('running');
  releaseDetach(); await ending; expect(keyboard.session).toBeNull();
  app.driver.session = { tabId: 7 };
  expect((await keyboard.handle({ action: 'begin', filename }, sender)).error).toContain('discovery');
});

test('inspector runs initial discovery, supports explicit retries and cancels without changing scans', async ({ page }) => {
  await page.goto(sender.url);
  const cdp = await page.context().newCDPSession(page), app = worker(cdp);
  let calls = 0;
  await page.exposeFunction('discoveryBridge', async message => { if (message.action === 'run') calls++; return app.driver.handle(message, sender); });
  await page.evaluate(() => {
    window.saved = [];
    window.chrome = { runtime: { id: 'synthetic-extension', sendMessage: async message => {
      if (message.type === 'access-lens-debugger-ready') return {ready:true};
      if (message.type === 'access-lens-control-discovery') return discoveryBridge(message);
      if (message.type === 'access-lens-save') { saved.push(structuredClone(message)); return { skipped: true }; }
      if (message.type === 'access-lens-history') return { enabled: false };
      return {};
    } } };
    document.querySelector('main').addEventListener('click', () => {});
  });
  try {
    for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','checks.js','export.js','workflow.js','features.js','content.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
    const ui = page.locator('#access-lens-extension'); await expect(ui.locator('#export')).toBeEnabled(); expect(calls).toBe(1);
    await ui.locator('#viewSelect').selectOption('Additional checks'); await ui.locator('#runControlDiscovery').click();
    await expect(ui.locator('#runControlDiscovery')).toBeEnabled(); expect(calls).toBe(2);
    await expect(ui.locator('[data-check="listener-interaction"]')).toHaveCount(1);
    const saved = await page.evaluate(() => window.saved.at(-1));
    expect(saved.decisionsChanged).toBe(true); expect(saved.report.supplementalChecks.checks.find(check => check.id === 'listener-interaction').observations.length).toBeGreaterThan(0);
    const scanId = saved.report.scanId;
    let reached; const ready = new Promise(resolve => { reached = resolve; });
    app.context.chrome.debugger.sendCommand = async (target, method, params) => { if (method === 'DOMDebugger.getEventListeners') { reached(); return new Promise(() => {}); } return cdp.send(method, params); };
    await ui.locator('#runControlDiscovery').click(); await ready; await ui.locator('#cancelControlDiscovery').click();
    await expect(ui.locator('#runControlDiscovery')).toBeEnabled();
    const canceled = await page.evaluate(() => window.saved.at(-1).report);
    expect(canceled.scanId).toBe(scanId); expect(canceled.supplementalChecks.checks.find(check => check.id === 'listener-interaction')).toMatchObject({ status: 'interrupted', reason: 'stopped-by-user' });
    await ui.locator('[data-check="listener-interaction"]').evaluate(element => { element.open = true; element.scrollIntoView(); });
    await page.screenshot({ path: 'test-results/control-discovery-inspector.png' });
  } finally { await cdp.detach(); }
});

test('global listener inventory detects keyboard and motion registrations without source capture, sensor access or injected input',async({page})=>{
 await page.goto(sender.url);await page.setContent('<main>PRIVATE_CONTENT</main>');
 await page.evaluate(()=>{window.eventsActivated=0;window.addEventListener('devicemotion',()=>{});window.addEventListener('deviceorientation',()=>{});document.addEventListener('keydown',()=>eventsActivated++);});
 const cdp=await page.context().newCDPSession(page),app=worker(cdp);
 try{
  const result=await app.driver.handle({action:'inventory',filename,report:report()},sender);
  expect(result.error).toBeUndefined();expect(result.inventory).toMatchObject({status:'completed-for-scope',motionListenerCount:1,orientationListenerCount:1});expect(result.inventory.keyboardListenerCount).toBeGreaterThanOrEqual(1);
  expect(JSON.stringify(result)).not.toMatch(/PRIVATE_|scriptId|handler|function/);expect(app.commands.some(method=>method.startsWith('Input.')||method.startsWith('Sensor.'))).toBe(false);
  expect(await page.evaluate(()=>eventsActivated)).toBe(0);expect(app.detaches).toBe(1);expect(app.driver.session).toBeNull();
 }finally{await cdp.detach();}
});
