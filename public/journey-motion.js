'use strict';
// Three local, fictional product scenes. No timers, data access or continuous scroll work.
(function(){
 const root=document.querySelector('.journey-section');if(!root)return;
 const stages=[...root.querySelectorAll('[data-journey-stage]')],control=root.querySelector('.journey-pause'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
 if(!('IntersectionObserver' in window))return;
 const visible=new Set();let paused=false;
 function sync(){const enabled=!paused&&!reduced.matches&&!document.hidden;for(const stage of stages){const play=enabled&&visible.has(stage);if(play)stage.classList.add('journey-animated');stage.classList.toggle('journey-playing',play);}control.hidden=reduced.matches;control.setAttribute('aria-pressed',String(paused));control.textContent=paused?'Resume animations':'Pause animations';}
 const io=new IntersectionObserver(entries=>{for(const entry of entries){if(entry.isIntersecting)visible.add(entry.target);else visible.delete(entry.target);}sync();},{threshold:.18});
 stages.forEach(stage=>io.observe(stage));control.addEventListener('click',()=>{paused=!paused;sync();});document.addEventListener('visibilitychange',sync);if(reduced.addEventListener)reduced.addEventListener('change',sync);else reduced.addListener?.(sync);sync();
})();
