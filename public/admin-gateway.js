'use strict';
(function(){
 const root=document.querySelector('.admin-gateway');if(!root)return;
 const control=root.querySelector('.admin-gateway-pause'),reduced=matchMedia('(prefers-reduced-motion: reduce)'),wide=matchMedia('(min-width:961px)');let paused=false;
 function sync(){
  const enabled=!reduced.matches&&wide.matches&&!root.hidden;
  root.classList.toggle('is-animated',enabled);
  root.classList.toggle('is-paused',paused||document.hidden);
  control.hidden=!enabled;
  control.setAttribute('aria-pressed',String(paused));
  control.setAttribute('aria-label',paused?'Resume illustrations':'Pause illustrations');
 }
 control.addEventListener('click',()=>{paused=!paused;sync();});
 for(const pref of [reduced,wide]){if(pref.addEventListener)pref.addEventListener('change',sync);else pref.addListener?.(sync);}
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('visibilitychange',sync);sync();
})();
