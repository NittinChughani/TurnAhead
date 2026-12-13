import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {safeEndpoint,validSubscription,milestone,notificationText,dayKey} from '../notifications/policy.js';
const today='2026-12-13',row={near_phase:-1,called_phase:-1,recall_phase:0};
const t={dayKey:today,status:'waiting',doctorId:'doctor',number:4,recallCount:0};
const queue={dayKey:today,paused:false,lanes:{doctor:{waitingNumbers:[2,3,4],active:null,paused:false}}};
test('notification pilot derives milestones from authoritative queue state',()=>{
 assert.deepEqual(milestone(t,queue,row,today),{kind:'near',phase:0});
 assert.equal(milestone(t,queue,{...row,near_phase:0},today),null);
 assert.equal(milestone(t,{...queue,paused:true},row,today),null);
 assert.equal(milestone(t,{...queue,lanes:{doctor:{waitingNumbers:[1,2,3,4]}}},row,today),null);
 assert.deepEqual(milestone({...t,status:'called'},null,row,today),{kind:'called',phase:0});
 assert.equal(milestone({...t,status:'called'},null,{...row,called_phase:0},today),null);
 assert.deepEqual(milestone({...t,recallCount:1},queue,row,today),{kind:'recall',phase:1});
 assert.deepEqual(milestone({...t,status:'completed'},null,row,today),{remove:true});
 assert.deepEqual(milestone({...t,dayKey:'2026-12-12'},null,row,today),{remove:true});
 assert.equal(milestone({...t,status:'skipped'},null,row,today),null);
 assert.equal(dayKey(new Date('2026-12-12T19:00:00Z')),today);
});
test('push registrations reject arbitrary hosts and malformed keys',()=>{
 for(const url of ['http://fcm.googleapis.com/fcm/send/x','https://fcm.googleapis.com.evil.example/x','https://localhost/x','https://user@fcm.googleapis.com/x','https://fcm.googleapis.com:8443/x','https://127.0.0.1/x','https://push.apple.com.evil.example/x'])assert.equal(safeEndpoint(url),false,url);
 const endpoint='https://fcm.googleapis.com/fcm/send/sample';
 assert.equal(safeEndpoint(endpoint),true);
 assert.equal(safeEndpoint('https://web.push.apple.com/sample'),true);
 assert.equal(validSubscription({endpoint,keys:{p256dh:'A'.repeat(87),auth:'A'.repeat(22)}}),true);
 assert.equal(validSubscription({endpoint,keys:{p256dh:'bad',auth:'bad'}}),false);
});
test('service worker renders only fixed private-safe notifications and validates clicks',async()=>{
 const handlers={},shown=[],opened=[];let pending;
 const self={addEventListener:(k,f)=>handlers[k]=f,registration:{scope:'https://example.test/TurnAhead/',showNotification:async(title,options)=>shown.push({title,options})},clients:{matchAll:async()=>[],openWindow:async u=>opened.push(u)}};
 runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self,URL,Number});
 const hospital='A'.repeat(20),ticket='B'.repeat(20);
 const push=data=>handlers.push({data:{json:()=>data},waitUntil:p=>pending=p});
 push({kind:'called',hospital,ticket,phase:0,title:'Untrusted title',body:'Untrusted body'});await pending;
 assert.equal(shown.length,1);assert.equal(shown[0].title,"TurnAhead · It's your turn!");
 assert.equal(shown[0].options.body,notificationText.called[1]);
 assert.match(shown[0].options.data.url,/track\.html\?hospital=/);
 push({kind:'unknown',hospital,ticket,phase:0});assert.equal(shown.length,1);
 const click=url=>handlers.notificationclick({notification:{close(){},data:{url}},waitUntil:p=>pending=p});
 click('https://evil.example/track.html?hospital='+hospital+'&ticket='+ticket);assert.equal(opened.length,0);
 click(shown[0].options.data.url);await pending;assert.equal(opened[0],shown[0].options.data.url);
});
test('public rollout is explicit, test controls are disabled and queue signals never await delivery',()=>{
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 assert.match(read('public/push-config.js'),/enabled:true/);
 assert.match(read('public/push-config.js'),/pilotEnabled:false/);
 assert.match(read('notifications/wrangler.staging.jsonc'),/"QUEUE_TEST_ONLY": "false"/);
 assert.match(read('notifications/wrangler.staging.jsonc'),/"PILOT_TEST_ENABLED": "false"/);
 assert.match(read('notifications/wrangler.example.jsonc'),/"ENABLED": "false"/);
 assert.match(read('public/desk.js'),/signalQueueChange\(auth.currentUser,hid,id,reportPushTest\)/);
 assert.doesNotMatch(read('public/desk.js'),/await signalQueueChange/);
 assert.doesNotMatch(read('notifications/worker.js'),/patientName|doctorName/);
});

