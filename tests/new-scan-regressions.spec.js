const { test, expect } = require('@playwright/test');
const path = require('node:path');

async function setup(page, html) {
  await page.goto('http://127.0.0.1:4178');
  await page.setContent(html);
  for (const file of ['checks.js','export.js','workflow.js','features.js','automation.js','contrast.js','save-settings.js','recovery.js']) await page.addScriptTag({path:path.resolve(file)});
}

test('orientation evidence includes adopted shadow styles and discloses inaccessible cross-origin CSS', async ({page}) => {
  await page.route('https://styles.fixture.test/orientation.css', route => route.fulfill({contentType:'text/css',body:'@media(orientation:portrait){p{color:navy}}'}));
  await setup(page,'<link rel="stylesheet" href="https://styles.fixture.test/orientation.css"><main><p>Visible content</p><div id="host"></div></main>');
  await expect.poll(()=>page.evaluate(()=>document.styleSheets.length)).toBe(1);
  const result=await page.evaluate(()=>{
    const root=document.querySelector('#host').attachShadow({mode:'open'}), sheet=new CSSStyleSheet();
    sheet.replaceSync('@media(orientation:landscape){button{visibility:hidden;rotate:90deg}}');root.adoptedStyleSheets=[sheet];root.innerHTML='<button>Shadow control</button>';
    const before=document.documentElement.outerHTML, check=accessLensAutomation.orientationRules();
    return {check,unchanged:before===document.documentElement.outerHTML};
  });
  expect(result.check.status).toBe('limited');
  expect(result.check.observations[0].measurements).toMatchObject({orientationRules:1,hidingRules:1,rotatingRules:1,unreadableSheets:1});
  expect(result.check.reviewRequired).toBe(true);expect(result.unchanged).toBe(true);
});

test('ordinary responsive CSS is not reported as an orientation restriction',async({page})=>{
  await setup(page,'<style>@media(max-width:400px){p{display:none}}@supports(display:grid){main{display:grid}}</style><main><p>Responsive content</p></main>');
  const check=await page.evaluate(()=>accessLensAutomation.orientationRules());
  expect(check.status).toBe('completed-for-scope');
  expect(check.observations[0].measurements).toMatchObject({orientationRules:0,hidingRules:0,rotatingRules:0,unreadableSheets:0});
  expect(check.reviewRequired).toBe(true);
});

