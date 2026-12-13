const {test,expect}=require('@playwright/test');
const {mockWorkspace}=require('./fixtures.cjs');

// Mocked workspace tests must not be intercepted by a service worker or reach
// the real Firebase backend. WebKit routing can otherwise bypass page mocks
// when a preceding navigation has installed a service worker.
test.beforeEach(async({page})=>{
 await page.addInitScript(()=>{
  if('serviceWorker' in navigator){
   Object.defineProperty(navigator.serviceWorker,'register',{configurable:true,value:()=>Promise.reject(new Error('Service workers disabled for isolated browser tests'))});
  }
 });
 await page.route(/https:\/\/(?:www\.gstatic\.com\/firebasejs\/|[^/]*(?:googleapis\.com|firebaseapp\.com)\/)/,route=>{
  // Font stylesheets are not Firebase traffic.
  if(new URL(route.request().url()).hostname==='fonts.googleapis.com')return route.continue();
  return route.abort();
 });
});
test('public pages render and pricing responds across browser engines',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/index.html');await expect(page.locator('.ta-hero-5e h1')).toContainText('Less waiting.');
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 await page.goto('/pricing.html');await expect(page.locator('#pricing-plans')).toContainText('PKR 4,999');
 await page.locator('[data-cycle=annual]').click();await expect(page.locator('#pricing-plans')).toContainText('PKR 149,990');
 expect(errors).toEqual([]);
});
test('patient tracking, reception and public board use isolated fixtures across engines',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await mockWorkspace(page,'receptionist');
 await page.goto('/track.html?hospital='+'H'.repeat(20)+'&ticket='+'T'.repeat(20));
 await expect(page.locator('#track-code')).toHaveText('GEN-001');await expect(page.locator('#track-content')).toBeVisible();
 await expect(page.locator('#ahead-count')).toHaveText('0');
 // The patient-only controls must work on narrow mobile and desktop layouts.
 if(await page.locator('#near-popup').isVisible())await page.locator('#near-popup-close').click();
 const bell=page.locator('#patient-alert-toggle'),dialog=page.locator('#patient-alert-dialog');
 await expect(bell).toBeVisible();await expect(dialog).not.toBeVisible();
 await expect(page.locator('.track-aside-card')).toHaveCount(1);
 await bell.click();await expect(dialog).toBeVisible();await expect(bell).toHaveAttribute('aria-expanded','true');
 await expect(dialog.locator('#enable-alerts')).toBeVisible();
 await expect.poll(()=>dialog.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth+1&&r.top>=0&&r.bottom<=innerHeight+1;})).toBe(true);
 await dialog.locator('#patient-alert-close').click();await expect(dialog).not.toBeVisible();
 await expect(bell).toHaveAttribute('aria-expanded','false');
 await expect(bell).toBeFocused();

 await page.goto('/desk.html');await expect(page.locator('#dashboard')).toBeVisible();await expect(page.locator('#patient-alert-toggle')).toHaveCount(0);await expect(page.locator('#desk-connection')).toContainText('Connected');
 await page.goto('/board.html?hospital='+'H'.repeat(20));await expect(page.locator('#board-grid')).toContainText('General OPD');
 expect(errors).toEqual([]);
});
test('administrator workspace uses an independent owner fixture across engines',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await mockWorkspace(page,'owner');
 await page.goto('/admin.html');await expect(page.locator('#admin-content')).toBeVisible();
 expect(errors).toEqual([]);
});
