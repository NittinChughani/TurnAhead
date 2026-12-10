'use strict';
(function(){
 const root=document.querySelector('.admin-gateway');if(!root)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)'),wide=matchMedia('(min-width:961px)');
 function sync(){
  root.classList.toggle('is-animated',!reduced.matches&&wide.matches&&!root.hidden);
  root.classList.toggle('is-paused',document.hidden);
 }
 for(const pref of [reduced,wide]){if(pref.addEventListener)pref.addEventListener('change',sync);else pref.addListener?.(sync);}
 new MutationObserver(sync).observe(root,{attributes:true,attributeFilter:['hidden']});
 document.addEventListener('visibilitychange',sync);sync();
})();