test('image patterns retain interactive shadow context and separate decorative candidates without approving them',async({page})=>{
  await setup(page,'<main><div role="button" id="host" aria-label="PRIVATE_BUTTON"></div><figure><img alt=""><figcaption>PRIVATE_CAPTION</figcaption></figure><img alt="" role="presentation" aria-hidden="true"></main>');
  const result=await page.evaluate(()=>{
    document.querySelector('#host').attachShadow({mode:'open'}).innerHTML='<img alt="">';
    const check=accessLensAutomation.snapshot().find(check=>check.id==='alternative-patterns');
    return {check,shadow:check.observations.find(item=>item.target.length===2),captioned:check.observations.find(item=>item.measurements.captionPresent),presentational:check.observations.find(item=>item.measurements.explicitPresentationalRole)};
  });
  expect(result.shadow.measurements).toMatchObject({emptyAlternative:true,linkedImage:true});
  expect(result.captioned.measurements.linkedImage).toBe(false);
  expect(result.presentational.measurements.ariaHiddenAttribute).toBe(true);
  expect(result.check.reviewRequired).toBe(true);expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

test('media scans distinguish loaded captions, failed tracks and description tracks without starting playback',async({page})=>{
  await setup(page,'<main><video id="video" preload="metadata" controls src="/laboratory/assets/trail-silent.webm"><track kind="captions" src="/laboratory/assets/captions.vtt"><track kind="descriptions" src="/laboratory/assets/described.vtt"><track kind="captions" src="/laboratory/assets/missing-test-track.vtt"></video><audio preload="metadata" src="/laboratory/assets/quiet-tone.wav"></audio></main>');
  await page.evaluate(()=>{window.playEvents=0;document.querySelectorAll('audio,video').forEach(el=>el.addEventListener('play',()=>playEvents++));document.querySelectorAll('track').forEach(el=>{el.track.mode='hidden';});});
  await expect.poll(()=>page.evaluate(()=>[...document.querySelectorAll('track')].map(track=>track.readyState))).toEqual([2,2,3]);
  await expect.poll(()=>page.evaluate(()=>document.querySelector('video').readyState)).toBeGreaterThan(0);
  const result=await page.evaluate(()=>({check:accessLensAutomation.snapshot().find(check=>check.id==='media-readiness'),playEvents}));
  const video=result.check.observations.find(item=>item.measurements.videoElement);
  expect(video.measurements).toMatchObject({nativeControls:true,captionsTrackPresent:true,descriptionsTrackPresent:true,tracksLoaded:2,trackLoadErrors:1,paused:true,audiblePlayback:false,mediaMetadataReady:true});
  expect(video.measurements.captionCueCount).toBeGreaterThan(0);expect(result.playEvents).toBe(0);
  expect(result.check.reviewRequired).toBe(true);
  expect(JSON.stringify(result)).not.toMatch(/trail-silent|\.vtt|quiet-tone/);
});

test('audible-playback evidence follows real play, mute and pause state without controlling the media',async({page})=>{
  await setup(page,'<main><button id="play">Play fixture</button><audio src="/laboratory/assets/quiet-tone.wav" loop></audio></main>');
  await page.evaluate(()=>document.querySelector('#play').onclick=()=>document.querySelector('audio').play());
  await page.locator('#play').click();
  await expect.poll(()=>page.evaluate(()=>document.querySelector('audio').paused)).toBe(false);
  const result=await page.evaluate(()=>{
    const audio=document.querySelector('audio'),read=()=>accessLensAutomation.snapshot().find(check=>check.id==='media-readiness').observations[0].measurements;
    const playing=read();audio.muted=true;const muted=read();audio.pause();const paused=read();
    return {playing,muted,paused};
  });
  expect(result.playing.audiblePlayback).toBe(true);expect(result.muted.audiblePlayback).toBe(false);expect(result.muted.paused).toBe(false);expect(result.paused.paused).toBe(true);
});

test('timing inventory records real running and paused animations, refresh delay and reduced-motion preference',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await setup(page,'<meta http-equiv="refresh" content="3600;url=/PRIVATE_DESTINATION"><main><button>Pause animation</button><div id="running">Moving</div><div id="paused">Paused</div></main>');
  const result=await page.evaluate(()=>{
    const running=document.querySelector('#running').animate([{opacity:1},{opacity:.8}],{duration:10000,iterations:Infinity});
    const paused=document.querySelector('#paused').animate([{opacity:1},{opacity:.8}],{duration:4500,iterations:3});paused.pause();paused.currentTime=1234;
    const check=accessLensAutomation.snapshot().find(check=>check.id==='timing-motion');
    const after={running:running.playState,paused:paused.playState,currentTime:paused.currentTime};running.cancel();paused.cancel();return {check,after};
  });
  expect(result.check.observations.find(item=>item.measurements.refreshTimer).measurements.durationSeconds).toBe(3600);
  expect(result.check.observations.find(item=>item.measurements.runningAnimation).measurements).toMatchObject({infinite:true,durationMs:10000,reducedMotionRequested:true,pauseControlCandidatePresent:true});
  expect(result.check.observations.find(item=>item.measurements.paused).measurements).toMatchObject({iterations:3,durationMs:4500});
  expect(result.after).toEqual({running:'running',paused:'paused',currentTime:1234});expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

test('link cues distinguish color-only text from actual native hover and keyboard-focus underlines',async({page})=>{
  await setup(page,'<style>body{background:white;color:black;font:16px Arial}a{color:#777;text-decoration:none}a:hover,a:focus-visible{text-decoration:underline}</style><main><p>Surrounding text <a id="link" href="#destination">PRIVATE_LINK</a></p><p id="destination">Destination</p></main>');
  const sample=phase=>page.evaluate(phase=>accessLensAutomation.linkCue(document.querySelector('#link'),phase,true),phase);
  await page.mouse.move(0,0);const normal=await sample('normal');await page.locator('#link').hover();const hover=await sample('hover');
  await page.mouse.move(0,0);await page.evaluate(()=>{document.documentElement.tabIndex=-1;document.documentElement.focus();});await page.keyboard.press('Tab');await expect(page.locator('#link')).toBeFocused();const focus=await sample('focus');
  expect(normal.measurements).toMatchObject({underlineCue:false,surroundingTextPresent:true});expect(normal.measurements.linkToTextRatio).toBeGreaterThan(3);
  expect(hover.measurements.underlineCue).toBe(true);expect(focus.measurements.underlineCue).toBe(true);
  expect(JSON.stringify([normal,hover,focus])).not.toContain('PRIVATE_');
});

test('inherited underlines are not unique link cues and unsupported compositing never receives a guessed ratio',async({page})=>{
  await setup(page,'<style>body{background:white;color:black}p{text-decoration:underline}a{color:#777;text-decoration:underline;opacity:.5}</style><p>Text <a href="#target">Link</a></p>');
  const observation=await page.evaluate(()=>accessLensAutomation.linkCue(document.querySelector('a'),'normal',true));
  expect(observation.measurements.underlineCue).toBe(false);expect(observation.measurements.linkToTextRatio).toBeUndefined();
});

test('automatic candidate discovery excludes unsafe or ambiguous associations and discloses each ceiling',async({page})=>{
  await setup(page,'<nav id="links"><a id="skip" href="#main">Skip</a><a id="external" href="https://other.test/#main">External</a><a id="download" download href="#main">Download</a><a id="newtab" target="_blank" href="#main">New tab</a><a id="route" href="#!/main">Route</a><a id="missing" href="#missing">Missing</a></nav><main id="main"><a id="inside" href="#main">Inside content</a><button aria-describedby="first second">Ambiguous</button><button title="Native tooltip">Title</button><span id="first" role="tooltip" hidden>First</span><span id="second" role="tooltip" hidden>Second</span></main>');
  const result=await page.evaluate(()=>{
    const selected=accessLensAutomation.skipCandidates().elements.map(el=>el.id);
    const ambiguous=accessLensAutomation.tooltipCandidates().elements.length;
    const nav=document.querySelector('nav');for(let i=0;i<110;i++){const link=document.createElement('a');link.href='#main';link.textContent='Skip '+i;nav.append(link);}
    for(let i=0;i<12;i++){const button=document.createElement('button');button.setAttribute('aria-describedby','first');button.textContent='Trigger';document.querySelector('main').append(button);}
    const link=accessLensAutomation.linkCandidates(),tooltip=accessLensAutomation.tooltipCandidates(),skip=accessLensAutomation.skipCandidates();
    return {selected,ambiguous,link:{count:link.elements.length,truncated:link.truncated},tooltip:{count:tooltip.elements.length,truncated:tooltip.truncated},skip:{count:skip.elements.length,truncated:skip.truncated}};
  });
  expect(result.selected).toEqual(['skip']);expect(result.ambiguous).toBe(0);
  expect(result.link).toEqual({count:100,truncated:true});expect(result.tooltip).toEqual({count:10,truncated:true});expect(result.skip).toEqual({count:10,truncated:true});
});

test('scope inventory counts observed technology without claiming closed-root or complete-process coverage',async({page})=>{
  await setup(page,'<main><iframe srcdoc="<p>Frame</p>"></iframe><canvas></canvas><form><input></form><div role="button">Custom control</div><div id="open"></div><div id="closed"></div></main>');
  const check=await page.evaluate(()=>{
    document.querySelector('#open').attachShadow({mode:'open'}).innerHTML='<audio></audio>';
    document.querySelector('#closed').attachShadow({mode:'closed'}).innerHTML='<video></video>';
    return accessLensAutomation.snapshot().find(check=>check.id==='scope-evidence');
  });
  expect(check.observations[0].measurements).toMatchObject({embeddedFrames:1,canvasElements:1,nativeForms:1,customWidgets:1,openShadowRoots:1,mediaElements:1});
  expect(check).toMatchObject({status:'limited',completeEnumeration:false,reviewRequired:true});expect(check.reason).toContain('assistive-technology-support-and-non-interference-unverified');
});

test('keyboard observation retains real focus, dialog and live-region changes without recording their text or fragment',async({page})=>{
  await setup(page,'<main><button id="start">Start</button><p role="status" id="status"></p><dialog><button>Dialog action</button></dialog></main>');
  await page.evaluate(()=>{
    window.observer=accessLensAutomation.keyboardObserver();
    document.querySelector('#start').addEventListener('focus',()=>{document.querySelector('#status').textContent='PRIVATE_STATUS';document.querySelector('dialog').show();history.replaceState(null,'','#PRIVATE_FRAGMENT');});
  });
  await page.keyboard.press('Tab');
  const result=await page.evaluate(()=>{
    observer.checkpoint({entries:[{step:1,target:accessLensChecks.target(document.activeElement)}]});
    const first=observer.finish();observer.checkpoint({entries:[{step:2,target:accessLensChecks.target(document.activeElement)}]});const second=observer.finish();
    return {first,second};
  });
  expect(result.first.observations.some(item=>item.measurements.liveRegionPresent&&item.measurements.textChanged)).toBe(true);
  expect(result.first.observations.some(item=>item.measurements.hashChanged&&item.measurements.dialogCountChanged)).toBe(true);
  expect(result.second.observations).toHaveLength(result.first.observations.length);expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

test('keyboard-change limits are explicit and page updates never create human Pass decisions',async({page})=>{
  await setup(page,'<main><button>Control</button><p role="status"></p></main>');
  const result=await page.evaluate(()=>{
    const observer=accessLensAutomation.keyboardObserver(),status=document.querySelector('[role="status"]'),target=accessLensChecks.target(status);
    for(let step=0;step<130;step++){status.textContent='PRIVATE_UPDATE_'+step;observer.checkpoint({entries:[{step,target}]});}
    const check=observer.finish(),report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:check.recordedAt,pagePath:location.href,privacy:{mode:'content-free'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]},supplementalChecks:{checks:[check]}};
    return accessLensSettings.normalizeEvidence(report);
  });
  expect(result.supplementalChecks.checks[0]).toMatchObject({status:'limited',truncated:true,reviewRequired:true});
  expect(result.supplementalChecks.checks[0].observations).toHaveLength(100);expect(result.manualChecks).toBeUndefined();expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

test('failed active scanners preserve independent results and do not expose driver errors in saved evidence',async({page})=>{
  await setup(page,'<a href="#main">Skip</a><main id="main"><p>Visible text <a href="#main">Link</a></p></main>');
  const result=await page.evaluate(async()=>{
    const report={schemaVersion:'2.1',scanId:crypto.randomUUID(),scannedAt:new Date().toISOString(),pagePath:location.href,privacy:{mode:'content-free'},results:{violations:[],incomplete:[],passes:[],inapplicable:[]}};let compared=false;
    await accessLensFeatures.runAutomaticChecks(report,{drivers:{linkCues:async()=>{throw new Error('PRIVATE_DRIVER_ERROR');},comparePages:async()=>{compared=true;return accessLensAutomation.check('page-set-comparison','Selected pages',[],[],{status:'limited'});}}});
    const response=await accessLensSettings.saveRecoverable(report,false,await accessLensFilename(location.href));
    return {report,response,compared};
  });
  expect(result.compared).toBe(true);expect(result.response).toEqual({download:true});expect(result.report.textSpacingTest).toBeTruthy();
  expect(result.report.supplementalChecks.automaticRun.tests.find(test=>test.id==='link-cues')).toMatchObject({status:'unavailable',reason:'measurement-unavailable'});
  expect(result.report.manualChecks).toBeUndefined();expect(JSON.stringify(result)).not.toContain('PRIVATE_');
});

test('page-pattern collection strips URL secrets and ignores entered values while retaining comparison inputs in memory',async({page})=>{
  await setup(page,'<html lang="en-US"><head><title>Comparison fixture</title></head><body><nav><a href="/help?PRIVATE_TOKEN=1#PRIVATE_FRAGMENT" aria-label="Help center">Visible label</a><a href="https://user:PRIVATE_PASSWORD@other.test/help">External help</a></nav><main><h1>Page</h1><input value="PRIVATE_VALUE"></main></body></html>');
  const result=await page.evaluate(()=>{
    history.replaceState(null,'','/review?PRIVATE_QUERY=1#PRIVATE_HASH');const pattern=accessLensAutomation.pagePattern();
    return {pattern,containsValue:JSON.stringify(pattern).includes('PRIVATE_VALUE')};
  });
  expect(result.pattern.pagePath).toBe('http://127.0.0.1:4178/review');expect(result.pattern.language).toBe('en-US');
  expect(result.pattern.truncated).toBe(false);
  expect(result.pattern.navigation.map(item=>item.destination)).toEqual(['/help','external']);
  expect(result.pattern.navigation[0].name).toBe('Help center');expect(result.containsValue).toBe(false);
  expect(JSON.stringify(result)).not.toMatch(/PRIVATE_(?:TOKEN|FRAGMENT|PASSWORD|QUERY|HASH|VALUE)/);
});

for (const [kind,markup,property,limit] of [
  ['navigation',Array.from({length:201},(_,i)=>`<a href="/page/${i}">Page ${i}</a>`).join(''),'navigation',200],
  ['help',Array.from({length:31},(_,i)=>`<button>Help ${i}</button>`).join(''),'help',30],
  ['headings',Array.from({length:101},(_,i)=>`<h2>Heading ${i}</h2>`).join(''),'headings',100]
]) test(`page comparison discloses a clipped ${kind} inventory`,async({page})=>{
  await setup(page,kind==='navigation'?`<nav>${markup}</nav><main></main>`:`<main>${markup}</main>`);
  const pattern=await page.evaluate(()=>accessLensAutomation.pagePattern());
  expect(pattern[property]).toHaveLength(limit);expect(pattern.truncated).toBe(true);
});

test('cancellation during an active tooltip stage prevents later page-comparison and keyboard actions',async({page})=>{
  await setup(page,'<main><button aria-describedby="tip">Trigger</button><span role="tooltip" id="tip" hidden>Popup</span></main>');
  const result=await page.evaluate(async()=>{
    const controller=new AbortController(),report={};let compared=false,keyboard=false,aborted=false;
    try{await accessLensFeatures.runAutomaticChecks(report,{signal:controller.signal,drivers:{tooltip:async()=>{controller.abort();throw new DOMException('Stopped','AbortError');},comparePages:async()=>{compared=true;},keyboard:async()=>{keyboard=true;}}});}catch{aborted=true;}
    return {aborted,compared,keyboard,status:report.supplementalChecks.automaticRun.status};
  });
  expect(result).toEqual({aborted:true,compared:false,keyboard:false,status:'interrupted'});
});
