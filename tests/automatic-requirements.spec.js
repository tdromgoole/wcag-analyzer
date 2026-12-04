const { test, expect } = require('@playwright/test');
const path = require('node:path');

async function scan(page, markup, lang = 'en', options = {}) {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(`<!doctype html><html${lang === null ? '' : ` lang="${lang}"`}><head>${options.title === null ? '' : `<title>${options.title ?? 'Scan fixture'}</title>`}${options.head || ''}<style>body{background:white;color:black}button{min-width:100px;min-height:40px}p{font:16px Arial}</style></head><body><main><h1>Scan fixture</h1>${markup}</main></body></html>`);
  if (options.prepare) await page.evaluate(options.prepare);
  await page.evaluate(budgets => { window.scanBudgets = budgets; }, options.budgets || {});
  await page.evaluate(() => {
    window.savedScans = [];
    window.scanMessages = [];
    window.chrome = { runtime: {
      sendMessage: async message => {
        scanMessages.push(structuredClone(message));
        if (message.type === 'access-lens-check-limits') return { limits: window.scanBudgets };
        if (message.type === 'access-lens-auto-check') return { enabled: true };
        if (message.type === 'access-lens-auto-result') { savedScans.push(message.report); return { saved: true }; }
        return { ok: true };
      }, onMessage: { addListener() {}, removeListener() {} }
    } };
  });
  for (const file of [require.resolve('axe-core/axe.min.js'), ...['inspection.js','checks.js','export.js','workflow.js','features.js','contrast.js'].map(name => path.resolve(name))]) await page.addScriptTag({ path: file });
  if (options.beforeStart) await page.evaluate(options.beforeStart);
  await page.addScriptTag({ path: path.resolve('auto-scan.js') });
  if (options.expectFailure) {
    await expect.poll(() => page.evaluate(() => scanMessages.some(message => message.type === 'access-lens-auto-failed'))).toBe(true);
    return null;
  }
  await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(1);
  const report = await page.evaluate(() => savedScans[0]);
  if (!options.keepRunning) await page.evaluate(() => __accessLensAutoScan.stop());
  return report;
}

const image = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
for (const example of [
  { name: 'accessible button names', rule: 'button-name', bad: '<button></button>', good: '<button aria-label="Save"></button>' },
  { name: 'associated form labels', rule: 'label', bad: '<input type="text">', good: '<label>Name <input type="text"></label>' },
  { name: 'image alternatives', rule: 'image-alt', bad: `<img src="${image}" width="30" height="30">`, good: `<img src="${image}" width="30" height="30" alt="Example">` },
  { name: 'page language presence', rule: 'html-has-lang', bad: '<p>Text</p>', good: '<p>Text</p>', lang: null },
  { name: 'page language validity', rule: 'html-lang-valid', bad: '<p>Text</p>', good: '<p>Text</p>', lang: 'invalid-language' },
  { name: 'text contrast', rule: 'color-contrast', bad: '<p style="color:#ddd">Low contrast text</p>', good: '<p style="color:#111">Readable text</p>' }
]) {
  test(`automatic scan detects and clears ${example.name}`, async ({ page }) => {
    const bad = await scan(page, example.bad, example.lang === undefined ? 'en' : example.lang);
    expect(bad.results.violations.map(rule => rule.id)).toContain(example.rule);
    const good = await scan(page, example.good);
    expect(good.results.violations.map(rule => rule.id)).not.toContain(example.rule);
    expect(good.results.passes.map(rule => rule.id)).toContain(example.rule);
  });
}

test('automatic scans queue keyboard access and focus visibility review without moving focus or activating controls', async ({ page }) => {
  const report = await scan(page, `<button autofocus onclick="window.activated=true">Save</button><div role="button" onclick="window.activated=true" style="cursor:pointer">Custom action</div><button tabindex="-1" style="outline:none;box-shadow:none">Programmatic focus</button><button disabled>Unavailable</button><button hidden>Hidden</button>`);
  const check = report.supplementalChecks.checks.find(check => check.id === 'keyboard-interaction');
  expect(check.criteria).toEqual(expect.arrayContaining(['2.1.1','2.4.7']));
  expect(check.status).toBe('needs-review');
  expect(check.reviewRequired).toBe(true);
  expect(check.observations).toHaveLength(4);
  for (const item of check.observations) {
    expect(item.measurements).toMatchObject({ keyboardAccessReviewRequired: true, focusVisibilityReviewRequired: true });
  }
  expect(check.observations.some(item => item.measurements.declaredInteractiveRole && item.measurements.tabIndex === -1)).toBe(true);
  expect(check.observations.some(item => item.measurements.disabled)).toBe(true);
  expect(await page.evaluate(() => window.activated)).toBeUndefined();
  expect(await page.evaluate(() => document.activeElement === document.querySelector('button'))).toBe(true);
  expect(report.keyboardTest).toBeUndefined();
});

