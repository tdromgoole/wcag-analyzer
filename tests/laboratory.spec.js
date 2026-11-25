const { test, expect } = require('@playwright/test');
const path = require('node:path');
const manifest = require('../laboratory/manifest.json');
const coverage = require('../laboratory/coverage.json');
const { validateManifest } = require('../laboratory/validate-manifest');

test('hover help supports pointer transfer, bounded persistence and Escape without moving keyboard focus', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-23T12:00:00Z') });
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/hover/complete.html');
  await page.clock.pauseAt(new Date('2026-11-23T12:01:00Z'));
  const trigger = page.locator('#trigger'), popup = page.locator('#popup');
  await expect(popup).toBeHidden();
  await trigger.hover(); await expect(popup).toBeVisible();
  const box = await popup.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 12);
  await expect(popup).toBeVisible();
  await page.clock.fastForward(3000); await expect(popup).toBeVisible();
  await page.keyboard.press('Escape'); await expect(popup).toBeHidden();
  await page.mouse.move(0, 0);
  await page.getByRole('link', { name: 'Return to laboratory' }).focus();
  await page.keyboard.press('Tab'); await expect(trigger).toBeFocused(); await expect(popup).toBeVisible();
  await page.keyboard.press('Escape'); await expect(trigger).toBeFocused(); await expect(popup).toBeHidden();
  await page.clock.fastForward(3000); await expect(popup).toBeHidden();
  await page.keyboard.press('Tab'); await expect(page.locator('#next')).toBeFocused();
  await page.keyboard.press('Shift+Tab'); await expect(trigger).toBeFocused(); await expect(popup).toBeVisible();
});

test('non-dismissible hover example obscures meaningful content and ignores Escape while retaining focus', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/hover/non-dismissible.html');
  await page.locator('#trigger').focus();
  await expect(page.locator('#popup')).toBeVisible();
  const boxes = await page.evaluate(() => {
    const a = document.getElementById('popup').getBoundingClientRect(), b = document.getElementById('covered').getBoundingClientRect();
    return { overlap: Math.max(0, Math.min(a.right,b.right)-Math.max(a.left,b.left)) * Math.max(0, Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)) };
  });
  expect(boxes.overlap).toBeGreaterThan(0);
  await page.keyboard.press('Escape'); await expect(page.locator('#popup')).toBeVisible();
  await expect(page.locator('#trigger')).toBeFocused();
  await page.getByRole('button', { name: 'Reset scenario' }).click(); await expect(page.locator('#popup')).toBeHidden();
});

test('non-hoverable help disappears on pointer transfer independently of its keyboard focus behavior', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/hover/non-hoverable.html');
  await page.locator('#trigger').hover(); await expect(page.locator('#popup')).toBeVisible();
  await expect(page.locator('#trigger')).not.toBeFocused();
  const box = await page.locator('#popup').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + 12);
  await expect(page.locator('#popup')).toBeHidden();
  await page.mouse.move(0, 0); await page.locator('#trigger').focus();
  await expect(page.locator('#popup')).toBeVisible();
});

test('expiring help disappears without removing focus while static help stays visible across interaction', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-23T12:00:00Z') });
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/hover/expires.html');
  await page.clock.pauseAt(new Date('2026-11-23T12:01:00Z'));
  await page.locator('#trigger').focus(); await expect(page.locator('#popup')).toBeVisible();
  await page.clock.fastForward(2400); await expect(page.locator('#popup')).toBeVisible();
  await page.clock.fastForward(200); await expect(page.locator('#popup')).toBeHidden();
  await expect(page.locator('#trigger')).toBeFocused();
  await page.getByRole('button', { name: 'Reset scenario' }).click();
  await page.locator('#trigger').focus(); await expect(page.locator('#popup')).toBeVisible();
  await page.reload(); await expect(page.locator('#popup')).toBeHidden();
  await page.goto('http://127.0.0.1:4178/laboratory/fixtures/hover/static.html');
  await expect(page.locator('#popup')).toBeVisible();
  await page.locator('#trigger').hover(); await page.locator('#trigger').focus();
  await page.keyboard.press('Escape'); await page.keyboard.press('Tab');
  await page.mouse.move(0, 0); await page.clock.fastForward(3000);
  await expect(page.locator('#popup')).toBeVisible();
  expect(manifest.cases.find(item => item.id === 'hover-static')).toMatchObject({ knownCondition: 'not-applicable', expected: { method: 'supplemental', outcome: 'manual', count: 0 } });
});

test('working skip links bypass the same repeated block on both related pages with native keyboard input', async ({ page }) => {
  let repeated;
  for (const suffix of ['', '-next']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/bypass/working${suffix}.html`);
    const block = await page.locator('#repeated-navigation').innerHTML();
    if (repeated) expect(block).toBe(repeated); else repeated = block;
    await expect(page.locator('#repeated-navigation a')).toHaveCount(20);
    await page.keyboard.press('Tab');
    await expect(page.locator('#skip')).toBeFocused();
    await expect(page.locator('#skip')).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.locator('#primary')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#task-action')).toBeFocused();
  }
});

test('broken skip links retain a human-review obligation despite the bypass engine presence heuristic', async ({ page }) => {
  for (const suffix of ['', '-next']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/bypass/broken${suffix}.html`);
    await expect(page.locator('h1,h2,h3,h4,h5,h6,main,nav,[role="main"],[role="heading"]')).toHaveCount(0);
    await expect(page.locator('#missing-content')).toHaveCount(0);
    await page.keyboard.press('Tab');
    await expect(page.locator('#skip')).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#primary')).not.toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#repeated-navigation a').first()).toBeFocused();
  }
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['workflow.js','features.js','checks.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  const observed = await page.evaluate(async () => {
    const results = await accessLensFeatures.runAxe(document);
    const coverage = accessLensWorkflow.coverage({ results, supplementalChecks: accessLensChecks.snapshot(), scannedAt: new Date().toISOString(), completeness: { status: 'completed-for-scope' } });
    return { enginePass: results.passes.some(rule => rule.id === 'bypass'), criterion: coverage.criteria.find(item => item.id === '2.4.1').status };
  });
  expect(observed.enginePass).toBe(true);
  expect(['not-tested','needs-review']).toContain(observed.criterion);
  expect(manifest.cases.find(item => item.id === 'bypass-broken')).toMatchObject({ knownCondition: 'fail', expected: { method: 'supplemental', ruleId: 'fragment-navigation', count: 1 } });
});

