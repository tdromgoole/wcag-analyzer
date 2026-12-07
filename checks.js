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
    if (!Number.isSafeInteger(limit) || limit < 0) throw new Error("Invalid element limit");
    if (limit === 0) limit = Infinity;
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
  budget(id) {
    const defaults={observationLimit:id==='components'?0:100,elementLimit:5000,timeoutMs:30000};
    return Object.fromEntries(Object.entries(defaults).map(([key,fallback])=>{const value=this.budgets?.[id]?.[key];return [key,Number.isSafeInteger(value)&&value>=0?value:fallback];}));
  },
  snapshot() {
    const {observationLimit,elementLimit}=this.budget('passive');
    const sampled = this.elements(elementLimit);
    const definitions = [
      ['horizontal-overflow','Content outside the viewport',['1.4.10']],
      ['text-clipping','Text in clipping containers',['1.4.4','1.4.10']],
      ['positive-tabindex','Positive tab order values',['2.4.3']],
      ['reading-order','CSS-reordered content requiring sequence review',['1.3.2','2.4.3']],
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
    const checks = definitions.map(([id,name,criteria]) => ({ id, name, criteria, reviewRequired: true, observations: [], truncated: sampled.truncated, observationLimit, elementLimit }));
    const add = (id, el, measurements) => {
      const check = checks.find(check => check.id === id);
      if (check.observations.length < (observationLimit || Infinity)) check.observations.push({ target: this.target(el), measurements }); else check.truncated = true;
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
          pointerHandler, pointerCursor, disabled: el.matches(':disabled'), inert: Boolean(el.closest('[inert]')),
          tabIndex: el.tabIndex, keyboardAccessReviewRequired: true, focusVisibilityReviewRequired: true });
      }
      const text = this.textElement(el);
      if ((text || ['img','video','iframe','button'].includes(el.localName)) && (rect.right > viewport.width + 1 || rect.left < -1)) add('horizontal-overflow', el, { left: rect.left, right: rect.right, viewportWidth: viewport.width });
      {
        const clip = this.clipping(el);
        if ((clip.horizontal || clip.vertical) && (text || el.textContent.trim())) add('text-clipping', el, { horizontal: clip.horizontal, vertical: clip.vertical, excessX: clip.excessX, excessY: clip.excessY });
      }
      if (el.tabIndex > 0 && !el.disabled && !el.closest('[inert]')) add('positive-tabindex', el, { tabIndex: el.tabIndex });
      if (Number.parseInt(style.order,10) && el.parentElement && ['flex','inline-flex','grid','inline-grid'].includes(getComputedStyle(el.parentElement).display)) add('reading-order',el,{cssOrder:Number.parseInt(style.order,10),tabIndex:el.tabIndex});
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
    // Applicability describes this inspected DOM state. Scripts and future
    // interactions are reassessed by the next scan, rather than blocking N/A.
    const mediaPresent = sampled.elements.some(el => ['audio','video','iframe','frame','embed','object'].includes(el.localName));
    const automaticApplicability = !sampled.truncated && !mediaPresent && document.readyState === 'complete'
      ? [{ source: 'automatic-dom-scan', scope: 'observed-page-state', status: 'no-media-observed', reasonCode: 'no-media-in-scanned-dom', recordedAt: new Date().toISOString(), criteria: ['1.2.1','1.2.2','1.2.3','1.2.4','1.2.5','1.4.2'] }] : [];
    const observedInputs = sampled.elements.some(el=>el.matches('input,select,textarea') || el.isContentEditable || el.hasAttribute('contenteditable') ||
      (el.getAttribute('role') || '').trim().toLowerCase().split(/\s+/).some(role=>['textbox','searchbox','combobox','listbox','slider','spinbutton','checkbox','radio','switch','grid','treegrid'].includes(role)));
    const embeddedContent=sampled.elements.some(el=>['iframe','frame','embed','object'].includes(el.localName));
    if(!sampled.truncated&&!embeddedContent&&!observedInputs&&document.readyState==='complete')automaticApplicability.push({source:'automatic-dom-scan',scope:'observed-page-state',status:'not-applicable',reasonCode:'no-input-fields-in-scanned-dom',recordedAt:new Date().toISOString(),criteria:['1.3.5']});
    if (!uncertainMedia && !observedInputs) applicabilitySuggestions.push({id:'input-absence',criteria:['1.3.5'],reasonCode:'no-input-fields-observed',
      requiresAuditorConfirmation:true,scope:'sampled-document-and-open-shadow-roots'});
    return { recordedAt: new Date().toISOString(), status: sampled.truncated ? 'limited' : 'completed-for-scope', sampledElements: sampled.elements.length, truncated: sampled.truncated, viewport, checks, applicabilitySuggestions, automaticApplicability, observationLimit, elementLimit,
      limitations: ['Evidence only, not a criterion pass/fail. Exceptions and equivalent controls require human review.', 'Current viewport and rendered state only; overflow is not a 320 CSS pixel reflow test.', 'Captions may be external or unnecessary; autoplay may be blocked, muted, short, or have custom controls.', 'Email/telephone fields may collect someone else\'s information; animation duration alone does not establish moving content.', 'Keyboard candidates identify rendered native controls, declared interactive roles, explicit tab stops, editable regions, detectable click handlers and pointer cursor cues; keyboard operation, focus and traps require human testing. Listener-only interactions without these cues and inherited inert states across shadow boundaries may be missed.', 'Native media candidates include hidden or non-rendered audio/video; track presence does not establish loaded, accurate or sufficient alternatives. Live/prerecorded status, audio tracks, transcripts, descriptions, exceptions and embedded/scripted media require human evaluation.', 'Visual candidates include rendered image/graphic elements, image roles and CSS backgrounds; decorative status, alternative quality, images of text and meaningful non-text contrast require human judgment. Background URLs and alternative strings are not recorded; pseudo-element graphics and other drawing techniques may be missed.', 'Form candidates record the current field state only; purpose, instructions, error quality, suggestions, context changes, authentication and complete-process exceptions require human review. No values are read for export and no fields are filled, validated or submitted by this discovery check. Custom widgets and hidden states may be missed.', 'Table/grid candidates record structural presence only. Layout versus data purpose, correct header associations, meaningful reading order and interactive grid behavior require human review; descendant markers may belong to nested tables and do not establish correct relationships.', 'Fragment-link candidates indicate a missing current-document destination only; they may be script-driven or unrelated to bypass. Other bypass mechanisms, dynamic targets, hidden states and actual focus movement require human review. Existing targets do not prove a working skip link. Hash routes, other-document links and text-fragment-only navigation are excluded.', 'Declared tooltip candidates include hidden tooltip roles and associated description triggers. They do not establish that hover/focus causes visibility, that the content is dismissible/hoverable/persistent, or that every custom popup was found. Native title tooltips are outside this check.', 'Embedded frames and closed shadow roots are excluded. Selected observation and element budgets are recorded; 0 removes that budget.'] };
  },
  repeatedComponents({elementLimit = this.budget('components').elementLimit, observationLimit = this.budget('components').observationLimit} = {}) {
    const sampled=this.elements(elementLimit),summaries=new Map(),recordedAt=new Date().toISOString();
    const controlSelector='button,input,select,textarea,a[href],[role="button"],[role="checkbox"],[role="switch"]';
    for(const element of sampled.elements){
      const text=['input','textarea','select','option'].includes(element.localName)?0:[...element.childNodes].filter(node=>node.nodeType===Node.TEXT_NODE).reduce((sum,node)=>sum+node.textContent.trim().length,0);
      summaries.set(element,{headings:/^h[1-6]$/.test(element.localName)?1:0,images:element.localName==='img'?1:0,
        links:element.matches('a[href]')?1:0,controls:element.matches(controlSelector)?1:0,cells:element.localName==='td'?1:0,
        missingAlt:element.localName==='img'&&!element.hasAttribute('alt')?1:0,emptyAlt:element.localName==='img'&&element.getAttribute('alt')===''?1:0,
        checked:element.matches('input[type="checkbox"],input[type="radio"]')&&element.checked?1:0,
        expanded:element.getAttribute('aria-expanded')==='true'?1:0,invalid:element.getAttribute('aria-invalid')==='true'?1:0,text:Math.min(1000,text)});
    }
    for(const element of [...sampled.elements].reverse()){
      const parent=element.parentElement||element.getRootNode().host,owner=summaries.get(parent),entry=summaries.get(element);
      if(owner)for(const key of Object.keys(entry))owner[key]=Math.min(100000,owner[key]+entry[key]);
    }
    const families=new Map();
    for(const element of sampled.elements){
      const data=summaries.get(element);let kind;
      if(element.localName==='tr'&&data.cells>=2)kind='table-row';
      else if(['div','section','article','li'].includes(element.localName)&&data.links>0&&(data.headings===1||data.headings===0&&data.images===1&&data.text>80))kind='article-card';
      else if(element.localName==='li'&&(data.text||data.controls))kind='list-item';
      if(!kind||!element.getClientRects().length||getComputedStyle(element).visibility!=='visible')continue;
      const parent=element.parentElement||element.getRootNode();
      if(!families.has(parent))families.set(parent,new Map());const groups=families.get(parent),key=kind+':'+element.localName;
      if(!groups.has(key))groups.set(key,{kind,parent,elements:[]});groups.get(key).elements.push(element);
    }
    const order=new Map(sampled.elements.map((element,index)=>[element,index]));
    // Once at least two image/heading-led siblings establish a card-like
    // pattern, retain adjacent text-only variants as suggestions as well.
    for(const [parent,siblings] of families)for(const family of siblings.values()){
      if(family.kind!=='article-card'||family.elements.length<2)continue;
      const tag=family.elements[0].localName,included=new Set(family.elements);
      for(const element of parent.children||[]){
        const data=summaries.get(element);
        if(element.localName!==tag||!data||included.has(element)||data.headings>1||data.links<1||data.text<=80||!element.getClientRects().length||getComputedStyle(element).visibility!=='visible')continue;
        family.elements.push(element);included.add(element);
      }
      family.elements.sort((a,b)=>order.get(a)-order.get(b));
      const list=siblings.get('list-item:'+tag);if(list)list.elements=list.elements.filter(element=>!included.has(element));
    }
    const groups=[];
    const safeTags=new Set('div section article li ul ol tr td th table thead tbody tfoot h1 h2 h3 h4 h5 h6 p span img a button input select textarea time small strong em'.split(' '));
    for(const siblings of families.values())for(const family of siblings.values()){
      if(family.elements.length<2)continue;
      const variants=new Map();
      const observations=family.elements.slice(0,observationLimit || Infinity).map(element=>{
        const data=summaries.get(element);
        const shape=JSON.stringify([element.localName,data.headings,data.images,data.links,data.controls,data.cells,data.checked,data.expanded,data.invalid,
          [...element.children].map(child=>safeTags.has(child.localName)?child.localName:'*')]);
        if(!variants.has(shape))variants.set(shape,variants.size+1);
        return {target:this.target(element),measurements:{componentKind:family.kind,variantIndex:variants.get(shape),contentSize:data.text<160?'short':data.text<=600?'medium':'long',
          headingCount:data.headings,imageCount:data.images,linkCount:data.links,controlCount:data.controls,missingAlternativeCount:data.missingAlt,
          emptyAlternative:data.emptyAlt>0,checkedControlCount:data.checked,expandedControlCount:data.expanded,invalidControlCount:data.invalid}};
      });
      groups.push({id:'repeated-components',name:family.kind==='article-card'?'Repeated article/card candidates':family.kind==='table-row'?'Repeated table-row candidates':'Repeated list-item candidates',
        runId:crypto.randomUUID(),criteria:[],recordedAt,finishedAt:new Date().toISOString(),status:sampled.truncated||family.elements.length>observations.length?'limited':'completed-for-scope',
        reason:family.kind,target:this.target(family.parent.nodeType===1?family.parent:family.parent.host),reviewRequired:true,
        completeEnumeration:false,truncated:sampled.truncated||family.elements.length>observations.length,observationLimit,elementLimit,inspectedElements:sampled.elements.length,observations});
    }
    return {groups,inspectedElements:sampled.elements.length,truncated:sampled.truncated};
  },
  pointerTargets() {
    const budget=this.budget('pointer'),sampled=this.elements(budget.elementLimit);
    const elements=sampled.elements.filter(element=>element.matches('button,a[href],input:not([type="hidden"]),select,textarea,[role="button"],[role="link"],[role="checkbox"],[role="switch"],[role="radio"]')&&!element.matches(':disabled')&&element.getClientRects().length);
    return {elements:elements.slice(0,budget.observationLimit || Infinity),truncated:sampled.truncated||elements.length>(budget.observationLimit || Infinity)};
  },
  pointerState(scope) {
    const snapshot=this.feedbackState('pointer'),entries=new Map();
    for(const [element,state] of snapshot.entries){
      let owner=element,inside=false;
      while(owner){if(owner===scope){inside=true;break;}owner=owner.parentElement||owner.parentNode||owner.host;}
      if(!inside)continue;
      entries.set(element,{...state,controlState:JSON.stringify([
        ...['aria-pressed','aria-expanded','aria-checked','aria-selected','aria-disabled'].map(name=>element.getAttribute(name)),
        'checked' in element?element.checked:null,'disabled' in element?element.disabled:null])});
    }
    return {entries,truncated:snapshot.truncated};
  },
  pointerDifference(before,after) {
    let textChanged=false,visibilityChanged=false,controlStateChanged=false,changedElements=0;
    for(const element of new Set([...before.entries.keys(),...after.entries.keys()])){
      const prior=before.entries.get(element),current=after.entries.get(element);
      const text=Boolean((prior?.text||current?.text)&&prior?.text!==current?.text);
      const visibility=Boolean(prior?.visible)!==Boolean(current?.visible);
      const state=Boolean(prior&&current&&prior.controlState!==current.controlState);
      textChanged ||= text;visibilityChanged ||= visibility;controlStateChanged ||= state;
      if(text||visibility||state)changedElements++;
    }
    return {textChanged,visibilityChanged,controlStateChanged,changedElements,stateChanged:changedElements>0};
  },
  watchPointerCancellation({element,signal,timeout=this.budget('pointer').timeoutMs,onProgress=()=>{}}={}) {
    if(!element?.isConnected)throw new Error('Select a current control.');
    const recordedAt=new Date().toISOString(),observations=[],target=this.target(element),address=location.href.split('#')[0];
    const scope=element.closest('form,dialog,[role="dialog"],section,main')||element.getRootNode();
    return new Promise(resolve=>{
      let timer,downTimer,upTimer,done=false,pointerId=null,before,downDifference,downAvailable=false,clickObserved=false,releasedInside=null,truncated=false;
      const sample=phase=>{
        const after=this.pointerState(scope),difference=this.pointerDifference(before,after);truncated ||= after.truncated;
        observations.push({target,measurements:{phase,...difference,clickObserved,releasedInside,pressObservationAvailable:downAvailable,
          controlConnected:element.isConnected,documentFocused:document.hasFocus(),
          returnedToBaseline:phase==='press'?null:downAvailable&&downDifference?.stateChanged?!difference.stateChanged:null}});
        return difference;
      };
      const finish=(status,reason)=>{
        if(done)return;done=true;clearTimeout(timer);clearTimeout(downTimer);clearTimeout(upTimer);
        document.removeEventListener('pointerdown',down,true);document.removeEventListener('pointerup',up,true);document.removeEventListener('pointercancel',cancel,true);document.removeEventListener('click',click,true);signal?.removeEventListener('abort',abort);
        if(location.href.split('#')[0]!==address){status='interrupted';reason='page-changed';}
        resolve({id:'pointer-cancellation',name:'Pointer press, release and cancellation',criteria:['2.5.2'],recordedAt,finishedAt:new Date().toISOString(),
          status:truncated&&status==='completed-for-scope'?'limited':status,reason,truncated,reviewRequired:true,completeEnumeration:false,observations});
      };
      const abort=()=>finish('interrupted','stopped-by-user');
      const down=event=>{
        if(pointerId!==null||!event.isTrusted||event.button!==0||!event.isPrimary||!event.composedPath().includes(element))return;
        pointerId=event.pointerId;before=this.pointerState(scope);truncated=before.truncated;
        downTimer=setTimeout(()=>{if(done)return;downDifference=sample('press');downAvailable=true;observations.at(-1).measurements.pressObservationAvailable=true;onProgress('pressed');},100);
      };
      const release=(event,canceled)=>{
        if(pointerId===null||event.pointerId!==pointerId||!event.isTrusted||upTimer)return;
        clearTimeout(downTimer);
        const box=element.getBoundingClientRect();releasedInside=!canceled&&event.clientX>=box.left&&event.clientX<=box.right&&event.clientY>=box.top&&event.clientY<=box.bottom;
        upTimer=setTimeout(()=>{
          sample(canceled?'cancel':'release');
          finish(downAvailable?'completed-for-scope':'limited',!downAvailable?'press-too-short':canceled?'pointer-cancel-observed':releasedInside?'released-inside-control':'released-outside-control');
        },150);
      };
      const up=event=>release(event,false),cancel=event=>release(event,true);
      const click=event=>{if(pointerId!==null&&event.isTrusted&&event.detail>0&&event.composedPath().includes(element))clickObserved=true;};
      document.addEventListener('pointerdown',down,true);document.addEventListener('pointerup',up,true);document.addEventListener('pointercancel',cancel,true);document.addEventListener('click',click,true);signal?.addEventListener('abort',abort,{once:true});
      timer=setTimeout(()=>finish('limited',pointerId===null?'press-not-observed':'release-not-observed'),Math.min(30000,Math.max(1,timeout)));
      if(signal?.aborted)abort();
    });
  },
  bypassLink(element) {
    if(!element?.matches('a[href]') || element.hasAttribute('download') || !['','_self'].includes((element.getAttribute('target')||document.querySelector('base[target]')?.getAttribute('target')||'').toLowerCase()))return null;
    try{
      const destination=new URL(element.href),current=new URL(location.href),hash=destination.hash;
      destination.hash='';current.hash='';
      if(destination.href!==current.href || !hash || /^#[!/]/.test(hash) || hash.includes(':~:'))return null;
      const encoded=hash.slice(1);if(!encoded || encoded.toLowerCase()==='top')return null;
      return {hash,encoded};
    }catch{return null;}
  },
  bypassLinks() {
    const budget=this.budget('bypass'),sampled=this.elements(budget.elementLimit),elements=sampled.elements.filter(element=>this.bypassLink(element));
    return {elements:elements.slice(0,budget.observationLimit || Infinity),truncated:sampled.truncated||elements.length>(budget.observationLimit || Infinity)};
  },
  bypassDestination(element) {
    const link=this.bypassLink(element);if(!link)return null;
    const find=id=>document.getElementById(id)||[...document.getElementsByName(id)].find(node=>node.localName==='a');
    const literal=find(link.encoded);if(literal)return literal;
    let decoded;try{decoded=decodeURIComponent(link.encoded);}catch{return null;}
    return find(decoded)||null;
  },
  watchBypass({element,signal,timeout=this.budget('bypass').timeoutMs,onProgress=()=>{}}={}) {
    if(!element?.isConnected || !this.bypassLink(element))throw new Error('Select a current same-page fragment link.');
    const recordedAt=new Date().toISOString(),observations=[],address=location.href.split('#')[0],link=this.bypassLink(element);
    const target=this.target(element),scroll={x:scrollX,y:scrollY};let initialFocus=document.activeElement;
    const active=()=>{let node=document.activeElement;while(node?.shadowRoot?.activeElement)node=node.shadowRoot.activeElement;return node;};
    initialFocus=active();
    return new Promise(resolve=>{
      let timer,activationTimer,tabTimer,done=false,activated=false,keyboardActivation=false,keyboardAt=null,prevented=false,activationMeasured=false;
      const sample=phase=>{
        const destination=this.bypassDestination(element),focus=active();let owner=focus,within=false;
        while(owner){if(owner===destination){within=true;break;}owner=owner.parentElement||owner.getRootNode?.().host;}
        const box=destination?.getBoundingClientRect(),style=destination?getComputedStyle(destination):null;
        observations.push({target:phase==='activation'?target:destination?this.target(destination):target,measurements:{phase,sameDocumentFragment:true,
          fragmentTargetPresent:Boolean(destination),linkConnected:element.isConnected,observedKeyboardActivation:keyboardActivation,
          defaultPrevented:prevented,focusWithinDestination:document.hasFocus()&&within,focusMoved:focus!==initialFocus,documentFocused:document.hasFocus(),
          scrollChanged:Math.abs(scrollX-scroll.x)>1||Math.abs(scrollY-scroll.y)>1,hashMatches:location.hash===link.hash,
          destinationVisible:Boolean(box?.width&&box?.height&&box.bottom>0&&box.right>0&&box.top<innerHeight&&box.left<innerWidth&&style.visibility==='visible'&&Number(style.opacity)>0)}});
      };
      const finish=(status,reason)=>{
        if(done)return;done=true;clearTimeout(timer);clearTimeout(activationTimer);clearTimeout(tabTimer);
        document.removeEventListener('click',click,true);document.removeEventListener('keydown',key,true);signal?.removeEventListener('abort',abort);
        if(location.href.split('#')[0]!==address){status='interrupted';reason='page-changed';}
        else if(this.bypassLink(element)?.hash!==link.hash){status='interrupted';reason='link-changed';}
        resolve({id:'bypass-behavior',name:'Bypass-link activation and next focus',criteria:['2.4.1','2.4.3'],recordedAt,finishedAt:new Date().toISOString(),
          status,reason,reviewRequired:true,completeEnumeration:false,truncated:false,observations});
      };
      const abort=()=>finish('interrupted','stopped-by-user');
      const key=event=>{
        if(!event.isTrusted || event.composedPath().some(node=>node?.id==='access-lens-extension'))return;
        if(event.key==='Enter'&&event.composedPath().includes(element)&&!activated)keyboardAt=performance.now();
        if(event.key==='Tab'&&activated&&!event.shiftKey&&!event.ctrlKey&&!event.altKey&&!event.metaKey&&!tabTimer){
          tabTimer=setTimeout(()=>{if(!activationMeasured){sample('activation');activationMeasured=true;}sample('next-tab');finish('completed-for-scope','activation-and-next-tab-observed');},150);
        }
      };
      const click=event=>{
        if(activated || !event.isTrusted || event.button!==0 || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey || !event.composedPath().includes(element))return;
        if(this.bypassLink(element)?.hash!==link.hash){finish('interrupted','link-changed');return;}
        keyboardActivation=event.detail===0&&keyboardAt!==null&&performance.now()-keyboardAt<1500;
        activated=true;
        activationTimer=setTimeout(()=>{
          if(done)return;prevented=event.defaultPrevented;
          if(!activationMeasured){sample('activation');activationMeasured=true;}
          onProgress('activated');
        },100);
      };
      document.addEventListener('click',click,true);document.addEventListener('keydown',key,true);signal?.addEventListener('abort',abort,{once:true});
      timer=setTimeout(()=>finish('limited',activated?'next-tab-not-observed':'activation-not-observed'),Math.min(30000,Math.max(1,timeout)));
      if(signal?.aborted)abort();
    });
  },
  reviewAssistant(id,{report={},sitemap={},journey=null,listenerInventory=null}={}) {
    if(!globalThis.accessLensWorkflow?.reviewGuides||!Object.hasOwn(accessLensWorkflow.reviewGuides,id))throw new Error('Unsupported review helper.');
    const budget=this.budget('passive'),sampled=this.elements(budget.elementLimit),cap=budget.observationLimit||Infinity,observations=[];let truncated=sampled.truncated;
    const now=new Date().toISOString(),elements=sampled.elements,visible=element=>{const box=element.getBoundingClientRect();return Boolean(box.width&&box.height&&getComputedStyle(element).visibility==='visible');};
    const add=(element,measurements)=>{if(observations.length<cap-1)observations.push({target:this.target(element),measurements});else truncated=true;};
    const nodes=Object.values(sitemap.nodes||{}),stateCount=nodes.reduce((sum,node)=>sum+Object.keys(node.states||{}).length,0);
    let candidates=[];
    if(id==='scope-pages')candidates=elements.filter(el=>el.matches('iframe,object,embed,canvas,dialog,details,[role="dialog"],[role="tab"],[role="tabpanel"],[aria-expanded],[hidden],[aria-hidden="true"]'));
    if(id==='1.3.3'){
      candidates=elements.filter(el=>el.matches('p,li,label,legend,[aria-describedby]'));const sampledSet=new Set(elements);
      for(const element of [...candidates])for(const reference of (element.getAttribute('aria-describedby')||'').slice(0,4000).trim().split(/\s+/).slice(0,20)){
        const target=element.getRootNode().getElementById?.(reference);if(target&&sampledSet.has(target)&&!candidates.includes(target))candidates.push(target);
      }
    }
    if(id==='2.4.6')candidates=elements.filter(el=>el.matches('h1,h2,h3,h4,h5,h6,[role="heading"],label,legend,button,input:not([type="hidden"]),select,textarea,[role="button"],[role="link"],[role="textbox"],[role="combobox"],[role="checkbox"],[role="radio"],[role="switch"],[role="slider"],[aria-label],[aria-labelledby]'));
    if(id==='2.1.4')candidates=elements.filter(el=>el.hasAttribute('accesskey')||el.hasAttribute('aria-keyshortcuts'));
    if(id==='2.5.4')candidates=elements.filter(el=>el.matches('button,a[href],input[type="button"],input[type="submit"],[role="button"]'));
    if(id==='scope-interference')candidates=elements.filter(el=>el.matches('audio,video,marquee,blink')||el.getAnimations?.().some(animation=>animation.playState==='running'));
    let heading=0;
    for(const element of candidates){
      const measurements={phase:'structure-candidate',visible:visible(element)};
      if(id==='2.4.6'){
        const rawLevel=/^h[1-6]$/.test(element.localName)?Number(element.localName[1]):element.getAttribute('role')==='heading'?Number(element.getAttribute('aria-level')):0,level=Number.isSafeInteger(rawLevel)&&rawLevel>=1&&rawLevel<=100000?rawLevel:0;
        measurements.headingLevel=level;measurements.headingLevelJump=Boolean(level&&heading&&level>heading+1);if(level)heading=level;
        measurements.nameAttributePresent=element.hasAttribute('aria-label');measurements.labelReferencePresent=element.hasAttribute('aria-labelledby');measurements.labelPresent=Boolean(element.labels?.length||element.matches('label,legend'));
      }
      if(id==='2.1.4'){measurements.accessKeyPresent=element.hasAttribute('accesskey');measurements.shortcutDeclarationPresent=element.hasAttribute('aria-keyshortcuts');}
      if(id==='scope-interference'&&element.matches('audio,video'))Object.assign(measurements,{autoplay:element.autoplay,paused:element.paused,muted:element.muted,nativeControls:element.controls});
      add(element,measurements);
    }
    const summary={phase:'review-summary',reviewCandidateCount:candidates.length,embeddedFrames:elements.filter(el=>el.matches('iframe,frame,object,embed')).length,openShadowRoots:elements.filter(el=>Boolean(el.shadowRoot)).length};
    if(id.startsWith('scope-'))Object.assign(summary,{savedPageCount:nodes.filter(node=>Object.keys(node.states||{}).length).length,visitedStateCount:stateCount,pendingStateCount:nodes.filter(node=>!Object.keys(node.states||{}).length).length});
    if(id==='scope-processes')Object.assign(summary,{processRecorded:Boolean(journey?.steps?.length),processStepCount:journey?.steps?.length||0,checkpointCount:journey?.steps?.filter(step=>step.action==='scan').length||0});
    if(id==='scope-support')summary.supportObservationCount=(report.supplementalChecks?.checks||[]).find(check=>check.id==='review-helper-scope-support')?.observations.filter(item=>item.measurements.phase==='support-result').length||0;
    if(id==='2.1.4')Object.assign(summary,{accessKeyCount:candidates.filter(el=>el.hasAttribute('accesskey')).length,shortcutDeclarationCount:candidates.filter(el=>el.hasAttribute('aria-keyshortcuts')).length});
    if(id==='2.5.4')Object.assign(summary,{motionPropertyHandler:typeof window.ondevicemotion==='function',orientationPropertyHandler:typeof window.ondeviceorientation==='function'});
    if(id==='2.1.4'||id==='2.5.4')Object.assign(summary,{listenerInventoryAvailable:listenerInventory?.status==='completed-for-scope',keyboardListenerCount:listenerInventory?.keyboardListenerCount||0,motionListenerCount:listenerInventory?.motionListenerCount||0,orientationListenerCount:listenerInventory?.orientationListenerCount||0});
    observations.unshift({target:['html:nth-child(1)'],measurements:summary});
    return {id:'review-helper-'+id,name:accessLensWorkflow.reviewGuides[id].title,scanId:report.scanId,criteria:id.startsWith('scope-')?[]:[id],recordedAt:now,finishedAt:now,status:truncated?'limited':'completed-for-scope',reason:'reviewer-assisted-evidence-only',observations,truncated,elementLimit:budget.elementLimit,observationLimit:budget.observationLimit,inspectedElements:sampled.elements.length,reviewRequired:true,completeEnumeration:false};
  },
  feedbackStructure() {
    const sampled=this.elements(this.budget('feedback').elementLimit),entries=new Map();
    for (const element of sampled.elements) {
      const rect=element.getBoundingClientRect(),style=getComputedStyle(element);
      let live=false;
      for(let owner=element;owner;owner=owner.parentElement||owner.getRootNode().host){
        if(owner.hasAttribute('aria-live')){live=['polite','assertive'].includes(owner.getAttribute('aria-live'));break;}
        if(owner.matches('[role="status"],[role="alert"],[role="log"]')){live=true;break;}
      }
      entries.set(element,{visible:Boolean(rect.width&&rect.height&&style.visibility==='visible'&&Number(style.opacity)>0),live});
    }
    return {entries,truncated:sampled.truncated};
  },
  feedbackStructureEvidence(before, changed) {
    const after=this.feedbackStructure(),observations=[],budget=this.budget('feedback');let truncated=before.truncated||after.truncated;
    const add=(element,measurements)=>{if(observations.length<(budget.observationLimit||Infinity))observations.push({target:this.target(element),measurements});else truncated=true;};
    const references=(element,attribute)=>{
      const ids=(element.getAttribute(attribute)||'').trim().split(/\s+/).filter(Boolean);
      return {present:ids.length>0,resolved:ids.length>0&&ids.every(id=>Boolean(element.getRootNode().getElementById?.(id)))};
    };
    for(const [element,state] of after.entries){
      const prior=before.entries.get(element),newlyVisible=state.visible&&Boolean(prior&&!prior.visible);
      if (!changed.has(element)&&prior&&!newlyVisible) continue;
      const ariaInvalid=element.hasAttribute('aria-invalid')&&!['false',''].includes(element.getAttribute('aria-invalid'));
      const nativeInvalid=Boolean(element.willValidate&&element.validity&&!element.validity.valid);
      const field=element.matches('input:not([type="hidden"]),select,textarea,[role="textbox"],[role="combobox"],[role="checkbox"],[role="radio"],[role="spinbutton"]');
      if(field&&(ariaInvalid||nativeInvalid)){
        const error=references(element,'aria-errormessage'),description=references(element,'aria-describedby');
        add(element,{phase:'invalid-field',ariaInvalid,nativeInvalid,errorReferencePresent:error.present,errorReferenceResolved:error.resolved,descriptionReferencePresent:description.present,descriptionReferenceResolved:description.resolved,visible:state.visible});
      }else if(!field && state.visible && (changed.has(element)||!prior||newlyVisible)){
        add(element,{phase:'content-update',stateChanged:true,newlyVisible,liveRegionPresent:state.live,liveRegionChanged:state.live,focused:document.activeElement===element,visible:true});
      }
    }
    return {observations,truncated,inspectedElements:after.entries.size,after};
  },
  feedbackState(id='feedback') {
    const sampled=this.elements(this.budget(id).elementLimit);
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
    const add=(element,measurements)=>{if(observations.length<(this.budget('feedback').observationLimit || Infinity))observations.push({target:this.target(element),measurements});else truncated=true;};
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
  watchFeedback({signal,finishSignal,timeout=this.budget('feedback').timeoutMs}={}) {
    const recordedAt=new Date().toISOString(),before=this.feedbackState(),budget=this.budget('feedback');
    return new Promise(resolve=>{
      let timer,done=false;
      const finish=(status,reason)=>{
        if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',stop);finishSignal?.removeEventListener('abort',complete);
        const evidence=this.feedbackEvidence(before);
        resolve({id:'form-feedback',name:'Form errors and status feedback',criteria:['3.3.1','3.3.2','3.3.3','4.1.3'],recordedAt,finishedAt:new Date().toISOString(),
          status:evidence.truncated&&status==='completed-for-scope'?'limited':status,reason,reviewRequired:true,completeEnumeration:false,observationLimit:budget.observationLimit,elementLimit:budget.elementLimit,windowMs:Math.min(30000,Math.max(1,timeout)),...evidence});
      };
      const stop=()=>finish('interrupted','stopped-by-user'),complete=()=>finish('completed-for-scope','finished-by-user');
      signal?.addEventListener('abort',stop,{once:true});finishSignal?.addEventListener('abort',complete,{once:true});
      timer=setTimeout(()=>finish('limited','time-limit'),Math.min(30000,Math.max(1,timeout)));
      if(signal?.aborted)stop();else if(finishSignal?.aborted)complete();
    });
  },
  async reflow({ resize, restore, profile = 'reflow', observationLimit = 100, elementLimit = 5000, settle = () => new Promise(resolve => setTimeout(resolve, 300)), signal } = {}) {
    if (!Number.isSafeInteger(observationLimit) || observationLimit < 0) throw new Error("Invalid observation limit");
    const cap = observationLimit || Infinity;
    const widths={reflow:320,portrait:600,landscape:900};
    if(!Object.hasOwn(widths,profile))throw new Error('Unsupported layout profile');
    const baseline=this.elements(elementLimit);
    const rendered=new Set(baseline.elements.filter(el=>el.getClientRects().length && getComputedStyle(el).visibility==='visible'));
    const recordedAt = new Date().toISOString(), observations = [];
    let status = 'completed-for-scope', reason = 'measured-at-320-css-pixels', sampledElements = 0, truncated = false;
    const savedScroll = { x: scrollX, y: scrollY };
    const address = location.href;
    try {
      signal?.throwIfAborted();
      await resize(); await settle(); signal?.throwIfAborted();
      if (Math.abs(innerWidth - widths[profile]) > 1) throw new Error('viewport-unavailable');
      const sampled = this.elements(elementLimit); truncated = baseline.truncated || sampled.truncated;
      if(truncated)reason='element-limit';
      for (const element of sampled.elements) {
        sampledElements++;
        const box = element.getBoundingClientRect(), style = getComputedStyle(element);
        if(rendered.has(element) && (!box.width || !box.height || style.visibility!=='visible')){
          if(observations.length>=cap){truncated=true;reason='observation-limit';break;}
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
        if (observations.length >= cap) { truncated = true; reason='observation-limit'; break; }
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
      inspectedElements:sampledElements, observationLimit, elementLimit, observations, completeEnumeration:false };
  },
  async textSpacing({ resizeText = false, observationLimit = 100, elementLimit = 5000, settle = () => new Promise(resolve => setTimeout(resolve, 100)), signal } = {}) {
    if (!Number.isSafeInteger(observationLimit) || observationLimit < 0) throw new Error("Invalid observation limit");
    const cap = observationLimit || Infinity;
    let observationTruncated = false, disconnected = false;
    const add = (list, item) => { if (findings.length + overrides.length < cap) list.push(item); else { observationTruncated = true; status = "limited"; } };
    const sampled = this.elements(elementLimit), originals = [], findings = [], overrides = [];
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
        const entry = { el, before, original, previous, properties, applied: null, beforeObscured:this.textElement(el)?this.centerObscured(el):null }; originals.push(entry);
      }
      for (const entry of originals) {
        const { el, properties } = entry;
        for (const [name,value] of Object.entries(properties)) el.style.setProperty(name, value, 'important');
        entry.applied = el.getAttribute('style');
      }
      await settle();
      if (signal?.aborted) throw new Error('interrupted');
      for (const { el, before, properties, beforeObscured } of originals) {
        if (!el.isConnected) { disconnected = true; status = 'limited'; continue; }
        const after = this.clipping(el);
        if (after.rendered && ((after.horizontal && (!before.horizontal || after.excessX > before.excessX + 1)) || (after.vertical && (!before.vertical || after.excessY > before.excessY + 1))) && (this.textElement(el) || el.textContent.trim())) {
          add(findings,{ target: this.target(el), measurements: { beforeExcessX: before.excessX, beforeExcessY: before.excessY, afterExcessX: after.excessX, afterExcessY: after.excessY } });
        }
        const problems=this.textSettingProblems(el,properties,resizeText);
        for(const problem of problems)add(overrides,problem);
        if(problems.length)status='limited';
        const afterObscured=beforeObscured===false?this.centerObscured(el):null;
        if(afterObscured===true)add(findings,{target:this.target(el),measurements:{beforeObscured:false,afterObscured:true}});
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
      reviewRequired: true, sampledElements: originals.length, truncated: sampled.truncated || observationTruncated, observationLimit, elementLimit, reason: observationTruncated ? "observation-limit" : sampled.truncated ? "element-limit" : overrides.length ? "style-overrides-unverified" : disconnected ? "page-changed" : "geometric-measurements-only", observations: findings, overrideProblems: overrides,
      ...(resizeText ? {} : {settings: { lineHeight: 1.5, paragraphSpacingEm: 2, letterSpacingEm: .12, wordSpacingEm: .16 }}),
      limitations: ['Styles were temporarily changed and restored. Only geometric clipping increases are detected.', 'Overlap, meaning, usability, language exceptions, hidden states, and text inside frames/closed roots require human review.', 'No detected clipping is not a WCAG pass. CSS transitions or live page changes can limit this test.'] };
  }
};

// Diagnostics describe measurement limitations, never a criterion failure.
accessLensChecks.textSettingProblems = function(el, properties, resizeText) {
  const style=getComputedStyle(el),font=Number.parseFloat(style.fontSize);
  const expected=resizeText?{'font-size':Number.parseFloat(properties['font-size'])}:{'line-height':font*1.5,'letter-spacing':font*.12,'word-spacing':font*.16,...(el.localName==='p'?{'margin-block-end':font*2}:{})};
  return Object.entries(expected).flatMap(([property,expectedPx])=>{
    const raw=style.getPropertyValue(property);
    const actualPx=raw==='normal'&&['letter-spacing','word-spacing'].includes(property)?0:Number.parseFloat(raw);
    if(Number.isFinite(expectedPx)&&Number.isFinite(actualPx)&&Math.abs(expectedPx-actualPx)<=1)return [];
    return [{target:this.target(el),measurements:{property,expectedPx:Number.isFinite(expectedPx)?expectedPx:null,actualPx:Number.isFinite(actualPx)?actualPx:null,reason:el.style.getPropertyPriority(property)==='important'?'computed-setting-unverified':'page-changed-setting'}}];
  });
};
accessLensChecks.centerObscured = function(el) {
  const box=el.getBoundingClientRect(),x=box.left+box.width/2,y=box.top+box.height/2;
  if(!box.width||!box.height||x<0||y<0||x>=innerWidth||y>=innerHeight)return null;
  const scope=el.getRootNode(),stack=(scope.elementsFromPoint?.(x,y)||document.elementsFromPoint(x,y)).filter(node=>node.id!=='access-lens-extension'&&node.getRootNode().host?.id!=='access-lens-extension');
  const top=stack[0];return top?top!==el&&!el.contains(top)&&!top.contains(el):null;
};
accessLensChecks.previewText = function({resizeText=false,elementLimit=5000}={}) {
  this.restorePreview?.();
  const sampled=this.elements(elementLimit),entries=[],scroll={x:scrollX,y:scrollY};
  const restore=()=>{
    for(const {el,previous,properties,original,applied} of entries){
      if(el.getAttribute('style')===applied){if(original===null)el.removeAttribute('style');else el.setAttribute('style',original);continue;}
      for(const [property,value] of Object.entries(properties)){
        const probe=document.createElement('span');probe.style.setProperty(property,value,'important');
        if(el.style.getPropertyValue(property)!==probe.style.getPropertyValue(property)||el.style.getPropertyPriority(property)!=='important')continue;
        const old=previous[property];if(old.value)el.style.setProperty(property,old.value,old.priority);else el.style.removeProperty(property);
      }
      if(original===null&&!el.style.length)el.removeAttribute('style');
    }
    removeEventListener('pagehide',restore);if(this.restorePreview===restore)this.restorePreview=null;scrollTo(scroll.x,scroll.y);
  };
  this.restorePreview=restore;addEventListener('pagehide',restore,{once:true});
  try{
    for(const el of sampled.elements){
      if(!el.getClientRects().length||getComputedStyle(el).visibility==='hidden')continue;
      const properties=resizeText?{'font-size':parseFloat(getComputedStyle(el).fontSize)*2+'px'}:{'line-height':'1.5','letter-spacing':'.12em','word-spacing':'.16em',...(el.localName==='p'?{'margin-block-end':'2em'}:{})};
      entries.push({el,properties,original:el.getAttribute('style'),previous:Object.fromEntries(Object.keys(properties).map(key=>[key,{value:el.style.getPropertyValue(key),priority:el.style.getPropertyPriority(key)}]))});
    }
    for(const {el,properties} of entries)for(const [property,value] of Object.entries(properties))el.style.setProperty(property,value,'important');
    for(const entry of entries)entry.applied=entry.el.getAttribute('style');
    return {sampledElements:entries.length,truncated:sampled.truncated,resizeText};
  }catch(error){restore();throw error;}
};
