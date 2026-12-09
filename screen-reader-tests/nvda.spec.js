const { nvdaTest: test } = require('@guidepup/playwright');
const { expect } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const { WindowsKeyCodes, WindowsModifiers } = require('@guidepup/guidepup');
const manifest = require('../laboratory/manifest.json');
const os = require('node:os');
const path = require('node:path');
const { fixtureForeground } = require('./support/foreground-window');
const { observeStatusWindow } = require('./support/status-window');
const { compareSpeech, snapshotFixture, scenarios } = require('./support/speech-comparison');

// Bound every external keyboard capture without nesting queued NVDA commands.
async function captureReadingAction(page, nvda) {
  let timer;
  try {
    const result = await Promise.race([
      nvda.capture(async () => { await page.keyboard.press('ArrowDown'); await page.waitForTimeout(700); }, { capture: true }),
      new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('CAPTURE_TIMEOUT')), 20000); })
    ]);
    if (typeof result?.spokenPhrase !== 'string') throw new Error('CAPTURE_INACTIVE');
    return result.spokenPhrase;
  } finally { clearTimeout(timer); }
}

// Session-only settings: the vendor image selects a OneCore voice that is not
// installed on every Windows machine. eSpeak ships with this portable NVDA.
test.use({ nvdaStartOptions: { capture: true, settings: {
  speech: { synth: 'espeak', espeak: { voice: 'en', rate: 30 } },
  general: { language: 'en', loggingLevel: 'INFO' },
  development: { enableScratchpadDir: true },
  speechViewer: { showSpeechViewerAtStartup: false },
  vision: { NVDAHighlighter: { enabled: false } }
} } });

async function focusFixture(page, nvda, testInfo) {
  await page.bringToFront();
  const runtime = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-Command', '$relayConnections = @(Get-NetTCPConnection -LocalPort 6837 -State Listen -ErrorAction Stop); $relayProcess = Get-Process -Id ($relayConnections.OwningProcess | Select-Object -Unique); [pscustomobject]@{ addresses = @($relayConnections.LocalAddress); productVersion = $relayProcess.MainModule.FileVersionInfo.ProductVersion; fileVersion = $relayProcess.MainModule.FileVersionInfo.FileVersion } | ConvertTo-Json -Compress'], { encoding: 'utf8', windowsHide: true }));
  expect(runtime.addresses.length > 0 && runtime.addresses.every(address => ['127.0.0.1', '::1'].includes(address)), 'NVDA automation relay must bind only to loopback').toBe(true);
  expect(runtime.productVersion, 'The pinned NVDA binary must own the relay').toBe('2026.3');
  const browserSession = await page.context().browser().newBrowserCDPSession();
  let browserProcessId;
  try { browserProcessId = (await browserSession.send('SystemInfo.getProcessInfo')).processInfo.find(item => item.type === 'browser')?.id; }
  finally { await browserSession.detach(); }
  expect(Number.isSafeInteger(browserProcessId) && browserProcessId > 0, 'The launched browser process must be identified').toBe(true);
  let foregroundMatches = false;
  const focusObservations = [];
  for (let attempt = 0; attempt < 4; attempt++) {
    const expectedTitle = await page.title();
    const native = fixtureForeground(expectedTitle, { browserProcessId, activate: true });
    if (native.matchesExpectedTitle) {
      await nvda.perform(nvda.keyboardCommands.reportTitle);
      const phrase = await nvda.lastSpokenPhrase();
      foregroundMatches = phrase.includes(expectedTitle);
      focusObservations.push({ attempt: attempt + 1, native, exactTitleMatch: foregroundMatches, emptySpeech: !phrase, documentFocused: await page.evaluate(() => document.hasFocus()) });
    } else focusObservations.push({ attempt: attempt + 1, native, exactTitleMatch: false });
    if (foregroundMatches) break;
    await page.waitForTimeout(250);
  }
  let manualFocusUsed = false;
  if (!foregroundMatches && process.env.ACCESS_LENS_NVDA_MANUAL_FOCUS === '1') {
    console.log('Click the laboratory Chrome window to continue. Manual focus is bounded to 60 seconds.');
    const deadline = Date.now() + 60000;
    while (!foregroundMatches && Date.now() < deadline) {
      const expectedTitle = await page.title();
      const native = fixtureForeground(expectedTitle, { browserProcessId });
      if (native.matchesExpectedTitle) {
        await nvda.perform(nvda.keyboardCommands.reportTitle);
        foregroundMatches = (await nvda.lastSpokenPhrase()).includes(expectedTitle);
        if (foregroundMatches) manualFocusUsed = true;
      }
      if (!foregroundMatches) await page.waitForTimeout(250);
    }
    focusObservations.push({ manualFocusRequested: true, nativeAndSpokenTitleVerified: foregroundMatches });
  }
  if (!foregroundMatches && testInfo) await testInfo.attach('sanitized-foreground-observations', { contentType: 'application/json', body: Buffer.from(JSON.stringify(focusObservations)) });
  expect(foregroundMatches, 'The exact laboratory window must have foreground focus; another Chrome window is insufficient').toBe(true);
  await page.getByRole('link', { name: 'Return to laboratory', exact: true }).focus();
  await nvda.perform(nvda.keyboardCommands.exitFocusMode, { capture: false });
  await nvda.clearSpokenPhraseLog();
  return { ...runtime, browserProcessId, manualFocusUsed };
}

