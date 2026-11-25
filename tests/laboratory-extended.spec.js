const {test,expect}=require('@playwright/test');
const root='http://127.0.0.1:4178/laboratory/fixtures/extended/';

test('text resizing changes actual font metrics and clips only the constrained example',async({page})=>{
  for(const mode of ['clipped','flexible']){
    await page.goto(root+'resize-'+mode+'.html');
    const measure=()=>page.locator('#case-target').evaluate(element=>({height:element.clientHeight,scroll:element.scrollHeight,font:parseFloat(getComputedStyle(element.querySelector('p')).fontSize)}));
    const before=await measure();expect(before.scroll).toBeLessThanOrEqual(before.height);await page.locator('#trigger').click();const after=await measure();expect(after.font).toBe(before.font*2);
    if(mode==='clipped')expect(after.scroll).toBeGreaterThan(after.height);else expect(after.scroll).toBeLessThanOrEqual(after.height);
    await page.locator('#reset').click();expect((await measure()).font).toBe(before.font);
  }
});

test('images of ordinary text, live text and logotype specimens have the intended rendered representation',async({page})=>{
  await page.goto(root+'text-image.html');await expect(page.locator('#case-target img')).toHaveAccessibleName('Trail opening hours: 08:00–18:00');expect(await page.locator('img').evaluate(image=>image.complete&&image.naturalWidth===500)).toBe(true);
  await page.goto(root+'text-live.html');await expect(page.locator('#case-target img')).toHaveCount(0);await expect(page.locator('#sample')).toHaveText('Trail opening hours: 08:00–18:00');
  await page.goto(root+'text-logo.html');await expect(page.locator('#case-target img')).toHaveAccessibleName('Cedar Trails');expect(await page.locator('img').evaluate(image=>image.naturalWidth)).toBe(250);
});

test('character shortcuts expose global typing interference, disable control and focus-only scope separately',async({page})=>{
  for(const mode of ['global','toggle','focused']){
    await page.goto(root+'shortcut-'+mode+'.html');await page.locator('#practice').focus();await page.keyboard.press('s');await expect(page.locator('#practice')).toHaveValue('s');
    await expect(page.locator('#outcome')).toHaveText(mode==='focused'?'0 selections':'1 selections');
    if(mode==='toggle'){await page.locator('#enabled').uncheck();await page.locator('#practice').focus();await page.keyboard.press('s');await expect(page.locator('#outcome')).toHaveText('1 selections');}
    if(mode==='focused'){await page.locator('#trigger').focus();await page.keyboard.press('s');await expect(page.locator('#outcome')).toHaveText('1 selections');await page.locator('#practice').focus();await page.keyboard.press('s');await expect(page.locator('#outcome')).toHaveText('1 selections');}
  }
});

test('auto-updating information advances beyond five seconds and the positive control actually pauses and resumes',async({page})=>{
  await page.clock.install();
  for(const mode of ['unstoppable','pausable','static']){
    await page.goto(root+'updates-'+mode+'.html');await page.clock.runFor(6500);await expect(page.locator('#outcome')).toHaveText(mode==='static'?'Update 0':'Update 6');
    if(mode==='pausable'){await page.locator('#trigger').click();await page.clock.runFor(3000);await expect(page.locator('#outcome')).toHaveText('Update 6');await page.locator('#trigger').click();await page.clock.runFor(1000);await expect(page.locator('#outcome')).toHaveText('Update 7');}
    else await expect(page.locator('#trigger')).toHaveCount(0);
  }
});

test('nonempty misleading headings/labels differ from the task while names containing visible labels stay aligned',async({page})=>{
  for(const mode of ['misleading','descriptive']){await page.goto(root+'headings-'+mode+'.html');await expect(page.locator('#entry')).toHaveAttribute('type','date');await expect(page.locator('#entry')).toHaveAccessibleName(mode==='misleading'?'Invoice reference':'Preferred walking date');await expect(page.locator('#case-target')).toContainText('Choose the day for your woodland walk.');}
  for(const mode of ['mismatch','contains','icon']){await page.goto(root+'label-'+mode+'.html');await expect(page.locator('#trigger')).toHaveAccessibleName(mode==='mismatch'?'Open calendar':'Find routes near Cedar Loop');expect(await page.locator('#trigger').innerText()).toBe(mode==='icon'?'':'Find routes');await page.locator('#trigger').focus();await page.keyboard.press('Enter');await expect(page.locator('#outcome')).toHaveText('Search requested.');}
});

