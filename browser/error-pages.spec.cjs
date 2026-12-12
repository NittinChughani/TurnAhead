const {test,expect}=require('@playwright/test');
test('lost ticket error page renders on narrow screens and changes theme',async({page})=>{
 await page.setViewportSize({width:375,height:812});
 await page.emulateMedia({reducedMotion:'reduce',colorScheme:'dark'});
 await page.goto('/error.html?code=429');
 await expect(page.locator('#error-label')).toHaveText('ERROR / 429');
 await expect(page.locator('#error-title')).toHaveText('A little too much traffic.');
 await expect(page.locator('#ticket-code')).toHaveText('429');
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 await expect(page.locator('.ticket')).toHaveCSS('animation-name','none');
 await page.locator('#theme').click();
 await expect(page.locator('html')).toHaveAttribute('data-theme','light');
 await expect(page.locator('.button.primary')).toHaveAttribute('href','/');
});
test('nested native 404 ignores spoofed status and links to the project root',async({page})=>{
 const response=await page.request.get('/404.html');
 const html=await response.text();
 await page.route('**/TurnAhead/not/available?code=500',route=>route.fulfill({status:404,contentType:'text/html',body:html}));
 await page.goto('/TurnAhead/not/available?code=500');
 await expect(page.locator('#ticket-code')).toHaveText('404');
 await expect(page.locator('.button.primary')).toHaveAttribute('href','/TurnAhead/');
});
