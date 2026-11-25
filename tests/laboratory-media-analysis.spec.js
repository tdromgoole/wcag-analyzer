const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const crypto=require('node:crypto');
const manifest=require('../laboratory/manifest.json');
const coverage=require('../laboratory/coverage.json');
const root='http://127.0.0.1:4178/laboratory/fixtures/extended/';
// Enable policy-dependent autoplay observations, with no desktop audio output.
test.use({launchOptions:{args:['--mute-audio','--autoplay-policy=no-user-gesture-required']}});

test('all 55 criteria have explicit scoped fixture links without any complete-coverage claim',()=>{
  expect(coverage.criteria).toHaveLength(55);expect(coverage.criteria.every(item=>item.caseIds.length>0 && ['partial','manual-only'].includes(item.disposition))).toBe(true);
  expect(manifest.cases.filter(item=>item.fixture.startsWith('fixtures/extended/')).every(item=>item.expected.method===(['label-mismatch','label-contains'].includes(item.id)?'axe':'manual'))).toBe(true);
});

test('prerecorded audio-only and silent-video examples decode local media and expose the stated alternative',async({page})=>{
  for(const kind of ['audio','video'])for(const mode of ['missing','alternative']){
    await page.goto(root+'prerecorded-'+kind+'-'+mode+'.html');
    const observed=await page.locator('#media').evaluate(async media=>{media.muted=true;await media.play();const capture=media.captureStream();const result={tag:media.localName,duration:media.duration,audio:capture.getAudioTracks().length,videoWidth:media.videoWidth||0};capture.getTracks().forEach(track=>track.stop());media.pause();return result;});
    expect(observed.tag).toBe(kind);expect(observed.duration).toBeGreaterThan(1);expect(observed.audio).toBe(kind==='audio'?1:0);
    if(kind==='video')expect(observed.videoWidth).toBe(320);
    await expect(page.locator('#alternative')).toHaveCount(mode==='alternative'?1:0);
  }
});

test('full text alternatives remain distinct from the described soundtrack and generated provenance',async({page})=>{
  const metadata=JSON.parse(fs.readFileSync('laboratory/assets/described-media.json','utf8'));
  expect(crypto.createHash('sha256').update(fs.readFileSync('laboratory/assets/trail-described.webm')).digest('hex')).toBe(metadata.sha256);
  expect(metadata.synthetic).toBe(true);expect(metadata.descriptionSeconds).toBeGreaterThan(3);
  for(const mode of ['missing','text-alternative','text-not-description','described']){
    await page.goto(root+'description-'+mode+'.html');const described=mode==='described';
    await expect(page.locator('#media')).toHaveAttribute('src','../../assets/trail-'+(described?'described':'warning')+'.webm');
    await expect(page.locator('#alternative')).toHaveCount(mode.startsWith('text')?1:0);
    const result=await page.locator('#media').evaluate(async media=>{media.muted=true;await media.play();const capture=media.captureStream();const result={duration:media.duration,audio:capture.getAudioTracks().length};capture.getTracks().forEach(track=>track.stop());media.pause();return result;});
    expect(result.audio).toBe(1);if(described){expect(result.duration).toBeGreaterThan(metadata.descriptionSeconds+1);await expect.poll(()=>page.locator('#media').evaluate(media=>media.textTracks[0]?.cues?.length)).toBe(2);}
  }
});

test('live simulations use actual local media streams and Stop ends all tracks without permission capture',async({page})=>{
  for(const mode of ['missing','provided']){
    await page.goto(root+'live-captions-'+mode+'.html');await expect(page.locator('#state')).toHaveText('Not started.');await page.locator('#trigger').click();await expect(page.locator('#state')).toHaveText('Live synthetic stream active.');
    const stream=await page.locator('#media').evaluate(media=>{window.observedTracks=media.srcObject.getTracks();return {live:media.srcObject instanceof MediaStream,audio:media.srcObject.getAudioTracks().length,video:media.srcObject.getVideoTracks().length,muted:media.muted};});
    expect(stream).toEqual({live:true,audio:1,video:1,muted:true});
    if(mode==='provided'){await expect(page.locator('#captions')).toContainText('[Two short alert tones]');await expect(page.locator('#captions')).toContainText('Cue 2',{timeout:6000});}else await expect(page.locator('#captions')).toHaveCount(0);
    await page.locator('#stop').click();await expect(page.locator('#state')).toHaveText('Stopped.');expect(await page.evaluate(()=>observedTracks.every(track=>track.readyState==='ended'))).toBe(true);expect(await page.locator('#media').evaluate(media=>media.srcObject)).toBeNull();
    await page.locator('#trigger').click();await expect(page.locator('#state')).toHaveText('Live synthetic stream active.');await page.locator('#stop').click();
  }
});

test('policy-enabled autoplay runs for a more-than-three-second asset and authored pause/volume controls operate',async({page})=>{
  for(const mode of ['no-controls','controls','muted']){
    await page.goto(root+'autoplay-'+mode+'.html');await expect.poll(()=>page.locator('#media').evaluate(media=>media.currentTime)).toBeGreaterThan(0);
    const result=await page.locator('#media').evaluate(media=>({duration:media.duration,loop:media.loop,muted:media.muted,controls:media.controls}));
    expect(result.duration).toBeCloseTo(4.2,1);expect(result.loop).toBe(false);expect(result.muted).toBe(mode==='muted');expect(result.controls).toBe(mode==='controls');
    if(mode==='no-controls'){await expect.poll(()=>page.locator('#media').evaluate(media=>media.currentTime),{timeout:7000}).toBeGreaterThan(3.1);expect(await page.locator('#media').evaluate(media=>media.paused)).toBe(false);}
    if(mode==='controls'){await page.locator('#volume').focus();await page.keyboard.press('Home');expect(await page.locator('#media').evaluate(media=>media.volume)).toBe(0);await page.locator('#pause').click();expect(await page.locator('#media').evaluate(media=>media.paused)).toBe(true);}
    else await expect(page.locator('#pause')).toHaveCount(0);
  }
});

test('flash worksheets count modeled events without ever displaying a flashing stimulus or claiming a threshold verdict',async({page})=>{
  await page.clock.install();for(const [mode,count]of [['two',2],['four',4],['static',0]]){
    await page.goto(root+'flash-analysis-'+mode+'.html');await page.locator('#trigger').click();await expect(page.locator('#outcome')).toHaveText(count+' modeled complete events in a one-second window. No rendered-flash verdict.');
    const before=await page.locator('#case-target').innerText();await page.clock.runFor(3000);expect(await page.locator('#case-target').innerText()).toBe(before);expect(await page.evaluate(()=>document.getAnimations().length)).toBe(0);await expect(page.locator('video,canvas')).toHaveCount(0);
  }
});
