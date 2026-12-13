import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes,createECDH} from 'node:crypto';
import {dayKey} from '../policy.js';
import worker,{CAP,DAILY_READ_BUDGET} from '../worker.js';

const H='H'.repeat(20),T='T'.repeat(20),D='D'.repeat(20),Q='general-opd',origin='https://test.example';
const token='synthetic-token-for-a-staff-member';
const endpoint='https://fcm.googleapis.com/fcm/send/synthetic';
function encode(v){
 if(v===null)return {nullValue:null};
 if(typeof v==='string')return {stringValue:v};
 if(typeof v==='boolean')return {booleanValue:v};
 if(typeof v==='number')return {integerValue:String(v)};
 if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
 return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,value])=>[k,encode(value)]))}};
}
function firestore(v){return Response.json({fields:encode(v).mapValue.fields});}
test('restricted queue integration: auth, subscription, real SQL claims, near/call/recall and cleanup',async()=>{
 const sql=new DatabaseSync(':memory:');
 for(const path of ['schema.sql','queue-test-schema.sql'])sql.exec(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
 const DB={prepare(query){return {bind(...args){return {run:async()=>({meta:sql.prepare(query).run(...args)}),all:async()=>({results:sql.prepare(query).all(...args)})};}};}};
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const env={DB,ENABLED:'true',QUEUE_TEST_ONLY:'true',QUEUE_TEST_HOSPITAL:H,QUEUE_TEST_TICKET:T,QUEUE_TEST_EXPIRES:String(Date.now()+600000),SITE_ROOT:origin+'/TurnAhead/',FIREBASE_PROJECT:'synthetic-test',VAPID_SUBJECT:origin+'/',VAPID_PUBLIC_KEY:Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url'),VAPID_PRIVATE_KEY:(await crypto.subtle.exportKey('jwk',pair.privateKey)).d,REGISTER_LIMIT:{limit:async()=>({success:true})},SIGNAL_LIMIT:{limit:async()=>({success:true})}};
 const device=createECDH('prime256v1');device.generateKeys();
 const subscription={endpoint,keys:{p256dh:device.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};
 const today=dayKey();
 let ticket={status:'waiting',dayKey:today,queueId:Q,doctorId:D,number:4,recallCount:0};
 let queue={dayKey:today,paused:false,lanes:{[D]:{waitingNumbers:[1,2,3,4],active:null,paused:false}}};
 let sends=0,reads=0,providerStatus=201;
 const extraTickets=new Map(),extraQueues=new Map();
 const original=globalThis.fetch;
 globalThis.fetch=async(input,init)=>{
  const url=new URL(input);if(url.hostname==='fcm.googleapis.com'){
   assert.ok(url.href.startsWith('https://fcm.googleapis.com/fcm/send/synthetic'));assert.equal(init.method,'POST');assert.equal(init.redirect,'error');assert.equal(init.headers.get('content-encoding'),'aes128gcm');assert.ok(init.body.byteLength>0);sends++;return new Response(null,{status:providerStatus});
  }
  assert.equal(url.hostname,'firestore.googleapis.com');assert.match(url.pathname,/projects\/synthetic-test\/databases/);
  assert.ok(url.searchParams.has('mask.fieldPaths'));reads++;
  if(url.pathname.includes('/controls/'))return init.headers.Authorization==='Bearer '+token?firestore({activeId:null}):new Response(null,{status:403});
  if(url.pathname.endsWith('/tickets/'+T))return firestore(ticket);
  if(url.pathname.endsWith('/queues/'+Q))return firestore(queue);
  const id=url.pathname.split('/').at(-1);
  if(url.pathname.includes('/tickets/')&&extraTickets.has(id))return firestore(extraTickets.get(id));
  if(url.pathname.includes('/queues/')&&extraQueues.has(id))return firestore(extraQueues.get(id));
  throw Error('Unexpected Firestore path');
 };
 const request=async(path,data,auth,customEnv=env)=>{
  const work=[];const headers={Origin:origin,'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.1'};
  if(auth)headers.Authorization='Bearer '+auth;
  const r=await worker.fetch(new Request('https://worker.example'+path,{method:'POST',headers,body:JSON.stringify(data)}),customEnv,{waitUntil:p=>work.push(p)});
  await Promise.all(work);return r;
 };
 const subscribe=()=>request('/subscribe',{hospital:H,ticket:T,subscription});
 const signal=()=>request('/signal',{hospital:H,queue:Q},token);
 const results=()=>sql.prepare('SELECT kind,phase,last_status FROM queue_test_results ORDER BY kind,phase').all().map(x=>({...x}));
 try{
  assert.equal((await request('/subscribe',{hospital:H,ticket:'X'.repeat(20),subscription})).status,403);
  assert.equal((await request('/subscribe',{hospital:H,ticket:T,subscription},null,{...env,QUEUE_TEST_EXPIRES:'1'})).status,403);
  assert.equal((await request('/subscribe',{hospital:H,ticket:T,subscription},null,{...env,QUEUE_TEST_ONLY:undefined})).status,403);
  assert.equal((await request('/subscribe',{hospital:H,ticket:T,subscription},null,{...env,QUEUE_TEST_ONLY:'invalid'})).status,403);
  assert.equal(reads,0);
  assert.equal((await subscribe()).status,200);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions').get().n,1);
  assert.equal((await request('/signal',{hospital:H,queue:Q})).status,401);
  assert.equal((await request('/signal',{hospital:H,queue:Q},'invalid-token-that-is-long-enough')).status,403);
  assert.equal((await request('/signal',{hospital:'X'.repeat(20),queue:Q},token)).status,403);
  assert.equal((await signal()).status,202);assert.equal(sends,0);
  queue.lanes[D].waitingNumbers=[2,3,4];
  const nearResult=await signal();assert.equal(nearResult.status,202);assert.deepEqual((await nearResult.json()).diagnostics,{checked:1,milestones:1,providerStatus:201,failures:0});assert.equal(sends,1);
  await signal();assert.equal(sends,1);
  assert.equal((await subscribe()).status,200);await signal();assert.equal(sends,1);
  ticket.status='called';await signal();await signal();assert.equal(sends,2);
  ticket.status='skipped';await signal();assert.equal(sends,2);
  ticket.status='waiting';ticket.recallCount=1;
  queue.lanes[D].waitingNumbers=[4];await signal();assert.equal(sends,3);
  await signal();assert.equal(sends,4);await signal();assert.equal(sends,4);
  ticket.status='called';await signal();assert.equal(sends,5);
  assert.deepEqual(results(),[{kind:'called',phase:0,last_status:201},{kind:'called',phase:1,last_status:201},{kind:'near',phase:0,last_status:201},{kind:'near',phase:1,last_status:201},{kind:'recall',phase:1,last_status:201}]);
  ticket.status='completed';await signal();assert.equal(sends,5);assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions').get().n,0);
  assert.equal((await subscribe()).status,409);
  ticket.status='waiting';ticket.recallCount=2;await subscribe();providerStatus=410;ticket.status='called';await signal();
  assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions').get().n,0);
  assert.equal(results().find(x=>x.kind==='called'&&x.phase===2).last_status,410);
  // Production-mode behavior is exercised entirely in synthetic fixtures, not the live environment.
  const live={...env,QUEUE_TEST_ONLY:'false'},other='Q'.repeat(20),otherTicket='U'.repeat(20);
  providerStatus=201;ticket={status:'waiting',dayKey:today,queueId:Q,doctorId:D,number:4,recallCount:0};
  queue={dayKey:today,paused:false,lanes:{[D]:{waitingNumbers:[4],active:null,paused:false}}};
  const otherState={...ticket,queueId:other};extraTickets.set(otherTicket,otherState);extraQueues.set(other,queue);
  const register=(id,i)=>request('/subscribe',{hospital:H,ticket:id,subscription:{...subscription,endpoint:endpoint+'-'+i}},null,live);
  const liveSignal=(queueId,fields={})=>request('/signal',{hospital:H,queue:queueId,...fields},token,live);
  assert.equal(CAP,12);
  const registrations=await Promise.all(Array.from({length:CAP},(_,i)=>register(i<8?T:otherTicket,i)));
  assert.ok(registrations.every(r=>r.status===200));assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions').get().n,CAP);
  const overflow=await Promise.all([register(T,20),register(otherTicket,21)]);
  assert.ok(overflow.every(r=>r.status===429));assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions').get().n,CAP);
  assert.equal((await register(T,0)).status,200); // existing device can renew at capacity
  let beforeReads=reads,beforeSends=sends;
  assert.equal((await liveSignal(Q)).status,202);
  assert.equal(reads-beforeReads,3); // control + one shared ticket + one shared queue
  assert.equal(sends-beforeSends,8);
  beforeReads=reads;beforeSends=sends;
  await liveSignal(Q);assert.equal(reads-beforeReads,2);assert.equal(sends,beforeSends);
  beforeReads=reads;beforeSends=sends;
  await Promise.all([liveSignal(other),liveSignal(other)]);assert.equal(sends-beforeSends,4); // atomic claims
  assert.ok(reads-beforeReads<=6);
  ticket.status='called';beforeSends=sends;await liveSignal(Q);assert.equal(sends-beforeSends,8);
  ticket.status='completed';await liveSignal(Q);assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions').get().n,4);
  // A transfer hint selects the changed ticket even if the stored department is stale.
  otherState.queueId=Q;await liveSignal(Q,{ticketHint:otherTicket});
  assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions WHERE queue_id=?').get(Q).n,4);
  // Scheduled cleanup removes expired rows without reading Firebase.
  sql.prepare('UPDATE subscriptions SET expires=? WHERE ticket=?').run(Date.now()-1,otherTicket);
  const cleanup=[];beforeReads=reads;await worker.scheduled({},live,{waitUntil:p=>cleanup.push(p)});await Promise.all(cleanup);
  assert.equal(reads,beforeReads);assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions').get().n,0);
  // Worst-case capacity: each device belongs to a different ticket, with concurrent registration at the boundary.
  const ids=Array.from({length:CAP+1},(_,i)=>String(i+10).padStart(20,'Z'));
  for(const id of ids)extraTickets.set(id,{...ticket,status:'waiting',queueId:Q,recallCount:0,number:4});
  const capacityResults=await Promise.all(ids.map((id,i)=>register(id,100+i)));
  assert.equal(capacityResults.filter(r=>r.status===200).length,CAP);assert.equal(capacityResults.filter(r=>r.status===429).length,1);
  beforeReads=reads;beforeSends=sends;await liveSignal(Q);
  assert.equal(reads-beforeReads,CAP+2);assert.equal(sends-beforeSends,CAP);
  for(const id of ids)extraTickets.get(id).status='completed';
  beforeReads=reads;await liveSignal(Q);assert.equal(reads-beforeReads,CAP+1);
  assert.equal(sql.prepare('SELECT count(*) AS n FROM subscriptions').get().n,0);
  sql.prepare('UPDATE notification_read_budget SET reserved=?').run(DAILY_READ_BUDGET);
  beforeReads=reads;assert.equal((await register(T,30)).status,429);assert.equal((await liveSignal(Q)).status,429);assert.equal(reads,beforeReads);

 }finally{globalThis.fetch=original;sql.close();}
});
