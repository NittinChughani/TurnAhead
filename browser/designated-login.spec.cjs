const {test,expect}=require('@playwright/test');
const {mockWorkspace}=require('./fixtures.cjs');
for(const [route,prefix,password] of [['admin.html','admin','admin-password'],['desk.html','staff','password']]){
 test(route+' provides only designated login with password controls',async({page})=>{
  await mockWorkspace(page,prefix==='admin'?'owner':'receptionist',{signedOut:true});
  await page.goto('/'+route);
  await expect(page.getByText('Continue with Google',{exact:true})).toHaveCount(0);
  await expect(page.locator('#'+prefix+'-forgot-password')).toBeVisible();
  await page.locator('#'+password).fill('Synthetic-password-123');
  await page.locator('#'+prefix+'-show-password').click();
  await expect(page.locator('#'+password)).toHaveAttribute('type','text');
  await page.locator('#'+prefix+'-show-password').click();
  await expect(page.locator('#'+password)).toHaveAttribute('type','password');
 });
}
test('pricing sends the chosen plan and billing cycle to registration',async({page})=>{
 await page.goto('/pricing.html');
 await expect(page.getByRole('link',{name:'Select Professional ↗'})).toHaveAttribute('href',/^https:\/\/tcc-production\.turnahead\.workers\.dev\/register\.html\?plan=professional&cycle=monthly$/);
 await page.locator('[data-cycle=annual]').click();
 await expect(page.getByRole('link',{name:'Select Professional ↗'})).toHaveAttribute('href',/^https:\/\/tcc-production\.turnahead\.workers\.dev\/register\.html\?plan=professional&cycle=annual$/);
});

test('pricing retains complete homepage navigation and footer on desktop and mobile',async({page})=>{
 const header=page.locator('.site-header .nav-links a');
 const footer=page.locator('.footer .v33-footer-links a');
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/index.html');
 const navLabels=await header.allTextContents(),footerLabels=await footer.allTextContents();
 await page.goto('/pricing.html');
 expect(await header.allTextContents()).toEqual(navLabels);
 expect(await footer.allTextContents()).toEqual(footerLabels);
 await expect(page.locator('.nav-links [aria-current="page"]')).toHaveText('Pricing');
 for(const width of [1440,768,390]){
  await page.setViewportSize({width,height:900});
  for(const link of await header.all())await expect(link).toBeVisible();
  await expect(page.getByRole('link',{name:'Request managed onboarding ↗'})).toHaveCount(0);
  await expect(page.getByText('COMMON QUESTIONS',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Good to know.',{exact:true})).toHaveCount(0);
  await expect(page.locator('.plan-card')).toHaveCount(3);
 }
 await header.getByText('Help',{exact:true}).click();
 await expect(page).toHaveURL(/help\.html$/);
 for(const q of ["Is TurnAhead free for patients?","What is included in implementation?","Is TurnAhead still open-source?","How do I pay or renew?","Can I change plans?"]){
  await expect(page.locator('#help-faq summary').filter({hasText:q})).toHaveCount(1);
 }
 await page.locator('#help-search').fill('plans & pricing');
 await expect(page.locator('#help-count')).toHaveText('5 matching topics');
 await expect(page.locator('#help-faq details:not([hidden])')).toHaveCount(5);
 await page.locator('#help-faq summary').filter({hasText:'Can I change plans?'}).click();
 await expect(page.getByText('Authorized organization owners can request plan changes and renewals.',{exact:false})).toBeVisible();
});

test('public information pages share navigation and categorized Help stays searchable',async({page})=>{await page.setViewportSize({width:390,height:844});await page.goto('/index.html');const nav=page.locator('.site-header .nav-links a'),footer=page.locator('.footer .v33-footer-links a');const navLabels=await nav.allTextContents(),footerLabels=await footer.allTextContents();for(const route of ['index.html','pricing.html','help.html','about.html','privacy.html','terms.html','status.html']){await page.goto('/'+route);expect(await nav.allTextContents()).toEqual(navLabels);expect(await footer.allTextContents()).toEqual(footerLabels);for(const a of await nav.all())await expect(a).toBeVisible();}await page.goto('/help.html');await expect(page.locator('.help-category')).toHaveCount(5);await expect(page.locator('#help-count')).toHaveText('15 matching topics');await page.locator('#help-search').fill('Reception & staff');await expect(page.locator('#help-count')).toHaveText('2 matching topics');await expect(page.locator('.help-category:not([hidden])')).toHaveCount(1);await page.locator('#help-search').fill('no-matching-topic-123');await expect(page.locator('#help-empty')).toBeVisible();await expect(page.locator('.help-category:not([hidden])')).toHaveCount(0);await page.locator('#help-search').clear();await expect(page.locator('#help-count')).toHaveText('15 matching topics');await expect(page.locator('#bug-form')).toBeVisible();});