test('missing and alternative bypass fixtures distinguish absence of a skip link from absence of all modeled mechanisms', async ({ page }) => {
  for (const suffix of ['', '-next']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/bypass/missing${suffix}.html`);
    await expect(page.locator('#skip,h1,h2,h3,h4,h5,h6,main,nav,[role="main"],[role="heading"]')).toHaveCount(0);
    await expect(page.locator('#repeated-navigation a')).toHaveCount(20);
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/bypass/landmarks${suffix}.html`);
    await expect(page.locator('#skip')).toHaveCount(0);
    await expect(page.getByRole('main')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Trail guide' })).toBeVisible();
  }
});

test('title fixtures distinguish missing metadata from descriptive and misleading nonempty titles', async ({ page }) => {
  const root = 'http://127.0.0.1:4178/laboratory/fixtures/titles/';
  await page.goto(root + 'missing.html');
  await expect(page.locator('head > title')).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Trail booking' })).toBeVisible();
  await page.goto(root + 'descriptive.html');
  await expect(page).toHaveTitle('Trail booking — Cedar Loop laboratory');
  await expect(page.getByRole('heading', { name: 'Trail booking' })).toBeVisible();
  await page.goto(root + 'misleading.html');
  await expect(page).toHaveTitle('Weather forecast — Coastal rain laboratory');
  await expect(page.getByRole('heading', { name: 'Trail booking' })).toBeVisible();
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const result = await page.evaluate(async () => {
    const scan = await axe.run(document, { runOnly: ['document-title'] });
    return { passes: scan.passes.map(rule => rule.id), violations: scan.violations.map(rule => rule.id) };
  });
  expect(result).toEqual({ passes: ['document-title'], violations: [] });
  // This is the deliberate human-review gap, not proof that this title fits.
  expect(manifest.cases.find(item => item.id === 'titles-misleading')).toMatchObject({ knownCondition: 'fail', expected: { method: 'manual', count: null } });
});