for (const example of [
  { name: 'missing page titles', rule: 'document-title', bad: '<p>Content</p>', good: '<p>Content</p>', badOptions: { title: null } },
  { name: 'empty page titles', rule: 'document-title', bad: '<p>Content</p>', good: '<p>Content</p>', badOptions: { title: '' } },
  { name: 'accessible link names', rule: 'link-name', bad: '<a href="/next"><span aria-hidden="true">→</span></a>', good: '<a href="/next" aria-label="Next page"><span aria-hidden="true">→</span></a>' },
  { name: 'visible labels included in accessible names', rule: 'label-content-name-mismatch', bad: '<button aria-label="Send">Save</button>', good: '<button aria-label="Save changes">Save</button>' },
  { name: 'valid input purpose tokens', rule: 'autocomplete-valid', bad: '<label>Email <input autocomplete="invalid-purpose"></label>', good: '<label>Email <input autocomplete="email"></label>' },
  { name: 'undersized adjacent pointer targets', rule: 'target-size', bad: '<button style="min-width:0;min-height:0;width:10px;height:10px;padding:0" aria-label="First"></button><button style="min-width:0;min-height:0;width:10px;height:10px;padding:0" aria-label="Second"></button>', good: '<button>First</button><button>Second</button>' },
  { name: 'language tokens on passages', rule: 'valid-lang', bad: '<p lang="invalid-language">Bonjour</p>', good: '<p lang="fr">Bonjour</p>' },
  { name: 'list child relationships', rule: 'list', bad: '<ul><div>Item</div></ul>', good: '<ul><li>Item</li></ul>' },
  { name: 'table header references', rule: 'td-headers-attr', bad: '<table><tr><th id="heading">Name</th><td headers="missing-heading">Example</td></tr></table>', good: '<table><tr><th id="heading">Name</th><td headers="heading">Example</td></tr></table>' },
  { name: 'required ARIA child relationships', rule: 'aria-required-children', bad: '<div role="list">Item</div>', good: '<div role="list"><div role="listitem">Item</div></div>' },
  { name: 'ARIA attribute values', rule: 'aria-valid-attr-value', bad: '<button aria-expanded="invalid">Menu</button>', good: '<button aria-expanded="false">Menu</button>' },
  { name: 'required ARIA states', rule: 'aria-required-attr', bad: '<div role="checkbox" tabindex="0" aria-label="Accept"></div>', good: '<div role="checkbox" tabindex="0" aria-label="Accept" aria-checked="false"></div>' },
  { name: 'custom widget names', rule: 'aria-toggle-field-name', bad: '<div role="checkbox" tabindex="0" aria-checked="false"></div>', good: '<div role="checkbox" tabindex="0" aria-checked="false" aria-label="Accept"></div>' },
  { name: 'zoom-restricting viewport settings', rule: 'meta-viewport', bad: '<p>Content</p>', good: '<p>Content</p>', badOptions: { head: '<meta name="viewport" content="width=device-width,user-scalable=no,maximum-scale=1">' }, goodOptions: { head: '<meta name="viewport" content="width=device-width,initial-scale=1">' } },
  { name: 'automatic refresh metadata', rule: 'meta-refresh', bad: '<p>Content</p>', good: '<p>Content</p>', badOptions: { head: '<meta http-equiv="refresh" content="600">' }, correctedInapplicable: true }
]) {
  test(`automatic scan detects and clears ${example.name}`, async ({ page }) => {
    const bad = await scan(page, example.bad, 'en', example.badOptions);
    expect(bad.results.violations.map(rule => rule.id)).toContain(example.rule);
    const good = await scan(page, example.good, 'en', example.goodOptions);
    expect(good.results.violations.map(rule => rule.id)).not.toContain(example.rule);
    expect(good.results.incomplete.map(rule => rule.id)).not.toContain(example.rule);
    const bucket = example.correctedInapplicable ? 'inapplicable' : 'passes';
    expect(good.results[bucket].map(rule => rule.id)).toContain(example.rule);
  });
}

