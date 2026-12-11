// Firebase remains the credential provider; the Worker receives no password or email.
const SITEKEY='0x4AAAAAAGrCmaexdhb-yQWo',ENDPOINT='https://tcc.turnahead.workers.dev/api/login-check';
let loader;
function loadWidget(){
 if(window.turnstile)return Promise.resolve(window.turnstile);
 if(loader)return loader;
 loader=new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';script.async=true;
  const timer=setTimeout(()=>reject(Error('Security verification unavailable. Reload to retry.')),15000);
  script.onload=()=>{clearTimeout(timer);window.turnstile?resolve(window.turnstile):reject(Error('Security verification unavailable. Reload to retry.'));};
  script.onerror=()=>{clearTimeout(timer);reject(Error('Security verification unavailable. Reload to retry.'));};document.head.append(script);
 });return loader;
}
export function createLoginVerification(action){
 const host=document.getElementById('login-captcha'),status=document.getElementById('login-captcha-status');
 let widget=null,token='',mounting=false;
 function reset(){token='';status.textContent='Complete security verification to sign in.';if(widget!==null)window.turnstile?.reset(widget);}
 async function mount(){
  if(widget!==null||mounting)return;mounting=true;
  try{const api=await loadWidget();widget=api.render(host,{sitekey:SITEKEY,action,theme:'auto',size:'flexible','response-field':false,callback:t=>{token=t;status.textContent='';},'expired-callback':()=>{token='';status.textContent='Verification expired. Complete it again.';},'error-callback':()=>{token='';status.textContent='Verification unavailable. Please try again.';}});}
  catch(e){status.textContent=e.message;}finally{mounting=false;}
 }
 async function verify(){
  if(!token)throw Error('Complete the security verification before signing in.');
  const captcha=token;token='';
  try{const r=await fetch(ENDPOINT,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({captcha,action}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10000)});
   const result=await r.json();if(!r.ok||result.ok!==true)throw Error(r.status===429?'Too many sign-in attempts. Try again in one minute.':result.error||'Security verification failed. Try again.');
  }catch(e){if(e.name==='TimeoutError'||e instanceof TypeError)throw Error('Security verification unavailable. Check your connection and try again.');throw e;}
 }
 return {mount,verify,reset};
}