async function evidence(page, nvda, testInfo, runtime, caseId, speech, expected, observations = {}) {
  const observedSpeechSnippets = expected.map(text => {
    const index = speech.toLowerCase().indexOf(text.toLowerCase());
    return index < 0 ? null : speech.slice(index, index + text.length);
  }).filter(Boolean);
  await testInfo.attach('real-nvda-evidence', { contentType: 'application/json', body: Buffer.from(JSON.stringify({
    evidenceType: 'real-nvda-automation', caseId, observedSpeechSnippets, expectedMatches: expected.length,
    nvdaVersion: runtime.productVersion, nvdaFileVersion: runtime.fileVersion, nvdaAssetVersion: nvda.version,
    guidepupVersion: require('@guidepup/guidepup/package.json').version,
    browser: testInfo.project.name, browserVersion: page.context().browser().version(), windowsVersion: os.release(),
    observedAt: new Date().toISOString(), fixtureVersion: manifest.fixtureVersion, relay: 'loopback-only',
    observations,
    limitations: ['Synthetic fixture assertions only; not whole-criterion or human-review certification.']
  })) });
}

test('real NVDA identifies wizard stages and the named manual check selector',async({page,nvda},testInfo)=>{
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/images/pass.html');
  const runtime=await focusFixture(page,nvda,testInfo);
  for(const file of [require.resolve('axe-core/axe.min.js'),...['checks.js','inspection.js','export.js','workflow.js','features.js','content.js'].map(file=>path.resolve(file))])await page.addScriptTag({path:file});
  const ui=page.locator('#access-lens-extension');await expect(ui.locator('#export')).toBeEnabled();
  const observed=[];
  const report=async(expected)=>{await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);const spoken=await nvda.lastSpokenPhrase();expect(spoken.toLowerCase()).toContain(expected.toLowerCase());observed.push(spoken);};
  await ui.getByRole('button',{name:'Use current scan',exact:true}).focus();await report('Use current scan');
  await nvda.act();await expect(ui.locator('#wizardHeading')).toBeFocused();await report('Detected issues');
  await ui.getByRole('button',{name:'Continue to manual checks',exact:true}).focus();await nvda.act();
  await expect(ui.locator('#wizardHeading')).toBeFocused();await report('Manual checks');
  await ui.locator('#wizardCheck').focus();await report('Check');
  await evidence(page,nvda,testInfo,runtime,'wizard-stage-and-check-navigation',observed.join('. '),['Use current scan','Detected issues','Manual checks','Check'],{nativeActivation:true,focusRestoredToStageHeading:true});
});

