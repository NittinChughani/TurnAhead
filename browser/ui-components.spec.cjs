const {test,expect}=require('@playwright/test');
test('editorial landing uses Watermelon motion in separate product stories',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/index.html');
 await expect(page.locator('.ta-hero-stage h1')).toContainText('Less waiting.');
 await expect(page.locator('.steps-grid,.v33-feature-grid,.ta-trust-grid,.ta-explorer-frame,[data-watermelon-component=feature-1]')).toHaveCount(0);
 const progress=page.locator('#ta-progress');await progress.getByRole('button',{name:'Advance sample queue'}).click();await expect(progress.getByText('2 ahead',{exact:true})).toBeVisible();
 const host=page.locator('#ta-role-preview'),tabs=host.locator('[data-watermelon-component=continuous-tabs]');
 await expect(tabs).toBeVisible();await expect(host.getByRole('heading',{name:'Keep every counter moving.'})).toBeVisible();
 await tabs.getByRole('button',{name:'Admin',exact:true}).click();await expect(host.getByRole('heading',{name:'See the bigger picture.'})).toBeVisible();
 await tabs.getByRole('button',{name:'Public board',exact:true}).click();await expect(host.getByRole('heading',{name:'Clear information, shared.'})).toBeVisible();
 const qr=page.locator('#ta-qr');await qr.getByRole('button',{name:'Show demo QR'}).click();await expect(qr.getByRole('button',{name:'Close demo QR'})).toBeVisible();await qr.getByRole('button',{name:'Close demo QR'}).click();await expect(qr.getByRole('button',{name:'Show demo QR'})).toBeVisible();
 await expect(page.locator('[data-ticket-3d]')).toHaveClass(/ticket-interactive/);
 await page.setViewportSize({width:390,height:844});await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);expect(errors).toEqual([]);
});
test('mobile-first page fits during QR and role changes',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/index.html');const host=page.locator('#ta-role-preview'),qr=page.locator('#ta-qr');
 await expect(host.locator('[data-watermelon-component=continuous-tabs]')).toBeVisible();
 const fit=async()=>{await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);for(const l of [host,qr,page.locator('.ta-patient-art'),page.locator('.hero-visual')]){const b=await l.boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(391);}};
 await fit();await host.getByRole('button',{name:'Admin',exact:true}).click();await expect(host.getByRole('heading',{name:'See the bigger picture.'})).toBeVisible();await fit();await qr.getByRole('button',{name:'Show demo QR'}).click();await expect(qr.getByRole('button',{name:'Close demo QR'})).toBeVisible();await fit();await qr.getByRole('button',{name:'Close demo QR'}).click();await expect(qr.getByRole('button',{name:'Show demo QR'})).toBeVisible();await fit();
});
