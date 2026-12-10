const {test,expect}=require('@playwright/test');
const {mockWorkspace}=require('./fixtures.cjs');
test('admin gateway keeps designated form and decorative scenes in both themes',async({page})=>{
 await mockWorkspace(page,'owner',{signedOut:true});
 await page.setViewportSize({width:1440,height:900});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/admin.html');
 const guard=page.locator('#admin-guard'),form=page.locator('#admin-login-form');
 await expect(guard).toBeVisible();await expect(form.getByRole('heading',{name:'Welcome back.'})).toBeVisible();
 await expect(form.locator('.admin-gateway-brand img.logo-day')).toHaveAttribute('src','./assets/brand-light-blended.webp');
 await expect(guard.locator('.admin-gateway-art')).toHaveCount(2);
 await expect(guard.locator('.admin-gateway-chart')).toBeVisible();await expect(guard.locator('.admin-gateway-hub')).toBeVisible();
 const f=await form.boundingBox(),left=await guard.locator('.admin-gateway-analytics').boundingBox(),right=await guard.locator('.admin-gateway-hub').boundingBox();
 expect(left.x+left.width).toBeLessThanOrEqual(f.x);expect(right.x).toBeGreaterThanOrEqual(f.x+f.width);
 await expect(guard).toHaveClass(/is-animated/);await guard.getByRole('button',{name:'Pause illustrations'}).click();await expect(guard).toHaveClass(/is-paused/);
 await guard.getByRole('button',{name:'Resume illustrations'}).click();await expect(guard).not.toHaveClass(/is-paused/);
 await page.locator('[data-theme-toggle]').first().click();await expect(form).toBeVisible();
 await page.emulateMedia({reducedMotion:'reduce'});await expect(guard.locator('.admin-gateway-float').first()).toHaveCSS('animation-name','none');
 for(const width of [768,390,320]){
  await page.setViewportSize({width,height:844});
  await expect(form).toBeVisible();await expect(guard.locator('.admin-gateway-analytics')).toBeHidden();await expect(page.locator('#admin-forgot-password')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 }
 await expect(page.locator('#admin-content')).toBeHidden();expect(errors).toEqual([]);
});
test('approved owner workspace has no gateway background or running illustration',async({page})=>{
 await mockWorkspace(page,'owner');
 await page.goto('/admin.html');await expect(page.locator('#admin-content')).toBeVisible();
 await expect(page.locator('#admin-guard')).toBeHidden();await expect(page.locator('#admin-guard')).not.toHaveClass(/is-animated/);
 await expect(page.locator('body')).toHaveCSS('background-image','none');
});
test('staff login remains separate and unchanged',async({page})=>{
 await mockWorkspace(page,'receptionist',{signedOut:true});
 await page.goto('/desk.html');await expect(page.locator('#login-form')).toBeVisible();
 await expect(page.locator('.admin-gateway,link[href*="admin-gateway"]')).toHaveCount(0);
});
