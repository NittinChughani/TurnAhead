// Bklit-inspired chart interactions: native SVG, keyboard/pointer inspection,
// no network, no patient-level data, and no independent report calculations.
// References: https://bklit.com/docs/components/bar-chart
//             https://bklit.com/docs/components/line-chart
const NS='http://www.w3.org/2000/svg';
const colors=['var(--blue)','var(--chart-green)','var(--chart-amber)','var(--muted)'];
const valid=v=>typeof v==='number'&&Number.isFinite(v)&&v>=0;
const fmt=v=>valid(v)?v.toLocaleString('en-PK',{maximumFractionDigits:1}):'No data';
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;}
function svg(tag,attrs={},text){const n=document.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));if(text!=null)n.textContent=text;return n;}
export function chartScale(values,fixed){
 if(valid(fixed)&&fixed>0)return fixed;
 const max=Math.max(1,...values.filter(valid));const mag=10**Math.floor(Math.log10(max));
 return Math.ceil(max/mag)*mag;
}
export function lineSegments(values){const parts=[];let current=[];values.forEach((v,i)=>{if(valid(v))current.push(i);else if(current.length){parts.push(current);current=[];}});if(current.length)parts.push(current);return parts;}
function plot(container,{title,description,rows,series,type='bar',unit='',fixedMax}){
 const card=el('article','ta-chart-card');container.append(card);
 card.append(el('h4','ta-chart-title',title),el('p','ta-chart-description',description));
 const readout=el('p','ta-chart-readout','Select or hover over a data point to inspect its value.');
 readout.setAttribute('aria-live','polite');card.append(readout);
 const legend=el('div','ta-chart-legend');series.forEach((s,i)=>{const item=el('span');const dot=el('i');dot.style.background=colors[i];item.append(dot,document.createTextNode(s.label));legend.append(item);});card.append(legend);
 if(!rows.length||!rows.some(r=>series.some(s=>valid(r[s.key])))){card.append(el('p','ta-chart-empty','No recorded data for this period.'));return;}
 const scroll=el('div','ta-chart-scroll'),W=Math.max(360,rows.length*26+64),H=220,L=43,R=12,T=14,B=42,pw=W-L-R,ph=H-T-B;
 const max=chartScale(rows.flatMap(r=>series.map(s=>r[s.key])),fixedMax),step=pw/rows.length;
 const graph=svg('svg',{viewBox:'0 0 '+W+' '+H,role:'group','aria-label':title,class:'ta-chart-svg'});graph.style.minWidth=Math.max(300,rows.length*22+52)+'px';scroll.append(graph);card.append(scroll);
 const y=v=>T+ph-Math.min(v,max)/max*ph, x=i=>L+step*(i+.5);
 for(let i=0;i<=4;i++){const n=max*i/4,yy=y(n);graph.append(svg('line',{x1:L,x2:W-R,y1:yy,y2:yy,class:'ta-chart-grid'}),svg('text',{x:L-7,y:yy+3,'text-anchor':'end',class:'ta-chart-axis'},fmt(n)));}
 const groups=rows.map((r,i)=>{const g=svg('g');const band=svg('rect',{x:L+i*step,y:T,width:step,height:ph,rx:4,class:'ta-chart-highlight'});g.append(band);graph.append(g);return g;});
 if(type==='line'){
  series.forEach((s,j)=>{for(const part of lineSegments(rows.map(r=>r[s.key]))){if(part.length>1)graph.append(svg('polyline',{points:part.map(i=>x(i)+','+y(rows[i][s.key])).join(' '),fill:'none',stroke:colors[j],'stroke-width':2.5,'stroke-linejoin':'round','stroke-linecap':'round',class:'ta-chart-line'}));}
   rows.forEach((r,i)=>{if(valid(r[s.key]))graph.append(svg('circle',{cx:x(i),cy:y(r[s.key]),r:3.5,fill:colors[j],stroke:'var(--paper)','stroke-width':1.5}));});});
 }else{
  rows.forEach((r,i)=>series.forEach((s,j)=>{const v=r[s.key];if(!valid(v)||v===0)return;const groupWidth=Math.min(42,step*.75),bw=groupWidth/series.length,xx=x(i)-groupWidth/2+j*bw+1;graph.append(svg('rect',{x:xx,y:y(v),width:Math.max(1,bw-2),height:T+ph-y(v),rx:Math.min(4,bw/3),fill:colors[j],class:'ta-chart-bar'}));}));
 }
 const every=Math.max(1,Math.ceil(rows.length/7));
 rows.forEach((r,i)=>{if(i%every===0||i===rows.length-1&&i%every>Math.floor(every/2))graph.append(svg('text',{x:x(i),y:H-18,'text-anchor':'middle',class:'ta-chart-axis'},r.short||r.label));});
 let active=-1;
 function select(i){if(active>=0)groups[active].classList.remove('is-selected');active=i;groups[i].classList.add('is-selected');const r=rows[i];readout.textContent=r.label+' · '+series.map(s=>s.label+': '+fmt(r[s.key])+(valid(r[s.key])&&unit?' '+unit:'')).join(' · ');}
 rows.forEach((r,i)=>{const a=svg('rect',{x:L+i*step,y:T,width:step,height:ph,fill:'transparent',tabindex:0,role:'button','aria-label':r.label+' — '+series.map(s=>s.label+': '+fmt(r[s.key])).join(', '),class:'ta-chart-hit'});a.addEventListener('pointerenter',()=>select(i));a.addEventListener('focus',()=>select(i));a.addEventListener('click',()=>select(i));a.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(i);}});graph.append(a);});
 // Built deployments enhance eligible charts with the genuine Bklit component.
 // Keep the native renderer for sparse time series (upstream path maps missing values to zero),
 // one-point lines, and any unavailable or failed enhancement.
 if(document.documentElement.dataset.builtUi==='1'&&(type==='bar'||rows.length>1&&rows.every(r=>series.every(s=>valid(r[s.key]))))){
  const host=el('div','ta-ui-island ta-bklit');host.setAttribute('aria-label',title+' interactive chart');
  host.hidden=true;card.insertBefore(host,scroll);
  const label=el('label','ta-bklit-inspect','Inspect data point');
  const chooser=el('select');chooser.setAttribute('aria-label',title+' data point');
  rows.forEach((r,i)=>{const option=el('option',null,r.label);option.value=String(i);chooser.append(option);});
  chooser.addEventListener('change',()=>select(Number(chooser.value)));label.append(chooser);label.hidden=true;card.insertBefore(label,scroll);
  import('./vendor/bklit.mjs?v=1').then(({mountBklit})=>{
   if(!host.isConnected)return;
   host.hidden=false;host.style.position='absolute';host.style.visibility='hidden';host.style.width=scroll.clientWidth+'px';
   let dispose,observer,failed=false;
   const fail=()=>{failed=true;host.hidden=true;scroll.hidden=false;label.hidden=true;queueMicrotask(()=>{observer?.disconnect();dispose?.();});};
   const ready=()=>{if(failed||!host.isConnected)return;host.style.position='';host.style.visibility='';host.style.width='';scroll.hidden=true;label.hidden=false;host.dataset.bklitReady='true';select(Number(chooser.value));};
   dispose=mountBklit(host,{rows,series,type,unit,fixedMax},ready,fail);
   observer=new MutationObserver(()=>{if(!host.isConnected){observer.disconnect();dispose();}});
   observer.observe(document.getElementById('analytics-output'),{childList:true,subtree:true});
  }).catch(()=>{host.hidden=true;scroll.hidden=false;label.hidden=true;});
 }
 const details=el('details','ta-chart-data');details.append(el('summary',null,'View data table'));const table=el('table'),thead=el('thead'),tr=el('tr');['Period / group',...series.map(s=>s.label+(unit?' ('+unit+')':''))].forEach(l=>{const th=el('th',null,l);th.scope='col';tr.append(th);});thead.append(tr);table.append(thead);const tbody=el('tbody');for(const r of rows){const row=el('tr');row.append(el('td',null,r.label));series.forEach(s=>row.append(el('td',null,fmt(r[s.key]))));tbody.append(row);}table.append(tbody);const wrap=el('div','analytics-table-wrap');table.className='analytics-table';wrap.append(table);details.append(wrap);card.append(details);
}
const series=(key,label)=>({key,label});
export function mountAnalyticsCharts(root,report,advanced){
 const t=report.total;
 const outcomes=root.querySelector('[data-chart-slot="outcomes"]');
 if(outcomes)plot(outcomes,{title:'Queue outcomes',description:'Final status of archived tickets in this report. Recall counts are not added to these totals.',rows:[{label:'Completed',value:t.completed},{label:'Missed',value:t.missed},{label:'Unresolved',value:t.unresolved}],series:[series('value','Tickets')]});
 if(!advanced)return;
 const slot=root.querySelector('[data-chart-slot="operations"]');
 if(slot){
  const days=report.days.map(r=>({...r,label:r.date,short:r.date.slice(5)}));
  plot(slot,{title:'Daily ticket volume',description:'Issued and completed tickets by archive date.',rows:days,series:[series('issued','Issued'),series('completed','Completed')]});
  plot(slot,{title:'Peak issue hours · PKT',description:'Ticket arrivals across the 24-hour day.',rows:report.hours.map((value,i)=>({label:String(i).padStart(2,'0')+':00',short:String(i).padStart(2,'0'),value})),series:[series('value','Issued')]});
  plot(slot,{title:'Waiting & service time',description:'Daily averages; missing samples remain gaps.',rows:days,series:[series('wait','Wait'),series('service','Service')],type:'line',unit:'min'});
 }
 const groups=root.querySelector('[data-chart-slot="departments"]');
 if(groups){const departments=report.departments;plot(groups,{title:'Department workload',description:'Issued and completed tickets for each department. Full names are available on inspection.',rows:departments.map((r,i)=>({...r,short:String(i+1)})),series:[series('issued','Issued'),series('completed','Completed')]});}
 const ratings=root.querySelector('[data-chart-slot="ratings"]');
 if(ratings){
  plot(ratings,{title:'Rating distribution',description:'Number of submitted ratings from 1 to 5.',rows:report.ratings.distribution.map((value,i)=>({label:String(i+1)+' / 5',value})),series:[series('value','Responses')]});
  plot(ratings,{title:'Satisfaction by date',description:'Average submitted rating; dates without responses are not zero.',rows:report.ratings.trend.map(r=>({...r,label:r.date,short:r.date.slice(5)})),series:[series('average','Rating')],type:'line',fixedMax:5,unit:'/ 5'});
 }
}
