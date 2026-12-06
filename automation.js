// Local evidence helpers. Text used for comparisons stays in memory; exported
// observations contain structural locators, bounded numbers and fixed codes.
globalThis.accessLensAutomation = {
  check(id, name, criteria, observations, { truncated = false, inspectedElements = observations.length, reason = 'observations-only', status, observationLimit, elementLimit } = {}) {
    const now = new Date().toISOString();
    return { id, name, criteria, recordedAt: now, finishedAt: now, status: status || (truncated ? 'limited' : 'completed-for-scope'), reason,
      observations, truncated, inspectedElements, ...(observationLimit !== undefined ? {observationLimit,elementLimit} : {}), reviewRequired: true, completeEnumeration: false };
  },
  sample() { return accessLensChecks.elements(accessLensChecks.budget('passive').elementLimit); },
  snapshot() {
    const sampled = this.sample(), budget = accessLensChecks.budget('passive'), cap = budget.observationLimit || Infinity, bounds = {observationLimit:budget.observationLimit,elementLimit:budget.elementLimit};
    const orientation = this.orientationRules(sampled), alternatives = [], media = [], timing = [], groups = new Map();
    const norm = text => (text || '').trim().replace(/\s+/g, ' ').toLowerCase();
    for (const el of sampled.elements) {
      const target = accessLensChecks.target(el);
      if (el.localName === 'img' && el.hasAttribute('alt')) {
        const alt = norm(el.alt), siblings = [el.previousElementSibling, el.nextElementSibling];
        const adjacentRepeat = Boolean(alt && siblings.some(node => norm(node?.textContent) === alt));
        if (!alt || adjacentRepeat) {
          let owner = el; while (owner && !owner.matches('a[href],button,[role="button"],[role="link"]')) owner = owner.parentElement || owner.getRootNode().host;
          const linked = Boolean(owner);
          const key = JSON.stringify([alt, adjacentRepeat, linked]);
          if (!groups.has(key)) groups.set(key, groups.size + 1);
          alternatives.push({ target, measurements: { alternativePattern: groups.get(key), adjacentRepeat, emptyAlternative: !alt, linkedImage: linked,
            captionPresent: Boolean(el.closest('figure')?.querySelector('figcaption')), explicitPresentationalRole: ['none','presentation'].includes(el.getAttribute('role')), ariaHiddenAttribute: el.getAttribute('aria-hidden') === 'true' } });
        }
      }
      if (el.matches('audio,video')) {
        const tracks = [...el.querySelectorAll('track')], captions = tracks.filter(track => ['captions','subtitles'].includes(track.kind));
        media.push({ target, measurements: { audioElement: el.localName === 'audio', videoElement: el.localName === 'video', nativeControls: el.controls,
          autoplay: el.autoplay, paused: el.paused, muted: el.muted, audiblePlayback: !el.paused && !el.muted && el.volume > 0,
          captionsTrackPresent: captions.length > 0, descriptionsTrackPresent: tracks.some(track => track.kind === 'descriptions'),
          tracksLoaded: tracks.filter(track => track.readyState === 2).length, trackLoadErrors: tracks.filter(track => track.readyState === 3).length,
          captionCueCount: captions.reduce((sum, track) => sum + (track.track?.cues?.length || 0), 0),
          ...(Number.isFinite(el.duration) && el.duration >= 0 ? { durationSeconds: el.duration } : {}), mediaMetadataReady: el.readyState > 0 } });
      }
    }
    const sizes = new Map(); for (const item of alternatives) sizes.set(item.measurements.alternativePattern, (sizes.get(item.measurements.alternativePattern) || 0) + 1);
    for (const item of alternatives) item.measurements.patternSize = sizes.get(item.measurements.alternativePattern);
    for (const meta of document.querySelectorAll('meta[http-equiv]')) if (meta.httpEquiv.toLowerCase() === 'refresh') {
      const delay = Number.parseFloat(meta.content); timing.push({ target: ['html:nth-child(1)'], measurements: { refreshTimer: true, ...(Number.isFinite(delay) && delay >= 0 ? { durationSeconds: delay } : {}) } });
    }
    const pauseControlCandidatePresent = sampled.elements.some(el => el.matches('button,[role="button"]') && /\b(pause|stop|hide)\b/i.test(el.getAttribute('aria-label') || el.textContent || ''));
    const animations = document.getAnimations?.() || [];
    for (const animation of animations.slice(0, cap)) {
      const el = animation.effect?.target; if (!(el instanceof Element) || el.closest('#access-lens-extension') || el.getRootNode().host?.id === 'access-lens-extension') continue;
      const data = animation.effect.getTiming();
      timing.push({ target: accessLensChecks.target(el), measurements: { runningAnimation: animation.playState === 'running', paused: animation.playState === 'paused',
        infinite: data.iterations === Infinity, ...(Number.isFinite(data.duration) ? { durationMs: data.duration } : {}), ...(Number.isFinite(data.iterations) ? { iterations: data.iterations } : {}),
        reducedMotionRequested: matchMedia('(prefers-reduced-motion: reduce)').matches, pauseControlCandidatePresent } });
    }
    const scope = this.check('scope-evidence', 'Page scope and technology inventory', [], [{ target: ['html:nth-child(1)'], measurements: {
      embeddedFrames: sampled.elements.filter(el => el.localName === 'iframe').length, canvasElements: sampled.elements.filter(el => el.localName === 'canvas').length,
      openShadowRoots: sampled.elements.filter(el => Boolean(el.shadowRoot)).length, customWidgets: sampled.elements.filter(el => el.hasAttribute('role')).length,
      mediaElements: media.length, nativeForms: sampled.elements.filter(el => el.localName === 'form').length
    } }], { truncated: sampled.truncated, status: 'limited', reason: 'unvisited-states-process-completeness-assistive-technology-support-and-non-interference-unverified', inspectedElements: sampled.elements.length });
    return [orientation, scope,
      this.check('alternative-patterns', 'Grouped alternative-text review', ['1.1.1'], alternatives.slice(0, cap), { ...bounds, truncated: sampled.truncated || alternatives.length > cap, inspectedElements: sampled.elements.length, reason: 'context-and-decorative-purpose-need-review' }),
      this.check('media-readiness', 'Media tracks, controls and playback', ['1.2.1','1.2.2','1.2.3','1.2.4','1.2.5','1.4.2'], media.slice(0, cap), { ...bounds, truncated: sampled.truncated || media.length > cap, inspectedElements: sampled.elements.length, reason: 'track-presence-does-not-establish-equivalence-or-accuracy' }),
      this.check('timing-motion', 'Timing and motion inventory', ['2.2.1','2.2.2','2.3.1'], timing.slice(0, cap), { ...bounds, truncated: sampled.truncated || timing.length > cap || animations.length > cap, inspectedElements: sampled.elements.length, reason: 'script-timers-canvas-video-and-flash-thresholds-not-verified' })];
  },
  orientationRules(sampled = this.sample()) {
    let inspectedRules = 0, orientationRules = 0, hidingRules = 0, rotatingRules = 0, unreadableSheets = 0, limited = false;
    const walk = (rules, inOrientation = false) => {
      for (const rule of rules) {
        if (++inspectedRules > 10000) { limited = true; return; }
        const oriented = inOrientation || /\borientation\s*:/.test(rule.conditionText || rule.media?.mediaText || '');
        if (!inOrientation && oriented) orientationRules++;
        if (oriented && rule.style) { if (rule.style.display === 'none' || ['hidden','collapse'].includes(rule.style.visibility)) hidingRules++; if (/rotate/.test(rule.style.transform) || rule.style.rotate && rule.style.rotate !== 'none') rotatingRules++; }
        try { if (rule.cssRules) walk(rule.cssRules, oriented); } catch { unreadableSheets++; }
        if (limited) return;
      }
    };
    const sheets = new Set(document.styleSheets);
    for (const el of sampled.elements) if (el.shadowRoot) { for (const sheet of el.shadowRoot.styleSheets || []) sheets.add(sheet); for (const sheet of el.shadowRoot.adoptedStyleSheets || []) sheets.add(sheet); }
    for (const sheet of sheets) { try { walk(sheet.cssRules); } catch { unreadableSheets++; } if (limited) break; }
    return this.check('orientation-rules', 'Orientation CSS evidence', ['1.3.4'], [{ target: ['html:nth-child(1)'], measurements: { inspectedRules, orientationRules, hidingRules, rotatingRules, unreadableSheets } }],
      { truncated: limited || sampled.truncated, status: unreadableSheets || limited || sampled.truncated ? 'limited' : 'completed-for-scope', reason: 'orientation-rules-and-hidden-content-require-essential-use-review', inspectedElements: sampled.elements.length });
  },
  linkCandidates() {
    const sampled = this.sample(), elements = sampled.elements.filter(el => el.matches('a[href]') && el.getClientRects().length && getComputedStyle(el).visibility === 'visible');
    return { elements: elements.slice(0, 100), truncated: sampled.truncated || elements.length > 100 };
  },
  linkCue(element, phase, activated) {
    const style = getComputedStyle(element), context = element.closest('p,li,td,th,h1,h2,h3,h4,h5,h6') || element.parentElement;
    const parent = context ? getComputedStyle(context) : null;
    const measurements = { phase, stateActivated: activated === true, underlineCue: style.textDecorationLine.includes('underline') && !parent?.textDecorationLine.includes('underline'),
      borderCue: ['borderBottomWidth','borderTopWidth'].some(key => parseFloat(style[key]) > 0) && style.borderBottomStyle !== 'none' && style.borderBottomColor !== 'transparent',
      weightCue: Boolean(parent && Number(style.fontWeight) !== Number(parent.fontWeight)), surroundingTextPresent: false };
    if (context) {
      const owners = new Set(), walker = document.createTreeWalker(context, NodeFilter.SHOW_TEXT); let node, count = 0;
      while ((node = walker.nextNode()) && count++ < 200) if (node.textContent.trim() && !node.parentElement.closest('a,script,style') && node.parentElement.getClientRects().length) owners.add(node.parentElement);
      measurements.surroundingTextPresent = owners.size > 0;
      if (globalThis.accessLensContrast) try {
        const foreground = accessLensContrast.foreground(element).fgColor;
        const ratios = [...owners].map(owner => accessLensContrast.ratio(foreground, accessLensContrast.foreground(owner).fgColor));
        if (ratios.length) measurements.linkToTextRatio = Math.min(...ratios);
      } catch { /* Unsupported compositing stays unmeasured. */ }
    }
    return { target: accessLensChecks.target(element), measurements };
  },
  tooltipCandidates() {
    const sampled = this.sample(), elements = sampled.elements.filter(el => {
      if (!el.hasAttribute('aria-describedby') || !el.getClientRects().length || getComputedStyle(el).visibility !== 'visible') return false;
      const ids = el.getAttribute('aria-describedby').trim().split(/\s+/); if (ids.length > 20) return false;
      return ids.map(id => el.getRootNode().getElementById?.(id)).filter(node => node?.getAttribute('role')?.split(/\s+/).includes('tooltip')).length === 1;
    });
    return { elements: elements.slice(0, 10), truncated: sampled.truncated || elements.length > 10 };
  },
  skipCandidates() {
    const sampled = accessLensChecks.bypassLinks(), main = document.querySelector('main,[role="main"]');
    const elements = sampled.elements.filter(link => { const destination = accessLensChecks.bypassDestination(link); return main && destination && (destination === main || main.contains(destination)) && Boolean(link.compareDocumentPosition(main) & Node.DOCUMENT_POSITION_FOLLOWING); });
    return { elements: elements.slice(0, 10), truncated: sampled.truncated || elements.length > 10 };
  },
  pagePattern() {
    let nameLimited = false;
    const sampled = this.sample(), norm = value => { const text = (value || '').trim().replace(/\s+/g, ' '); nameLimited ||= text.length > 200; return text.slice(0, 200); };
    const name = el => { try { return norm(axe.commons.text.accessibleText(el)); } catch { return norm(el.getAttribute('aria-label') || el.textContent); } };
    const path = value => { try { const url = new URL(value, location.href); return url.origin === location.origin ? url.pathname : 'external'; } catch { return 'unresolved'; } };
    const navigation = sampled.elements.filter(el => el.matches('nav a[href],[role="navigation"] a[href]'));
    const help = sampled.elements.filter(el => el.matches('a[href],button') && /\b(help|support|contact|chat)\b/i.test(name(el)));
    const headings = sampled.elements.filter(el => /^h[1-6]$/.test(el.localName));
    // These strings are sent only to this extension's volatile comparison cache.
    return { pagePath: location.origin + location.pathname, title: norm(document.title), language: /^[a-z]{2,8}(?:-[a-z0-9]{1,8})*$/i.test(document.documentElement.lang) ? document.documentElement.lang : '',
      navigation: navigation.slice(0, 200).map(el => ({ destination: path(el.href), name: name(el) })),
      help: help.slice(0, 30).map(el => ({ destination: path(el.href || location.href), name: name(el), region: el.closest('header,footer,nav,aside,main')?.localName || 'other' })),
      headings: headings.slice(0, 100).map(el => Number(el.localName[1])),
      truncated: nameLimited || sampled.truncated || navigation.length > 200 || help.length > 30 || headings.length > 100 };
  },
  keyboardObserver() {
    let previous = accessLensChecks.feedbackState(), previousFocus = document.activeElement, previousHash = location.hash, previousDialogs = document.querySelectorAll('dialog[open],[role="dialog"][aria-modal="true"]').length;
    const observations = [], recordedAt = new Date().toISOString(); let truncated = previous.truncated;
    return {
      checkpoint: run => {
        const changes = accessLensChecks.feedbackEvidence(previous), step = run.entries?.at(-1)?.step || 0;
        truncated ||= changes.truncated;
        for (const item of changes.observations) if (observations.length < 100) observations.push({ target: item.target, measurements: { ...item.measurements, step } }); else truncated = true;
        const focus = document.activeElement, dialogs = document.querySelectorAll('dialog[open],[role="dialog"][aria-modal="true"]').length;
        if (focus !== previousFocus || location.hash !== previousHash || dialogs !== previousDialogs) {
          if (observations.length < 100) observations.push({ target: run.entries?.at(-1)?.target?.length ? run.entries.at(-1).target : ['html:nth-child(1)'], measurements: { phase: 'focus-change', step, focusMoved: focus !== previousFocus, hashChanged: location.hash !== previousHash, dialogCountChanged: dialogs !== previousDialogs } }); else truncated = true;
        }
        previous = accessLensChecks.feedbackState(); previousFocus = focus; previousHash = location.hash; previousDialogs = dialogs;
      },
      finish: () => this.check('keyboard-changes', 'Changes during keyboard traversal', ['3.2.1','4.1.3'], observations, { truncated, reason: 'observed-changes-not-proof-of-announcement-or-context-change', inspectedElements: previous.entries.size })
    };
  }
};
