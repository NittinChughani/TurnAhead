import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

// Execute the production loader with only its Firestore transport substituted.
// Real date validation, pagination, projections, scheduling and limits stay intact.
const source=readFileSync(new URL('../public/analytics-store.js',import.meta.url),'utf8');
const engine=new URL('../public/analytics-engine.js',import.meta.url).href;
const queue=new URL('../public/queue-engine.js',import.meta.url).href;
const mock=`
const db={},app={};
const collection=(_db,...path)=>path.join('/');
const query=(path,...clauses)=>({path,clauses});
const where=(...args)=>({where:args}),orderBy=key=>({orderBy:key}),limit=n=>({limit:n}),startAfter=doc=>({cursor:doc.id});
let transport;
export function configure(fn){transport=fn;}
const getDocsFromServer=q=>transport(q);
`;
const transformed=source.replace(/^import .*firebase-firestore\.js';$/m,mock)
 .replace(/^import \{db,app\} from .*;$/m,'')
 .replace('./queue-engine.js',queue).replace('./analytics-engine.js?v=3.1.0',engine);
const {loadAnalytics,configure}=await import('data:text/javascript;base64,'+Buffer.from(transformed).toString('base64'));
const end='2026-01-07';
const doc=(id,data={})=>({id,data:()=>data});
const snap=docs=>({docs,size:docs.length});
const ticket=(id,day=end)=>doc(id,{dayKey:day,queueName:id,status:'completed',patientName:'Private'});
const dept=Array.from({length:5},(_,i)=>doc('q'+i));
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};};
const tick=()=>new Promise(setImmediate);
function harness(handler){
 let active=0,peak=0;const calls=[];
 configure(async q=>{calls.push(q);peak=Math.max(peak,++active);try{return await handler(q);}finally{active--;}});
 return {calls,get active(){return active;},get peak(){return peak;}};
}
const kind=q=>q.path.split('/').at(-1);
const cursor=q=>q.clauses.find(c=>c.cursor)?.cursor;
test('metadata and feedback overlap, archive concurrency is bounded, and result order is stable',async()=>{
 const metadata=deferred(),feedback=deferred(),first=deferred(),third=deferred();
 const h=harness(q=>{
  if(kind(q)==='queues')return metadata.promise.then(()=>snap(dept));
  if(kind(q)==='history')return metadata.promise.then(()=>snap([doc(end)]));
  if(kind(q)==='feedback')return feedback.promise;
  const id=q.path.split('/').at(-2);
  if(id==='q0')return first.promise;
  if(id==='q2')return third.promise;
  return snap([ticket(id)]);
 });
 const progress=[];const task=loadAnalytics('hospital',end,7,m=>progress.push(m));
 await tick();
 assert.deepEqual(h.calls.map(kind),['queues','history','feedback']);
 assert.equal(h.active,3);
 metadata.resolve();await tick();
 assert.equal(h.peak,4);
 assert.equal(h.calls.filter(q=>kind(q)==='records').length,5);
 third.resolve(snap([ticket('q2')]));first.resolve(snap([ticket('q0')]));
 feedback.resolve(snap([doc('f',{rating:4,createdAt:{toDate:()=>new Date(end+'T12:00:00+05:00')},note:'Private'})]));
 const r=await task;
 assert.deepEqual(r.records.map(t=>t.queueName),['q0','q1','q2','q3','q4']);
 assert.deepEqual(r.feedback,[{rating:4,day:end}]);
 assert.equal(h.active,0);assert.equal(h.peak,4);assert.equal(progress.length,5);
 assert.ok(r.records.every(t=>!Object.hasOwn(t,'patientName')));
});
test('basic reports skip feedback and can use four archive lanes; pagination uses the previous page cursor',async()=>{
 const gate=deferred();
 const h=harness(async q=>{
  if(kind(q)==='queues')return snap(dept);
  if(kind(q)==='history')return snap([doc(end)]);
  assert.equal(kind(q),'records');
  const id=q.path.split('/').at(-2);
  if(!cursor(q)){await gate.promise;return id==='q0'?snap(Array.from({length:100},(_,i)=>ticket('r'+i))):snap([ticket(id)]);}
  assert.equal(id,'q0');assert.equal(cursor(q),'r99');return snap([ticket('r100')]);
 });
 const task=loadAnalytics('hospital',end,1,()=>{},()=>false,{advanced:false,managed:false});
 await tick();assert.equal(h.active,4);gate.resolve();
 const r=await task;
 assert.equal(r.records.length,105);assert.equal(r.records[100].queueName,'r100');assert.deepEqual(r.feedback,[]);
 assert.equal(h.peak,4);assert.equal(h.calls.filter(q=>kind(q)==='feedback').length,0);
});
test('cancellation drains started reads without starting queued reads or publishing progress',async()=>{
 const gate=deferred();let cancelled=false,progress=0;
 const h=harness(q=>kind(q)==='queues'?snap(dept):kind(q)==='history'?snap([doc(end)]):gate.promise);
 const task=loadAnalytics('hospital',end,1,()=>progress++,()=>cancelled,{advanced:false});
 const rejection=assert.rejects(task,/Report cancelled/);
 await tick();assert.equal(h.active,4);cancelled=true;gate.resolve(snap([ticket('r')]));
 await rejection;assert.equal(h.active,0);assert.equal(h.calls.length,6);assert.equal(progress,0);
});
test('one failed read stops pagination and queued work and rejects the complete report',async()=>{
 const failed=deferred(),other=deferred();let progress=0;
 const h=harness(q=>kind(q)==='queues'?snap(dept):kind(q)==='history'?snap([doc(end)]):q.path.includes('/q0/')?failed.promise:other.promise);
 const task=loadAnalytics('hospital',end,1,()=>progress++,()=>false,{advanced:false});
 const rejection=assert.rejects(task,/permission denied/);
 await tick();failed.reject(Error('permission denied'));await tick();
 assert.equal(h.active,3);
 other.resolve(snap(Array.from({length:100},(_,i)=>ticket('r'+i))));
 await rejection;assert.equal(h.active,0);assert.equal(h.calls.length,6);assert.equal(progress,0);
});
test('oversized archive fan-out is rejected before issuing unnecessary archive queries',async()=>{
 const h=harness(q=>kind(q)==='queues'?snap(Array.from({length:500},(_,i)=>doc('q'+i))):snap([doc(end)]));
 await assert.rejects(loadAnalytics('hospital',end,1,()=>{},()=>false,{advanced:false}),/query limit/);
 assert.equal(h.calls.length,2);
});
test('the 10,000-record limit is shared across concurrent workers',async()=>{
 const h=harness(q=>{
  if(kind(q)==='queues')return snap(dept);
  if(kind(q)==='history')return snap([doc(end)]);
  const offset=cursor(q)?Number(cursor(q).slice(1))+1:0;
  return snap(Array.from({length:100},(_,i)=>ticket('r'+(offset+i))));
 });
 await assert.rejects(loadAnalytics('hospital',end,1,()=>{},()=>false,{advanced:false}),/10,000 records/);
 assert.equal(h.active,0);assert.ok(h.peak<=4);
});
test('the 500-query limit includes metadata and all pagination across workers',async()=>{
 const h=harness(q=>{
  if(kind(q)==='queues')return snap(Array.from({length:498},(_,i)=>doc('q'+i)));
  if(kind(q)==='history')return snap([doc(end)]);
  return q.path.includes('/q0/')&&!cursor(q)?snap(Array.from({length:100},(_,i)=>ticket('r'+i))):snap([]);
 });
 await assert.rejects(loadAnalytics('hospital',end,1,()=>{},()=>false,{advanced:false}),/query limit/);
 assert.equal(h.calls.length,500);assert.equal(h.active,0);
});
