import {PLANS,quote,money} from './subscription-model.js';
const $=id=>document.getElementById(id);
let cycle='monthly',frame=null;
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const displayed=new Map();
const benefits={essential:['2 departments','5 doctors','3 staff accounts','Live patient tracking','QR tickets & printing','Basic analytics','Standard support'],professional:['15 departments','50 doctors','30 staff accounts','All Essential features','Advanced analytics & PDF reports','Department comparisons','Priority support & onboarding'],enterprise:['Custom capacity','Multiple locations by agreement','Dedicated infrastructure options','Custom branding & integrations','Dedicated support arrangements']};
function render(){
 $('pricing-plans').innerHTML=Object.entries(PLANS).map(([key,p])=>{const q=quote(key,cycle);return '<article class="commercial-card plan-card '+(key==='professional'?'plan-featured':'')+'" data-plan="'+key+'"><span class="kicker">'+(key==='essential'?'SMALL PRACTICES':key==='professional'?'HOSPITALS & CENTERS':'HEALTHCARE NETWORKS')+'</span><h2>'+p.name+'</h2><strong class="plan-price">'+money(q.recurring)+'</strong><small class="plan-period">'+(q.recurring===null?'Tailored proposal':cycle==='annual'?'per year':'per month')+'</small><p class="plan-setup">'+money(q.setup)+' · '+(q.setup===null?'implementation by agreement':'one-time setup')+'</p><ul>'+benefits[key].map(x=>'<li>'+x+'</li>').join('')+'</ul><p class="plan-first-total">'+(q.total===null?'Pricing by quotation':'First '+(cycle==='annual'?'year':'month')+' including setup: '+money(q.total))+'</p><a class="btn btn-primary full" href="https://tcc.turnahead.workers.dev/register.html?plan='+key+'&amp;cycle='+cycle+'">'+(key==='enterprise'?'Request a proposal':'Select '+p.name)+' ↗</a></article>';}).join('');
 for(const key of Object.keys(PLANS))displayed.set(key,quote(key,cycle).recurring);
 document.querySelectorAll('[data-cycle]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cycle===cycle)));
}
const rows=[['Locations','1','1','By agreement'],['Departments','2','15','Custom'],['Doctors','5','50','Custom'],['Staff accounts','3','30','Custom'],['Live queues, QR tickets and public board','Included','Included','Included'],['Basic analytics','Included','Included','Included'],['Advanced analytics & reports','—','Included','Included'],['Department & feedback comparisons','—','Included','Included'],['Activity logs','Core safeguards','Included','Included'],['Support','Standard','Priority','Dedicated'],['Integrations','Separate quote','Separate quote','By agreement']];
$('pricing-comparison').innerHTML=rows.map(r=>'<tr><th scope="row">'+r[0]+'</th>'+r.slice(1).map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('');

function finishPrices(){
 if(frame!==null){cancelAnimationFrame(frame);frame=null;}
 for(const [key,p] of Object.entries(PLANS)){
  const q=quote(key,cycle),card=document.querySelector('[data-plan="'+key+'"]');
  card.querySelector('.plan-price').textContent=money(q.recurring);
  displayed.set(key,q.recurring);
 }
}
function changeCycle(next){
 if(!['monthly','annual'].includes(next)||next===cycle)return;
 if(frame!==null){cancelAnimationFrame(frame);frame=null;}
 const starts=new Map(displayed);cycle=next;
 for(const [key,p] of Object.entries(PLANS)){
  const card=document.querySelector('[data-plan="'+key+'"]'),q=quote(key,cycle),price=card.querySelector('.plan-price');
  price.setAttribute('aria-label',money(q.recurring));
  card.querySelector('.plan-period').textContent=q.recurring===null?'Tailored proposal':cycle==='annual'?'per year':'per month';
  card.querySelector('.plan-first-total').textContent=q.total===null?'Pricing by quotation':'First '+(cycle==='annual'?'year':'month')+' including setup: '+money(q.total);
  card.querySelector('a').href='https://tcc.turnahead.workers.dev/register.html?plan='+key+'&cycle='+cycle;
 }
 document.querySelectorAll('[data-cycle]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cycle===cycle)));
 if(reduced.matches||document.hidden){finishPrices();return;}
 const start=performance.now(),duration=620;
 function tick(now){
  const t=Math.min(1,Math.max(0,(now-start)/duration)),eased=1-Math.pow(1-t,4);
  for(const key of Object.keys(PLANS)){
   const target=quote(key,cycle).recurring,from=starts.get(key);
   if(target===null||from===null)continue;
   const value=Math.round(from+(target-from)*eased);
   displayed.set(key,value);document.querySelector('[data-plan="'+key+'"] .plan-price').textContent=money(value);
  }
  if(t<1)frame=requestAnimationFrame(tick);else finishPrices();
 }
 frame=requestAnimationFrame(tick);
}
document.querySelectorAll('[data-cycle]').forEach(b=>b.addEventListener('click',()=>changeCycle(b.dataset.cycle)));
const motionChange=()=>{if(reduced.matches&&frame!==null)finishPrices();};
if(reduced.addEventListener)reduced.addEventListener('change',motionChange);else reduced.addListener?.(motionChange);
document.addEventListener('visibilitychange',()=>{if(document.hidden&&frame!==null)finishPrices();});
render();