test('real NVDA reads the local laboratory heading', async ({ page, nvda }, testInfo) => {
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/images/pass.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Image with a contextual alternative');
  const runtime = await focusFixture(page, nvda, testInfo);
  let phrase = '';
  const observations = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    await nvda.nextHeading();
    phrase = await nvda.lastSpokenPhrase();
    observations.push({ empty: !phrase, length: phrase.length, expectedHeading: /Image with a contextual alternative/i.test(phrase), noNextHeading: /no next heading/i.test(phrase), headingMentioned: /heading/i.test(phrase) });
    if (/Image with a contextual alternative/i.test(phrase)) break;
  }
  expect(/Image with a contextual alternative/i.test(phrase), `NVDA must report the synthetic fixture heading; sanitized observations: ${JSON.stringify(observations)}`).toBe(true);
  await evidence(page, nvda, testInfo, runtime, 'images-described', phrase, ['Image with a contextual alternative']);
});

test('real NVDA announces the positive status update after native keyboard activation', async ({ page, nvda }, testInfo) => {
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/dynamic/pass.html');
  const runtime = await focusFixture(page, nvda, testInfo);
  await page.getByRole('button', { name: 'Complete task', exact: true }).focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  expect((await nvda.lastSpokenPhrase()).includes('Complete task'), 'NVDA must identify the intended synthetic control').toBe(true);
  await nvda.clearSpokenPhraseLog();
  await nvda.act();
  const speech = await nvda.lastSpokenPhrase();
  await expect(page.locator('#case-target')).toHaveText('Task completed.');
  await expect(page.locator('#trigger')).toBeFocused();
  expect(/Task completed/i.test(speech), 'NVDA must actually announce the synthetic status; DOM text alone is insufficient').toBe(true);
  await evidence(page, nvda, testInfo, runtime, 'dynamic-announced-status', speech, ['Task completed']);
});

test('real NVDA reports managed dialog entry and returned trigger focus', async ({ page, nvda }, testInfo) => {
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/modals/pass.html');
  const runtime = await focusFixture(page, nvda, testInfo);
  await page.getByRole('button', { name: 'Open trail dialog', exact: true }).focus();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  expect((await nvda.lastSpokenPhrase()).includes('Open trail dialog'), 'NVDA must identify the dialog trigger').toBe(true);
  await nvda.clearSpokenPhraseLog(); await nvda.act();
  const entrySpeech = await nvda.lastSpokenPhrase();
  await expect(page.locator('#first-field')).toBeFocused();
  expect(/Trail details/i.test(entrySpeech) && /dialog/i.test(entrySpeech), 'NVDA must report the synthetic dialog name and role').toBe(true);
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const fieldSpeech = await nvda.lastSpokenPhrase();
  expect(/Trail name/i.test(fieldSpeech), 'NVDA must identify the dialog field').toBe(true);
  await nvda.perform({ keyCode: [WindowsKeyCodes.Tab], modifiers: [] });
  await expect(page.locator('#close')).toBeFocused();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  expect(/Close dialog/i.test(await nvda.lastSpokenPhrase()), 'NVDA must identify the native close control').toBe(true);
  await nvda.act();
  await expect(page.locator('#case-target')).not.toBeVisible();
  await expect(page.locator('#trigger')).toBeFocused();
  await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
  const returnedSpeech = await nvda.lastSpokenPhrase();
  expect(/Open trail dialog/i.test(returnedSpeech), 'NVDA must identify returned trigger focus').toBe(true);
  await nvda.act();
  await expect(page.locator('#first-field')).toBeFocused();
  // In an edit field, NVDA can consume the first Escape to exit focus mode.
  // Keep the actual number explicit; do not substitute a pointer/DOM close.
  let escapeKeyPresses = 0;
  while (escapeKeyPresses < 2 && await page.locator('#case-target').isVisible()) {
    await nvda.perform({ keyCode: [WindowsKeyCodes.Escape], modifiers: [] }); escapeKeyPresses++;
  }
  await expect(page.locator('#case-target')).not.toBeVisible();
  await expect(page.locator('#trigger')).toBeFocused();
  await evidence(page, nvda, testInfo, runtime, 'modal-managed-focus', [entrySpeech, fieldSpeech, returnedSpeech].join('. '), ['Trail details', 'dialog', 'Trail name', 'Open trail dialog'], { nativeCloseButton: true, escapeKeyPresses });
});

