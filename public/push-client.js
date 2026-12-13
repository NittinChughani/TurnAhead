import {turnaheadPushConfig as config} from './push-config.js?v=web-push-2';
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9]{20}$/.test(s);
export const pushConfigured=()=>(config.enabled===true||(config.pilotEnabled===true&&new URLSearchParams(globalThis.location?.search||'').get('notificationTest')==='1'))&&!!config.endpoint&&!!config.vapidPublicKey;
export function pushAvailability(){
 if(!pushConfigured())return 'Lock-screen alerts are not yet configured. Keep the queue page open for live alerts.';
 const ios=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 if(ios&&!window.matchMedia('(display-mode: standalone)').matches&&!navigator.standalone)return 'On iPhone or iPad, add TurnAhead to the Home Screen, open it there, then enable alerts.';
 if(!window.isSecureContext||!('serviceWorker'in navigator)||!('PushManager'in window)||!('Notification'in window))return 'Background push is not supported in this browser.';
 return '';
}
function keyBytes(key){const base64=key.replace(/-/g,'+').replace(/_/g,'/');return Uint8Array.from(atob(base64+'='.repeat((4-base64.length%4)%4)),c=>c.charCodeAt(0));}
async function api(path,body,token){
 const url=new URL(config.endpoint);
 if(url.protocol!=='https:'||url.username||url.password)throw Error('Notification service unavailable.');
 const response=await fetch(new URL(path,url),{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),cache:'no-store',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error('Notification service did not confirm the request.');
 const data=await response.json();if(data.ok!==true)throw Error('Notification request was not confirmed.');
}
async function worker(){await navigator.serviceWorker.register('./sw.js',{scope:'./'});return navigator.serviceWorker.ready;}
export async function registerTurnPush(hospitalId,ticketId){
 const unavailable=pushAvailability();if(unavailable)return {enabled:false,reason:unavailable};
 if(!validId(hospitalId)||!validId(ticketId))return {enabled:false,reason:'Invalid ticket.'};
 if(Notification.permission!=='granted')return {enabled:false,reason:'Allow notifications in device settings and try again.'};
 const registration=await worker();
 const subscription=await registration.pushManager.getSubscription()||await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:keyBytes(config.vapidPublicKey)});
 await api('/subscribe',{hospital:hospitalId,ticket:ticketId,subscription:subscription.toJSON()});
 return {enabled:true,reason:'Background alerts enabled. Keep within reach of reception; delivery depends on your device and connection.'};
}
export async function disableTurnPush(hospitalId,ticketId){
 if(!pushConfigured()||!validId(hospitalId)||!validId(ticketId)||!('serviceWorker'in navigator))return;
 const registration=await navigator.serviceWorker.getRegistration('./');
 const subscription=await registration?.pushManager.getSubscription();
 if(subscription)await api('/unsubscribe',{hospital:hospitalId,ticket:ticketId,endpoint:subscription.endpoint});
 // One browser subscription may serve several tickets. Do not revoke other tickets.
}
export function signalQueueChange(user,hospital,queue){
 if(!pushConfigured()||!user||!validId(hospital)||!(validId(queue)||queue==='general-opd'))return;
 // Intentionally detached from queue mutations. No patient details or client-selected notification text.
 void user.getIdToken().then(token=>api('/signal',{hospital,queue},token)).catch(()=>{});
}
