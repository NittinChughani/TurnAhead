const {test,expect}=require('@playwright/test');
const {mockWorkspace}=require('./fixtures.cjs');
test('mobile motion keeps landing controls usable and theme toggles working',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/index.html');
 await expect(page.locator('link[href="./motion.css?v=1"]')).toHaveCount(1);
 await expect(page.getByRole('link',{name:'See how it works'})).toBeVisible();
 const before=await page.locator('html').getAttribute('data-theme');
 await page.locator('[data-theme-toggle]').first().click();
 await expect(page.locator('html')).toHaveAttribute('data-theme',before==='dark'?'light':'dark');
 expect(errors).toEqual([]);
});
test('reduced motion disables hero effects without hiding controls',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/index.html');
 await expect(page.locator('.ta-edge-light')).toHaveCSS('animation-name','none');
 await expect(page.locator('.ta-edge-light')).toBeVisible();
 await expect(page.getByRole('link',{name:'See how it works'})).toBeVisible();
 await page.locator('[data-theme-toggle]').first().click();
 await expect(page.locator('html')).not.toHaveClass(/ta-theme-motion/);
});
test('reception ticket form keeps normal focus and immediate close',async({page})=>{
 await mockWorkspace(page,'receptionist');
 await page.goto('/desk.html');
 await expect(page.locator('#dashboard')).toBeVisible();
 await page.locator('#issue-ticket').click();
 await expect(page.locator('#issue-modal')).toBeVisible();
 await expect(page.locator('#patient-name')).toBeFocused();
 await page.locator('#close-issue').click();
 await expect(page.locator('#issue-modal')).toBeHidden();
});

test('landing motion graphics play once in view and respect reduced motion',async({page})=>{
 await page.setViewportSize({width:1440,height:900});await page.goto('/index.html');
 const hero=page.locator('.ta-hero-5e');
 await expect(hero.locator('.ta-edge-light')).toHaveCSS('animation-name','ta-edge-travel');
 await expect(hero.locator('.ta-edge-light')).toHaveCSS('animation-iteration-count','infinite');
 const privacy=page.locator('[data-motion-scene=privacy]');
 await privacy.evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await expect(privacy).toHaveAttribute('data-motion-played','true');
 await expect(privacy.locator('.ta-shield-check')).toHaveCSS('animation-name','ta-route-reveal');
 await page.emulateMedia({reducedMotion:'reduce'});
 await expect(privacy.locator('.ta-shield-check')).toHaveCSS('animation-name','none');
 await expect(privacy.locator('.ta-shield')).toBeVisible();
 await page.reload();
 await expect(page.locator('[data-motion-scene].ta-scene-play')).toHaveCount(0);
 await expect(page.locator('.ta-edge-light')).toBeVisible();
});