test('automatic scan flags missing input purpose metadata for review without deciding applicability', async ({ page }) => {
  const bad = await scan(page, '<label>Email <input type="email"></label>');
  const check = bad.supplementalChecks.checks.find(check => check.id === 'input-purpose');
  expect(check).toMatchObject({ status: 'needs-review', reviewRequired: true });
  expect(check.observations).toHaveLength(1);
  const good = await scan(page, '<label>Email <input type="email" autocomplete="email"></label>');
  expect(good.supplementalChecks.checks.find(check => check.id === 'input-purpose')).toMatchObject({ status: 'no-indicators-detected', reviewRequired: true, observations: [] });
});

for (const example of [
  { name: 'focusable controls in aria-hidden content', rule: 'aria-hidden-focus', bad: '<div aria-hidden="true"><button>Save</button></div>', good: '<div aria-hidden="true" inert><button>Save</button></div>' },
  { name: 'keyboard access to scrollable regions', rule: 'scrollable-region-focusable', bad: '<div tabindex="-1" style="overflow:auto;height:40px;width:200px"><p>First paragraph</p><p>Second paragraph</p><p>Last paragraph</p></div>', good: '<div tabindex="0" role="region" aria-label="Scrollable text" style="overflow:auto;height:40px;width:200px"><p>First paragraph</p><p>Second paragraph</p><p>Last paragraph</p></div>' },
  { name: 'dialog names', rule: 'aria-dialog-name', bad: '<div role="dialog"><p>Dialog content</p></div>', good: '<div role="dialog" aria-label="Preferences"><p>Dialog content</p></div>' },
  { name: 'alert dialog names', rule: 'aria-dialog-name', bad: '<div role="alertdialog"><p>Confirm action</p></div>', good: '<div role="alertdialog" aria-label="Confirm deletion"><p>Confirm action</p></div>' },
  { name: 'inline styles preventing text spacing overrides', rule: 'avoid-inline-spacing', bad: '<p style="line-height:1!important;letter-spacing:0!important;word-spacing:0!important">Example text</p>', good: '<p style="line-height:1;letter-spacing:0;word-spacing:0">Example text</p>' }
]) {
  test(`automatic scan detects and clears ${example.name}`, async ({ page }) => {
    const bad = await scan(page, example.bad);
    expect(bad.results.violations.map(rule => rule.id)).toContain(example.rule);
    const good = await scan(page, example.good);
    expect(good.results.violations.map(rule => rule.id)).not.toContain(example.rule);
    expect(good.results.incomplete.map(rule => rule.id)).not.toContain(example.rule);
    expect(good.results.passes.map(rule => rule.id)).toContain(example.rule);
  });
}

test('automatic scan accepts small well-spaced targets without a target-size false positive', async ({ page }) => {
  const report = await scan(page, '<button style="min-width:0;min-height:0;width:10px;height:10px;padding:0;margin-right:50px" aria-label="First"></button><button style="min-width:0;min-height:0;width:10px;height:10px;padding:0" aria-label="Second"></button>');
  expect(report.results.violations.map(rule => rule.id)).not.toContain('target-size');
  expect(report.results.incomplete.map(rule => rule.id)).not.toContain('target-size');
  expect(report.results.passes.find(rule => rule.id === 'target-size').nodes).toHaveLength(2);
});

test('automatic scan retains captions and autoplay audio as review evidence without playing media', async ({ page }) => {
  const bad = await scan(page, '<video width="200" height="100" controls></video><audio autoplay></audio>');
  const get = (report, id) => report.supplementalChecks.checks.find(check => check.id === id);
  expect(get(bad, 'video-captions')).toMatchObject({ status: 'needs-review', reviewRequired: true });
  expect(get(bad, 'video-captions').observations).toHaveLength(1);
  expect(get(bad, 'autoplay-media')).toMatchObject({ status: 'needs-review', reviewRequired: true });
  expect(get(bad, 'autoplay-media').observations).toHaveLength(1);
  expect(await page.evaluate(() => [...document.querySelectorAll('audio,video')].every(el => el.paused))).toBe(true);
  const good = await scan(page, '<video width="200" height="100" controls><track kind="captions"></video><audio controls></audio>');
  for (const id of ['video-captions', 'autoplay-media']) expect(get(good, id)).toMatchObject({ status: 'no-indicators-detected', reviewRequired: true, observations: [] });
  expect(get(good, 'media-alternatives')).toMatchObject({ status: 'needs-review', reviewRequired: true });
});

