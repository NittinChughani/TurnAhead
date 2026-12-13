/* Installability and opt-in Web Push. NEVER cache ticket pages or queue data. */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',()=>{});
const validId=s=>typeof s==='string'&&/^[A-Za-z0-9]{20}$/.test(s);
const messages={
 near:['Almost your turn','Please be ready. Open TurnAhead for your queue details.'],
 called:["It's your turn!",'Open TurnAhead for your queue details.'],
 recall:["You've been recalled",'Your ticket has returned to the queue. Open TurnAhead for details.']
};
self.addEventListener('push',event=>{
 let data;try{data=event.data?.json();}catch{return;}
 if(!data||!Object.prototype.hasOwnProperty.call(messages,data.kind)||!validId(data.hospital)||!validId(data.ticket)||!Number.isSafeInteger(data.phase)||data.phase<0)return;
 const [title,body]=messages[data.kind];
 const url=new URL('track.html',self.registration.scope);
 url.searchParams.set('hospital',data.hospital);url.searchParams.set('ticket',data.ticket);
 // Recall is a distinct event: never let a following near/called alert replace it.
 const turnTag='ta-turn-'+data.ticket,recallTag='ta-recall-'+data.ticket;
 event.waitUntil((async()=>{
  if(data.kind==='recall'&&typeof self.registration.getNotifications==='function'){
   // Close only stale turn alerts from earlier phases, not a new call.
   try{
    for(const n of await self.registration.getNotifications({tag:turnTag})){
     if(!Number.isSafeInteger(n.data?.phase)||n.data.phase<data.phase)n.close();
    }
   }catch{/* Failure to clear an older alert must not prevent the recall. */}
  }
  await self.registration.showNotification('TurnAhead · '+title,{body,icon:new URL('assets/favicon.png',self.registration.scope).href,tag:data.kind==='recall'?recallTag:turnTag,renotify:data.kind!=='near',data:{url:url.href,phase:data.phase}});
 })());
});
self.addEventListener('notificationclick',event=>{
 event.notification.close();let url;
 try{url=new URL(event.notification.data?.url);}catch{return;}
 const expected=new URL('track.html',self.registration.scope);
 if(url.origin!==expected.origin||url.pathname!==expected.pathname||!validId(url.searchParams.get('hospital'))||!validId(url.searchParams.get('ticket')))return;
 event.waitUntil(self.clients.matchAll({type:'window',includeUncontrolled:true}).then(async pages=>{
  const matched=pages.find(p=>p.url===url.href);return matched?matched.focus():self.clients.openWindow(url.href);
 }));
});
