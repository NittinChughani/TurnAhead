const {test,expect}=require('@playwright/test');
const {mockWorkspace}=require('./fixtures.cjs');
for(const [role,route,form,email,password,error,action] of [['owner','admin.html','#admin-login-form','#admin-email','#admin-password','#admin-login-error','ta_admin'],['receptionist','desk.html','#login-form','#email','#password','#login-error','ta_staff']]){
 test(route+' rejects throttled verification before password authentication',async({page})=>{
  await mockWorkspace(page,role,{signedOut:true,captchaDenied:true});await page.goto('/'+route);
  await expect(page.locator('#login-captcha')).toHaveAttribute('data-test-captcha','ready');
  await page.locator(email).fill('test@example.test');await page.locator(password).fill('fictional-test-password');
  const check=page.waitForRequest(r=>r.url().endsWith('/api/login-check')&&r.method()==='POST');
  await page.locator(form+' [type=submit]').click();expect((await check).postDataJSON()).toEqual({captcha:'fictional-test-token',action});
  await expect(page.locator(error)).toContainText('Too many sign-in attempts');expect(await page.evaluate(()=>window.testCredentialCalls||0)).toBe(0);
 });
 test(route+' rejects an expired challenge',async({page})=>{
  await mockWorkspace(page,role,{signedOut:true});await page.goto('/'+route);await expect(page.locator('#login-captcha')).toHaveAttribute('data-test-captcha','ready');
  await page.evaluate(()=>window.testCaptcha['expired-callback']());await page.locator(email).fill('test@example.test');await page.locator(password).fill('fictional-test-password');
  await page.locator(form+' [type=submit]').click();await expect(page.locator(error)).toContainText('Complete the security verification');expect(await page.evaluate(()=>window.testCredentialCalls||0)).toBe(0);
 });
}