test('automatic scans capture added controls and changed ARIA states when an expanded panel opens', async ({ page }) => {
  const initial = await scan(page, '<button aria-expanded="false">Menu</button>', 'en', { keepRunning: true });
  expect(initial.results.violations.map(rule => rule.id)).not.toContain('button-name');
  await page.evaluate(() => {
    document.querySelector('button').setAttribute('aria-expanded', 'true');
    const button = document.createElement('button');
    document.querySelector('main').append(button);
  });
  await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(2);
  const changed = await page.evaluate(() => savedScans[1]);
  expect(changed.results.violations.map(rule => rule.id)).toContain('button-name');
  expect(changed.pageState.key).not.toBe(initial.pageState.key);
  expect(initial.results.passes.find(rule => rule.id === 'aria-valid-attr-value')).toBeTruthy();
  await page.evaluate(() => {
    document.querySelector('button').setAttribute('aria-expanded', 'invalid');
    document.querySelectorAll('button')[1].setAttribute('aria-label', 'New action');
  });
  await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(3);
  const repaired = await page.evaluate(() => savedScans[2]);
  expect(repaired.results.violations.map(rule => rule.id)).not.toContain('button-name');
  expect(repaired.results.violations.map(rule => rule.id)).toContain('aria-valid-attr-value');
  await page.evaluate(() => __accessLensAutoScan.stop());
});

test('automatic scan detects and clears names, labels and ARIA errors inside open shadow roots', async ({ page }) => {
  const prepareBad = () => {
    document.querySelector('#shadow-host').attachShadow({ mode: 'open' }).innerHTML = '<button></button><input><button aria-expanded="invalid">Menu</button>';
  };
  const prepareGood = () => {
    document.querySelector('#shadow-host').attachShadow({ mode: 'open' }).innerHTML = '<button aria-label="Save"></button><label>Name <input></label><button aria-expanded="false">Menu</button>';
  };
  const bad = await scan(page, '<div id="shadow-host"></div>', 'en', { prepare: prepareBad });
  const good = await scan(page, '<div id="shadow-host"></div>', 'en', { prepare: prepareGood });
  for (const id of ['button-name', 'label', 'aria-valid-attr-value']) {
    const rule = bad.results.violations.find(rule => rule.id === id);
    expect(rule).toBeTruthy();
    expect(rule.nodes.some(node => node.target.flat(Infinity).length >= 2)).toBe(true);
    expect(good.results.violations.map(rule => rule.id)).not.toContain(id);
    expect(good.results.passes.map(rule => rule.id)).toContain(id);
  }
  const keyboard = bad.supplementalChecks.checks.find(check => check.id === 'keyboard-interaction');
  expect(keyboard.observations).toHaveLength(3);
  expect(keyboard.observations.every(item => item.target.length === 2)).toBe(true);
});

test('automatic scan distinguishes hidden, display-none, inert and aria-hidden controls', async ({ page }) => {
  const report = await scan(page, '<div hidden><button></button></div><div style="display:none"><button></button></div><div inert><button></button></div><div aria-hidden="true"><button>Hidden from assistive technology</button></div><button>Visible</button>');
  expect(report.results.violations.map(rule => rule.id)).not.toContain('button-name');
  const hidden = report.results.violations.find(rule => rule.id === 'aria-hidden-focus');
  expect(hidden.nodes).toHaveLength(1);
  const names = report.results.passes.find(rule => rule.id === 'button-name');
  expect(names.nodes).toHaveLength(1);
  const keyboard = report.supplementalChecks.checks.find(check => check.id === 'keyboard-interaction');
  expect(keyboard.observations).toHaveLength(3);
  expect(keyboard.observations.filter(item => item.measurements.inert)).toHaveLength(1);
  expect(keyboard.reviewRequired).toBe(true);
});

test('automatic scan respects aria-labelledby precedence over aria-label and visible text', async ({ page }) => {
  const bad = await scan(page, '<span id="name">Delete</span><button aria-labelledby="name" aria-label="Save">Save</button>');
  expect(bad.results.violations.map(rule => rule.id)).toContain('label-content-name-mismatch');
  const good = await scan(page, '<span id="name">Save changes</span><button aria-labelledby="name" aria-label="Delete">Save</button>');
  expect(good.results.violations.map(rule => rule.id)).not.toContain('label-content-name-mismatch');
  expect(good.results.passes.map(rule => rule.id)).toContain('label-content-name-mismatch');
});

test('automatic scan handles broken name references and valid aria-label fallback', async ({ page }) => {
  const bad = await scan(page, '<button aria-labelledby="missing"></button>');
  expect(bad.results.violations.map(rule => rule.id)).toContain('button-name');
  const good = await scan(page, '<button aria-labelledby="missing" aria-label="Save"></button>');
  expect(good.results.violations.map(rule => rule.id)).not.toContain('button-name');
  expect(good.results.passes.map(rule => rule.id)).toContain('button-name');
});

