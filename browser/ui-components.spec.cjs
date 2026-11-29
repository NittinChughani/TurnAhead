const {test,expect}=require('@playwright/test');
test('built landing uses actual Watermelon Feature 1 without changing the ticket',async({page})=>{
 await page.goto('/index.html');
 const feature=page.locator('[data-watermelon-component=feature-1]');
 await expect(feature).toBeVisible();
 await expect(feature.getByText('Live patient tracking',{exact:true})).toBeVisible();
 await expect(feature.locator('[data-slot=card]')).toHaveCount(5);
 await expect(page.locator('[data-ticket-3d]')).toHaveClass(/ticket-interactive/);
 await page.setViewportSize({width:390,height:844});
 await expect(feature).toBeVisible();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
});
