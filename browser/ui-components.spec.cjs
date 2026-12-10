const {test,expect}=require('@playwright/test');
test('landing preserves the existing hero and patient tools and replaces the team section',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/index.html');
 await expect(page.locator('.ta-hero-stage h1')).toContainText('Less waiting.');
 await expect(page.locator('#ta-role-preview,.steps-grid,.v33-feature-grid,.ta-trust-grid,.ta-explorer-frame')).toHaveCount(0);
 const progress=page.locator('#ta-progress');await progress.getByRole('button',{name:'Advance sample queue'}).click();await expect(progress.getByText('2 ahead',{exact:true})).toBeVisible();
 const root=page.locator('#built-for');await expect(root.locator('[data-journey-stage]')).toHaveCount(3);
 for(const [id,title] of [['issue','Reception prints one QR ticket.'],['follow','The visitor scans. Nothing to install.'],['serve','The queue moves with them.']]){const row=root.locator('[data-journey-stage='+id+']');await expect(row.getByRole('heading',{name:title,exact:true})).toBeVisible();await row.scrollIntoViewIfNeeded();await expect(row).toHaveClass(/journey-playing/);}
 await root.getByRole('button',{name:'Pause animations'}).click();await expect(root.locator('.journey-playing')).toHaveCount(0);await root.getByRole('button',{name:'Resume animations'}).click();
 await page.emulateMedia({reducedMotion:'reduce'});await expect(root.locator('.journey-playing')).toHaveCount(0);
 const qr=page.locator('#ta-qr');await qr.getByRole('button',{name:'Show QR code'}).click();await expect(qr.getByRole('button',{name:'Close QR code'})).toBeVisible();await qr.getByRole('button',{name:'Close QR code'}).click();
 await expect(page.locator('[data-ticket-3d]')).toHaveClass(/ticket-interactive/);expect(errors).toEqual([]);
});
test('mobile journey and patient tools fit the viewport in both themes',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/index.html');const qr=page.locator('#ta-qr');
 const fit=async()=>{await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);for(const l of [page.locator('#built-for'),qr,page.locator('.ta-patient-art'),page.locator('.hero-visual'),...await page.locator('.journey-stage').all()]){const b=await l.boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(391);}};
 await fit();await page.locator('[data-theme-toggle]').first().click();await fit();await qr.getByRole('button',{name:'Show QR code'}).click();await expect(qr.getByRole('button',{name:'Close QR code'})).toBeVisible();await fit();await qr.getByRole('button',{name:'Close QR code'}).click();await fit();
});