test('recall notification remains distinct and re-alerts after a missed call',async()=>{
 const handlers={},shown=new Map(),closed=[];let pending;
 const self={addEventListener:(k,f)=>handlers[k]=f,registration:{scope:'https://example.test/TurnAhead/',getNotifications:async({tag})=>shown.has(tag)?[{data:shown.get(tag).data,close(){closed.push(tag);shown.delete(tag);}}]:[],showNotification:async(title,options)=>shown.set(options.tag,{title,...options})}};
 runInNewContext(readFileSync(new URL('../public/sw.js',import.meta.url),'utf8'),{self,URL,Number});
 const hospital='A'.repeat(20),ticket='B'.repeat(20),turnTag='ta-turn-'+ticket,recallTag='ta-recall-'+ticket;
 const push=async(kind,phase)=>{handlers.push({data:{json:()=>({kind,phase,hospital,ticket})},waitUntil:p=>pending=p});await pending;};
 await push('called',0);assert.equal(shown.get(turnTag).renotify,true);
 await push('recall',1);assert.deepEqual(closed,[turnTag]);assert.equal(shown.get(recallTag).renotify,true);assert.match(shown.get(recallTag).title,/recalled/);
 await push('near',1);await push('called',1);assert.equal(shown.size,2);assert.match(shown.get(recallTag).title,/recalled/);assert.equal(shown.get(turnTag).data.phase,1);
 await push('recall',1);assert.equal(shown.has(turnTag),true);
});

test('patient notifications are accessible from the navbar without the extra card',()=>{
 const html=readFileSync(new URL('../public/track.html',import.meta.url),'utf8');
 const js=readFileSync(new URL('../public/track.js',import.meta.url),'utf8');
 const css=readFileSync(new URL('../public/patient-ticket.css',import.meta.url),'utf8');
 const nav=html.match(/<nav class="nav shell">[\s\S]*?<\/nav>/)[0];
 assert.match(nav,/id="patient-alert-toggle"[\s\S]*?data-theme-toggle/);
 assert.match(nav,/aria-haspopup="dialog"/);
 assert.doesNotMatch(html,/GOOD TO KNOW|data-i18n="goodToKnow"/);
 assert.match(html,/<dialog id="patient-alert-dialog"[\s\S]*?id="enable-alerts"[\s\S]*?id="disable-push"/);
 assert.match(js,/alertDialog\.showModal\(\)/);
 assert.match(js,/alertDialog\.close\(\)/);
 assert.match(js,/await registerTurnPush\(hospitalId,ticketId\)/);
 assert.match(js,/await disableTurnPush\(hospitalId,ticketId\)/);
 assert.match(css,/\.patient-alert-dialog:not\(\[open\]\)\{display:none\}/);
 for(const file of ['public/index.html','public/desk.html','public/admin.html','public/board.html'])assert.doesNotMatch(readFileSync(new URL('../'+file,import.meta.url),'utf8'),/id="patient-alert-toggle"/);
});
