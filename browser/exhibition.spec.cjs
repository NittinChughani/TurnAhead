const {test,expect}=require('@playwright/test');
const {mockWorkspace}=require('./fixtures.cjs');
const H='H'.repeat(20),T='T'.repeat(20);
const qr='/track.html?hospital='+H+'&ticket='+T;
test.use({serviceWorkers:'block'});
async function offlineExternal(page){
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
}
test('ordinary QR opt-in and opt-out use the public notification endpoint without test parameters',async({page})=>{
 await offlineExternal(page);await mockWorkspace(page,'receptionist');
 await page.addInitScript(()=>{
  const endpoint='https://fcm.googleapis.com/fcm/send/fictional-test';
  const subscription={endpoint,toJSON:()=>({endpoint,keys:{p256dh:'A'.repeat(87),auth:'A'.repeat(22)}})};
  const registration={pushManager:{getSubscription:async()=>subscription,subscribe:async()=>subscription}};
  Object.defineProperty(window,'Notification',{configurable:true,value:class{static permission='granted';static async requestPermission(){return 'granted';}}});
  Object.defineProperty(window,'PushManager',{configurable:true,value:class{}});
  Object.defineProperty(navigator,'serviceWorker',{configurable:true,value:{register:async()=>registration,ready:Promise.resolve(registration),getRegistration:async()=>registration}});
 });
 const calls=[];
 await page.route('https://turnahead-notifications.turnahead.workers.dev/**',async route=>{
  const req=route.request();
  if(req.method()!=='OPTIONS')calls.push({path:new URL(req.url()).pathname,body:req.postDataJSON()});
  await route.fulfill({status:req.method()==='OPTIONS'?204:200,headers:{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'},...(req.method()==='OPTIONS'?{}:{json:{ok:true}})});
 });
 await page.setViewportSize({width:390,height:844});
 const start=Date.now();await page.goto(qr);await expect(page.locator('#track-code')).toHaveText('GEN-001');await expect(page.locator('#track-content')).toBeVisible();
 console.log('EXHIBITION_TIMING synthetic QR to visible: '+(Date.now()-start)+' ms');
 if(await page.locator('#near-popup').isVisible())await page.locator('#near-popup-close').click();
 await page.locator('#patient-alert-toggle').click();await page.locator('#enable-alerts').click();
 await expect(page.locator('#alert-state')).toContainText('Background alerts enabled');
 await expect(page.locator('#patient-alert-toggle')).toHaveClass(/is-active/);
 expect(calls[0].path).toBe('/subscribe');expect(calls[0].body.hospital).toBe(H);expect(calls[0].body.ticket).toBe(T);
 await page.locator('#disable-push').click();await expect(page.locator('#alert-state')).toContainText('Alerts disabled');
 expect(calls.map(c=>c.path)).toEqual(['/subscribe','/unsubscribe']);
 await page.locator('#patient-alert-close').click();
 await expect(page.locator('#patient-alert-toggle')).not.toHaveClass(/is-active/);
 for(const width of [320,390,768,1440]){
  await page.setViewportSize({width,height:900});
  await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 expect(new URL(page.url()).searchParams.has('notificationTest')).toBe(false);
});
test('current dark-mode product previews and local page timing',async({page})=>{
 test.setTimeout(60000);
 await offlineExternal(page);
 await page.setViewportSize({width:1440,height:1000});
 await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
 await page.addInitScript(()=>localStorage.setItem('turnahead-theme','dark'));
 const capture=async(name,locator)=>{
  await locator.waitFor({state:'visible'});
  const bytes=await locator.screenshot({type:'jpeg',quality:78,animations:'disabled'});
  if(process.env.GITHUB_HEAD_REF==='finalize/exhibition'){
   const encoded=bytes.toString('base64');
   for(let i=0;i<encoded.length;i+=3000)console.log('TA_PREVIEW '+name+' '+(i/3000)+' '+encoded.slice(i,i+3000));
  }
  expect(bytes.length).toBeGreaterThan(2000);
 };
 let start=Date.now();await page.goto('/index.html');await expect(page.locator('#hero-title')).toContainText('Less waiting.');
 console.log('EXHIBITION_TIMING local homepage visible: '+(Date.now()-start)+' ms');
 await capture('preview-home-current',page.locator('.ta-hero-5e'));
 await mockWorkspace(page,'receptionist');
 start=Date.now();await page.goto(qr);await expect(page.locator('#track-content')).toBeVisible();
 console.log('EXHIBITION_TIMING synthetic patient visible: '+(Date.now()-start)+' ms');
 if(await page.locator('#near-popup').isVisible())await page.locator('#near-popup-close').click();
 await capture('preview-patient-current',page.locator('.track-main'));
 await page.locator('#patient-alert-toggle').click();
 await capture('preview-notifications-current',page.locator('#patient-alert-dialog'));
 await page.locator('#patient-alert-close').click();
 start=Date.now();await page.goto('/desk.html');await expect(page.locator('#dashboard')).toBeVisible();
 console.log('EXHIBITION_TIMING synthetic reception visible: '+(Date.now()-start)+' ms');
 await page.locator('[data-staff-tab=queues]').click();await capture('preview-reception-current',page.locator('#queue-detail'));
 await page.goto('/board.html?hospital='+H);await expect(page.locator('#board-grid')).toContainText('General OPD');
 await capture('preview-board-current',page.locator('#board-grid'));
 await mockWorkspace(page,'owner');
 start=Date.now();await page.goto('/admin.html');await expect(page.locator('#admin-content')).toBeVisible();
 console.log('EXHIBITION_TIMING synthetic admin visible: '+(Date.now()-start)+' ms');
 await page.locator('[data-admin-tab=history]').click();
 await expect(page.locator('[data-history-day]').first()).toHaveAttribute('open','');
 await capture('preview-records-current',page.locator('#history-days'));
});