test('automatic scan accepts decorative empty alternatives and retains contextual review', async ({ page }) => {
  const report = await scan(page, `<img src="${image}" width="30" height="30" alt=""><img src="${image}" width="30" height="30" alt="Example">`);
  expect(report.results.violations.map(rule => rule.id)).not.toContain('image-alt');
  expect(report.results.passes.find(rule => rule.id === 'image-alt').nodes).toHaveLength(2);
  const visual = report.supplementalChecks.checks.find(check => check.id === 'visual-content');
  expect(visual.reviewRequired).toBe(true);
  expect(visual.observations.filter(item => item.measurements.emptyAlternative)).toHaveLength(1);
});

test('automatic scan keeps native disabled and aria-disabled controls distinct', async ({ page }) => {
  const report = await scan(page, '<button disabled>Native disabled</button><button aria-disabled="true">ARIA disabled</button><button>Enabled</button>');
  const keyboard = report.supplementalChecks.checks.find(check => check.id === 'keyboard-interaction');
  expect(keyboard.observations.map(item => item.measurements.disabled)).toEqual([true, false, false]);
  expect(keyboard.observations.every(item => item.measurements.keyboardAccessReviewRequired)).toBe(true);
  expect(report.results.violations.map(rule => rule.id)).not.toContain('button-name');
  expect(await page.locator('button').evaluateAll(buttons => buttons.map(button => ({ disabled: button.disabled, ariaDisabled: button.getAttribute('aria-disabled') })))).toEqual([
    { disabled: true, ariaDisabled: null }, { disabled: false, ariaDisabled: 'true' }, { disabled: false, ariaDisabled: null }
  ]);
});

test('automatic repairs clear current findings while preserving earlier saved evidence', async ({ page }) => {
  const initial = await scan(page, '<button aria-expanded="false"></button>', 'en', { keepRunning: true });
  expect(initial.results.violations.map(rule => rule.id)).toContain('button-name');
  const original = JSON.stringify(initial);
  await page.evaluate(() => {
    document.querySelector('button').setAttribute('aria-label', 'Save');
    document.querySelector('button').setAttribute('aria-expanded', 'true');
  });
  await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(2);
  const reports = await page.evaluate(() => savedScans);
  expect(JSON.stringify(reports[0])).toBe(original);
  expect(reports[1].results.violations.map(rule => rule.id)).not.toContain('button-name');
  expect(reports[1].results.passes.map(rule => rule.id)).toContain('button-name');
  expect(reports[1].scanId).not.toBe(initial.scanId);
  await page.evaluate(() => __accessLensAutoScan.stop());
});

for (const budget of [
  { name: 'element', limits: { elementLimit: 2, observationLimit: 100 }, snapshotLimited: true },
  { name: 'observation', limits: { elementLimit: 5000, observationLimit: 1 }, snapshotLimited: false }
]) {
  test(`automatic scan discloses ${budget.name} limits without claiming complete candidate coverage`, async ({ page }) => {
    const report = await scan(page, '<button>First</button><button>Second</button><button>Third</button>', 'en', { budgets: { passive: budget.limits } });
    const supplemental = report.supplementalChecks;
    expect(supplemental.truncated).toBe(budget.snapshotLimited);
    if (budget.snapshotLimited) expect(supplemental.status).toBe('limited');
    const keyboard = supplemental.checks.find(check => check.id === 'keyboard-interaction');
    expect(keyboard.truncated).toBe(true);
    expect(keyboard.reviewRequired).toBe(true);
    expect(keyboard.observations.length).toBeLessThanOrEqual(budget.limits.observationLimit);
    const criterion = report.wcagCoverage.criteria.find(item => item.id === '2.1.1');
    expect(criterion.elementCoverage.candidateEnumerationLimited).toBe(true);
    expect(criterion.elementCoverage.completeAutomatedCoverage).toBe(false);
    expect(criterion.status).not.toBe('pass');
    expect(report.wcagCoverage.reviewComplete).toBe(false);
  });
}

test('stopping an automatic scan in progress records interruption and preserves the previous completed report', async ({ page }) => {
  const initial = await scan(page, '<button>Save</button>', 'en', { keepRunning: true });
  await page.evaluate(() => {
    const run = accessLensFeatures.runAxe.bind(accessLensFeatures);
    accessLensFeatures.runAxe = async (...args) => {
      window.engineEntered = true;
      await new Promise(resolve => { window.releaseEngine = resolve; });
      return run(...args);
    };
    __accessLensAutoScan.rescan();
  });
  await expect.poll(() => page.evaluate(() => Boolean(window.engineEntered))).toBe(true);
  await page.evaluate(() => { __accessLensAutoScan.stop(); releaseEngine(); });
  await expect.poll(() => page.evaluate(() => scanMessages.some(message => message.type === 'access-lens-auto-attempt' && message.status === 'interrupted'))).toBe(true);
  await expect.poll(() => page.evaluate(() => Boolean(window.__accessLensScanLock))).toBe(false);
  expect(await page.evaluate(() => savedScans)).toEqual([initial]);
  expect(await page.evaluate(() => Boolean(window.__accessLensAutoScan))).toBe(false);
});

