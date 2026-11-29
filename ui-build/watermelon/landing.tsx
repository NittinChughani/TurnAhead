import {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AnimatePresence,motion,MotionConfig,useReducedMotion} from 'motion/react';
import {ContinuousTabs} from './continuous-tabs';
import {ShowQr} from './show-qr';
import {LabeledProgressIndicator} from './labeled-progress-indicator';
import {ShimmerButton} from './shimmer-button';

const roles=[
 {id:'patient',label:'Patient'},
 {id:'reception',label:'Reception'},
 {id:'admin',label:'Admin'},
 {id:'board',label:'Public board'}
];
const queueLabels=['3 ahead','2 ahead','1 ahead','Your turn'];
const info={
 patient:{eyebrow:'THE PATIENT EXPERIENCE',title:'A little more certainty.',body:'Scan your ticket to follow the queue without downloading an app or creating an account. See your position and approximate wait as the queue moves.',action:'Open interactive demo',href:'./demo.html'},
 reception:{eyebrow:'THE RECEPTION EXPERIENCE',title:'Keep every counter moving.',body:'Issue QR tickets, call or recall a missed turn, pause a queue and manage doctor-specific lanes from one desk.',action:'Explore staff sign in',href:'./desk.html'},
 admin:{eyebrow:'THE ADMIN EXPERIENCE',title:'See the bigger picture.',body:'Manage departments, staff, branding and archived operational reports. Advanced plans include comparisons, patient feedback and report exports.',action:'Explore admin sign in',href:'./admin.html'},
 board:{eyebrow:'THE WAITING ROOM EXPERIENCE',title:'Clear information, shared.',body:'Display anonymous now-serving ticket codes and counters, without revealing patient names.',action:'Open public board',href:'./board.html'}
};
function Sample({role,step,setStep}:{role:string;step:number;setStep:(n:number)=>void}){
 const serving='GEN-0'+(21+step);
 if(role==='patient')return <div className="ta-preview-phone">
  <div className="ta-preview-top"><span>YOUR TICKET</span><span className="ta-preview-live">● DEMO</span></div>
  <strong className="ta-preview-token">GEN-024</strong>
  <span className="ta-preview-sub">General OPD</span>
  <LabeledProgressIndicator labels={queueLabels} activeIndex={step} progress={((step+1)/4*100)+'%'}/>
  <div className="ta-preview-bottom"><span>Now serving</span><b>{serving}</b></div>
 </div>;
 if(role==='reception')return <div className="ta-preview-console">
  <div className="ta-preview-top"><span>RECEPTION / GENERAL OPD</span><span className="ta-preview-live">● DEMO</span></div>
  <div className="ta-preview-serve"><small>NOW SERVING</small><strong>{serving}</strong></div>
  <div className="ta-preview-list">{['GEN-022','GEN-023','GEN-024'].map((code,i)=><div key={code}><span>{code}</span><span>{i<step?'Called':'Waiting'}</span></div>)}</div>
  <span className="ta-preview-sub">Illustration of a doctor-specific queue</span>
 </div>;
 if(role==='admin')return <div className="ta-preview-console">
  <div className="ta-preview-top"><span>OPERATIONS / SAMPLE REPORT</span><span className="ta-preview-live">● DEMO</span></div>
  <div className="ta-preview-metrics"><div><small>ISSUED</small><strong>24</strong></div><div><small>COMPLETED</small><strong>18</strong></div><div><small>UNRESOLVED</small><strong>6</strong></div></div>
  <div className="ta-preview-bars" aria-label="Illustrative ticket volume, not actual hospital data">{[28,54,41,76,48,65,37].map((height,i)=><i key={i} style={{height:height+'%'}}/>)}</div>
  <span className="ta-preview-sub">Illustrative volume · real reports use hospital records</span>
 </div>;
 return <div className="ta-preview-console ta-preview-board"><div className="ta-preview-top"><span>NOW SERVING</span><span className="ta-preview-live">● DEMO</span></div><strong>{serving}</strong><span>Counter 1 · General OPD</span><div className="ta-preview-list"><div><span>LAB-009</span><span>Counter 2</span></div></div></div>;
}
function LandingExplorer(){
 const [role,setRole]=useState('patient'),[step,setStep]=useState(0),reduced=useReducedMotion();
 const selected=info[role as keyof typeof info];
 const demoUrl=new URL('./demo.html',window.location.href).href;
 useEffect(()=>{const host=document.getElementById('landing-interactions');const fallback=document.getElementById('landing-fallback');if(host&&fallback){host.dataset.ready='true';fallback.hidden=true;}},[]);
 return <MotionConfig reducedMotion="user">
  <ContinuousTabs tabs={roles} defaultActiveId="patient" onChange={setRole}/>
  <div className="ta-explorer-frame">
   <AnimatePresence mode="wait" initial={false}>
    <motion.div key={role} className="ta-explorer-content" initial={reduced?false:{opacity:0,y:9}} animate={{opacity:1,y:0}} exit={reduced?{opacity:1}:{opacity:0,y:-7}} transition={{duration:reduced?0:.18}}>
     <div className="ta-explorer-copy"><span className="kicker">{selected.eyebrow}</span><h3>{selected.title}</h3><p>{selected.body}</p><ShimmerButton className="ta-preview-link" href={selected.href}>{selected.action} ↗</ShimmerButton></div>
     <div className="ta-explorer-art"><Sample role={role} step={step} setStep={setStep}/></div>
    </motion.div>
   </AnimatePresence>
   <div className="ta-explorer-controls">
    <div><span className="ta-preview-caption">Interactive example · fictional data</span><div className="ta-queue-actions"><button type="button" className="btn btn-small btn-primary" onClick={()=>setStep(s=>Math.min(3,s+1))} disabled={step===3}>Advance sample queue</button><button type="button" className="btn btn-small btn-outline" onClick={()=>setStep(0)} disabled={step===0}>Reset sample</button></div></div>
    <div className="ta-demo-qr"><span className="ta-preview-caption">Try the demo on your phone</span><ShowQr value={demoUrl} buttonLabel="Show demo QR"/></div>
   </div>
  </div>
 </MotionConfig>;
}
const host=document.getElementById('landing-interactions');
if(host)createRoot(host).render(<LandingExplorer/>);
