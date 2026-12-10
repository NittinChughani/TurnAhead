const {test,expect}=require('@playwright/test');
const {mockWorkspace}=require('./fixtures.cjs');
test('public pages and patient tracking work across browser engines',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/index.html');await expect(page.locator('.ta-hero-stage h1')).toContainText('Less waiting.');
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1)).toBe(true);
 await page.goto('/pricing.html');await expect(page.locator('#pricing-plans')).toContainText('PKR 4,999');
 await page.locator('[data-cycle=annual]').click();await expect(page.locator('#pricing-plans')).toContainText('PKR 149,990');
 await mockWorkspace(page,'receptionist');
 await page.goto('/track.html?hospital='+'H'.repeat(20)+'&ticket='+'T'.repeat(20));
 await expect(page.locator('#track-code')).toHaveText('GEN-001');await expect(page.locator('#track-content')).toBeVisible();
 await expect(page.locator('#ahead-count')).toHaveText('0');
 await page.goto('/desk.html');await expect(page.locator('#dashboard')).toBeVisible();await expect(page.locator('#desk-connection')).toContainText('Connected');
 await page.goto('/board.html?hospital='+'H'.repeat(20));await expect(page.locator('#board-grid')).toContainText('General OPD');
 await page.unrouteAll({behavior:'wait'});await mockWorkspace(page,'owner');
 await page.goto('/admin.html');await expect(page.locator('#admin-content')).toBeVisible();
 expect(errors).toEqual([]);
});