for (const frame of [
  { name: 'same-origin', markup: '<iframe title="Embedded content" srcdoc="<button></button>"></iframe>', sameOriginFrames: 1 },
  { name: 'opaque sandboxed', markup: '<iframe title="Embedded content" sandbox srcdoc="<button></button>"></iframe>', sameOriginFrames: 0 }
]) {
  test(`automatic scan reports ${frame.name} frame content as excluded rather than tested`, async ({ page }) => {
    const report = await scan(page, frame.markup);
    expect(report.completeness).toMatchObject({ status: 'limited', excludedFrames: 1, sameOriginFrames: frame.sameOriginFrames });
    expect(report.results.violations.map(rule => rule.id)).not.toContain('button-name');
    expect(report.results.passes.map(rule => rule.id)).not.toContain('button-name');
    expect(report.wcagCoverage.reviewComplete).toBe(false);
    expect(report.scope.limitations.join(' ')).toContain('frames');
  });
}

test('automatic scan resolves name references within their own shadow tree', async ({ page }) => {
  const bad = await scan(page, '<span id="shared-name">Save</span><span id="outer-only">Save</span><div id="shadow-host"></div>', 'en', { prepare: () => {
    document.querySelector('#shadow-host').attachShadow({ mode: 'open' }).innerHTML = '<span id="shared-name">Delete</span><button aria-labelledby="shared-name">Save</button><button aria-labelledby="outer-only"></button>';
  } });
  for (const id of ['label-content-name-mismatch', 'button-name']) {
    const rule = bad.results.violations.find(rule => rule.id === id);
    expect(rule.nodes).toHaveLength(1);
    expect(rule.nodes[0].target.flat(Infinity).length).toBeGreaterThanOrEqual(2);
  }
  const good = await scan(page, '<span id="shared-name">Delete</span><div id="shadow-host"></div>', 'en', { prepare: () => {
    document.querySelector('#shadow-host').attachShadow({ mode: 'open' }).innerHTML = '<span id="shared-name">Save changes</span><span id="local-name">Save</span><button aria-labelledby="shared-name">Save</button><button aria-labelledby="local-name"></button>';
  } });
  for (const id of ['label-content-name-mismatch', 'button-name']) {
    expect(good.results.violations.map(rule => rule.id)).not.toContain(id);
    expect(good.results.passes.map(rule => rule.id)).toContain(id);
  }
});

for (const references of ['first second', 'missing first second', 'first missing second']) {
  test(`automatic scan combines valid naming references in order: ${references}`, async ({ page }) => {
    const report = await scan(page, `<span id="first">Save</span><span id="second">changes</span><button aria-labelledby="${references}" aria-label="Delete">Save changes</button>`);
    for (const id of ['button-name', 'label-content-name-mismatch']) {
      expect(report.results.violations.map(rule => rule.id)).not.toContain(id);
      expect(report.results.passes.map(rule => rule.id)).toContain(id);
    }
  });
}

test('automatic scans inspect CSS-revealed controls on a subsequent scan', async ({ page }) => {
  const initial = await scan(page, '<style>.concealed{display:none}</style><div class="concealed"><button></button></div>', 'en', { keepRunning: true });
  expect(initial.results.violations.map(rule => rule.id)).not.toContain('button-name');
  await page.evaluate(() => {
    document.querySelector('.concealed').classList.remove('concealed');
    __accessLensAutoScan.rescan();
  });
  await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(2);
  expect(await page.evaluate(() => savedScans[1].results.violations.map(rule => rule.id))).toContain('button-name');
  expect(await page.evaluate(() => savedScans[0])).toEqual(initial);
  await page.evaluate(() => __accessLensAutoScan.stop());
});

