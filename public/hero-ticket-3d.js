'use strict';
// A homepage-only progressive enhancement. No rendering loop while idle.
(function interactiveQueueTicket(){
 const ticket=document.querySelector('[data-ticket-3d]');
 if(!ticket||!window.PointerEvent||!window.CSS?.supports('transform-style','preserve-3d'))return;
 const rotor=ticket.querySelector('.ticket-rotor');
 const controls=document.querySelector('.ticket-3d-controls');
 const reset=controls?.querySelector('[data-ticket-reset]');
 if(!rotor||!controls||!reset)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 let x=0,y=0,tx=0,ty=0,frame=0,last=0,drag=null;
 const distance=a=>Math.abs(a-Math.round(a/360)*360);
 const syncControl=()=>{
  const hidden=distance(x)+distance(y)<.04&&distance(tx)+distance(ty)<.04;
  if(hidden&&document.activeElement===reset)ticket.focus({preventScroll:true});
  controls.hidden=hidden;
 };
 const draw=()=>{rotor.style.transform='rotateX('+x.toFixed(3)+'deg) rotateY('+y.toFixed(3)+'deg)';syncControl();};
 function cancel(){if(frame)cancelAnimationFrame(frame);frame=0;last=0;}
 function tick(now){
  frame=0;
  const dt=last?Math.min(50,now-last):16.7;last=now;
  const k=1-Math.exp(-dt/55);
  x+=(tx-x)*k;y+=(ty-y)*k;
  if(Math.abs(tx-x)+Math.abs(ty-y)<.04){x=tx;y=ty;draw();last=0;return;}
  draw();frame=requestAnimationFrame(tick);
 }
 function move(){
  syncControl();
  if(reduced.matches){cancel();x=tx;y=ty;draw();return;}
  if(!frame){last=0;frame=requestAnimationFrame(tick);}
 }
 function normalize(){if(Math.abs(tx)>3600){const n=Math.trunc(tx/360)*360;tx-=n;x-=n;}if(Math.abs(ty)>3600){const n=Math.trunc(ty/360)*360;ty-=n;y-=n;}}
 function end(event){
  if(!drag||(event&&event.pointerId!==drag.id))return;
  const id=drag.id;drag=null;ticket.classList.remove('is-dragging');
  if(ticket.hasPointerCapture(id))ticket.releasePointerCapture(id);
 }
 function home(){end();tx=Math.round(x/360)*360;ty=Math.round(y/360)*360;move();}
 ticket.classList.add('ticket-interactive');
 ticket.tabIndex=0;
 ticket.setAttribute('role','group');
 ticket.setAttribute('aria-label','Interactive sample queue ticket');
 ticket.setAttribute('aria-describedby','ticket-3d-help');
 controls.hidden=true;
 ticket.addEventListener('pointerdown',event=>{
  if(drag||!event.isPrimary||event.button!==0)return;
  drag={id:event.pointerId,x:event.clientX,y:event.clientY};
  ticket.setPointerCapture(event.pointerId);
  ticket.classList.add('is-dragging');
  // A pointer drag should not produce a keyboard focus ring.
  if(document.activeElement===ticket)ticket.blur();
  event.preventDefault();
 });
 ticket.addEventListener('pointermove',event=>{
  if(!drag||event.pointerId!==drag.id)return;
  const sensitivity=180/Math.max(180,ticket.offsetWidth);
  ty+=(event.clientX-drag.x)*sensitivity;
  tx-=(event.clientY-drag.y)*sensitivity;
  drag.x=event.clientX;drag.y=event.clientY;normalize();move();
 });
 for(const type of ['pointerup','pointercancel','lostpointercapture'])ticket.addEventListener(type,end);
 ticket.addEventListener('keydown',event=>{
  const step=15;
  switch(event.key){
   case 'ArrowLeft':ty-=step;break;
   case 'ArrowRight':ty+=step;break;
   case 'ArrowUp':tx-=step;break;
   case 'ArrowDown':tx+=step;break;
   case 'Home':case 'Escape':event.preventDefault();home();return;
   default:return;
  }
  event.preventDefault();normalize();move();
 });
 reset.addEventListener('click',home);
 reduced.addEventListener?.('change',()=>{cancel();x=tx;y=ty;draw();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden){end();cancel();x=tx;y=ty;draw();}});
 window.addEventListener('pagehide',()=>{end();cancel();});
})();
