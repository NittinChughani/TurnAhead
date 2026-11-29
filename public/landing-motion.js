'use strict';
// Decorative one-shot motion graphics. No data access, timers or scroll loops.
(function(){
 const preference=matchMedia('(prefers-reduced-motion: reduce)');
 const scenes=[...document.querySelectorAll('[data-motion-scene]')];
 if(!scenes.length||!('IntersectionObserver' in window))return;
 let observer;
 const stop=()=>{observer?.disconnect();scenes.forEach(scene=>scene.classList.remove('ta-scene-play'));};
 const start=()=>{
  if(preference.matches||document.hidden)return;
  observer=new IntersectionObserver(entries=>{
   for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);
    if(entry.target.dataset.motionPlayed)return;
    entry.target.dataset.motionPlayed='true';entry.target.classList.add('ta-scene-play');
   }
  },{threshold:.25});
  scenes.filter(scene=>!scene.dataset.motionPlayed).forEach(scene=>observer.observe(scene));
 };
 const update=()=>{stop();start();};
 preference.addEventListener?.('change',update);
 document.addEventListener('visibilitychange',update);
 window.addEventListener('pagehide',stop);
 start();
})();
