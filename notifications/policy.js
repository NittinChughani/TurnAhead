export const validId=value=>typeof value==='string'&&/^[A-Za-z0-9]{20}$/.test(value);
export const validQueueId=value=>value==='general-opd'||validId(value);
export function dayKey(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Karachi',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const get=type=>parts.find(p=>p.type===type).value;
 return get('year')+'-'+get('month')+'-'+get('day');
}
export function safeEndpoint(value){
 if(typeof value!=='string'||value.length>2048)return false;
 try{
  const u=new URL(value);
  return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash&&u.pathname.length>1&&
   (['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com','wns.windows.com'].includes(u.hostname)||
    u.hostname.endsWith('.push.apple.com')||u.hostname.endsWith('.notify.windows.com'));
 }catch{return false;}
}
export function validSubscription(s){
 return !!s&&safeEndpoint(s.endpoint)&&typeof s.keys?.p256dh==='string'&&/^[A-Za-z0-9_-]{87}$/.test(s.keys.p256dh)&&
  typeof s.keys?.auth==='string'&&/^[A-Za-z0-9_-]{22}$/.test(s.keys.auth);
}
export function milestone(ticket,queue,row,today=dayKey()){
 if(!ticket||ticket.dayKey!==today||ticket.status==='completed')return {remove:true};
 const phase=Number(ticket.recallCount||0);
 if(!Number.isSafeInteger(phase)||phase<0)return null;
 if(ticket.status==='called'&&row.called_phase<phase)return {kind:'called',phase};
 if(ticket.status!=='waiting')return null;
 if(phase>0&&row.recall_phase<phase)return {kind:'recall',phase};
 const lane=queue?.lanes?.[ticket.doctorId];
 if(queue?.dayKey!==today||queue.paused||!lane||lane.paused||!Array.isArray(lane.waitingNumbers))return null;
 const index=lane.waitingNumbers.indexOf(ticket.number);
 if(index<0)return null;
 const ahead=index+(lane.active?1:0);
 if(ahead<=2&&row.near_phase<phase)return {kind:'near',phase};
 return null;
}
export const notificationText=Object.freeze({
 near:['Almost your turn','Please be ready. Open TurnAhead for your queue details.'],
 called:["It's your turn!",'Open TurnAhead for your queue details.'],
 recall:["You've been recalled",'Your ticket has returned to the queue. Open TurnAhead for details.']
});
