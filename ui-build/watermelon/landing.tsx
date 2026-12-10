import {useState} from 'react';
import {createRoot} from 'react-dom/client';
import {MotionConfig} from 'motion/react';
import {ShowQr} from './show-qr';
import {LabeledProgressIndicator} from './labeled-progress-indicator';
const labels=['3 ahead','2 ahead','1 ahead','Your turn'];
function PatientProgress(){const [step,setStep]=useState(0);return <><LabeledProgressIndicator labels={labels} activeIndex={step} progress={((step+1)/4*100)+'%'}/><button type="button" className="btn btn-small btn-outline" onClick={()=>setStep(s=>(s+1)%4)}>{step===3?'Reset sample':'Advance sample queue'}</button></>;}
function mount(id:string,content:React.ReactNode){const host=document.getElementById(id);if(host)createRoot(host).render(<MotionConfig reducedMotion="user">{content}</MotionConfig>);}
mount('ta-progress',<PatientProgress/>);
mount('ta-qr',<ShowQr value={new URL('./index.html#how-it-works',window.location.href).href} buttonLabel="Show QR code"/>);
