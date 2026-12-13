import {preparePush,deliverPush} from './sender.js';
import {validSubscription} from './policy.js';
const HEADERS={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src 'self'; manifest-src 'self'; img-src 'self'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"};
const response=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...HEADERS,'Content-Type':'application/json'}});
const asset=(value,type)=>new Response(value,{headers:{...HEADERS,'Content-Type':type}});
const page='<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#102344"><link rel="manifest" href="/pilot-manifest.json"><title>TurnAhead | Notification test</title><style>body{font:16px system-ui;background:#102344;color:#fff;padding:24px;max-width:480px;margin:10vh auto}h1{font-size:32px;line-height:1.1}p{line-height:1.6;color:#c9d8ed}label,input,button{display:block;width:100%;box-sizing:border-box}input,button{padding:14px;border-radius:12px;margin:12px 0;border:1px solid #607391;font:inherit}button{background:#2268eb;color:white;font-weight:700}button:disabled{opacity:.5}#status{min-height:4em}</style><h1>Notification device test</h1><p>Isolated test. No real patient data is used.</p><p>On iPhone, add this page to your Home Screen, then open it from there. Enter the temporary test code and enable notifications. Lock your phone immediately after the test is accepted; delivery is scheduled about 10 seconds later.</p><label for="code">Temporary test code</label><input id="code" type="password" autocomplete="off" spellcheck="false"><button id="test">Send test alert</button><p id="status" role="status"></p><script src="/pilot.js?v=2" defer></script></html>';
const client=`const button=document.getElementById('test'),status=document.getElementById('status'),input=document.getElementById('code');
button.addEventListener('click',async()=>{
 button.disabled=true;
 try{
  if(!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))throw Error('This browser does not support Web Push here. On iPhone use the Home Screen app.');
  const code=input.value.trim();if(!code)throw Error('Enter the temporary test code.');
  if(await Notification.requestPermission()!=='granted')throw Error('Notification permission was not granted.');
  const script='/pilot-sw.js?v=2';
  const check=await fetch(script,{cache:'no-store',redirect:'error'});
  const mime=check.headers.get('content-type')||'';
  if(!check.ok||!/(?:java|ecma)script/i.test(mime))throw Error('Service worker download failed: HTTP '+check.status+' ('+(mime||'missing content type')+'). Open this page in your normal browser, not an in-app browser.');
  let reg;
  try{
   await navigator.serviceWorker.register(script,{scope:'/',type:'classic',updateViaCache:'none'});
   let timer;try{reg=await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Service worker activation timed out. Reload this page and try again.')),12000);})]);}finally{clearTimeout(timer);}
  }catch(e){throw Error('Service worker registration failed (script HTTP '+check.status+', '+mime+'). '+(e.message||'Open this page in Chrome or Safari.'));}
  const keyRes=await fetch('/pilot-key',{cache:'no-store'});if(!keyRes.ok)throw Error('The test is not configured.');
  const key=(await keyRes.json()).key,base=key.replace(/-/g,'+').replace(/_/g,'/');
  const bytes=Uint8Array.from(atob(base+'='.repeat((4-base.length%4)%4)),c=>c.charCodeAt(0));
  const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
  const result=await fetch('/pilot-test',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+code},body:JSON.stringify({subscription:sub.toJSON()}),cache:'no-store',redirect:'error'});
  const data=await result.json();if(!result.ok||!data.ok)throw Error(data.message||'Test could not start.');
  input.value='';status.textContent='Test accepted. Lock your device now. A sample alert should arrive in about 10 seconds.';
 }catch(e){status.textContent=e.message||'Test unavailable.';}finally{button.disabled=false;}
});`;
const sw=`self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('push',e=>{let d;try{d=e.data.json();}catch{return;}if(d.kind!=='pilot-called')return;e.waitUntil(self.registration.showNotification("TurnAhead · It's your turn!",{body:'Sample queue alert. No patient data.',tag:'turnahead-device-test',data:{url:'/pilot'}}));});
self.addEventListener('notificationclick',e=>{e.notification.close();e.waitUntil(self.clients.openWindow('/pilot'));});`;
const digest=async str=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(str))),x=>x.toString(16).padStart(2,'0')).join('');
export async function devicePilot(request,env,ctx,readBody,rateLimit){
 const path=new URL(request.url).pathname;
 if(!['/pilot','/pilot.js','/pilot-sw.js','/pilot-manifest.json','/pilot-icon.svg','/pilot-key','/pilot-test'].includes(path))return null;
 if(env.PILOT_TEST_ENABLED!=='true'||env.ENABLED!=='false'||new URL(request.url).origin!==env.PILOT_ORIGIN)return response({ok:false,message:'Test disabled.'},404);
 if(request.method==='GET'){
  if(path==='/pilot')return asset(page,'text/html; charset=utf-8');
  if(path==='/pilot.js')return asset(client,'text/javascript; charset=utf-8');
  if(path==='/pilot-sw.js')return new Response(sw,{status:200,headers:{'Content-Type':'application/javascript; charset=utf-8','Service-Worker-Allowed':'/','Cache-Control':'no-cache, no-store, must-revalidate','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'}});
  if(path==='/pilot-icon.svg')return asset('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 192 192"><rect width="192" height="192" rx="40" fill="#2268eb"/><path d="M46 55h100v24h-38v66H84V79H46z" fill="#fff"/></svg>','image/svg+xml');
  if(path==='/pilot-manifest.json')return response({name:'TurnAhead Notification Test',short_name:'TA Test',start_url:'/pilot',scope:'/',display:'standalone',background_color:'#102344',theme_color:'#102344',icons:[{src:'/pilot-icon.svg',sizes:'any',type:'image/svg+xml'}]});
  if(path==='/pilot-key'&&env.VAPID_PUBLIC_KEY)return response({key:env.VAPID_PUBLIC_KEY});
  return response({ok:false,message:'Test unavailable.'},404);
 }
 if(path!=='/pilot-test'||request.method!=='POST'||request.headers.get('Origin')!==env.PILOT_ORIGIN)return response({ok:false,message:'Request not allowed.'},403);
 const ip=request.headers.get('CF-Connecting-IP');if(!ip)return response({ok:false,message:'Test unavailable.'},503);
 await rateLimit(env.REGISTER_LIMIT,'pilot:'+ip);
 const code=request.headers.get('Authorization')?.match(/^Bearer ([A-Za-z0-9_-]{24,128})$/)?.[1];
 if(!code||!env.PILOT_TEST_TOKEN||!env.VAPID_PRIVATE_KEY||!env.VAPID_PUBLIC_KEY||!(Number(env.PILOT_TEST_EXPIRES)>Date.now())||await digest(code)!==await digest(env.PILOT_TEST_TOKEN))return response({ok:false,message:'Test code invalid or expired.'},403);
 const {subscription}=await readBody(request);
 if(!validSubscription(subscription))return response({ok:false,message:'Invalid or unsupported subscription.'},400);
 const id=await digest(code);
 const claim=await env.DB.prepare('INSERT INTO pilot_attempts(id,attempts,last_status) VALUES (?,1,0) ON CONFLICT(id) DO UPDATE SET attempts=attempts+1,last_status=0 WHERE attempts<4').bind(id).run();
 if(!claim.meta.changes)return response({ok:false,message:'Test limit reached.'},429);
 ctx.waitUntil((async()=>{
  let status=0;
  try{
   await new Promise(resolve=>setTimeout(resolve,10000));
   status=-2; // Encryption/signing failure unless payload generation completes.
   const prepared=await preparePush(env,subscription,{kind:'pilot-called'});
   status=-3; // Network/fetch failure unless push provider responds.
   const result=await deliverPush(subscription,prepared);status=result.status;
  }catch{/* Keep the stage code; do not retain keys, device endpoints or exception text. */}
  await env.DB.prepare('UPDATE pilot_attempts SET last_status=? WHERE id=?').bind(status,id).run();
 })());
 return response({ok:true},202);
}
