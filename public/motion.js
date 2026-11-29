'use strict';
// Presentation-only: no queue writes, no changed data, visibility, focus or control state.
(function turnAheadMotion(){
 const preference=matchMedia('(prefers-reduced-motion: reduce)'),print=matchMedia('print'),root=document.documentElement;
 const playing=new Map(),canMove=()=>!preference.matches&&!print.matches&&!document.hidden;
 const animate=(node,frames,duration)=>{
  if(!canMove()||!node||!node.isConnected||typeof node.animate!=='function'||!node.getClientRects().length)return;
  playing.get(node)?.cancel();
  const a=node.animate(frames,{duration,fill:'none',easing:'cubic-bezier(.22,1,.36,1)'});
  playing.set(node,a);
  const clear=()=>{if(playing.get(node)===a)playing.delete(node);};
  a.addEventListener('finish',clear,{once:true});a.addEventListener('cancel',clear,{once:true});
 };
 const stop=()=>{for(const a of playing.values())a.cancel();playing.clear();};
 const stopIfNeeded=()=>{if(!canMove())stop();};
 preference.addEventListener?.('change',stopIfNeeded);print.addEventListener?.('change',stopIfNeeded);
 document.addEventListener('visibilitychange',stopIfNeeded);window.addEventListener('beforeprint',stop);window.addEventListener('pagehide',stop);
 if('IntersectionObserver' in window&&document.body.classList.contains('marketing')){
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);animate(entry.target,[{translate:'0 12px'},{translate:'0 0'}],420);}
  },{threshold:.15});
  document.querySelectorAll('.step-card,.v33-feature,.feature-dashboard,.section-heading,.cta-box').forEach(n=>observer.observe(n));
  window.addEventListener('pagehide',()=>observer.disconnect(),{once:true});
 }
 const ids=['ahead-count','track-eta','track-serving','track-state','stat-waiting','stat-active','stat-completed','admin-waiting','admin-serving','admin-completed','admin-average'];
 if('MutationObserver' in window)for(const id of ids){
  const node=document.getElementById(id);if(!node)continue;
  let previous=node.textContent;
  const observer=new MutationObserver(()=>{
   const next=node.textContent;if(next===previous)return;previous=next;
   if(!next.trim()||next.trim()==='—')return;
   animate(node,[{translate:'0 4px',scale:'.985'},{translate:'0 0',scale:'1'}],220);
  });
  observer.observe(node,{childList:true,characterData:true,subtree:true});
 }
 let themeTimer;
 document.addEventListener('click',event=>{
  const toggle=event.target.closest?.('[data-theme-toggle]');
  if(!toggle||toggle.disabled||!canMove())return;
  root.classList.add('ta-theme-motion');clearTimeout(themeTimer);
  themeTimer=setTimeout(()=>root.classList.remove('ta-theme-motion'),280);
 },true);
})();
