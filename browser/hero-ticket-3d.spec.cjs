const {test,expect}=require('@playwright/test');
test('illuminated edge replaces the product demo with a minimal hero',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.setViewportSize({width:1440,height:900});
 await page.goto('/index.html');
 const hero=page.locator('.ta-hero-5e');
 await expect(hero.getByRole('heading',{level:1})).toContainText('Less waiting.');
 await expect(hero.getByRole('heading',{level:1})).toContainText('More living.');
 await expect(hero.locator('p')).toHaveText('Your time belongs to you.');
 await expect(hero.getByRole('link')).toHaveCount(1);
 await expect(hero.locator('.ta-edge-stage')).toHaveAttribute('aria-hidden','true');
 await expect(page.locator('[data-ticket-3d],.ta-stage-note,.hero-visual,script[src*="hero-ticket-3d"],link[href*="hero-ticket-3d"]')).toHaveCount(0);
 await expect(hero.locator('.ta-edge-light')).toHaveCSS('animation-iteration-count','infinite');
 await expect(hero.locator('.ta-edge-light')).toHaveCSS('animation-name','ta-edge-travel');
 await hero.getByRole('link',{name:'See how it works'}).click();
 await expect(page).toHaveURL(/#how-it-works$/);
 await expect(page.locator('[data-journey-stage]')).toHaveCount(3);
 expect(errors).toEqual([]);
});
test('hero fits desktop and narrow mobile viewports, with CTA beneath the edge',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height] of [[1440,900],[1280,720],[1024,768],[768,1024],[390,844],[320,568]]){
  await page.setViewportSize({width,height});await page.goto('/index.html');
  const hero=page.locator('.ta-hero-5e'),line=hero.locator('.ta-edge-line'),cta=hero.getByRole('link');
  await page.evaluate(()=>document.fonts.ready);
  const a=await line.boundingBox(),b=await cta.boundingBox(),c=await hero.locator('p').boundingBox();
  expect(a.width).toBeGreaterThanOrEqual(width-2);
  expect(c.y+c.height).toBeLessThan(a.y);
  expect(b.y).toBeGreaterThan(a.y);
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
  await expect(hero.locator('.ta-edge-light')).toHaveCSS('animation-name','none');
  await expect(hero.locator('h1')).toBeVisible();await expect(cta).toBeVisible();
 }
});
test('hero respects light and dark theme and keeps its link usable',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});
 await page.goto('/index.html');const hero=page.locator('.ta-hero-5e');
 await expect(hero).toHaveCSS('background-color','rgb(247, 249, 252)');
 await page.locator('[data-theme-toggle]').first().click();
 await expect(hero).toHaveCSS('background-color','rgb(14, 24, 41)');
 await expect(hero.locator('.ta-edge-light')).toHaveCSS('animation-name','none');
 await expect(hero.getByRole('link')).toBeVisible();
});
test('new hero assets are not loaded on other public pages',async({page})=>{
 await page.goto('/pricing.html');await expect(page.locator('link[href*="illuminated-hero"],.ta-hero-5e')).toHaveCount(0);
});
