const {test,expect}=require('@playwright/test');
test('landing keeps one animated journey, preserves anchors and the illuminated hero',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('/index.html');
 await expect(page.locator('.ta-hero-5e h1')).toContainText('Less waiting.');
 await expect(page.locator('#ta-role-preview,#ta-progress,#ta-qr,.ta-patient-art,.steps-grid,.v33-feature-grid,.ta-trust-grid,.ta-explorer-frame')).toHaveCount(0);
 await expect(page.locator('script[src*="vendor/landing.mjs"],link[href*="vendor/ui.css"]')).toHaveCount(0);
 const root=page.locator('section#how-it-works');await expect(root).toHaveCount(1);
 await expect(root.locator('.kicker')).toHaveText('01 / HOW IT WORKS');
 await expect(page.locator('.ta-privacy-story .kicker')).toHaveText('02 / BUILT WITH CARE');
 await expect(root.locator('#built-for')).toHaveCount(1);
 await expect(root.locator('[data-journey-stage]')).toHaveCount(3);
 await page.getByRole('link',{name:'See how it works'}).click();await expect(page).toHaveURL(/#how-it-works$/);
 for(const [id,title] of [['issue','Reception prints one QR ticket.'],['follow','The visitor scans. Nothing to install.'],['serve','The queue moves with them.']]){const row=root.locator('[data-journey-stage='+id+']');await expect(row.getByRole('heading',{name:title,exact:true})).toBeVisible();await row.scrollIntoViewIfNeeded();await expect(row).toHaveClass(/journey-playing/);}
 await root.getByRole('button',{name:'Pause animations'}).click();await expect(root.locator('.journey-playing')).toHaveCount(0);await root.getByRole('button',{name:'Resume animations'}).click();
 await page.emulateMedia({reducedMotion:'reduce'});await expect(root.locator('.journey-playing')).toHaveCount(0);
 await expect(page.locator('[data-ticket-3d]')).toHaveCount(0);
 await expect(page.locator('.ta-edge-line')).toBeVisible();
 await page.goto('/index.html#built-for');await expect(root).toBeVisible();await expect(root.locator('#built-for')).toBeInViewport({ratio:.01});
 expect(errors).toEqual([]);
});
test('mobile journey fits the viewport in both themes',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto('/index.html');
 const fit=async()=>{await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);for(const l of [page.locator('#how-it-works'),page.locator('.ta-hero-5e'),...await page.locator('.journey-stage').all()]){const b=await l.boundingBox();expect(b.x).toBeGreaterThanOrEqual(0);expect(b.x+b.width).toBeLessThanOrEqual(391);}};
 await fit();await page.locator('[data-theme-toggle]').first().click();await fit();
});