test('real NVDA negative status observation requires working positive controls before and after', async ({ page, nvda }, testInfo) => {
  const observations = [];
  let runtime;
  let controlsHealthy = false;
  try {
    for (const [fixture, caseId, expectedStatus] of [
      ['pass.html', 'dynamic-announced-status', true],
      ['manual.html', 'dynamic-unannounced-status', false],
      ['pass.html', 'dynamic-announced-status', true]
    ]) {
      const url = `http://127.0.0.1:4178/laboratory/fixtures/dynamic/${fixture}`;
      await page.goto(url); runtime = await focusFixture(page, nvda, testInfo);
      await page.locator('#trigger').focus();
      await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
      expect(/Complete task/i.test(await nvda.lastSpokenPhrase()), 'Speech capture must identify the synthetic trigger before each observation').toBe(true);
      await nvda.clearSpokenPhraseLog();
      const observed = await observeStatusWindow({
        snapshot: () => snapshotFixture(page),
        compare: input => compareSpeech({ ...input, caseId, actionId: `status-${observations.length + 1}` }),
        // Never nest nvda.act/perform inside capture: the pinned client queues
        // them behind the active capture. Use supported external keyboard input.
        capture: action => nvda.capture(action, { capture: true }),
        activate: () => page.keyboard.press('Enter'),
        sample: () => page.evaluate(expectedUrl => ({ samePage: location.href === expectedUrl,
          focused: document.hasFocus() && document.visibilityState === 'visible' && document.activeElement === document.querySelector('#trigger'),
          updated: document.querySelector('#case-target')?.textContent === 'Task completed.' }), url)
      });
      const record = { caseId, expectedStatus, ...observed, postCaptureFocusProbe: false, manualFocusUsed: runtime.manualFocusUsed };
      record.comparison = { ...observed.comparison, status: 'needs-review', manualReviewRequired: true, reasons: ['Post-capture readiness checks are outstanding.'] };
      observations.push(record);
      expect(fixtureForeground(await page.title(), { browserProcessId: runtime.browserProcessId }).matchesExpectedTitle, 'The launched fixture must retain native foreground focus').toBe(true);
      await nvda.perform(nvda.keyboardCommands.reportTitle);
      expect((await nvda.lastSpokenPhrase()).includes(await page.title()), 'The fixture window must still have native foreground focus').toBe(true);
      await nvda.perform(nvda.keyboardCommands.reportCurrentFocus);
      expect(/Complete task/i.test(await nvda.lastSpokenPhrase()), 'Speech capture must remain functional after observation').toBe(true);
      record.postCaptureFocusProbe = true;
      record.comparison = observed.comparison;
    }
    expect(observations[0].statusObserved && observations[2].statusObserved, 'Both live-region controls must speak; silence alone is not a passing negative result').toBe(true);
    controlsHealthy = true;
    expect(observations[0].comparison.status).toBe('matched');
    expect(observations[2].comparison.status).toBe('matched');
    expect(observations[1].comparison.status).toBe('missing-announcement');
    expect(observations[1].statusObserved, 'The negative condition is absence only within the recorded capture window; unexpected speech remains a failure').toBe(false);
  } finally {
    if (!controlsHealthy) for (const record of observations) record.comparison = { ...record.comparison, status: 'needs-review', manualReviewRequired: true, reasons: ['Complete healthy positive controls and post-capture probes were not established.'] };
    // Preserve partial attempts without presenting an unhealthy capture as silence.
    if (observations.length !== 3) observations.push({ comparison: { status: 'needs-review', manualReviewRequired: true, reasons: ['Status sequence did not complete all capture and readiness checks.'] } });
    await testInfo.attach('bounded-status-observations', { contentType: 'application/json', body: Buffer.from(JSON.stringify({
      evidenceType: 'real-nvda-automation-attempt', fixtureVersion: manifest.fixtureVersion,
      nvdaVersion: runtime?.productVersion || null, nvdaAssetVersion: nvda.version,
      browser: testInfo.project.name, browserVersion: page.context().browser().version(),
      guidepupVersion: require('@guidepup/guidepup/package.json').version, windowsVersion: os.release(),
      observedAt: new Date().toISOString(), observations,
      limitations: ['Bounded synthetic observation only; healthy controls are required.', 'Not a claim of silence outside the recorded window or human WCAG verification.']
    })) });
  }
});

