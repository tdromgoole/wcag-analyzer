const { nvdaTest: test } = require('@guidepup/playwright');
const { expect } = require('@playwright/test');
const { execFileSync } = require('node:child_process');
const { WindowsKeyCodes, WindowsModifiers } = require('@guidepup/guidepup');
const manifest = require('../laboratory/manifest.json');
const os = require('node:os');

// Session-only settings: the vendor image selects a OneCore voice that is not
// installed on every Windows machine. eSpeak ships with this portable NVDA.
test.use({ nvdaStartOptions: { capture: true, settings: {
  speech: { synth: 'espeak', espeak: { voice: 'en', rate: 30 } },
  general: { language: 'en', loggingLevel: 'INFO' },
  development: { enableScratchpadDir: true },
  speechViewer: { showSpeechViewerAtStartup: false },
  vision: { NVDAHighlighter: { enabled: false } }
} } });

async function focusFixture(page, nvda) {
  await page.bringToFront();
  const runtime = JSON.parse(execFileSync('powershell.exe', ['-NoProfile', '-Command', '$relayConnections = @(Get-NetTCPConnection -LocalPort 6837 -State Listen -ErrorAction Stop); $relayProcess = Get-Process -Id ($relayConnections.OwningProcess | Select-Object -Unique); [pscustomobject]@{ addresses = @($relayConnections.LocalAddress); productVersion = $relayProcess.MainModule.FileVersionInfo.ProductVersion; fileVersion = $relayProcess.MainModule.FileVersionInfo.FileVersion } | ConvertTo-Json -Compress'], { encoding: 'utf8', windowsHide: true }));
  expect(runtime.addresses.length > 0 && runtime.addresses.every(address => ['127.0.0.1', '::1'].includes(address)), 'NVDA automation relay must bind only to loopback').toBe(true);
  expect(runtime.productVersion, 'The pinned NVDA binary must own the relay').toBe('2026.3');
  let foregroundMatches = false;
  for (let attempt = 0; attempt < 12; attempt++) {
    await nvda.perform(nvda.keyboardCommands.reportTitle);
    foregroundMatches = (await nvda.lastSpokenPhrase()).includes(await page.title());
    if (foregroundMatches) break;
    await nvda.perform({ keyCode: [WindowsKeyCodes.Escape], modifiers: [WindowsModifiers.Alt] }, { capture: false });
  }
  expect(foregroundMatches, 'The exact laboratory window must have foreground focus; another Chrome window is insufficient').toBe(true);
  await page.getByRole('link', { name: 'Return to laboratory', exact: true }).focus();
  await nvda.perform(nvda.keyboardCommands.exitFocusMode, { capture: false });
  await nvda.clearSpokenPhraseLog();
  return runtime;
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

test('real NVDA reads the local laboratory heading', async ({ page, nvda }, testInfo) => {
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/images/pass.html');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Image with a contextual alternative');
  const runtime = await focusFixture(page, nvda);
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
  const runtime = await focusFixture(page, nvda);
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
  const runtime = await focusFixture(page, nvda);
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
