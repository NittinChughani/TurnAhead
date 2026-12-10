import test from 'node:test';
import assert from 'node:assert/strict';
import {dayKey,initialQueue,needsQueueMaintenance,maintenanceCandidates} from '../public/queue-engine.js';
import {singleFlight} from '../public/reliability.js';
test('Pakistan day keys are stable around midnight and do not depend on locale output order',()=>{
 assert.equal(dayKey(new Date('2026-12-10T18:59:59Z')),'2026-12-10');
 assert.equal(dayKey(new Date('2026-12-10T19:00:00Z')),'2026-12-11');
});
test('maintenance selects only stale queues or untouched old prefixes',()=>{
 const day='2026-12-10',q=initialQueue('General OPD','GEN',day,1);
 assert.equal(needsQueueMaintenance(q,day),false);
 assert.equal(needsQueueMaintenance({...q,dayKey:'2026-12-09'},day),true);
 assert.equal(needsQueueMaintenance({...q,prefix:'A'},day),true);
 assert.equal(needsQueueMaintenance({...q,prefix:'A',lastNumber:1},day),false);
});
test('concurrent maintenance shares work, while other keys and retries remain independent',async()=>{
 const run=singleFlight();let calls=0;
 const work=async()=>++calls;
 const a=run('a',work),b=run('a',work);assert.equal(a,b);assert.equal(await a,1);
 assert.equal(await run('a',work),2);assert.equal(await run('b',work),3);
 await assert.rejects(run('a',async()=>{throw Error('offline')}));assert.equal(await run('a',work),4);
});

test('confirmed live queue list needs no maintenance for current queues; stale IDs remain eligible',()=>{const day='2026-12-10',q={id:'a',...initialQueue('General OPD','GEN',day,1)},stale={...q,id:'b',dayKey:'2026-12-09'};assert.deepEqual(maintenanceCandidates([q],day),[]);assert.deepEqual(maintenanceCandidates([q,stale],day).map(q=>q.id),['b']);});
