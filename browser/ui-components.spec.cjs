const {test,expect}=require('@playwright/test');
test('custom landing uses actual Watermelon animated components, not the imported feature block',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/index.html');
 const host=page.locator('#landing-interactions');
 await expect(host).toHaveAttribute('data-ready','true');
 await expect(page.locator('[data-watermelon-component=feature-1]')).toHaveCount(0);
 await expect(page.locator('#landing-fallback')).toBeHidden();
 const tabs=host.locator('[data-watermelon-component=continuous-tabs]');
 await expect(tabs).toBeVisible();
 await expect(host.getByText('3 ahead',{exact:true})).toBeVisible();
 await host.getByRole('button',{name:'Advance sample queue'}).click();
 await expect(host.getByText('2 ahead',{exact:true})).toBeVisible();
 await tabs.getByRole('button',{name:'Reception',exact:true}).click();
 await expect(host.getByRole('heading',{name:'Keep every counter moving.'})).toBeVisible();
 await tabs.getByRole('button',{name:'Admin',exact:true}).click();
 await expect(host.getByRole('heading',{name:'See the bigger picture.'})).toBeVisible();
 await tabs.getByRole('button',{name:'Public board',exact:true}).click();
 await expect(host.getByRole('heading',{name:'Clear information, shared.'})).toBeVisible();
 await host.getByRole('button',{name:'Show demo QR'}).click();
 await expect(host.locator('[data-watermelon-component=show-qr] svg[viewBox]').first()).toBeVisible();
 await host.getByRole('button',{name:'Close demo QR'}).click();
 await expect(host.getByRole('button',{name:'Show demo QR'})).toBeVisible();
 await expect(page.locator('[data-ticket-3d]')).toHaveClass(/ticket-interactive/);
 await page.setViewportSize({width:390,height:844});
 await expect(tabs).toBeVisible();
 await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
 const bounds=await host.boundingBox();expect(bounds.x).toBeGreaterThanOrEqual(0);expect(bounds.x+bounds.width).toBeLessThanOrEqual(391);
 expect(errors).toEqual([]);
});

test('landing fits a mobile-first viewport while switching roles and opening the QR',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto('/index.html');
 const host=page.locator('#landing-interactions');
 await expect(host).toHaveAttribute('data-ready','true');
 const fit=async()=>{
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
  for(const locator of [host,host.locator('[data-watermelon-component=continuous-tabs]'),host.locator('.ta-explorer-frame')]){
   const b=await locator.boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(391);
  }
 };
 await fit();
 await host.getByRole('button',{name:'Public board',exact:true}).click();
 await expect(host.getByRole('heading',{name:'Clear information, shared.'})).toBeVisible();
 await fit();
 await host.getByRole('button',{name:'Show demo QR'}).click();
 await expect(host.getByRole('button',{name:'Close demo QR'})).toBeVisible();
 await fit();
 await host.getByRole('button',{name:'Close demo QR'}).click();
 await expect(host.getByRole('button',{name:'Show demo QR'})).toBeVisible();
 await fit();
});
