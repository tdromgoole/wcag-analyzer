// Capture must stay active around the whole observation window. Reading an idle
// Guidepup log is insufficient: the pinned client logs action capture batches.
async function observeStatusWindow({ capture, activate, sample, snapshot, compare, now = () => performance.now(), wait = ms => new Promise(resolve => setTimeout(resolve, ms)), durationMs = 5000, captureTimeoutMs = 20000 }) {
  if (!Number.isFinite(durationMs) || durationMs < 1000 || durationMs > 10000 || !Number.isFinite(captureTimeoutMs) || captureTimeoutMs <= durationMs) throw new Error('INVALID_OBSERVATION_WINDOW');
  let activated = false, samples = 0, observationMs = 0, timer, before, after;
  const captureStarted = now();
  const pending = capture(async () => {
    if (snapshot) before = await snapshot();
    await activate(); activated = true;
    const start = now();
    do {
      const state = await sample(); samples++;
      if (state.samePage !== true) throw new Error('FIXTURE_CHANGED');
      if (state.focused !== true) throw new Error('FOCUS_LOST');
      if (state.updated !== true) throw new Error('STATUS_NOT_UPDATED');
      const remaining = durationMs - (now() - start);
      if (remaining <= 0) break;
      await wait(Math.min(250, remaining));
    } while (true);
    observationMs = now() - start;
    if (snapshot) after = await snapshot();
  });
  try {
    const result = await Promise.race([pending, new Promise((resolve, reject) => { timer = setTimeout(() => reject(new Error('CAPTURE_TIMEOUT')), captureTimeoutMs); })]);
    if (!activated || !samples || observationMs < durationMs || typeof result?.spokenPhrase !== 'string') throw new Error('CAPTURE_INACTIVE');
    // Compare the entire ordered action capture before the legacy regex reduction.
    const comparison = compare ? await compare({ speech: result.spokenPhrase, before, after, healthy: true }) : undefined;
    const match = /Task completed/i.exec(result.spokenPhrase);
    return { statusObserved: Boolean(match), observedSpeechSnippets: match ? [match[0]] : [],
      requestedMs: durationMs, observationMs, captureMs: now() - captureStarted, focusSamples: samples,
      activation: 'playwright-native-keyboard', completeWindow: true, ...(comparison ? { comparison } : {}) };
  } finally { clearTimeout(timer); }
}
module.exports = { observeStatusWindow };
