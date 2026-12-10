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
 await expect(guard.locator('.admin-gateway-pause,.gateway-pause-icon,.gateway-play-icon')).toHaveCount(0);
 await expect(guard.getByRole('button',{name:/pause illustrations|resume illustrations/i})).toHaveCount(0);
 await expect(guard).toHaveClass(/is-animated/);
 await expect(guard.locator('.admin-gateway-float').first()).toHaveCSS('animation-iteration-count','1');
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
test('staff gateway matches admin layout with reception artwork and working designated controls',async({page})=>{
 await mockWorkspace(page,'receptionist',{signedOut:true});await page.setViewportSize({width:1440,height:900});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/desk.html');
 const guard=page.locator('#login-view'),form=page.locator('#login-form');
 await expect(form.getByRole('heading',{name:'Welcome back.'})).toBeVisible();
 await expect(form.locator('.admin-gateway-badge')).toHaveText('STAFF ACCESS');
 await expect(guard.locator('.admin-gateway-art')).toHaveCount(2);
 const left=guard.locator('.staff-gateway-ticket-art'),right=guard.locator('.staff-gateway-board-art');
 await expect(left).toBeVisible();await expect(right).toBeVisible();
 await expect(left.locator('img')).toHaveJSProperty('complete',true);
 await expect(left.locator('img')).not.toHaveJSProperty('naturalWidth',0);
 const f=await form.boundingBox(),a=await left.boundingBox(),b=await right.boundingBox();
 expect(a.x+a.width).toBeLessThanOrEqual(f.x);expect(b.x).toBeGreaterThanOrEqual(f.x+f.width);
 await expect(guard.locator('.admin-gateway-pause,.gateway-pause-icon,.gateway-play-icon')).toHaveCount(0);
 await expect(guard.getByRole('button',{name:/pause illustrations|resume illustrations/i})).toHaveCount(0);
 await expect(guard).toHaveClass(/is-animated/);
 await expect(guard.locator('.admin-gateway-float').first()).toHaveCSS('animation-iteration-count','1');
 await page.locator('#password').fill('Synthetic-password-123');await page.locator('#staff-show-password').click();await expect(page.locator('#password')).toHaveAttribute('type','text');await page.locator('#staff-show-password').click();await expect(page.locator('#password')).toHaveAttribute('type','password');
 await page.locator('[data-theme-toggle]').first().click();await expect(form).toBeVisible();
 await page.emulateMedia({reducedMotion:'reduce'});await expect(guard.locator('.admin-gateway-float').first()).toHaveCSS('animation-name','none');
 for(const width of [768,390,320]){
  await page.setViewportSize({width,height:844});await expect(form).toBeVisible();await expect(left).toBeHidden();await expect(right).toBeHidden();
  await expect(form.getByRole('link',{name:'Admin login'})).toBeVisible();await expect(page.locator('#staff-forgot-password')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 }
 await expect(page.locator('#dashboard')).toBeHidden();expect(errors).toEqual([]);
});
test('signed-in staff workspace has no gateway background or active illustrations',async({page})=>{
 await mockWorkspace(page,'receptionist');await page.goto('/desk.html');
 await expect(page.locator('#dashboard')).toBeVisible();await expect(page.locator('#login-view')).toBeHidden();
 await expect(page.locator('#login-view')).not.toHaveClass(/is-animated/);
 await expect(page.locator('body')).toHaveCSS('background-image','none');
});
