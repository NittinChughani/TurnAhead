'use strict';
(function () {
  let stored=null;try{stored=localStorage.getItem('turnahead-theme');}catch{}
  const theme = stored === 'dark' || stored === 'light' ? stored : (matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');
  document.documentElement.dataset.theme=theme;
  document.querySelectorAll('[data-theme-toggle]').forEach(btn=>{
    btn.setAttribute('aria-pressed', String(theme==='dark'));
    btn.addEventListener('click',()=>{
      const next=document.documentElement.dataset.theme==='dark'?'light':'dark';
      document.documentElement.dataset.theme=next;
      try{localStorage.setItem('turnahead-theme',next);}catch{}
      document.querySelectorAll('[data-theme-toggle]').forEach(b=>b.setAttribute('aria-pressed',String(next==='dark')));
    });
  });
})();
const taTimeFormatter=new Intl.DateTimeFormat('en-PK',{timeZone:'Asia/Karachi',hour:'2-digit',minute:'2-digit'});
window.turnahead = {
  esc(value){return String(value??'').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));},
  fmt(date){if(!date)return '—';return taTimeFormatter.format(new Date(date));}
};


// Floating navigation is visible at the top, slides away once the visitor scrolls.
// A focused keyboard control remains accessible even if the page is scrolled.
(function enableFloatingNavigation(){
  const header=document.querySelector('.site-header');
  if(!header)return;
  let pending=false;
  const update=()=>{
    pending=false;
    header.classList.toggle('nav-scrolled-away',window.scrollY>Math.max(70,header.offsetHeight));
  };
  window.addEventListener('scroll',()=>{
    if(!pending){pending=true;requestAnimationFrame(update);}
  },{passive:true});
  window.addEventListener('pageshow',update);
  window.addEventListener('resize',update,{passive:true});
  update();
})();

// Installability only; live queue data is never cached by our service worker.
if('serviceWorker' in navigator&&window.isSecureContext){navigator.serviceWorker.register('./sw.js').catch(()=>{});}
(function(){const m=document.createElement('link');m.rel='manifest';m.href='./manifest.webmanifest';if(!document.querySelector('link[rel=manifest]'))document.head.append(m);
 const nav=document.querySelector('.nav-actions');if(!nav)return;
 let prompt=null;const b=document.createElement('button');b.className='btn btn-small btn-outline';b.textContent='Install';b.hidden=true;b.type='button';nav.append(b);
 window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();prompt=e;b.hidden=false;});
 b.onclick=async()=>{if(!prompt)return;await prompt.prompt();prompt=null;b.hidden=true;};window.addEventListener('appinstalled',()=>{b.hidden=true;});
})();