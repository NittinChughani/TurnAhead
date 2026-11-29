import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {AnimatePresence,motion,MotionConfig,useReducedMotion} from 'motion/react';
import {ContinuousTabs} from './continuous-tabs';
import {ShowQr} from './show-qr';
import {LabeledProgressIndicator} from './labeled-progress-indicator';
import {ShimmerButton} from './shimmer-button';
const labels=['3 ahead','2 ahead','1 ahead','Your turn'];
function PatientProgress(){const [step,setStep]=useState(0);return <><LabeledProgressIndicator labels={labels} activeIndex={step} progress={((step+1)/4*100)+'%'}/><button type="button" className="btn btn-small btn-outline" onClick={()=>setStep(s=>(s+1)%4)}>{step===3?'Reset sample':'Advance sample queue'}</button></>;}
const roles=[{id:'reception',label:'Reception'},{id:'admin',label:'Admin'},{id:'board',label:'Public board'}];
const info={
reception:{eyebrow:'01 / RECEPTION',title:'Keep every counter moving.',body:'Issue QR tickets, call or recall missed turns, pause a queue and manage doctor-specific lanes from a single desk.',action:'Explore staff sign in',href:'./desk.html'},
admin:{eyebrow:'02 / ADMINISTRATION',title:'See the bigger picture.',body:'Manage departments, staff, branding and archived operational reports. Advanced plans include comparisons, feedback and report exports.',action:'Explore admin sign in',href:'./admin.html'},
board:{eyebrow:'03 / PUBLIC BOARD',title:'Clear information, shared.',body:'Display anonymous now-serving ticket codes and counters without revealing patient names.',action:'Open public board',href:'./board.html'}};
function ProductArt({role}:{role:string}){
if(role==='admin')return <div className="ta-device"><div className="ta-device-top"><span>OPERATIONS / SAMPLE REPORT</span><span>● SAMPLE</span></div><h4>24 issued</h4><p>18 completed · 6 unresolved</p><div className="ta-device-chart" aria-label="Illustrative volume">{[28,54,41,76,48,65,37].map((height,i)=><i key={i} style={{height:height+'%'}}/>)}</div><p>Example report · fictional data</p></div>;
if(role==='board')return <div className="ta-device"><div className="ta-device-top"><span>NOW SERVING</span><span>● SAMPLE</span></div><h4>GEN-021</h4><p>General OPD · Counter 1</p><div className="ta-device-queue"><span>LAB-009 · Counter 2</span></div></div>;
return <div className="ta-device"><div className="ta-device-top"><span>RECEPTION / GENERAL OPD</span><span>● SAMPLE</span></div><h4>GEN-021</h4><p>Now serving · Counter 1</p><div className="ta-device-queue"><span>GEN-022</span><span>GEN-023</span><span>GEN-024</span></div><p style={{marginTop:18}}>3 waiting · sample queue</p></div>;}
function RolePreview(){const [role,setRole]=useState('reception'),reduced=useReducedMotion();const selected=info[role as keyof typeof info];return <><ContinuousTabs tabs={roles} defaultActiveId="reception" onChange={setRole}/><AnimatePresence mode="wait" initial={false}><motion.div key={role} className="ta-role-scene" initial={reduced?false:{opacity:0,y:10}} animate={{opacity:1,y:0}} exit={reduced?{opacity:1}:{opacity:0,y:-8}} transition={{duration:reduced?0:.2}}><div className="ta-role-image"><ProductArt role={role}/></div><div className="ta-role-copy"><span className="kicker">{selected.eyebrow}</span><h3>{selected.title}</h3><p>{selected.body}</p><ShimmerButton href={selected.href}>{selected.action} ↗</ShimmerButton></div></motion.div></AnimatePresence><p className="ta-role-caption">Product preview · illustrative data, not a live hospital queue.</p></>;}
function mount(id:string,content:React.ReactNode){const host=document.getElementById(id);if(host)createRoot(host).render(<MotionConfig reducedMotion="user">{content}</MotionConfig>);}
mount('ta-progress',<PatientProgress/>);
mount('ta-qr',<ShowQr value={new URL('./index.html#how-it-works',window.location.href).href} buttonLabel="Show QR code"/>);
mount('ta-role-preview',<RolePreview/>);
