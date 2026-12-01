// Supplementary measurements for human review; these are not axe violations.
globalThis.accessLensChecks = {
  target(element) {
    const safe = new Set('html body main header footer nav section article aside div span p a button input select option textarea label img svg ul ol li table thead tbody tr th td h1 h2 h3 h4 h5 h6 form fieldset legend video audio iframe dialog details summary canvas'.split(' '));
    const parts = [];
    while (element?.nodeType === 1) {
      const tag = safe.has(element.localName) ? element.localName : '*';
      parts.unshift(`${tag}:nth-child(${[...element.parentNode.children].indexOf(element) + 1})`);
      if (element.parentElement) element = element.parentElement;
      else return element.getRootNode().host ? [...this.target(element.getRootNode().host), parts.join(' > ')] : [parts.join(' > ')];
    }
    return [];
  },
  elements(limit = 5000) {
    const elements = []; let truncated = false;
    function walk(scope) {
      const walker = document.createTreeWalker(scope, NodeFilter.SHOW_ELEMENT, { acceptNode: el =>
        el.id === 'access-lens-extension' || ['head','script','style','noscript','template'].includes(el.localName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT });
      let element;
      while ((element = walker.nextNode())) {
        if (elements.length === limit) { truncated = true; return; }
        elements.push(element);
        if (element.shadowRoot) walk(element.shadowRoot);
        if (truncated) return;
      }
    }
    walk(document);
    return { elements, truncated };
  },
  textElement(el) { return ['input','textarea','select'].includes(el.localName) || [...el.childNodes].some(node => node.nodeType === 3 && node.textContent.trim()); },
  clipping(el) {
    const style = getComputedStyle(el), rect = el.getBoundingClientRect();
    const x = Math.max(0, el.scrollWidth - el.clientWidth), y = Math.max(0, el.scrollHeight - el.clientHeight);
    return { rendered: Boolean(rect.width && rect.height && style.visibility !== 'hidden'),
      horizontal: ['hidden','clip'].includes(style.overflowX) && x > 1,
      vertical: ['hidden','clip'].includes(style.overflowY) && y > 1, excessX: x, excessY: y };
  },
  fragmentReview(el) {
    if (!el.matches('a[href],area[href]')) return null;
    try {
      const destination = new URL(el.getAttribute('href'), document.baseURI), current = new URL(document.URL);
      const hash = destination.hash; destination.hash = ''; current.hash = '';
      // Other documents, top links, route-style hashes and text-fragment-only
      // navigation are not evidence of a missing in-document destination.
      if (destination.href !== current.href || !hash || /^#[!/]/.test(hash)) return null;
      const encoded = hash.slice(1).split(':~:')[0];
      if (!encoded) return null;
      const resolves = fragment => document.getElementById(fragment) ||
        [...document.getElementsByName(fragment)].some(node => node.localName === 'a');
      // HTML tries the literal fragment before percent-decoding. Invalid UTF-8
      // is decoded with replacement, rather than making every '%' link fail.
      if (resolves(encoded)) return null;
      const input = new TextEncoder().encode(encoded), bytes = [];
      for (let index = 0; index < input.length; index++) {
        const hex = String.fromCharCode(input[index + 1] || 0, input[index + 2] || 0);
        if (input[index] === 37 && /^[0-9a-f]{2}$/i.test(hex)) { bytes.push(Number.parseInt(hex,16)); index += 2; }
        else bytes.push(input[index]);
      }
      let fragment, fragmentDecodingFailed = false;
      try { fragment = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(new Uint8Array(bytes)); }
      catch { fragmentDecodingFailed = true; fragment = new TextDecoder('utf-8', { ignoreBOM: true }).decode(new Uint8Array(bytes)); }
      if (resolves(fragment) || fragment.toLowerCase() === 'top') return null;
      return { sameDocumentFragment: true, fragmentTargetPresent: false, fragmentDecodingFailed };
    } catch { return null; } // Invalid/external URL syntax is outside this check.
  },
  snapshot() {
    const sampled = this.elements();
    const definitions = [
      ['horizontal-overflow','Content outside the viewport',['1.4.10']],
      ['text-clipping','Text in clipping containers',['1.4.4','1.4.10']],
      ['positive-tabindex','Positive tab order values',['2.4.3']],
      ['video-captions','Video without a captions track',['1.2.2']],
      ['autoplay-media','Autoplay media without native controls',['1.4.2','2.2.2']],
      ['input-purpose','Email/telephone fields without purpose metadata',['1.3.5']],
      ['long-animation','Long-running CSS animations',['2.2.2']],
      ['keyboard-interaction','Interactive elements requiring keyboard review',['2.1.1','2.1.2','2.4.3','2.4.7','2.4.11']],
      ['media-alternatives','Native media requiring alternative-content review',['1.2.1','1.2.2','1.2.3','1.2.4','1.2.5']],
      ['visual-content','Images and graphics requiring contextual review',['1.1.1','1.4.5','1.4.11']],
      ['form-review','Form fields requiring contextual review',['3.2.2','3.3.1','3.3.2','3.3.3','3.3.4','3.3.7','3.3.8']],
      ['table-relationships','Tables and grids requiring relationship review',['1.3.1','1.3.2']],
      ['fragment-navigation','Fragment links requiring bypass review',['2.4.1']],
      ['tooltip-content','Declared tooltips requiring hover/focus review',['1.4.13']]
    ];
    const checks = definitions.map(([id,name,criteria]) => ({ id, name, criteria, reviewRequired: true, observations: [], truncated: false }));
    const add = (id, el, measurements) => {
      const check = checks.find(check => check.id === id);
      if (check.observations.length < 100) check.observations.push({ target: this.target(el), measurements }); else check.truncated = true;
    };
    const viewport = { width: document.documentElement.clientWidth, height: innerHeight, documentWidth: document.documentElement.scrollWidth };
    for (const el of sampled.elements) {
      const style = getComputedStyle(el), rect = el.getBoundingClientRect();
      const rendered = rect.width > 0 && rect.height > 0 && style.visibility !== 'hidden';
      const tooltipRole = (el.getAttribute('role') || '').trim().split(/\s+/).includes('tooltip');
      const scope = el.getRootNode(), tooltipDescription = el.getAttribute('aria-describedby') || '';
      const referenceIds = tooltipDescription.slice(0,4000).trim().split(/\s+/).filter(Boolean);
      const referencesLimited = tooltipDescription.length > 4000 || referenceIds.length > 20;
      if (referencesLimited) checks.find(item=>item.id==='tooltip-content').truncated = true;
      const tooltipReferences = [...new Set(referenceIds.slice(0,20).map(id => scope.getElementById?.(id))
        .filter(node => node && (node.getAttribute('role') || '').trim().split(/\s+/).includes('tooltip')))];
      if (tooltipRole || tooltipReferences.length) add('tooltip-content', el, { tooltipRole, tooltipTriggerReference: tooltipReferences.length > 0,
        singleTooltipReference: !referencesLimited && tooltipReferences.length === 1, rendered });
      if (['audio','video'].includes(el.localName)) add('media-alternatives', el, {
        audioElement: el.localName === 'audio', videoElement: el.localName === 'video', rendered,
        nativeControls: el.controls, muted: el.muted, autoplay: el.autoplay,
        captionsTrackPresent: [...el.querySelectorAll('track')].some(track => track.kind === 'captions'),
        descriptionsTrackPresent: [...el.querySelectorAll('track')].some(track => track.kind === 'descriptions')
      });
      if (['video','audio'].includes(el.localName) && el.autoplay && !el.controls) add('autoplay-media', el, { muted: el.muted, paused: el.paused, loop: el.loop, durationSeconds: Number.isFinite(el.duration) ? el.duration : null });
      if (!rendered) continue;
      const fragmentReview = this.fragmentReview(el);
      if (fragmentReview) add('fragment-navigation', el, fragmentReview);
      const roles = (el.getAttribute('role') || '').trim().toLowerCase().split(/\s+/);
      if (el.localName === 'table' || roles.some(role => ['table','grid','treegrid'].includes(role))) add('table-relationships', el, {
        nativeTable: el.localName === 'table', declaredTableRole: roles.includes('table'), declaredGridRole: roles.some(role=>['grid','treegrid'].includes(role)),
        descendantHeaderCells: Boolean(el.querySelector('th,[role="columnheader"],[role="rowheader"]')),
        descendantCaption: Boolean(el.querySelector('caption')), descendantHeaderReferences: Boolean(el.querySelector('[headers]')),
        rowCountAttributePresent: el.hasAttribute('aria-rowcount'), columnCountAttributePresent: el.hasAttribute('aria-colcount')
      });
      if (el.matches('input:not([type="hidden"]),select,textarea') || el.isContentEditable) add('form-review', el, {
        nativeField: el.matches('input,select,textarea'), editableRegion: el.isContentEditable,
        required: el.matches(':required') || el.getAttribute('aria-required') === 'true',
        disabled: el.matches(':disabled'), readOnly: el.readOnly === true,
        invalidIndicated: Boolean(el.getAttribute('aria-invalid') && el.getAttribute('aria-invalid') !== 'false'),
        nativeConstraintInvalid: el.matches(':invalid'),
        errorReferencePresent: el.hasAttribute('aria-errormessage'), descriptionReferencePresent: el.hasAttribute('aria-describedby'),
        autocompleteAttributePresent: el.hasAttribute('autocomplete')
      });
      const imageElement = el.localName === 'img' || el.localName === 'input' && el.type === 'image';
      const graphicElement = ['svg','canvas','object','embed'].includes(el.localName);
      const imageRole = (el.getAttribute('role') || '').trim().toLowerCase().split(/\s+/).includes('img');
      const backgroundPresent = style.backgroundImage !== 'none';
      if (imageElement || graphicElement || imageRole || backgroundPresent) add('visual-content', el, {
        imageElement, graphicElement, imageRole, backgroundPresent,
        alternativeAttributePresent: el.hasAttribute('alt'), emptyAlternative: el.hasAttribute('alt') && el.getAttribute('alt') === '',
        ariaHiddenAttribute: el.getAttribute('aria-hidden') === 'true',
        presentationalRole: (el.getAttribute('role') || '').trim().toLowerCase().split(/\s+/).some(role => ['none','presentation'].includes(role))
      });
      const nativeInteractive = el.matches('button,input:not([type="hidden"]),select,textarea,a[href],area[href],summary,audio[controls],video[controls]');
      const declaredInteractiveRole = (el.getAttribute('role') || '').trim().toLowerCase().split(/\s+/).some(role => ['button','link','checkbox','radio','switch','textbox','combobox','listbox','option','slider','spinbutton','scrollbar','menuitem','menuitemcheckbox','menuitemradio','tab','treeitem','grid','treegrid'].includes(role));
      const explicitTabStop = el.hasAttribute('tabindex') && el.tabIndex >= 0;
      const pointerHandler = typeof el.onclick === 'function' || el.hasAttribute('onclick');
      const pointerCursor = style.cursor === 'pointer';
      if (nativeInteractive || declaredInteractiveRole || explicitTabStop || el.isContentEditable || pointerHandler || pointerCursor) {
        add('keyboard-interaction', el, { nativeInteractive, declaredInteractiveRole, explicitTabStop, editable: el.isContentEditable,
          pointerHandler, pointerCursor, disabled: el.matches(':disabled'), inert: Boolean(el.closest('[inert]')) });
      }
      const text = this.textElement(el);
      if ((text || ['img','video','iframe','button'].includes(el.localName)) && (rect.right > viewport.width + 1 || rect.left < -1)) add('horizontal-overflow', el, { left: rect.left, right: rect.right, viewportWidth: viewport.width });
      {
        const clip = this.clipping(el);
        if ((clip.horizontal || clip.vertical) && (text || el.textContent.trim())) add('text-clipping', el, { horizontal: clip.horizontal, vertical: clip.vertical, excessX: clip.excessX, excessY: clip.excessY });
      }
      if (el.tabIndex > 0 && !el.disabled && !el.closest('[inert]')) add('positive-tabindex', el, { tabIndex: el.tabIndex });
      if (el.localName === 'video' && ![...el.querySelectorAll('track')].some(track => track.kind === 'captions')) add('video-captions', el, { nativeControls: el.controls, muted: el.muted });
      if (el.localName === 'input' && ['email','tel'].includes(el.type)) {
        const tokens = (el.getAttribute('autocomplete') || '').toLowerCase().split(/\s+/);
        const hasPurpose = tokens.some(token => el.type === 'email' ? token === 'email' : /^tel(?:-(?:country-code|national|area-code|local|local-prefix|local-suffix|extension))?$/.test(token));
        if (!hasPurpose) add('input-purpose', el, { emailField: el.type === 'email', telephoneField: el.type === 'tel' });
      }
      const names = style.animationName.split(',');
      const durations = style.animationDuration.split(',').map(value => Number.parseFloat(value) * 1000);
      const iterations = style.animationIterationCount.split(',').map(value => value.trim() === 'infinite' ? Infinity : Number(value));
      const states = style.animationPlayState.split(',').map(value => value.trim());
      names.forEach((name,index) => {
        const durationMs = durations[index % durations.length], count = iterations[index % iterations.length];
        if (name.trim() !== 'none' && states[index % states.length] === 'running' && durationMs > 0 && durationMs * count > 5000) add('long-animation', el, { durationMs, iterations: Number.isFinite(count) ? count : null, infinite: count === Infinity });
      });
    }
    for (const check of checks) check.status = check.observations.length ? 'needs-review' : 'no-indicators-detected';
    const uncertainMedia = sampled.truncated || sampled.elements.some(el => ['audio','video','iframe','frame','embed','object','canvas'].includes(el.localName) || el.localName.includes('-') && !el.shadowRoot);
    const applicabilitySuggestions = uncertainMedia ? [] : [{ id: 'native-media-absence', criteria: ['1.2.1','1.2.2','1.2.3','1.2.4','1.2.5'],
      reasonCode: 'no-native-audio-or-video-observed', requiresAuditorConfirmation: true, scope: 'sampled-document-and-open-shadow-roots' }];
    const observedInputs = sampled.elements.some(el=>el.matches('input,select,textarea,form') || el.isContentEditable || el.hasAttribute('contenteditable') ||
      (el.getAttribute('role') || '').trim().toLowerCase().split(/\s+/).some(role=>['textbox','searchbox','combobox','listbox','slider','spinbutton','checkbox','radio','switch','grid','treegrid'].includes(role)));
    if (!uncertainMedia && !observedInputs) applicabilitySuggestions.push({id:'input-absence',criteria:['1.3.5'],reasonCode:'no-input-fields-observed',
      requiresAuditorConfirmation:true,scope:'sampled-document-and-open-shadow-roots'});
    return { recordedAt: new Date().toISOString(), status: sampled.truncated ? 'limited' : 'completed-for-scope', sampledElements: sampled.elements.length, truncated: sampled.truncated, viewport, checks, applicabilitySuggestions,
      limitations: ['Evidence only, not a criterion pass/fail. Exceptions and equivalent controls require human review.', 'Current viewport and rendered state only; overflow is not a 320 CSS pixel reflow test.', 'Captions may be external or unnecessary; autoplay may be blocked, muted, short, or have custom controls.', 'Email/telephone fields may collect someone else\'s information; animation duration alone does not establish moving content.', 'Keyboard candidates identify rendered native controls, declared interactive roles, explicit tab stops, editable regions, detectable click handlers and pointer cursor cues; keyboard operation, focus and traps require human testing. Listener-only interactions without these cues and inherited inert states across shadow boundaries may be missed.', 'Native media candidates include hidden or non-rendered audio/video; track presence does not establish loaded, accurate or sufficient alternatives. Live/prerecorded status, audio tracks, transcripts, descriptions, exceptions and embedded/scripted media require human evaluation.', 'Visual candidates include rendered image/graphic elements, image roles and CSS backgrounds; decorative status, alternative quality, images of text and meaningful non-text contrast require human judgment. Background URLs and alternative strings are not recorded; pseudo-element graphics and other drawing techniques may be missed.', 'Form candidates record the current field state only; purpose, instructions, error quality, suggestions, context changes, authentication and complete-process exceptions require human review. No values are read for export and no fields are filled, validated or submitted by this discovery check. Custom widgets and hidden states may be missed.', 'Table/grid candidates record structural presence only. Layout versus data purpose, correct header associations, meaningful reading order and interactive grid behavior require human review; descendant markers may belong to nested tables and do not establish correct relationships.', 'Fragment-link candidates indicate a missing current-document destination only; they may be script-driven or unrelated to bypass. Other bypass mechanisms, dynamic targets, hidden states and actual focus movement require human review. Existing targets do not prove a working skip link. Hash routes, other-document links and text-fragment-only navigation are excluded.', 'Declared tooltip candidates include hidden tooltip roles and associated description triggers. They do not establish that hover/focus causes visibility, that the content is dismissible/hoverable/persistent, or that every custom popup was found. Native title tooltips are outside this check.', 'Embedded frames and closed shadow roots are excluded. Up to 5000 elements and 100 observations per check.'] };
  },
  feedbackState() {
    const sampled=this.elements();
    const visible=element=>{
      const box=element.getBoundingClientRect(),style=getComputedStyle(element);
      return Boolean(box.width&&box.height&&style.visibility==='visible'&&Number(style.opacity)>0);
    };
    const live=element=>{
      for(let owner=element;owner;owner=owner.parentElement||owner.getRootNode().host){
        const value=owner.getAttribute('aria-live');
        if(value!==null)return ['polite','assertive'].includes(value.toLowerCase());
        if(['alert','status','log'].includes((owner.getAttribute('role')||'').toLowerCase()))return true;
      }
      return false;
    };
    const entries=new Map();
    for(const element of sampled.elements){
      const text=[...element.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).map(node=>node.textContent).join('').trim();
      entries.set(element,{text,visible:visible(element),live:live(element)});
    }
    return {entries,truncated:sampled.truncated};
  },
  feedbackEvidence(before) {
    const after=this.feedbackState(),observations=[];let truncated=before.truncated||after.truncated;
    const add=(element,measurements)=>{if(observations.length<100)observations.push({target:this.target(element),measurements});else truncated=true;};
    const references=(element,attribute)=>{
      const ids=(element.getAttribute(attribute)||'').trim().split(/\s+/).filter(Boolean),scope=element.getRootNode();
      const targets=ids.map(id=>scope.getElementById?.(id));
      return {present:ids.length>0,resolved:ids.length>0&&targets.every(Boolean),text:targets.some(target=>target?.textContent.trim())};
    };
    for(const [element,state] of after.entries){
      const prior=before.entries.get(element);
      const field=element.matches('input:not([type="hidden"]),select,textarea,[role="textbox"],[role="combobox"],[role="checkbox"],[role="radio"],[role="spinbutton"]');
      const ariaInvalid=element.hasAttribute('aria-invalid')&&!['false',''].includes(element.getAttribute('aria-invalid').toLowerCase());
      const nativeInvalid=Boolean(element.willValidate&&element.validity&&!element.validity.valid);
      if(field&&(ariaInvalid||nativeInvalid)){
        const error=references(element,'aria-errormessage'),description=references(element,'aria-describedby');
        add(element,{phase:'invalid-field',ariaInvalid,nativeInvalid,errorReferencePresent:error.present,errorReferenceResolved:error.resolved,
          descriptionReferencePresent:description.present,descriptionReferenceResolved:description.resolved,referenceTextPresent:error.text||description.text,visible:state.visible});
      }
      const textChanged=Boolean(state.text&&(!prior||state.text!==prior.text));
      const newlyVisible=Boolean(state.text&&state.visible&&prior&&!prior.visible);
      if(state.visible&&(textChanged||newlyVisible))add(element,{phase:'content-update',textChanged,newlyVisible,liveRegionPresent:state.live,liveRegionChanged:state.live,focused:document.activeElement===element,visible:true});
    }
    return {observations,truncated,inspectedElements:after.entries.size};
  },
  watchFeedback({signal,finishSignal,timeout=30000}={}) {
    const recordedAt=new Date().toISOString(),before=this.feedbackState();
    return new Promise(resolve=>{
      let timer,done=false;
      const finish=(status,reason)=>{
        if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);finishSignal?.removeEventListener('abort',complete);
        const evidence=this.feedbackEvidence(before);
        resolve({id:'form-feedback',name:'Form errors and status feedback',criteria:['3.3.1','3.3.2','3.3.3','4.1.3'],recordedAt,finishedAt:new Date().toISOString(),
          status:evidence.truncated&&status==='completed-for-scope'?'limited':status,reason,reviewRequired:true,completeEnumeration:false,...evidence});
      };
      const stop=()=>finish('interrupted','stopped-by-user'),complete=()=>finish('completed-for-scope','finished-by-user');
      signal?.addEventListener('abort',stop,{once:true});finishSignal?.addEventListener('abort',complete,{once:true});
      timer=setTimeout(()=>finish('limited','time-limit'),Math.min(30000,Math.max(1,timeout)));
      if(signal?.aborted)stop();else if(finishSignal?.aborted)complete();
    });
  },
  async reflow({ resize, restore, profile = 'reflow', settle = () => new Promise(resolve => setTimeout(resolve, 300)), signal } = {}) {
    const widths={reflow:320,portrait:600,landscape:900};
    if(!Object.hasOwn(widths,profile))throw new Error('Unsupported layout profile');
    const baseline=this.elements();
    const rendered=new Set(baseline.elements.filter(el=>el.getClientRects().length && getComputedStyle(el).visibility==='visible'));
    const recordedAt = new Date().toISOString(), observations = [];
    let status = 'completed-for-scope', reason = 'measured-at-320-css-pixels', sampledElements = 0, truncated = false;
    const savedScroll = { x: scrollX, y: scrollY };
    const address = location.href;
    try {
      signal?.throwIfAborted();
      await resize(); await settle(); signal?.throwIfAborted();
      if (Math.abs(innerWidth - widths[profile]) > 1) throw new Error('viewport-unavailable');
      const sampled = this.elements(); sampledElements = sampled.elements.length; truncated = sampled.truncated;
      for (const element of sampled.elements) {
        const box = element.getBoundingClientRect(), style = getComputedStyle(element);
        if(profile!=='reflow' && rendered.has(element) && (!box.width || !box.height || style.visibility!=='visible')){
          if(observations.length>=100){truncated=true;break;}
          observations.push({target:this.target(element),measurements:{hiddenAfterLayout:true,viewportWidth:innerWidth}});
          continue;
        }
        if (!box.width || !box.height || style.visibility !== 'visible' || ['html','body'].includes(element.localName)) continue;
        const clipped = this.clipping(element);
        const textOutside = [...element.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE && node.textContent.trim()).some(node=>{
          const range=document.createRange();range.selectNodeContents(node);
          return [...range.getClientRects()].some(rect=>rect.left < -1 || rect.right > innerWidth + 1);
        });
        const outside = box.left < -1 || box.right > innerWidth + 1 || textOutside;
        if (!outside && !clipped.horizontal && !clipped.vertical) continue;
        // A table/map may need two-dimensional layout, but that exception does
        // not automatically extend to its surrounding page content.
        let container = element.parentElement, containedScroll = false;
        while (container && !['html','body'].includes(container.localName)) {
          const current = getComputedStyle(container), bounds = container.getBoundingClientRect();
          if (['auto','scroll'].includes(current.overflowX) && bounds.left >= -1 && bounds.right <= innerWidth + 1) { containedScroll = true; break; }
          container = container.parentElement;
        }
        const twoDimensionalCandidate = Boolean(element.closest('table,[role="table"],[role="grid"],canvas,svg,video,[role="img"]'));
        if (outside && containedScroll && twoDimensionalCandidate && !clipped.horizontal && !clipped.vertical) continue;
        if (observations.length >= 100) { truncated = true; break; }
        observations.push({ target: this.target(element), measurements: { left: box.left, right: box.right, viewportWidth: innerWidth,
          excessX: clipped.excessX, excessY: clipped.excessY, horizontal: outside || clipped.horizontal, vertical: clipped.vertical,
          twoDimensionalCandidate } });
      }
    } catch { status = signal?.aborted ? 'interrupted' : 'limited'; reason = signal?.aborted ? 'stopped-by-user' : 'viewport-unavailable'; }
    finally {
      try { await restore(); } catch { status = 'interrupted'; reason = 'restoration-failed'; }
      if (location.href === address) scrollTo(savedScroll.x, savedScroll.y);
    }
    return { id:profile==='reflow'?'reflow':'orientation-'+profile, name:profile==='reflow'?'Reflow at 320 CSS pixels':`Orientation: ${profile}`, criteria:[profile==='reflow'?'1.4.10':'1.3.4'], recordedAt, finishedAt:new Date().toISOString(),
      status:truncated && status === 'completed-for-scope' ? 'limited' : status, reason:reason==='measured-at-320-css-pixels' && profile!=='reflow'?'measured-'+profile:reason, reviewRequired:true, truncated,
      inspectedElements:sampledElements, observations, completeEnumeration:false };
  },
  async textSpacing({ resizeText = false, settle = () => new Promise(resolve => setTimeout(resolve, 100)), signal } = {}) {
    const sampled = this.elements(), originals = [], findings = [], overrides = [];
    const startedAt = new Date().toISOString();
    const scroll = { x: scrollX, y: scrollY };
    let status = 'completed-for-scope';
    try {
      signal?.throwIfAborted();
      for (const el of sampled.elements) {
        if (!el.getClientRects().length || getComputedStyle(el).visibility === 'hidden') continue;
        const before = this.clipping(el), original = el.getAttribute('style');
        const properties = resizeText ? {'font-size':`${parseFloat(getComputedStyle(el).fontSize)*2}px`} : { 'line-height': '1.5', 'letter-spacing': '0.12em', 'word-spacing': '0.16em', ...(el.localName === 'p' ? { 'margin-block-end': '2em' } : {}) };
        const previous = Object.fromEntries(Object.keys(properties).map(name => [name, { value: el.style.getPropertyValue(name), priority: el.style.getPropertyPriority(name) }]));
        const entry = { el, before, original, previous, properties, applied: null }; originals.push(entry);
      }
      for (const entry of originals) {
        const { el, properties } = entry;
        for (const [name,value] of Object.entries(properties)) el.style.setProperty(name, value, 'important');
        entry.applied = el.getAttribute('style');
      }
      await settle();
      if (signal?.aborted) throw new Error('interrupted');
      for (const { el, before, properties } of originals) {
        if (!el.isConnected) { status = 'limited'; continue; }
        const after = this.clipping(el);
        if (after.rendered && ((after.horizontal && (!before.horizontal || after.excessX > before.excessX + 1)) || (after.vertical && (!before.vertical || after.excessY > before.excessY + 1))) && (this.textElement(el) || el.textContent.trim())) {
          if (findings.length < 100) findings.push({ target: this.target(el), measurements: { beforeExcessX: before.excessX, beforeExcessY: before.excessY, afterExcessX: after.excessX, afterExcessY: after.excessY } });
          else status = 'limited';
        }
        const computed = getComputedStyle(el), font = Number.parseFloat(computed.fontSize);
        if(resizeText && Math.abs(font-parseFloat(properties['font-size']))>1){if(overrides.length<100)overrides.push({target:this.target(el)});status='limited';}
        if (!resizeText && font && [[computed.lineHeight, 1.5], [computed.letterSpacing, .12], [computed.wordSpacing, .16], ...(el.localName === 'p' ? [[computed.marginBlockEnd, 2]] : [])].some(([value,ratio]) => !Number.isFinite(Number.parseFloat(value)) || Math.abs(Number.parseFloat(value) - font * ratio) > 1)) {
          if (overrides.length < 100) overrides.push({ target: this.target(el) });
          status = 'limited';
        }
      }
    } catch { status = 'interrupted'; }
    finally {
      for (const { el, original, previous, properties, applied } of originals) {
        if (el.getAttribute('style') === applied) {
          if (original === null) el.removeAttribute('style'); else el.setAttribute('style', original);
        } else {
          // Preserve unrelated live updates made by page scripts during the test.
          for (const [name,value] of Object.entries(properties)) {
            const probe = document.createElement('span'); probe.style.setProperty(name, value, 'important');
            if (el.style.getPropertyValue(name) !== probe.style.getPropertyValue(name) || el.style.getPropertyPriority(name) !== 'important') continue;
            const prior = previous[name];
            if (prior.value) el.style.setProperty(name, prior.value, prior.priority); else el.style.removeProperty(name);
          }
          if (original === null && !el.style.length) el.removeAttribute('style');
        }
      }
      scrollTo(scroll.x, scroll.y);
    }
    return { id: resizeText?'text-resize':'text-spacing', name: resizeText?'Text resize to 200%':'Text-spacing stress test', criteria: [resizeText?'1.4.4':'1.4.12'], startedAt, finishedAt: new Date().toISOString(), status: sampled.truncated && status !== 'interrupted' ? 'limited' : status,
      reviewRequired: true, sampledElements: originals.length, truncated: sampled.truncated, observations: findings, overrideProblems: overrides,
      ...(resizeText ? {} : {settings: { lineHeight: 1.5, paragraphSpacingEm: 2, letterSpacingEm: .12, wordSpacingEm: .16 }}),
      limitations: ['Styles were temporarily changed and restored. Only geometric clipping increases are detected.', 'Overlap, meaning, usability, language exceptions, hidden states, and text inside frames/closed roots require human review.', 'No detected clipping is not a WCAG pass. CSS transitions or live page changes can limit this test.'] };
  }
};