for (const mode of ['updated', 'stale']) {
  test(`title view fixture ${mode} changes content on request and restores its initial state`, async ({ page }) => {
    const url = `http://127.0.0.1:4178/laboratory/fixtures/titles/${mode}.html`;
    await page.goto(url);
    await expect(page).toHaveTitle('Trail overview — Cedar Loop laboratory');
    await expect(page.locator('#booking')).toBeHidden();
    await page.getByRole('button', { name: 'Open booking view' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#overview')).toBeHidden();
    await expect(page.locator('#booking-heading')).toBeFocused();
    await expect(page).toHaveTitle(`${mode === 'updated' ? 'Trail booking' : 'Trail overview'} — Cedar Loop laboratory`);
    await expect(page).toHaveURL(url);
    await page.getByRole('button', { name: 'Reset scenario' }).click();
    await expect(page).toHaveTitle('Trail overview — Cedar Loop laboratory');
    await expect(page.locator('#open-booking')).toBeFocused();
    await expect(page.locator('#booking')).toBeHidden();
    await page.getByRole('button', { name: 'Open booking view' }).click();
    await page.reload();
    await expect(page).toHaveTitle('Trail overview — Cedar Loop laboratory');
    await expect(page.locator('#booking')).toBeHidden();
  });
}

test('laboratory manifest validates IDs, fixtures and all 55 honest criterion dispositions', () => {
  expect(validateManifest()).toEqual({ cases: manifest.cases.length, criteria: 55 });
  const duplicate = structuredClone(manifest); duplicate.cases.push(duplicate.cases[0]);
  expect(() => validateManifest(duplicate, coverage)).toThrow(/duplicate/);
  const invalidKey = structuredClone(manifest);
  invalidKey.cases[0].steps = [{ action: 'press', target: '#case-target', key: 'UnboundedKey' }];
  expect(() => validateManifest(invalidKey, coverage)).toThrow(/interaction steps/);
  const falseCoverage = structuredClone(coverage); falseCoverage.criteria[0].disposition = 'complete';
  expect(() => validateManifest(manifest, falseCoverage)).toThrow(/inaccurate coverage/);
  const wrongState = structuredClone(manifest);
  wrongState.cases[0].evaluatedFixture = '../private.html';
  expect(() => validateManifest(wrongState, coverage)).toThrow(/evaluated fixture/);
});

for (const item of manifest.cases) {
  test(`laboratory: ${item.id}`, async ({ page }, testInfo) => {
    let record = { caseId: item.id, criterionIds: item.criterionIds, fixture: item.fixture, expectedOutcome: item.expected.outcome,
      actualCount: null, comparison: 'error', method: item.expected.method, expectedRuleId: item.expected.ruleId,
      expectedBucket: item.expected.bucket, expectedCount: item.expected.count, startedAt: new Date().toISOString() };
    try {
      await page.setViewportSize(item.viewport || manifest.viewport);
      const response = await page.goto(`http://127.0.0.1:4178/laboratory/${item.fixture}`);
      expect(response.status()).toBe(200);
      for (const step of item.steps) {
        if (step.action === 'press') await page.locator(step.target).press(step.key);
        else await page.locator(step.target).click();
      }
      await expect(page).toHaveURL(`http://127.0.0.1:4178/laboratory/${item.evaluatedFixture || item.fixture}`);
      record.evaluatedFixture = item.evaluatedFixture || item.fixture;
      for (const file of [require.resolve('axe-core/axe.min.js'), ...['workflow.js','features.js','checks.js','inspection.js','export.js','save-settings.js','recovery.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
      const observed = await page.evaluate(async item => {
        const results = await accessLensFeatures.runAxe(document);
        const report = accessLensExport({ results, inventory: accessLensInventory(), scannedAt: results.timestamp });
        const beforeStyles = [...document.querySelectorAll('*')].map(element => element.getAttribute('style'));
        if (item.expected.method === 'spacing') report.textSpacingTest = await accessLensChecks.textSpacing();
        accessLensSettings.normalizeEvidence(report);
        const resolve = target => { let scope = document, element; for (const part of target) { element = scope.querySelector(part); if (!element) return null; scope = element.shadowRoot || element; } return element; };
        const expected = item.expected;
        const groups = expected.method === 'inventory' ? report.inventory[expected.bucket] : report.results[expected.bucket];
        const rule = expected.method === 'spacing' ? { nodes: report.textSpacingTest.observations }
          : expected.method === 'supplemental' ? { nodes: report.supplementalChecks.checks.find(check => check.id === expected.ruleId).observations }
          : groups?.find(rule => rule.id === expected.ruleId);
        const target = expected.target ? document.querySelector(expected.target) : null;
        return { actualCount: expected.method === 'manual' ? null : (rule?.nodes || []).filter(node => !target || resolve(node.target) === target).length,
          hasRule: Boolean(rule), hasTarget: expected.target === null || Boolean(target), contentFree: report.privacy.mode === 'content-free' && !JSON.stringify(report).includes('"alternativeText":'),
          criterionStatuses: accessLensWorkflow.coverage(report).criteria.filter(criterion => item.criterionIds.includes(criterion.id)).map(criterion => ({ id: criterion.id, status: criterion.status })),
          viewport: { width: innerWidth, height: innerHeight }, scanId: report.scanId,
          spacingStatus: report.textSpacingTest?.status,
          stylesRestored: JSON.stringify(beforeStyles) === JSON.stringify([...document.querySelectorAll('*')].map(element => element.getAttribute('style'))) };
      }, item);
      expect(observed.contentFree).toBe(true);
      expect(observed.hasTarget).toBe(true);
      expect(observed.viewport).toEqual(item.viewport || manifest.viewport);
      if (item.expected.method === 'spacing') {
        expect(observed.spacingStatus).toBe('completed-for-scope');
        expect(observed.stylesRestored).toBe(true);
        expect(observed.criterionStatuses.every(criterion => !['pass','not-applicable'].includes(criterion.status))).toBe(true);
      }
      if (item.expected.method === 'supplemental') expect(observed.criterionStatuses.every(criterion => !['pass','not-applicable'].includes(criterion.status))).toBe(true);
      record = { ...record, ...observed, finishedAt: new Date().toISOString(), interactionStepsApplied: item.steps.length };
      if (item.expected.method === 'manual') {
        expect(observed.criterionStatuses.every(criterion => ['not-tested','needs-review'].includes(criterion.status))).toBe(true);
        record.comparison = 'manual-outstanding';
      } else {
        record.comparison = observed.hasRule && observed.actualCount === item.expected.count ? 'matched' : 'mismatch';
        expect(observed.hasRule).toBe(true);
        expect(observed.actualCount).toBe(item.expected.count);
      }
    } finally {
      await testInfo.attach('laboratory-result', { body: Buffer.from(JSON.stringify(record)), contentType: 'application/json' });
    }
  });
}

test('laboratory dashboard filters expectations, handles recorded runs, and stays accessible', async ({ page }) => {
  await page.goto('http://127.0.0.1:4178/laboratory/');
  await expect(page.locator('.case')).toHaveCount(manifest.cases.length);
  await expect(page.locator('#runStatus')).toContainText('No recorded run');
  await page.getByRole('radio', { name: 'Needs Manual Review', exact: true }).check();
  await expect(page.locator('.case')).toHaveCount(manifest.cases.filter(item => item.expected.outcome === 'manual').length);
  await page.getByRole('radio', { name: 'Not Applicable', exact: true }).check();
  await expect(page.locator('.case')).toHaveCount(1);
  const run = { schemaVersion: '1.0', reportType: 'laboratory-run', manifestVersion: 'older', fixtureVersion: '1', scannerVersion: '1.12.0', finishedAt: new Date().toISOString(), results: [{ caseId: 'images-absent', method: 'axe', hasRule: true, actualCount: 0, comparison: 'matched', viewport: manifest.viewport }] };
  await page.locator('#runFile').setInputFiles({ name: 'recorded-run.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(run)) });
  await expect(page.locator('#runStatus')).toContainText('results are stale');
  await expect(page.locator('.case .actual')).toContainText('Recorded comparison: matched');
  run.results[0].actualCount = 5;
  await page.locator('#runFile').setInputFiles({ name: 'incorrect-claim.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(run)) });
  await expect(page.locator('.case .actual')).toContainText('Recorded comparison: mismatch');
  run.results[0].actualCount = 0;
  run.results[0].viewport = { width: 320, height: 800 };
  await page.locator('#runFile').setInputFiles({ name: 'wrong-viewport.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(run)) });
  await expect(page.locator('.case .actual')).toContainText('recorded viewport differs');
  await page.getByRole('radio', { name: 'All', exact: true }).check();
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  const violations = await page.evaluate(async () => (await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22a','wcag22aa'] } })).violations.map(rule => rule.id));
  expect(violations).toEqual([]);
  await page.screenshot({ path: path.resolve('test-results/laboratory-desktop.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: path.resolve('test-results/laboratory-mobile.png'), fullPage: true });
});

test('laboratory server serves local assets without exposing files outside its directory', async ({ request }) => {
  const manifestResponse = await request.get('http://127.0.0.1:4178/laboratory/manifest.json');
  expect(manifestResponse.headers()['content-type']).toContain('application/json');
  expect((await manifestResponse.json()).cases).toHaveLength(manifest.cases.length);
  expect((await request.get('http://127.0.0.1:4178/laboratory/fixtures/images/missing.html')).status()).toBe(404);
  expect((await request.get('http://127.0.0.1:4178/laboratory/%2e%2e%5cpackage.json')).status()).toBe(404);
  const head = await request.head('http://127.0.0.1:4178/laboratory/manifest.json');
  expect(head.status()).toBe(200);
  expect(await head.text()).toBe('');
});

test('interaction fixtures preserve known focus/action conditions while NVDA evaluation remains manual', async ({ page }) => {
  const open = route => page.goto(`http://127.0.0.1:4178/laboratory/fixtures/${route}`);
  await open('dynamic/pass.html');
  await page.locator('#trigger').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#case-target')).toHaveText('Task completed.');
  await expect(page.locator('#case-target')).toHaveAttribute('role', 'status');
  await expect(page.locator('#trigger')).toBeFocused();

  await open('modals/pass.html');
  await page.locator('#trigger').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#first-field')).toBeFocused();
  await expect(page.locator('#case-target')).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.locator('#close')).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect(page.locator('#first-field')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#case-target')).not.toBeVisible();
  await expect(page.locator('#trigger')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.locator('#close').click();
  await expect(page.locator('#trigger')).toBeFocused();

  await open('modals/fail.html');
  await page.locator('#trigger').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#case-target')).toBeVisible();
  await expect(page.locator('#trigger')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#case-target')).not.toBeVisible();

  await open('keyboard/pass.html');
  await page.locator('#case-target').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#outcome')).toHaveText('Trail selected.');
  await open('keyboard/pass.html');
  await page.locator('#case-target').focus();
  await page.keyboard.press('Space');
  await expect(page.locator('#outcome')).toHaveText('Trail selected.');
  await open('keyboard/fail.html');
  expect(await page.locator('#case-target').evaluate(element => element.tabIndex)).toBe(-1);
  await expect(page.locator('#outcome')).toHaveText('No trail selected.');
  await page.locator('#case-target').click();
  await expect(page.locator('#outcome')).toHaveText('Trail selected.');
});

test('NVDA protocol is accessible and manual template contains only unperformed reviews', async ({ page, request }) => {
  await page.goto('http://127.0.0.1:4178/laboratory/manual-nvda.html');
  await expect(page.getByRole('heading', { name: 'Manual protocol: NVDA with Chrome or Edge' })).toBeVisible();
  await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
  expect(await page.evaluate(async () => (await axe.run()).violations.map(rule => rule.id))).toEqual([]);
  const response = await request.get('http://127.0.0.1:4178/laboratory/manual-record-template.json');
  const template = await response.json();
  expect(template.reviews).toHaveLength(manifest.cases.filter(item => item.expected.outcome === 'manual').length);
  expect(template.reviews.every(review => review.status === 'not-tested' && review.checkedAt === null && review.observations.length === 0)).toBe(true);
  expect(template.reviewer.authenticated).toBe(false);
  expect(template.fixtureVersion).toBe(manifest.fixtureVersion);
});

test('responsive fixtures independently establish dimensions and overflow without claiming whole-criterion review', async ({ page }) => {
  const open = route => page.goto(`http://127.0.0.1:4178/laboratory/fixtures/responsive/${route}`);
  await open('targets-fail.html');
  const small = await page.locator('#case-target').boundingBox();
  expect(small.width).toBe(10); expect(small.height).toBe(10);
  const gap = await page.locator('main button').evaluateAll(buttons => buttons[1].getBoundingClientRect().left - buttons[0].getBoundingClientRect().right);
  expect(gap).toBe(2);
  await open('targets-pass.html');
  const large = await page.locator('#case-target').boundingBox();
  expect(large.width).toBe(44); expect(large.height).toBe(44);
  await page.setViewportSize({ width: 320, height: 800 });
  await open('reflow-fail.html');
  expect(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)).toBe(true);
  await open('reflow-pass.html');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('form validation fixtures expose the intended valid and broken error relationships', async ({ page }) => {
  for (const [fixture, validReference] of [['errors-fail.html', false], ['errors-pass.html', true]]) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/forms/${fixture}`);
    await expect(page.locator('#case-error')).not.toBeVisible();
    await page.locator('#trigger').click();
    await expect(page.locator('#case-error')).toBeVisible();
    await expect(page.locator('#case-target')).toHaveAttribute('aria-invalid', 'true');
    await expect(page.locator('#case-error')).toContainText('TR-123');
    const linked = await page.locator('#case-target').evaluate(element => element.getAttribute('aria-describedby').split(/\s+/).every(id => Boolean(document.getElementById(id))));
    expect(linked).toBe(validReference);
    if (validReference) await expect(page.locator('#case-error')).toHaveAttribute('role', 'alert');
  }
});

test('synthetic media decodes locally with the declared audio and caption-track conditions', async ({ page, request }) => {
  for (const [fixture, audioTracks] of [['captions.html', 1], ['silent.html', 0]]) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/media/${fixture}`);
    const media = await page.locator('#case-target').evaluate(async video => {
      video.muted = true; // Verify decoding without playing sound on the desktop.
      await video.play();
      const stream = video.captureStream();
      const result = { width: video.videoWidth, height: video.videoHeight, controls: video.controls,
        autoplay: video.autoplay, audioTracks: stream.getAudioTracks().length };
      video.pause(); for (const track of stream.getTracks()) track.stop();
      return result;
    });
    expect(media).toEqual({ width: 320, height: 180, controls: true, autoplay: false, audioTracks });
    if (fixture === 'captions.html') {
      await expect.poll(() => page.locator('#case-target').evaluate(video => video.textTracks[0]?.cues?.length || 0)).toBe(1);
      expect(await page.locator('#case-target').evaluate(video => video.textTracks[0].kind)).toBe('captions');
    }
  }
  const clip = await request.get('http://127.0.0.1:4178/laboratory/assets/trail-warning.webm');
  expect(clip.headers()['content-type']).toContain('video/webm');
  const captions = await request.get('http://127.0.0.1:4178/laboratory/assets/captions.vtt');
  expect(captions.headers()['content-type']).toContain('text/vtt');
});

test('focus fixtures retain keyboard focus, expose their intended visual conditions and allow recovery', async ({ page }, testInfo) => {
  for (const fixture of ['indicator-fail', 'indicator-pass', 'obscured-fail', 'obscured-pass']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/focus/${fixture}.html`);
    const target = page.locator('#case-target');
    const appearance = () => target.evaluate(element => {
      const style = getComputedStyle(element);
      return { outline: style.outlineStyle, width: style.outlineWidth, shadow: style.boxShadow,
        background: style.backgroundColor, border: style.border, color: style.color };
    });
    const before = await appearance();
    await page.locator('#before').focus();
    await page.keyboard.press('Tab');
    await expect(target).toBeFocused();
    expect(await target.evaluate(element => element.matches(':focus-visible'))).toBe(true);
    if (fixture === 'indicator-fail') {
      expect(await appearance()).toEqual(before);
      expect(before.outline).toBe('none');
      expect(before.shadow).toBe('none');
    } else if (fixture === 'indicator-pass') {
      expect(await appearance()).toMatchObject({ outline: 'solid', width: '3px' });
      expect(before.outline).not.toBe('solid');
    } else {
      const covered = await target.evaluate(element => {
        const target = element.getBoundingClientRect(), cover = document.querySelector('#cover');
        const rect = cover.getBoundingClientRect(), style = getComputedStyle(cover);
        return { fullyCovered: rect.left <= target.left && rect.right >= target.right && rect.top <= target.top && rect.bottom >= target.bottom,
          disjoint: rect.bottom <= target.top || rect.top >= target.bottom || rect.right <= target.left || rect.left >= target.right,
          opaque: style.opacity === '1' && style.backgroundColor === 'rgb(51, 65, 85)',
          aboveTarget: Number(style.zIndex) > Number(getComputedStyle(element).zIndex),
          viewport: target.left >= 0 && target.top >= 0 && target.right <= innerWidth && target.bottom <= innerHeight,
          hit: document.elementFromPoint(target.left + target.width / 2, target.top + target.height / 2)?.id };
      });
      expect(covered).toMatchObject({ opaque: true, aboveTarget: true, viewport: true,
        fullyCovered: fixture === 'obscured-fail', disjoint: fixture === 'obscured-pass',
        hit: fixture === 'obscured-fail' ? 'cover' : 'case-target' });
    }
    await page.screenshot({ path: testInfo.outputPath(`${fixture}.png`) });
    await page.keyboard.press('Tab');
    await expect(page.locator('#after')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(target).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#before')).toBeFocused();
  }
});

test('timing scenarios start on request, allow ten extensions when provided and reset cleanly', async ({ page }) => {
  await page.clock.install({ time: new Date('2026-11-23T12:00:00Z') });
  for (const mode of ['fixed', 'extend']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/timing/${mode}.html`);
    const input = page.locator('#case-target');
    await page.clock.fastForward(60000);
    await expect(input).toBeDisabled();
    await expect(page.locator('#notice')).toHaveText('Timer not started.');
    await page.locator('#trigger').click();
    await expect(input).toBeEnabled();
    if (mode === 'extend') {
      await expect(page.locator('#notice')).toContainText('30 seconds remain');
      for (let extension = 1; extension <= 10; extension++) {
        await page.clock.fastForward(25000);
        await expect(input).toBeEnabled();
        await page.locator('#extend').focus();
        await page.keyboard.press('Space');
        await expect(page.locator('#notice')).toContainText(`Extensions used: ${extension} of 10`);
        await expect(input).toHaveValue('Inspect trail sign');
      }
      await expect(page.locator('#extend')).toBeDisabled();
    } else await expect(page.locator('#extend')).toHaveCount(0);
    await page.clock.fastForward(30001);
    await expect(input).toBeDisabled();
    await expect(page.locator('#notice')).toContainText('Time expired');
    await page.locator('#reset').click();
    await page.clock.fastForward(60000);
    await expect(page.locator('#notice')).toHaveText('Timer not started.');
    await expect(page.locator('#trigger')).toBeEnabled();
  }
});

test('two-page process carries only the synthetic selection and exposes the intended repeated-entry difference', async ({ page }) => {
  for (const mode of ['fail', 'pass']) {
    const start = `http://127.0.0.1:4178/laboratory/fixtures/process/start-${mode}.html`;
    await page.goto(start);
    await page.locator('#sample').click();
    await page.locator('#trigger').click();
    await expect(page).toHaveURL(start.replace('start-', 'repeat-'));
    await expect(page.locator('#case-target')).toHaveValue(mode === 'pass' ? 'Cedar Loop' : '');
    expect(await page.evaluate(() => sessionStorage.getItem('access-lens-laboratory-trail'))).toBe('Cedar Loop');
    if (mode === 'fail') {
      await expect(page.locator('main')).not.toContainText('Cedar Loop');
      await page.locator('#case-target').fill('Cedar Loop');
    }
    await page.locator('#finish').click();
    await expect(page.locator('#outcome')).toHaveText('Synthetic request completed.');
    expect(await page.evaluate(() => sessionStorage.getItem('access-lens-laboratory-trail'))).toBeNull();
    await page.locator('#reset').click();
    await expect(page).toHaveURL(start);
    await expect(page.locator('#trail')).toHaveValue('');
    await page.goto(start.replace('start-', 'repeat-'));
    await expect(page).toHaveURL(start);
  }
});

test('keyboard cycle is opt-in, bounded by the test and recoverable through reset or reload', async ({ page }) => {
  for (const mode of ['trap', 'exit']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/keyboard/${mode}.html`);
    await expect(page.locator('#state')).toHaveText('Inactive.');
    await page.locator('#last').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#after')).toBeFocused();
    await page.locator('#trigger').click();
    await expect(page.locator('#first')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#last')).toBeFocused();
    if (mode === 'trap') {
      for (let attempt = 0; attempt < 4; attempt++) {
        await page.keyboard.press('Tab');
        await expect(page.locator(attempt % 2 ? '#last' : '#first')).toBeFocused();
      }
      await page.locator('#first').focus();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('#last')).toBeFocused();
    } else {
      await page.keyboard.press('Tab');
      await expect(page.locator('#after')).toBeFocused();
      await page.locator('#first').focus();
      await page.keyboard.press('Shift+Tab');
      await expect(page.locator('#reset')).toBeFocused();
    }
    await page.locator('#reset').click();
    await expect(page.locator('#state')).toHaveText('Inactive.');
    await page.locator('#trigger').click();
    await page.reload();
    await expect(page.locator('#state')).toHaveText('Inactive.');
    await page.locator('#last').focus();
    await page.keyboard.press('Tab');
    await expect(page.locator('#after')).toBeFocused();
  }
});

test('graphical control pairs preserve accessible naming while exposing opposite solid-fill contrast conditions', async ({ page }, testInfo) => {
  for (const mode of ['fail', 'pass']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/controls/graphic-${mode}.html`);
    await expect(page.getByRole('button', { name: 'Expand trail details', exact: true })).toBeVisible();
    for (const file of [require.resolve('axe-core/axe.min.js'), ...['workflow.js', 'features.js', 'contrast.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
    const observed = await page.evaluate(async () => {
      const button = document.querySelector('#case-target'), arrow = document.querySelector('#arrow');
      const foreground = getComputedStyle(arrow).fill, background = getComputedStyle(button).backgroundColor;
      const hex = color => '#' + color.match(/\d+/g).slice(0, 3).map(value => Number(value).toString(16).padStart(2, '0')).join('');
      const results = await accessLensFeatures.runAxe(document);
      return { ratio: accessLensContrast.ratio(hex(foreground), hex(background)), foreground, background,
        named: results.passes.find(rule => rule.id === 'button-name')?.nodes.some(node => document.querySelector(node.target[0]) === button),
        opacity: getComputedStyle(arrow).opacity, hasText: Boolean(button.textContent.trim()) };
    });
    expect(observed.named).toBe(true); expect(observed.hasText).toBe(false);
    expect(observed.background).toBe('rgb(255, 255, 255)'); expect(observed.opacity).toBe('1');
    if (mode === 'fail') expect(observed.ratio).toBeLessThan(3); else expect(observed.ratio).toBeGreaterThan(3);
    await page.screenshot({ path: testInfo.outputPath(`graphic-${mode}.png`) });
    await page.locator('#case-target').focus(); await page.keyboard.press('Enter');
    await expect(page.locator('#details')).toBeVisible();
    await expect(page.locator('#case-target')).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Space'); await expect(page.locator('#details')).toBeHidden();
  }
});

test('input-purpose context examples share conservative evidence without automatic applicability claims',async({page})=>{
 const observations=[];
 for(const fixture of ['missing','other-person']){
  await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/purpose/${fixture}.html`);
  for(const file of [require.resolve('axe-core/axe.min.js'),...['workflow.js','features.js','inspection.js','checks.js','export.js'].map(name=>path.resolve(name))])await page.addScriptTag({path:file});
  observations.push(await page.evaluate(async()=>{
   const results=await accessLensFeatures.runAxe(document),report=accessLensExport({results,inventory:accessLensInventory(),scannedAt:results.timestamp});
   const candidates=report.supplementalChecks.checks.find(check=>check.id==='input-purpose').observations;
   return {measurements:candidates.map(item=>item.measurements),status:report.wcagCoverage.criteria.find(item=>item.id==='1.3.5').status,containsLabel:/Emergency contact|Your email address/.test(JSON.stringify(report))};
  }));
 }
 expect(observations[0].measurements).toEqual(observations[1].measurements);expect(observations[0].measurements).toHaveLength(1);
 expect(observations.every(item=>item.status==='needs-review'&&!item.containsLabel)).toBe(true);
});

test('language mismatch fixture cannot be approved from a valid language token alone',async({page})=>{
 await page.goto('http://127.0.0.1:4178/laboratory/fixtures/language/mismatch.html');await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 expect(await page.locator('html').getAttribute('lang')).toBe('es');await expect(page.locator('main')).toContainText('written in English');
 const result=await page.evaluate(async()=>axe.run(document,{runOnly:{type:'rule',values:['html-has-lang','html-lang-valid']}}));
 expect(result.violations).toHaveLength(0);expect(result.passes.map(rule=>rule.id)).toEqual(expect.arrayContaining(['html-has-lang','html-lang-valid']));
 const item=manifest.cases.find(item=>item.id==='language-mismatch-review');expect(item.expected.method).toBe('manual');expect(item.knownCondition).toBe('fail');
});

test('Spanish language-part fixtures preserve intended markup while valid tokens remain insufficient for approval',async({page})=>{
 for(const [fixture,own,effective]of [['parts-declared','es','es'],['parts-missing',null,'en'],['parts-wrong','en','en'],['parts-name',null,'en']]){
  await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/language/${fixture}.html`);
  await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
  const observed=await page.evaluate(async()=>{const target=document.querySelector('#case-target');return {own:target.getAttribute('lang'),effective:target.closest('[lang]').getAttribute('lang'),violations:(await axe.run(document,{runOnly:{type:'rule',values:['valid-lang']}})).violations.map(rule=>rule.id)};});
  expect(observed).toEqual({own,effective,violations:[]});
 }
 const cases=manifest.cases.filter(item=>['parts-spanish-declared','parts-spanish-missing','parts-spanish-wrong','parts-name-exception'].includes(item.id));
 expect(cases).toHaveLength(4);expect(cases.every(item=>item.expected.method==='manual')).toBe(true);
});

test('dragging fixtures require real movement and expose the intended pointer/keyboard alternatives',async({page},testInfo)=>{
 for(const mode of ['drag-only','pointer-alternative','keyboard-only']){
  await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/dragging/${mode}.html`);
  await expect(page.locator('#position')).toHaveText('source');await expect(page.locator('#moves')).toHaveText('0');
  await page.locator('#case-target').click();await page.locator('#destination').click();await expect(page.locator('#position')).toHaveText('source');
  await page.locator('#case-target').dragTo(page.locator('#destination'));await expect(page.locator('#destination #case-target')).toHaveCount(1);await expect(page.locator('#moves')).toHaveText('1');
  await page.locator('#reset').click();await expect(page.locator('#position')).toHaveText('source');await expect(page.locator('#moves')).toHaveText('0');
  if(mode==='pointer-alternative'){
   await page.locator('#move').click();await expect(page.locator('#position')).toHaveText('destination');await page.locator('#move').click();await expect(page.locator('#moves')).toHaveText('1');
   await page.locator('#reset').click();await page.locator('#move').focus();await page.keyboard.press('Enter');await expect(page.locator('#position')).toHaveText('destination');
  }else{
   await expect(page.locator('#move')).toHaveCount(0);await page.locator('#case-target').focus();await page.keyboard.press('ArrowRight');
   await expect(page.locator('#position')).toHaveText(mode==='keyboard-only'?'destination':'source');if(mode==='keyboard-only')await expect(page.locator('#case-target')).toBeFocused();
  }
  await page.screenshot({path:testInfo.outputPath(`dragging-${mode}.png`)});
  await page.reload();await expect(page.locator('#position')).toHaveText('source');await expect(page.locator('#moves')).toHaveText('0');
 }
});

test('path gesture simulations reject clicks and deviating paths while buttons provide equivalent navigation', async ({ page }, testInfo) => {
  for (const mode of ['path-only', 'path-buttons']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/gestures/${mode}.html`);
    const surface = page.locator('#surface'), value = page.locator('#value');
    await surface.click(); await expect(value).toHaveText('1');
    const box = await surface.boundingBox(), x = box.x + box.width - 50, y = box.y + box.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x - 50, y + 35); await page.mouse.move(x - 140, y); await page.mouse.up();
    await expect(value).toHaveText('1');
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x - 140, y, { steps: 8 }); await page.mouse.up();
    await expect(value).toHaveText('2');
    await page.locator('#reset').click(); await expect(value).toHaveText('1');
    await surface.dispatchEvent('pointerdown', { pointerId: 8, clientX: x, clientY: y, button: 0 });
    await surface.dispatchEvent('pointercancel', { pointerId: 8 });
    await surface.dispatchEvent('pointerup', { pointerId: 8, clientX: x - 150, clientY: y });
    await expect(value).toHaveText('1');
    if (mode === 'path-buttons') {
      await page.locator('#alternative').click(); await expect(value).toHaveText('2');
      await page.locator('#reset').click(); await page.locator('#alternative').focus();
      await page.keyboard.press('Enter'); await expect(value).toHaveText('2');
      await expect(page.locator('#alternative')).toBeFocused();
    } else await expect(page.locator('#alternative')).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath(`${mode}.png`) });
    await page.reload(); await expect(value).toHaveText('1');
  }
});

test('multipoint simulations require two pointers and offer equivalent zoom buttons only in the positive case', async ({ page }) => {
  for (const mode of ['multipoint-only', 'multipoint-buttons']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/gestures/${mode}.html`);
    const surface = page.locator('#surface'), value = page.locator('#value');
    const pointer = (type, id, x) => surface.dispatchEvent(type, { pointerId: id, pointerType: 'touch', clientX: x, clientY: 350, button: 0 });
    await pointer('pointerdown', 1, 100); await pointer('pointermove', 1, 180); await pointer('pointerup', 1, 180);
    await expect(value).toHaveText('100');
    await pointer('pointerdown', 1, 100); await pointer('pointerdown', 2, 150);
    await pointer('pointermove', 2, 175); await expect(value).toHaveText('100');
    await pointer('pointermove', 2, 195); await pointer('pointermove', 2, 230);
    await expect(value).toHaveText('125');
    await pointer('pointerup', 1, 100); await pointer('pointerup', 2, 230);
    await page.locator('#reset').click();
    await pointer('pointerdown', 1, 100); await pointer('pointerdown', 2, 150);
    await pointer('pointercancel', 2, 150); await pointer('pointermove', 1, 250);
    await expect(value).toHaveText('100');
    if (mode === 'multipoint-buttons') {
      await page.locator('#alternative').click(); await expect(value).toHaveText('125');
      await page.locator('#reset').click(); await page.locator('#alternative').focus();
      await page.keyboard.press('Space'); await expect(value).toHaveText('125');
    } else await expect(page.locator('#alternative')).toHaveCount(0);
    await page.reload(); await expect(value).toHaveText('100');
  }
});

test('motion simulations separate equivalent controls from disabling responses and never start automatically', async ({ page }, testInfo) => {
  for (const mode of ['motion-only', 'alternative-only', 'complete']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/motion/${mode}.html`);
    const value = page.locator('#value');
    const tilt = beta => page.evaluate(beta => {
      const event = new Event('deviceorientation'); Object.defineProperty(event, 'beta', { value: beta }); window.dispatchEvent(event);
    }, beta);
    await expect(page.locator('#inject')).toBeDisabled(); await tilt(50); await expect(value).toHaveText('1');
    await page.locator('#start').click(); await tilt(null); await tilt(20); await expect(value).toHaveText('1');
    await page.locator('#inject').click(); await expect(value).toHaveText('2');
    await tilt(60); await expect(value).toHaveText('2');
    await tilt(0); await tilt(50); await expect(value).toHaveText('3');
    if (mode === 'complete') {
      await page.locator('#motion-enabled').uncheck(); await page.locator('#inject').click(); await expect(value).toHaveText('3');
      await page.locator('#alternative').click(); await expect(value).toHaveText('4');
      await page.locator('#motion-enabled').check(); await page.locator('#inject').click(); await expect(value).toHaveText('5');
    } else await expect(page.locator('#motion-enabled')).toHaveCount(0);
    await page.locator('#reset').click(); await expect(value).toHaveText('1');
    if (mode !== 'motion-only') {
      await page.locator('#alternative').focus(); await page.keyboard.press('Enter'); await expect(value).toHaveText('2');
    } else await expect(page.locator('#alternative')).toHaveCount(0);
    await tilt(0); await tilt(50); await expect(value).toHaveText(mode === 'motion-only' ? '1' : '2');
    await page.screenshot({ path: testInfo.outputPath(`${mode}.png`) });
    await page.reload(); await expect(value).toHaveText('1'); await expect(page.locator('#inject')).toBeDisabled();
  }
});

test('pointer cancellation fixtures distinguish committed down-actions, release activation and reversible previews', async ({ page }) => {
  for (const mode of ['down', 'release', 'reversal']) {
    await page.goto(`http://127.0.0.1:4178/laboratory/fixtures/cancellation/${mode}.html`);
    const action = page.locator('#action'), result = page.locator('#result');
    const box = await action.boundingBox(), x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    await expect(result).toHaveText(mode === 'down' ? 'Trail selected' : mode === 'release' ? 'Trail not selected' : 'Preview visible');
    await page.mouse.move(x + box.width + 100, y); await page.mouse.up();
    await expect(result).toHaveText(mode === 'down' ? 'Trail selected' : mode === 'release' ? 'Trail not selected' : 'Preview hidden');
    await expect(page.locator('#preview')).toBeHidden();
    await page.locator('#reset').click();
    await page.mouse.move(x, y); await page.mouse.down(); await page.mouse.up();
    await expect(result).toHaveText(mode === 'reversal' ? 'Preview hidden' : 'Trail selected');
    await page.locator('#reset').click(); await action.focus();
    if (mode === 'reversal') {
      await page.keyboard.down('Space'); await expect(page.locator('#preview')).toBeVisible();
      await page.keyboard.up('Space'); await expect(page.locator('#preview')).toBeHidden();
      await action.dispatchEvent('pointerdown', { button: 0 }); await expect(page.locator('#preview')).toBeVisible();
      await action.dispatchEvent('pointercancel'); await expect(page.locator('#preview')).toBeHidden();
      await page.keyboard.down('Enter'); await expect(page.locator('#preview')).toBeVisible();
      await page.locator('#reset').focus(); await expect(page.locator('#preview')).toBeHidden(); await page.keyboard.up('Enter');
    } else { await page.keyboard.press('Enter'); await expect(result).toHaveText('Trail selected'); }
    await page.reload(); await expect(result).toHaveText(mode === 'reversal' ? 'Preview hidden' : 'Trail not selected');
  }
});