for (const [fixture, caseId, expected] of [
  ['source-order', 'sequence-source-order', 'matched'],
  ['visual-only', 'sequence-visual-only', 'out-of-order'],
  ['independent-cards', 'sequence-independent-cards', 'needs-review']
]) {
  test(`real NVDA compares scoped reading sequence: ${caseId}`, async ({ page, nvda }, testInfo) => {
    let comparison = { caseId, status: 'needs-review', manualReviewRequired: true, reasons: ['Reading capture or readiness checks did not complete.'] };
    let runtime;
    try {
      const url = `http://127.0.0.1:4178/laboratory/fixtures/sequence/${fixture}.html`;
      await page.goto(url);
      runtime = await focusFixture(page, nvda, testInfo);
      // Establish browse position at the instructions heading, outside the capture.
      await nvda.nextHeading();
      await nvda.nextHeading();
      expect(await nvda.lastSpokenPhrase()).toContain(fixture === 'independent-cards' ? 'Independent route facts' : 'Route request instructions');
      await nvda.clearSpokenPhraseLog();
      const before = await snapshotFixture(page);
      const actions = [];
      const required = scenarios[caseId].phrases;
      for (let index = 0; index < 12; index++) {
        const speech = await captureReadingAction(page, nvda);
        actions.push({ actionId: `read-${index + 1}`, speech });
        expect(await page.evaluate(expectedUrl => location.href === expectedUrl && document.hasFocus() && document.visibilityState === 'visible', url)).toBe(true);
        if (required.every(phrase => actions.some(action => action.speech.toLowerCase().includes(phrase.toLowerCase())))) break;
      }
      const after = await snapshotFixture(page);
      expect(fixtureForeground(await page.title(), { browserProcessId: runtime.browserProcessId }).matchesExpectedTitle).toBe(true);
      await nvda.perform(nvda.keyboardCommands.reportTitle);
      expect(await nvda.lastSpokenPhrase()).toContain(await page.title());
      comparison = compareSpeech({ caseId, actionId: 'browse-sequence', actions, before, after, healthy: true });
      expect(comparison.status).toBe(expected);
    } finally {
      await testInfo.attach('nvda-speech-comparison', { contentType: 'application/json', body: Buffer.from(JSON.stringify({
        evidenceType: 'real-nvda-automation-attempt', fixtureVersion: manifest.fixtureVersion,
        browser: testInfo.project.name, browserVersion: page.context().browser().version(), nvdaVersion: runtime?.productVersion || null,
        observedAt: new Date().toISOString(), comparison,
        limitations: ['Scoped synthetic fixture comparison; not human review or whole-criterion certification.']
      })) });
    }
  });
}
