const steps = ['Open the route form', 'In that form, enter Cedar Loop', 'Then send the completed form'];
const scenarios = Object.freeze({
  'dynamic-announced-status': { kind: 'status', phrases: ['Task completed'], before: 'Task ready.', after: 'Task completed.' },
  'dynamic-unannounced-status': { kind: 'status', phrases: ['Task completed'], before: 'Task ready.', after: 'Task completed.' },
  'sequence-source-order': { kind: 'sequence', phrases: steps },
  'sequence-visual-only': { kind: 'sequence', phrases: steps },
  'sequence-independent-cards': { kind: 'ambiguous', phrases: ['Hill route', 'Lake route', 'Meadow route'] }
});
const normalize = text => text.toLowerCase().replace(/[.,!?;:]/g, '').replace(/\s+/g, ' ').trim();

// Complete action speech enters here. Only fixture phrases and positions leave it.
function compareSpeech({ caseId, actionId, speech, actions, before, after, healthy = false }) {
  const scenario = scenarios[caseId];
  const base = { caseId, actionId, status: 'needs-review', manualReviewRequired: true, reasons: [], expected: scenario?.phrases || [] };
  if (actions) speech = actions.every(action => typeof action.speech === 'string') ? actions.map(action => action.speech).join('\n') : undefined;
  if (!scenario || !healthy || typeof speech !== 'string' || !before?.complete || !after?.complete) {
    return { ...base, reasons: ['Incomplete capture, readiness checks, scenario, or snapshots.'] };
  }
  const text = normalize(speech);
  const positions = scenario.phrases.map(phrase => text.indexOf(normalize(phrase)));
  const observed = scenario.phrases.map((phrase, index) => ({ phrase, position: positions[index] })).filter(item => item.position >= 0).sort((a, b) => a.position - b.position);
  const actionMatches = actions?.map(action => ({ actionId: action.actionId, phrases: scenario.phrases.filter(phrase => normalize(action.speech).includes(normalize(phrase))) }));
  const result = { ...base, observed, ...(actionMatches ? { actions: actionMatches } : {}), snapshots: { before, after } };
  if (scenario.kind === 'ambiguous') return { ...result, reasons: ['Relative card order has no explicit meaningful dependency; assess applicability manually.'] };
  if (scenario.kind === 'status' && (before.text !== scenario.before || after.text !== scenario.after)) {
    return { ...result, reasons: ['Expected before/after status transition was not established.'] };
  }
  if (scenario.kind === 'sequence' && before.text !== after.text) return { ...result, reasons: ['Instruction content changed during reading.'] };
  const expectedText = scenario.kind === 'status' ? [scenario.after] : scenario.phrases;
  if (scenario.kind === 'status' && !before.ax.some(node => normalize(node.name).includes(normalize(scenario.before)))) {
    return { ...result, reasons: ['Before-trigger accessibility evidence is incomplete.'] };
  }
  if (expectedText.some(phrase => !normalize(after.text).includes(normalize(phrase)) || !after.ax.some(node => normalize(node.name).includes(normalize(phrase))))) {
    return { ...result, reasons: ['DOM and accessibility-tree evidence is incomplete or disagrees with the scenario.'] };
  }
  if (scenario.phrases.some(phrase => text.indexOf(normalize(phrase)) !== text.lastIndexOf(normalize(phrase)))) {
    return { ...result, reasons: ['Repeated phrases make alignment ambiguous.'] };
  }
  if (positions.some(position => position < 0)) return { ...result, status: 'missing-announcement', reasons: ['Required speech was absent within the recorded action window.'] };
  const orderIn = content => scenario.phrases.map(phrase => ({ phrase, position: normalize(content).indexOf(normalize(phrase)) })).sort((a, b) => a.position - b.position).map(item => item.phrase);
  result.orders = { speech: observed.map(item => item.phrase), dom: orderIn(after.text), accessibility: orderIn(after.ax.filter(node => node.role === 'StaticText').map(node => node.name).join(' ')) };
  if (positions.some((position, index) => index && position < positions[index - 1])) return { ...result, status: 'out-of-order', reasons: ['Spoken order contradicts the explicit dependent instruction sequence.'] };
  if (scenario.kind === 'sequence' && (JSON.stringify(result.orders.dom) !== JSON.stringify(result.orders.speech) || JSON.stringify(result.orders.accessibility) !== JSON.stringify(result.orders.speech))) {
    return { ...result, reasons: ['Speech, DOM, and accessibility-tree order disagree; review the captured reading path.'] };
  }
  return { ...result, status: 'matched', manualReviewRequired: false, reasons: ['Scoped expected announcements matched; human WCAG assessment remains separate.'] };
}

async function snapshotFixture(page) {
  let session;
  try {
    session = await page.context().newCDPSession(page);
    if (!await page.locator('#case-target').count()) return { complete: false };
    const dom = await page.locator('#case-target').evaluate(target => ({ text: target.textContent.trim(), role: target.getAttribute('role'), live: target.getAttribute('aria-live'),
      focusedId: document.activeElement?.id || null, order: [...target.querySelectorAll('[id]')].map(node => node.id),
      visualOrder: [...target.children].sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map(node => node.id) }), undefined, { timeout: 2000 });
    const { root } = await session.send('DOM.getDocument');
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector: '#case-target' });
    const { node } = await session.send('DOM.describeNode', { nodeId, depth: -1 });
    const ids = new Set();
    const visit = item => { ids.add(item.backendNodeId); for (const child of item.children || []) visit(child); };
    visit(node);
    const { nodes } = await session.send('Accessibility.getFullAXTree');
    const ax = nodes.filter(item => ids.has(item.backendDOMNodeId) && !item.ignored).map(item => ({ backendNodeId: item.backendDOMNodeId, role: item.role?.value || '', name: item.name?.value || '', properties: item.properties || [] }));
    return { ...dom, ax, complete: ax.length > 0, capturedAt: new Date().toISOString() };
  } catch {
    return { complete: false };
  } finally { if (session) await session.detach().catch(() => {}); }
}
module.exports = { compareSpeech, snapshotFixture, scenarios };
