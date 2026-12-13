import {preparePush,deliverPush} from './sender.js';
import {devicePilot} from './pilot.js';
import {validId,validQueueId,dayKey,safeEndpoint,validSubscription,milestone,notificationText} from './policy.js';
// Twelve devices bounds worst-case external fetches to 1 auth + 12 tickets + 12 queues + 12 pushes = 37.
export const CAP=12,DAILY_READ_BUDGET=5000;
const TTL=30*60*60*1000;
function budgetDay(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const part=type=>parts.find(p=>p.type===type).value;
 return part('year')+'-'+part('month')+'-'+part('day');
}
async function reserveReads(env,count){
 if(!count)return;
 if(!Number.isSafeInteger(count)||count<0||count>DAILY_READ_BUDGET)fail(429,'Daily notification capacity reached. Live tracking still works.');
 const r=await env.DB.prepare(`INSERT INTO notification_read_budget(day,reserved) VALUES (?,?)
 ON CONFLICT(day) DO UPDATE SET reserved=reserved+excluded.reserved WHERE reserved+excluded.reserved<=?`)
 .bind(budgetDay(),count,DAILY_READ_BUDGET).run();
 if(!r.meta.changes)fail(429,'Daily notification capacity reached. Live tracking still works.');
}
class Fault extends Error{constructor(status,message){super(message);this.status=status;}}
function fail(status,message){throw new Fault(status,message);}
function json(env,request,data,status=200){
 const origin=new URL(env.SITE_ROOT).origin;
 const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin'};
 if(request.headers.get('Origin')===origin){headers['Access-Control-Allow-Origin']=origin;headers['Access-Control-Allow-Methods']='POST, OPTIONS';headers['Access-Control-Allow-Headers']='Content-Type, Authorization';}
 return new Response(JSON.stringify(data),{status,headers});
}
async function body(request){
 if(!request.headers.get('Content-Type')?.startsWith('application/json'))fail(415,'JSON required.');
 // Bound actual streamed bytes, not just the untrusted Content-Length header.
 const reader=request.body?.getReader();if(!reader)fail(400,'Missing request.');
 let size=0;const chunks=[];
 try{for(;;){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>8192){await reader.cancel();fail(413,'Request too large.');}chunks.push(value);}}finally{reader.releaseLock();}
 try{const bytes=new Uint8Array(size);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length;}return JSON.parse(new TextDecoder().decode(bytes));}catch{fail(400,'Invalid JSON.');}
}
async function limit(binding,key){
 if(!binding)fail(503,'Notification service unavailable.');
 if(!(await binding.limit({key})).success)fail(429,'Please try again later.');
}
async function readDoc(env,path,fields,token){
 const u=new URL('https://firestore.googleapis.com/v1/projects/'+encodeURIComponent(env.FIREBASE_PROJECT)+'/databases/(default)/documents/'+path);
 for(const field of fields)u.searchParams.append('mask.fieldPaths',field);
 const r=await fetch(u,{headers:token?{Authorization:'Bearer '+token}:{},redirect:'error'});
 if(r.status===404)return null;
 if(r.status===401||r.status===403)fail(403,'Access denied.');
 if(!r.ok)fail(503,'Queue verification unavailable.');
 return decode((await r.json()).fields||{});
}
function value(v){
 if(!v||'nullValue'in v)return null;
 if('stringValue'in v)return v.stringValue;
 if('integerValue'in v)return Number(v.integerValue);
 if('doubleValue'in v)return Number(v.doubleValue);
 if('booleanValue'in v)return v.booleanValue;
 if('arrayValue'in v)return (v.arrayValue.values||[]).map(value);
 if('mapValue'in v)return decode(v.mapValue.fields||{});
 return null;
}
function decode(fields){return Object.fromEntries(Object.entries(fields).map(([k,v])=>[k,value(v)]));}
const ticketFields=['status','dayKey','queueId','doctorId','number','recallCount'];
const queueFields=['dayKey','paused','lanes'];
function readTicket(env,h,t){return readDoc(env,'hospitals/'+h+'/tickets/'+t,ticketFields);}
async function hash(h,t,endpoint){const data=new TextEncoder().encode(h+'|'+t+'|'+endpoint);return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',data)),b=>b.toString(16).padStart(2,'0')).join('');}
// In the controlled queue test, allow only one explicitly selected fictional ticket.
function queueTestAllowed(env,h,t){
 if(env.QUEUE_TEST_ONLY==='false')return true;
 if(env.QUEUE_TEST_ONLY!=='true')return false;
 return Number(env.QUEUE_TEST_EXPIRES)>Date.now()&&validId(env.QUEUE_TEST_HOSPITAL)&&validId(env.QUEUE_TEST_TICKET)&&h===env.QUEUE_TEST_HOSPITAL&&(t===undefined||t===env.QUEUE_TEST_TICKET);
}
async function subscribe(env,b){
 if(!validId(b.hospital)||!validId(b.ticket)||!validSubscription(b.subscription))fail(400,'Invalid ticket or subscription.');
 if(!queueTestAllowed(env,b.hospital,b.ticket))fail(403,'Ticket not included in the test.');
 await reserveReads(env,1);
 const t=await readTicket(env,b.hospital,b.ticket);
 if(!t||t.dayKey!==dayKey()||t.status!=='waiting'||!validQueueId(t.queueId))fail(409,'Only an active waiting ticket may enable background alerts.');
 const s=b.subscription,id=await hash(b.hospital,b.ticket,s.endpoint),now=Date.now();
 // Atomic insert with a hard, explicit pilot cap per hospital. Renewal preserves deduplication state.
 const result=await env.DB.prepare(`INSERT INTO subscriptions(id,hospital,ticket,endpoint,p256dh,auth,expires,recall_phase,queue_id)
 SELECT ?,?,?,?,?,?,?,?,? WHERE (SELECT count(*) FROM subscriptions WHERE hospital=? AND expires>?)<? OR EXISTS(SELECT 1 FROM subscriptions WHERE id=? AND expires>?)
 ON CONFLICT(id) DO UPDATE SET p256dh=excluded.p256dh,auth=excluded.auth,expires=excluded.expires,queue_id=excluded.queue_id`)
 .bind(id,b.hospital,b.ticket,s.endpoint,s.keys.p256dh,s.keys.auth,now+TTL,Number(t.recallCount||0),t.queueId,b.hospital,now,CAP,id,now).run();
 if(!result.meta.changes)fail(429,'The notification capacity for this hospital is full. Live tracking still works.');
 return {ok:true};
}
async function unsubscribe(env,b){
 if(!validId(b.hospital)||!validId(b.ticket)||!safeEndpoint(b.endpoint))fail(400,'Invalid subscription.');
 if(!queueTestAllowed(env,b.hospital,b.ticket))fail(403,'Ticket not included in the test.');
 const id=await hash(b.hospital,b.ticket,b.endpoint);
 await env.DB.prepare('DELETE FROM subscriptions WHERE id=?').bind(id).run();return {ok:true};
}
async function send(env,row,event){
 if(!safeEndpoint(row.endpoint))return null;
 const col={near:'near_phase',called:'called_phase',recall:'recall_phase'}[event.kind];
 if(!col)return null;
 // Claim before sending to prevent concurrent reception counters creating duplicate alerts.
 const claim=await env.DB.prepare('UPDATE subscriptions SET '+col+'=? WHERE id=? AND '+col+'<? AND expires>?').bind(event.phase,row.id,event.phase,Date.now()).run();
 if(!claim.meta.changes)return null;
 const [title,message]=notificationText[event.kind];
 const subscription={endpoint:row.endpoint,keys:{p256dh:row.p256dh,auth:row.auth}};
 let status=-2;
 try{
  const prepared=await preparePush(env,subscription,{kind:event.kind,title,body:message,hospital:row.hospital,ticket:row.ticket,phase:event.phase},{ttl:event.kind==='called'?120:90,urgency:event.kind==='called'?'high':'normal'});
  status=-3;
  const response=await deliverPush(subscription,prepared);status=response.status;
  if(status===404||status===410)await env.DB.prepare('DELETE FROM subscriptions WHERE id=?').bind(row.id).run();
 }finally{
  if(env.QUEUE_TEST_ONLY==='true')await env.DB.prepare('INSERT INTO queue_test_results(kind,phase,last_status) VALUES (?,?,?) ON CONFLICT(kind,phase) DO UPDATE SET last_status=excluded.last_status').bind(event.kind,event.phase,status).run();
 }
 // Do not automatically resend uncertain deliveries or stale turn alerts.
 return status;
}
async function reconcile(env,hospital,queueId,ticketHint){
 const testMode=env.QUEUE_TEST_ONLY==='true',now=Date.now();
 const query=testMode
  ?env.DB.prepare('SELECT * FROM subscriptions WHERE hospital=? AND expires>? LIMIT ?').bind(hospital,now,CAP)
  :env.DB.prepare('SELECT * FROM subscriptions WHERE hospital=? AND expires>? AND (queue_id=? OR queue_id IS NULL OR ticket=?) LIMIT ?').bind(hospital,now,queueId,ticketHint||'',CAP);
 const rows=(await query.all()).results.filter(row=>queueTestAllowed(env,hospital,row.ticket));
 const groups=new Map(),queueCache=new Map(),diagnostics={checked:0,milestones:0,providerStatus:null,failures:0};
 for(const row of rows){if(!groups.has(row.ticket))groups.set(row.ticket,[]);groups.get(row.ticket).push(row);}
 // Reserve a conservative ceiling before reading: each unique ticket and at most one queue per ticket.
 // Unused reservations are deliberately not refunded, so bursts cannot exceed the application budget.
 await reserveReads(env,2*groups.size);
 for(const [ticket,devices] of groups){
  let t,q=null;
  try{
   t=await readTicket(env,hospital,ticket);
   if(t&&validQueueId(t.queueId)&&devices.some(row=>row.queue_id!==t.queueId)){
    // Transfers update the indexed assignment from authoritative Firestore, never the client hint.
    await env.DB.prepare('UPDATE subscriptions SET queue_id=? WHERE hospital=? AND ticket=? AND (queue_id IS NULL OR queue_id<>?)').bind(t.queueId,hospital,ticket,t.queueId).run();
   }
   // Skip reading the queue if every device already received near-turn, or is due a recall instead.
   const phase=Number(t?.recallCount||0);
   if(t?.status==='waiting'&&t.dayKey===dayKey()&&validQueueId(t.queueId)&&Number.isSafeInteger(phase)&&phase>=0&&devices.some(row=>row.near_phase<phase&&!(phase>0&&row.recall_phase<phase))){
    if(!queueCache.has(t.queueId))queueCache.set(t.queueId,readDoc(env,'hospitals/'+hospital+'/queues/'+t.queueId,queueFields));
    q=await queueCache.get(t.queueId);
   }
  }catch{diagnostics.checked+=devices.length;diagnostics.failures+=devices.length;continue;}
  for(const row of devices){
   diagnostics.checked++;
   try{
    const event=milestone(t,q,row);
    if(event?.remove){await env.DB.prepare('DELETE FROM subscriptions WHERE id=?').bind(row.id).run();continue;}
    if(event){diagnostics.milestones++;const status=await send(env,row,event);if(status!==null)diagnostics.providerStatus=status;}
   }catch{diagnostics.failures++;}
  }
 }
 return diagnostics;
}
export default {
 async fetch(request,env,ctx){
  try{
   const pilot=await devicePilot(request,env,ctx,body,limit);if(pilot)return pilot;
   if(request.headers.get('Origin')!==new URL(env.SITE_ROOT).origin)fail(403,'Origin not allowed.');
   if(request.method==='OPTIONS')return json(env,request,{},200);
   if(request.method!=='POST')fail(405,'Method not allowed.');
   if(env.ENABLED!=='true'||!env.VAPID_PUBLIC_KEY||!env.VAPID_PRIVATE_KEY)fail(503,'Notification pilot is disabled.');
   const path=new URL(request.url).pathname,ip=request.headers.get('CF-Connecting-IP');if(!ip)fail(503,'Service unavailable.');
   const b=await body(request);
   if(!b||typeof b!=='object')fail(400,'Invalid request.');
   if(path==='/subscribe'||path==='/unsubscribe'){
    await limit(env.REGISTER_LIMIT,ip);
    return json(env,request,path==='/subscribe'?await subscribe(env,b):await unsubscribe(env,b));
   }
   if(path==='/signal'){
    if(!validId(b.hospital)||!validQueueId(b.queue)||(b.ticketHint!==undefined&&!validId(b.ticketHint)))fail(400,'Invalid queue.');
    if(!queueTestAllowed(env,b.hospital))fail(403,'Hospital not included in the test.');
    const token=request.headers.get('Authorization')?.match(/^Bearer (\S{20,4096})$/)?.[1];if(!token)fail(401,'Sign in required.');
    await limit(env.SIGNAL_LIMIT,ip);
    // This is a member-only document. Firestore validates the Firebase token,
    // email verification and active membership using the existing rules.
    await reserveReads(env,1);
    const control=await readDoc(env,'hospitals/'+b.hospital+'/controls/'+b.queue,['activeId'],token);
    if(!control)fail(403,'Access denied.');
    if(env.QUEUE_TEST_ONLY==='true'){const diagnostics=await reconcile(env,b.hospital,b.queue,b.ticketHint);return json(env,request,{ok:true,diagnostics},202);}
    ctx.waitUntil(reconcile(env,b.hospital,b.queue,b.ticketHint).catch(()=>{}));
    return json(env,request,{ok:true},202);
   }
   fail(404,'Not found.');
  }catch(e){return json(env,request,{ok:false,message:e instanceof Fault?e.message:'Notification service unavailable.'},e instanceof Fault?e.status:503);}
 },
 async scheduled(event,env,ctx){if(env.DB)ctx.waitUntil((async()=>{
  await env.DB.prepare('DELETE FROM subscriptions WHERE expires<=?').bind(Date.now()).run();
  await env.DB.prepare('DELETE FROM notification_read_budget WHERE day<?').bind(budgetDay(new Date(Date.now()-2*86400000))).run();
 })());}
};
