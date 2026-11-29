const {test,expect}=require('@playwright/test');
const matrix=async ticket=>ticket.locator('.ticket-rotor').evaluate(e=>getComputedStyle(e).transform);
test('homepage ticket rotates in 3D, keeps floating, and resets',async({page})=>{
 await page.setViewportSize({width:1440,height:900});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('/index.html');
 const ticket=page.locator('[data-ticket-3d]');
 await expect(ticket).toHaveClass(/ticket-interactive/);
 await expect(ticket).toHaveCSS('animation-iteration-count','1, infinite');
 await expect(ticket.locator('.ticket-front')).toContainText('GEN-024');
 const reset=page.getByRole('button',{name:'Reset view'});
 await expect(reset).toBeHidden();
 await expect(page.getByText('Drag to rotate · Arrow keys',{exact:true})).toHaveCount(0);
 // The centered hero places the stage below the heading on shorter screens.
 // Scroll before raw pointer events, and verify the actual hit target.
 await page.locator('.hero-visual').evaluate(el=>el.scrollIntoView({block:'center',behavior:'instant'}));
 await expect.poll(()=>ticket.evaluate(el=>{const r=el.getBoundingClientRect();const x=r.left+r.width*.48,y=r.top+r.height*.5;return el.contains(document.elementFromPoint(x,y));})).toBe(true);
 const initial=await matrix(ticket);
 const b=await ticket.boundingBox();
 await page.mouse.move(b.x+b.width*.48,b.y+b.height*.5);
 await page.mouse.down();await page.mouse.move(b.x+b.width*.85,b.y+b.height*.7,{steps:12});
 await expect(ticket).toHaveClass(/is-dragging/);
 await expect(ticket).toHaveCSS('outline-style','none');
 await expect(reset).toBeVisible();
 const rbox=await reset.boundingBox(),vbox=await page.locator('.hero-visual').boundingBox();
 expect(rbox.y-vbox.y).toBeLessThan(65);
 await page.mouse.up();
 await expect(ticket).not.toHaveClass(/is-dragging/);
 await expect.poll(()=>matrix(ticket)).not.toBe(initial);
 await expect.poll(()=>matrix(ticket)).toMatch(/^matrix3d/);
 await page.getByRole('button',{name:'Reset view'}).click();
 await expect.poll(()=>matrix(ticket)).toBe(initial);
 await expect(reset).toBeHidden();
 await ticket.focus();await page.keyboard.press('ArrowRight');
 await expect.poll(()=>matrix(ticket)).not.toBe(initial);
 await page.keyboard.press('Home');
 await expect.poll(()=>matrix(ticket)).toBe(initial);
 await page.evaluate(()=>window.scrollTo({top:0,behavior:'instant'}));
 await page.locator('[data-theme-toggle]').click();
 await expect(ticket).toBeVisible();
 expect(errors).toEqual([]);
});
test('mobile touch rotation with reduced motion is immediate and page scroll remains available outside ticket',async({browser})=>{
 const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'});
 try{
  const page=await context.newPage();await page.goto('/index.html');
  const ticket=page.locator('[data-ticket-3d]');await ticket.scrollIntoViewIfNeeded();
  await expect(ticket).toHaveCSS('animation-name','none');
  await expect(ticket).toHaveCSS('touch-action','none');
  await expect(page.locator('.hero-copy')).toHaveCSS('touch-action','auto');
  const initial=await matrix(ticket),b=await ticket.boundingBox();
  const cdp=await context.newCDPSession(page);
  const x=Math.round(b.x+b.width*.45),y=Math.round(b.y+b.height*.5);
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+70,y:y+25}]});
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  await expect.poll(()=>matrix(ticket)).not.toBe(initial);
  await page.getByRole('button',{name:'Reset view'}).click();
  await expect.poll(()=>matrix(ticket)).toBe(initial);
  await expect(page.getByRole('link',{name:'Try interactive demo'})).toBeVisible();
 }finally{await context.close();}
});
test('ticket interaction is not loaded on other public pages',async({page})=>{
 await page.goto('/pricing.html');
 await expect(page.locator('script[src*="hero-ticket-3d"]')).toHaveCount(0);
 await expect(page.locator('[data-ticket-3d]')).toHaveCount(0);
});

test('large split hero stays compact and keeps the 3D ticket on the right',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 for(const [width,height,split,maxHero,maxStage] of [[1440,900,true,600,470],[1280,720,true,600,470],[1024,768,true,620,470],[390,844,false,700,354]]){
  await page.setViewportSize({width,height});await page.goto('/index.html');
  const hero=page.locator('.ta-hero-stage'),stage=hero.locator('.hero-visual'),ticket=stage.locator('[data-ticket-3d]');
  await expect(ticket).toHaveClass(/ticket-interactive/);
  await page.evaluate(()=>document.fonts.ready);
  const a=await stage.boundingBox(),b=await ticket.boundingBox(),copy=await hero.locator('.hero-copy').boundingBox();
  expect((await hero.boundingBox()).height).toBeLessThanOrEqual(maxHero);
  expect(a.width).toBeLessThanOrEqual(maxStage+1);
  const font=parseFloat(await hero.locator('h1').evaluate(el=>getComputedStyle(el).fontSize));
  expect(font).toBeGreaterThanOrEqual(split?57:48);
  if(split)expect(a.x).toBeGreaterThanOrEqual(copy.x+copy.width);
  else expect(a.y).toBeGreaterThanOrEqual(copy.y+copy.height);
  expect(b.y).toBeGreaterThan(a.y);expect(b.y+b.height).toBeLessThan(a.y+a.height);
  await expect(hero.getByRole('link',{name:'Try interactive demo'})).toBeVisible();
  await expect(hero.getByRole('button',{name:'Reset view'})).toBeHidden();
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
 }
});