for (const sample of [
  { name: 'gradient', markup: '<p id="complex" style="color:white;background:linear-gradient(90deg,black,white)">Mixed background text</p>' },
  { name: 'translucent text over a gradient', markup: '<p id="complex" style="color:rgba(255,255,255,.5);background:linear-gradient(90deg,black,white)">Transparent foreground text</p>' },
  { name: 'overlay over a gradient', markup: '<div style="position:relative;background:linear-gradient(90deg,black,white)"><span style="position:absolute;inset:0;background:rgba(255,255,255,.4)"></span><p id="complex" style="position:relative;color:white">Layered background text</p></div>' }
]) {
  test(`automatic scan preserves ${sample.name} contrast for review when reliable capture is unavailable`, async ({ page }) => {
    const report = await scan(page, sample.markup);
    const rule = report.results.incomplete.find(rule => rule.id === 'color-contrast');
    expect(rule).toBeTruthy();
    const target = await page.evaluate(() => accessLensChecks.target(document.getElementById('complex')));
    expect(rule.nodes.some(node => JSON.stringify(node.target) === JSON.stringify(target))).toBe(true);
    for (const bucket of ['passes', 'violations']) {
      const nodes = report.results[bucket].filter(rule => rule.id === 'color-contrast').flatMap(rule => rule.nodes);
      expect(nodes.some(node => JSON.stringify(node.target) === JSON.stringify(target))).toBe(false);
    }
    expect(report.wcagCoverage.criteria.find(criterion => criterion.id === '1.4.3').status).toBe('needs-review');
  });
}

test('automatic scan engine errors preserve earlier reports and allow a successful retry', async ({ page }) => {
  const initial = await scan(page, '<button>Save</button>', 'en', { keepRunning: true });
  await page.evaluate(() => {
    window.originalEngine = axe.run;
    axe.run = async () => { throw new Error('PRIVATE_ENGINE_DETAIL'); };
    __accessLensAutoScan.rescan();
  });
  await expect.poll(() => page.evaluate(() => scanMessages.filter(message => message.type === 'access-lens-auto-failed').length)).toBe(1);
  expect(await page.evaluate(() => savedScans)).toEqual([initial]);
  expect(await page.evaluate(() => JSON.stringify(scanMessages))).not.toContain('PRIVATE_ENGINE_DETAIL');
  expect(await page.evaluate(() => Boolean(window.__accessLensScanLock))).toBe(false);
  await page.evaluate(() => {
    axe.run = originalEngine;
    __accessLensAutoScan.rescan();
  });
  await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(2);
  const reports = await page.evaluate(() => savedScans);
  expect(reports[0]).toEqual(initial);
  expect(reports[1].scanId).not.toBe(initial.scanId);
  expect(reports[1].results.passes.map(rule => rule.id)).toContain('button-name');
  await page.evaluate(() => __accessLensAutoScan.stop());
});

test('initial automatic scan failure creates no completed report and can recover', async ({ page }) => {
  await scan(page, '<button>Save</button>', 'en', { expectFailure: true, beforeStart: () => {
    window.originalEngine = axe.run;
    axe.run = async () => { throw new Error('PRIVATE_INITIAL_FAILURE'); };
  } });
  expect(await page.evaluate(() => savedScans)).toEqual([]);
  expect(await page.evaluate(() => Boolean(window.__accessLensScanLock))).toBe(false);
  const cached = await page.evaluate(async () => __accessLensAutoScan.completed({ stateKey: (await accessLensWorkflow.state()).key, identity: {} }));
  expect(cached).toBeNull();
  expect(await page.evaluate(() => JSON.stringify(scanMessages))).not.toContain('PRIVATE_INITIAL_FAILURE');
  await page.evaluate(() => { axe.run = originalEngine; __accessLensAutoScan.rescan(); });
  await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(1);
  expect(await page.evaluate(() => savedScans[0].results.passes.map(rule => rule.id))).toContain('button-name');
  await page.evaluate(() => __accessLensAutoScan.stop());
});

for (const change of ['route', 'page state']) {
  test(`automatic scan discards results when the ${change} changes during measurement`, async ({ page }) => {
    const initial = await scan(page, '<button aria-expanded="false">Menu</button>', 'en', { keepRunning: true });
    await page.evaluate(() => {
      const run = accessLensFeatures.runAxe.bind(accessLensFeatures);
      window.engineRuns = 0;
      accessLensFeatures.runAxe = async (...args) => {
        if (++engineRuns === 1) await new Promise(resolve => { window.releaseEngine = resolve; });
        return run(...args);
      };
      __accessLensAutoScan.rescan();
    });
    await expect.poll(() => page.evaluate(() => Boolean(window.releaseEngine))).toBe(true);
    await page.evaluate(change => {
      if (change === 'route') history.pushState(null, '', '/replacement');
      else document.querySelector('button').setAttribute('aria-expanded', 'true');
      document.querySelector('button').removeAttribute('aria-label');
      document.querySelector('button').textContent = '';
      releaseEngine();
    }, change);
    await expect.poll(() => page.evaluate(() => scanMessages.some(message => message.type === 'access-lens-auto-attempt' && message.status === 'interrupted'))).toBe(true);
    await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(2);
    const reports = await page.evaluate(() => savedScans);
    expect(reports[0]).toEqual(initial);
    expect(reports[1].results.violations.map(rule => rule.id)).toContain('button-name');
    if (change === 'route') expect(reports[1].pagePath).toBe('http://127.0.0.1:4178/replacement');
    else expect(reports[1].pageState.key).not.toBe(initial.pageState.key);
    expect(await page.evaluate(() => engineRuns)).toBe(2);
    await page.evaluate(() => __accessLensAutoScan.stop());
  });
}