test('format instructions and required state are available before entry only in the intended positive case',async({page})=>{
  for(const mode of ['missing','provided']){await page.goto(root+'instructions-'+mode+'.html');await expect(page.locator('#entry')).toHaveAccessibleName('Trail code');await expect(page.locator('#entry')).toHaveAttribute('required','');
    if(mode==='provided')await expect(page.locator('#entry')).toHaveAccessibleDescription('Required. Enter three uppercase letters, a hyphen and two digits (ABC-12).');else await expect(page.locator('#format')).toHaveCount(0);
    await page.locator('#entry').fill('bad');await page.locator('#trigger').click();await expect(page.locator('#outcome')).toHaveText('Code not accepted.');await page.locator('#entry').fill('ABC-12');await page.locator('#trigger').click();await expect(page.locator('#outcome')).toHaveText('Demo code accepted.');}
});

test('synthetic deletion differentiates irreversible storage change, review/correction and persisted Undo',async({page})=>{
  for(const mode of ['immediate','review','undo']){await page.goto(root+'deletion-'+mode+'.html');await expect(page.locator('#records li')).toHaveText(['Lake route','Hill route']);await page.locator('#selected').check();await page.locator('#trigger').click();
    if(mode==='review'){await expect(page.locator('#records li')).toHaveCount(2);await expect(page.locator('#review')).toBeVisible();await page.locator('#back').click();await page.locator('#selected').uncheck();await page.locator('#trigger').click();await expect(page.locator('#records li')).toHaveCount(2);await page.locator('#selected').check();await page.locator('#trigger').click();await page.locator('#confirm').click();}
    await expect(page.locator('#records li')).toHaveText(['Hill route']);await page.reload();await expect(page.locator('#records li')).toHaveText(['Hill route']);
    if(mode==='undo'){await expect(page.locator('#undo')).toBeVisible();await page.locator('#undo').click();await expect(page.locator('#records li')).toHaveText(['Lake route','Hill route']);await page.reload();await expect(page.locator('#records li')).toHaveCount(2);}else await expect(page.locator('#undo')).toBeHidden();}
});

test('mock authentication keeps cognitive-test alternatives separate from actual password-manager verification',async({page})=>{
  for(const mode of ['puzzle','alternative','password']){await page.goto(root+'auth-'+mode+'.html');const canceled=await page.locator('#entry').evaluate(element=>!element.dispatchEvent(new Event('paste',{bubbles:true,cancelable:true})));expect(canceled).toBe(mode==='puzzle');
    if(mode==='alternative'){await page.locator('#alternative').click();await expect(page.locator('#outcome')).toHaveText('Demo access granted without calculation.');}
    else{if(mode==='password'){await expect(page.locator('#entry')).toHaveAttribute('autocomplete','current-password');await expect(page.locator('#username')).toHaveAttribute('autocomplete','username');}await page.locator('#entry').fill(mode==='password'?'trail-demo':'11');await page.locator('#trigger').click();await expect(page.locator('#outcome')).toHaveText('Demo access granted.');}}
});

test('related page sets preserve actual navigation, equivalent search and intended consistency differences',async({page})=>{
  for(const group of ['ways','navigation','identification','help'])for(const mode of ['fail','pass']){
    const id='sets-'+group+'-'+mode;await page.goto(root+id+'.html');
    const labels=()=>page.locator('#case-target nav a').allTextContents();const first=await labels();
    const helpBefore=()=>page.locator('#case-target').evaluate(element=>{const help=element.querySelector('#assistance'),content=element.querySelector('#content');return help?Boolean(help.compareDocumentPosition(content)&Node.DOCUMENT_POSITION_FOLLOWING):null;});
    const before=await helpBefore();
    if(group==='identification'){await page.locator('#search-action').click();await expect(page.locator('#outcome')).toHaveText('No matching demo routes.');}
    if(group==='ways'&&mode==='pass'){await page.locator('#map-link').click();await expect(page.getByRole('heading',{name:'Site map'})).toBeVisible();await page.getByRole('link',{name:'Routes',exact:true}).click();}
    else await page.locator('#open-next').click();await expect(page).toHaveURL(root+id+'-next.html');
    if(group==='navigation'){if(mode==='pass')expect(await labels()).toEqual(first);else expect(await labels()).not.toEqual(first);}
    if(group==='help'){expect(before).toBe(true);expect(await helpBefore()).toBe(mode==='pass');}
    if(group==='identification'){await expect(page.locator('#search-action')).toHaveText(mode==='pass'?'Find routes':'Send invoice');await page.locator('#search-action').click();await expect(page.locator('#outcome')).toHaveText('No matching demo routes.');}
    if(group==='ways'&&mode==='fail'){await expect(page.locator('#map-link')).toHaveCount(0);await expect(page.locator('#case-target nav a')).toHaveCount(1);}
    await page.locator('#open-previous').click();await expect(page).toHaveURL(root+id+'.html');
  }
});
