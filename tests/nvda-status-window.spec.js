const { test, expect } = require('@playwright/test');
const { observeStatusWindow } = require('../screen-reader-tests/support/status-window');

function model(options = {}) {
  let clock = 0, activated = false, speech = '';
  return { capture: async action => { await action(); return { spokenPhrase: speech }; }, activate: async () => { clock += options.activationDelay || 0; activated = true; },
    sample: async () => ({ samePage: true, focused: true, updated: activated, ...options.state }), now: () => clock,
    wait: async ms => { clock += ms; if (options.announceAt !== undefined && clock >= options.announceAt) speech = 'PRIVATE_UNRELATED. Task completed.'; },
    durationMs: 1000, captureTimeoutMs: 2000, ...options.override };
}

test('speech-window helper observes the full bounded window; model-only silence is not real NVDA evidence', async () => {
  const result = await observeStatusWindow(model());
  expect(result).toMatchObject({ statusObserved: false, requestedMs: 1000, observationMs: 1000, completeWindow: true, observedSpeechSnippets: [] });
  expect(result.focusSamples).toBeGreaterThan(1);
});

test('speech-window helper detects delayed captured status and discards unrelated speech', async () => {
  const result = await observeStatusWindow(model({ announceAt: 750 }));
  expect(result.statusObserved).toBe(true); expect(result.observedSpeechSnippets).toEqual(['Task completed']); expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

test('slow keyboard activation does not shorten the post-activation observation window', async () => {
  const result = await observeStatusWindow(model({ activationDelay: 900 }));
  expect(result.observationMs).toBe(1000); expect(result.captureMs).toBe(1900); expect(result.focusSamples).toBeGreaterThan(1);
});

for (const [state, code] of [[{ samePage: false }, 'FIXTURE_CHANGED'], [{ focused: false }, 'FOCUS_LOST'], [{ updated: false }, 'STATUS_NOT_UPDATED']]) {
  test(`speech-window helper rejects ${code} instead of treating it as silence`, async () => {
    await expect(observeStatusWindow(model({ state }))).rejects.toThrow(code);
  });
}

test('speech-window helper rejects inactive or malformed capture', async () => {
  await expect(observeStatusWindow(model({ override: { capture: async () => ({ spokenPhrase: '' }) } }))).rejects.toThrow('CAPTURE_INACTIVE');
  await expect(observeStatusWindow(model({ override: { capture: async action => { await action(); return {}; } } }))).rejects.toThrow('CAPTURE_INACTIVE');
});

test('speech-window helper bounds a stuck capture without accepting a negative result', async () => {
  await expect(observeStatusWindow(model({ override: { capture: async () => new Promise(() => {}) } }))).rejects.toThrow('CAPTURE_TIMEOUT');
});