test('queued automatic scan results remain available as completed evidence after a save failure', async ({ page }) => {
  const report = await scan(page, '<button>Save</button>', 'en', { keepRunning: true, beforeStart: () => {
    const send = chrome.runtime.sendMessage;
    chrome.runtime.sendMessage = async message => {
      const response = await send(message);
      return message.type === 'access-lens-auto-result' ? { queued: true, code: 'NO_FOLDER' } : response;
    };
  } });
  const cached = await page.evaluate(async () => __accessLensAutoScan.completed({ stateKey: (await accessLensWorkflow.state()).key, identity: {} }));
  expect(cached).toMatchObject({ queued: true, report: { scanId: report.scanId } });
  expect(cached.report).toEqual(report);
  expect(await page.evaluate(() => savedScans)).toEqual([report]);
  await page.evaluate(() => __accessLensAutoScan.stop());
});

test('overlapping automatic scan requests serialize engine execution without duplicate completed reports', async ({ page }) => {
  await scan(page, '<button>Save</button>', 'en', { keepRunning: true });
  await page.evaluate(() => {
    const run = accessLensFeatures.runAxe.bind(accessLensFeatures);
    window.engineRuns = 0;
    accessLensFeatures.runAxe = async (...args) => {
      engineRuns++;
      await new Promise(resolve => { window.releaseEngine = resolve; });
      return run(...args);
    };
    __accessLensAutoScan.rescan();
  });
  await expect.poll(() => page.evaluate(() => Boolean(window.releaseEngine))).toBe(true);
  await page.evaluate(() => {
    for (let index = 0; index < 5; index++) __accessLensAutoScan.rescan();
    releaseEngine();
  });
  await expect.poll(() => page.evaluate(() => savedScans.length)).toBe(2);
  // Observe subsequent scheduler ticks; this is the behavior under test.
  await expect.poll(() => page.evaluate(() => scanMessages.filter(message => message.type === 'access-lens-auto-check').length)).toBeGreaterThanOrEqual(4);
  expect(await page.evaluate(() => engineRuns)).toBe(1);
  expect(await page.evaluate(() => savedScans.length)).toBe(2);
  await page.evaluate(() => __accessLensAutoScan.stop());
});

test('automatic scan marks findings whose elements disappear during measurement as unlocated and limited', async ({ page }) => {
  const report = await scan(page, '<button></button>', 'en', { beforeStart: () => {
    const run = accessLensFeatures.runAxe.bind(accessLensFeatures);
    accessLensFeatures.runAxe = async (...args) => {
      const results = await run(...args);
      document.querySelector('button').remove();
      return results;
    };
  } });
  expect(report.completeness).toMatchObject({ status: 'limited', domChangedDuringScan: true });
  expect(report.results.violations.find(rule => rule.id === 'button-name').nodes[0]).toMatchObject({ target: [], locatorAvailable: false });
  expect(report.wcagCoverage.reviewComplete).toBe(false);
});

test('focusable native controls retain accessible-name checks despite a presentation role', async ({ page }) => {
  const bad = await scan(page, '<button role="presentation"></button>');
  expect(bad.results.violations.map(rule => rule.id)).toContain('button-name');
  const good = await scan(page, '<button role="presentation" aria-label="Save"></button>');
  expect(good.results.violations.map(rule => rule.id)).not.toContain('button-name');
  expect(good.results.passes.map(rule => rule.id)).toContain('button-name');
});

test('aria-hidden false on a descendant does not expose it through a hidden ancestor', async ({ page }) => {
  const report = await scan(page, '<div aria-hidden="true"><div aria-hidden="false"><button>Save</button></div></div>');
  expect(report.results.violations.find(rule => rule.id === 'aria-hidden-focus').nodes).toHaveLength(1);
  expect(report.results.passes.map(rule => rule.id)).not.toContain('button-name');
});
