const {test,expect}=require('@playwright/test');
test('prices are exact on first paint and animate only when billing changes',async({page})=>{
 await page.goto('/pricing.html');
 const essential=page.locator('[data-plan=essential] .plan-price'),professional=page.locator('[data-plan=professional] .plan-price'),enterprise=page.locator('[data-plan=enterprise] .plan-price');
 await expect(essential).toHaveText('PKR 4,999');await expect(professional).toHaveText('PKR 14,999');
 await expect(enterprise).toHaveText('Custom quotation');await expect(page.locator('[data-plan=essential]')).toHaveCSS('animation-name','none');
 await page.evaluate(()=>{window.priceChanges=[];const price=document.querySelector('[data-plan=essential] .plan-price');new MutationObserver(()=>window.priceChanges.push(price.textContent)).observe(price,{childList:true,characterData:true,subtree:true});});
 await page.locator('[data-cycle=monthly]').click();await expect.poll(()=>page.evaluate(()=>window.priceChanges.length)).toBe(0);
 await page.locator('[data-cycle=annual]').click();await expect(essential).toHaveText('PKR 49,990');await expect(professional).toHaveText('PKR 149,990');
 expect(await page.evaluate(()=>window.priceChanges.some(x=>x!=='PKR 4,999'&&x!=='PKR 49,990'))).toBe(true);
 await expect(page.locator('[data-plan=essential] .plan-first-total')).toHaveText('First year including setup: PKR 64,990');
 await expect(page.locator('[data-plan=essential] a')).toHaveAttribute('href',/plan=essential&cycle=annual$/);
 await page.locator('[data-cycle=monthly]').click();await page.locator('[data-cycle=annual]').click();await page.locator('[data-cycle=monthly]').click();await expect(essential).toHaveText('PKR 4,999');await expect(professional).toHaveText('PKR 14,999');
 await page.emulateMedia({reducedMotion:'reduce'});await page.locator('[data-cycle=annual]').click();await expect(essential).toHaveText('PKR 49,990');await expect(enterprise).toHaveText('Custom quotation');
});
