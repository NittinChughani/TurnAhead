const {test,expect}=require('@playwright/test');
test('demo issuance, FIFO call, completion and pause without Firebase',async({page})=>{
 const requests=[];page.on('request',r=>requests.push(r.url()));
 await page.goto('/demo.html');await expect(page.locator('#demo-patient')).toContainText('GEN-002');
 await page.locator('#demo-issue').click();await expect(page.locator('#demo-patient')).toContainText('GEN-004');
 await page.locator('#demo-call').click();await expect(page.locator('#demo-board')).toContainText('GEN-001');
 await page.locator('[data-ticket="1"]').click();await expect(page.locator('#demo-patient')).toContainText('Counter 1');
 await page.locator('#demo-complete').click();await expect(page.locator('#demo-patient')).toContainText('COMPLETED');
 await page.locator('#demo-pause').click();await expect(page.locator('#demo-call')).toBeDisabled();
 await page.locator('#demo-reset').click();await expect(page.locator('#demo-patient')).toContainText('GEN-002');
 expect(requests.filter(s=>/firestore\.googleapis|firebaseio|identitytoolkit/i.test(s))).toEqual([]);
});
test('public mobile navigation and help search',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/index.html');await expect(page.getByRole('link',{name:'Try interactive demo'})).toBeVisible();
 await page.goto('/help.html');await page.locator('#help-search').fill('print');await expect(page.locator('#help-count')).toHaveText('1 matching topic');await expect(page.getByText('How do I print a QR ticket?')).toBeVisible();
 await expect(page.getByText('Who can see patient history?')).toBeHidden();
 await page.goto('/privacy.html');await expect(page.getByRole('heading',{name:'Privacy information'})).toBeVisible();
});

test('help search recognizes categories, normalizes spacing, and resets results',async({page})=>{
 await page.goto('/help.html');
 const search=page.locator('#help-search'), count=page.locator('#help-count');
 const visible=page.locator('#help-faq details:not([hidden])');
 await expect(count).toHaveText('15 matching topics');
 for(const query of ['Plans & Pricing','  PLANS   AND   PRICING  ','pricing']){
  await search.fill(query);
  await expect(count).toHaveText('5 matching topics');
  await expect(visible).toHaveCount(5);
  await expect(page.locator('.help-group:not([hidden]) h2')).toHaveText('Plans & pricing');
 }
 await search.fill('print');await expect(count).toHaveText('1 matching topic');
 await expect(visible).toHaveCount(1);
 await search.fill('no-such-help-topic-123');await expect(count).toHaveText('No matching topics. Try another search.');
 await expect(visible).toHaveCount(0);
 await search.fill('');await expect(count).toHaveText('15 matching topics');await expect(visible).toHaveCount(15);
});
