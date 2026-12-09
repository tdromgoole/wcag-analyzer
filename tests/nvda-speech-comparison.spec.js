const { test, expect } = require('@playwright/test');
const { compareSpeech, snapshotFixture, scenarios } = require('../screen-reader-tests/support/speech-comparison');
const { observeStatusWindow } = require('../screen-reader-tests/support/status-window');
const root = 'http://127.0.0.1:4178/laboratory/fixtures/';

test('browser fixtures plus synthetic speech distinguish good, missing, reversed, and ambiguous announcements', async ({ page }) => {
  for (const [fixture, caseId, expected] of [
    ['source-order', 'sequence-source-order', 'matched'],
    ['visual-only', 'sequence-visual-only', 'out-of-order'],
    ['independent-cards', 'sequence-independent-cards', 'needs-review']
  ]) {
    await page.goto(root + `sequence/${fixture}.html`);
    const before = await snapshotFixture(page);
    expect(before.complete).toBe(true);
    // Model-only speech follows actual fixture DOM order; this is not NVDA evidence.
    const speech = before.text;
    const input = { caseId, actionId: 'model-reading', speech, before, after: before, healthy: true };
    expect(compareSpeech(input).status).toBe(expected);
    if (fixture === 'source-order') {
      expect(compareSpeech({ ...input, speech: speech.replace('In that form, enter Cedar Loop.', '') }).status).toBe('missing-announcement');
      expect(compareSpeech({ ...input, actions: scenarios[caseId].phrases.map((text, index) => ({ actionId: `read-${index}`, speech: text })) }).status).toBe('matched');
      expect(compareSpeech({ ...input, speech: speech + speech }).status).toBe('needs-review');
      expect(compareSpeech({ ...input, speech: 'PRIVATE_UNRELATED. ' + speech })).not.toHaveProperty('speech');
      expect(JSON.stringify(compareSpeech({ ...input, speech: 'PRIVATE_UNRELATED. ' + speech }))).not.toContain('PRIVATE_UNRELATED');
      expect(compareSpeech({ ...input, after: { ...before, text: before.text + ' Changed' } }).status).toBe('needs-review');
      for (const change of [{ healthy: false }, { after: { complete: false } }, { speech: undefined }, { after: { ...before, ax: [] } }]) {
        expect(compareSpeech({ ...input, ...change })).toMatchObject({ status: 'needs-review', manualReviewRequired: true });
      }
    }
  }
});

test('live-region comparison uses real before/after DOM and AX snapshots for both existing fixtures', async ({ page }) => {
  for (const [fixture, caseId] of [['pass', 'dynamic-announced-status'], ['manual', 'dynamic-unannounced-status']]) {
    await page.goto(root + `dynamic/${fixture}.html`);
    const before = await snapshotFixture(page);
    await page.locator('#trigger').focus();
    await page.keyboard.press('Enter');
    const after = await snapshotFixture(page);
    expect(before.text).toBe('Task ready.'); expect(after.text).toBe('Task completed.');
    expect(before.role).toBe(fixture === 'pass' ? 'status' : null);
    const input = { caseId, actionId: 'model-status', before, after, healthy: true };
    expect(compareSpeech({ ...input, speech: fixture === 'pass' ? 'Task completed.' : '' }).status).toBe(fixture === 'pass' ? 'matched' : 'missing-announcement');
    expect(compareSpeech({ ...input, speech: 'Task completed.', before: after }).status).toBe('needs-review');
  }
});

test('status callback receives full ordered action speech before reduction and snapshots bracket activation', async () => {
  let clock = 0, activated = false;
  const events = [];
  const fullSpeech = 'PRIVATE_UNRELATED. First announcement. Task completed. Last announcement.';
  const result = await observeStatusWindow({
    capture: async action => { await action(); return { spokenPhrase: fullSpeech }; },
    snapshot: async () => { events.push(activated ? 'after' : 'before'); return { complete: true }; },
    activate: async () => { events.push('activate'); activated = true; },
    sample: async () => ({ samePage: true, focused: true, updated: true }),
    compare: input => { events.push('compare'); expect(input.speech).toBe(fullSpeech); expect(input.before.complete && input.after.complete).toBe(true); return { status: 'needs-review' }; },
    now: () => clock, wait: async ms => { clock += ms; }, durationMs: 1000, captureTimeoutMs: 2000
  });
  expect(events).toEqual(['before', 'activate', 'after', 'compare']);
  expect(result.observedSpeechSnippets).toEqual(['Task completed']);
  expect(JSON.stringify(result)).not.toContain('PRIVATE_UNRELATED');
});

test('snapshot failure remains incomplete rather than establishing absence', async ({ page }) => {
  await page.goto(root + 'sequence/source-order.html');
  await page.locator('#case-target').evaluate(target => target.remove());
  expect(await snapshotFixture(page)).toEqual({ complete: false });
  await page.close();
  expect(await snapshotFixture(page)).toEqual({ complete: false });
});
