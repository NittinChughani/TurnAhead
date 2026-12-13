import {createLoginVerification} from './login-verification.js?v=1';
import {bindSignInLoader} from './signin-loader.js?v=4.0.3';
import {configured, auth, helpfulError} from './firebase.js';
import {signalQueueChange,pushTestMode} from './push-client.js?v=web-push-7';
import {observeAuth, login, logout, requestVerification, refreshVerification,
  resolveWorkspace, getHospital, watchMembership,updateOwnProfilePhoto,watchHospital} from './org-store.js?v=4.0.1';
import {canManageStaff, canManageDepartments, boardLink, isStaffRole, staffGreeting} from './org-model.js';
import {bootstrap, rollOverAll, observeQueues, observeTickets,
  issueTicket, createQueue, performAction,recallMissedTicket,setDoctorDelay,changeWaitingTicket} from './store.js?v=receipt-2';
import {dayKey,patientDisplayName,getDoctorLane,doctorActiveCodes,ticketStatusLabel,maintenanceCandidates} from './queue-engine.js?v=receipt-2';
import {watchDoctors} from './doctors.js?v=3.3.1';
import {doctorAvailable} from './doctor-model.js';
import {avatarContents,compressProfilePhoto} from './profile-photo.js';
import {bindAccountMenu} from './account-menu.js?v=3.3.2';
import {bindLanguage,t} from './locale.js?v=2.6.1';
import {recallEligibility,graceMinutes} from './v26-engine.js?v=2.6.2';

import {hospitalCustomization,counterOptions,applyHospitalBrand} from './hospital-custom.js?v=3.1.0';
import {operationGate,canMutateQueue,connectionLabel,persistent} from './reliability.js?v=3.2.0';
const {esc,fmt}=window.turnahead, $=id=>document.getElementById(id);
const views=['login-view','verify-view','no-access-view','dashboard'];
const accountMenu=bindAccountMenu('staff');
const staffNav=document.querySelector('.staff-section-nav');
function showStaffSection(section,scroll=false){
 const selected=['overview','queues','tickets','missed','guide'].includes(section)?section:'overview';
 document.querySelectorAll('[data-staff-section]').forEach(panel=>{panel.hidden=panel.dataset.staffSection!==selected;});
 staffNav.querySelectorAll('[data-staff-tab]').forEach(button=>{const active=button.dataset.staffTab===selected;button.classList.toggle('is-active',active);if(active)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
 if(scroll)staffNav.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});
}
document.getElementById('dashboard').addEventListener('click',e=>{const b=e.target.closest('[data-staff-tab],[data-staff-open]');if(b)showStaffSection(b.dataset.staffTab||b.dataset.staffOpen,true);});
// Old v2.1 invitation URLs continue through the dedicated activation screen.
if(new URLSearchParams(location.search).has('invite')) location.replace('./activate.html'+location.search);
let currentHospital=null,currentMember=null,memberships=[],queues=[],tickets=[],selectedQueue=null,currentTicket=null;
let doctors=[],stopDoctors=null,stopHospital=null,selectedDoctor=null,selectedCounter=1;
let stopQueues=null,stopTickets=null,stopMember=null,authEpoch=0,toastTimer,noticeTimer;
let pendingSignIn=false,pendingSignOut=false;
const gate=operationGate();
window.siteUpdateBlocked=()=>gate.busy;
let queueConfirmed=false,workspaceEpoch=0,renderFrame=null,maintenanceKey=null;
// Coalesce bursts of live snapshots, but keep immediate mutation and connection guards.
function scheduleRender(){if(renderFrame!==null)return;renderFrame=requestAnimationFrame(()=>{renderFrame=null;render();});}
function maintainConfirmedQueues(force=false){
 if(!currentHospital||!queueConfirmed||!navigator.onLine)return;
 const today=dayKey(),candidates=maintenanceCandidates(queues,today),key=today+'|'+candidates.map(q=>q.id).sort().join(',');
 if(!force&&key===maintenanceKey)return;
 maintenanceKey=key;if(!candidates.length)return;
 const epoch=workspaceEpoch;
 rollOverAll(currentHospital.id,queues).catch(e=>{if(epoch===workspaceEpoch){maintenanceKey=null;notice(helpfulError(e),true);}});
}
const pushTestPanel=$('notification-test-panel'),pushTestStatus=$('notification-test-status'),pushTestButton=$('notification-test-resync');
function reportPushTest(message){if(pushTestMode()&&pushTestStatus)pushTestStatus.textContent=message;}
function testSignal(hospital,queue,ticketHint){return signalQueueChange(auth.currentUser,hospital,queue,reportPushTest,ticketHint);}
if(pushTestPanel)pushTestPanel.hidden=!pushTestMode();
pushTestButton?.addEventListener('click',async()=>{
 if(!pushTestMode()||!currentHospital||!selectedQueue||!auth.currentUser){reportPushTest('Select a queue and sign in first.');return;}
 pushTestButton.disabled=true;
 try{await testSignal(currentHospital.id,selectedQueue);}finally{pushTestButton.disabled=false;}
});
const connection=()=>({online:navigator.onLine,confirmed:queueConfirmed,pending:gate.busy});
function mutationAllowed(){return Boolean(currentHospital&&canMutateQueue(connection()));}
function updateConnection(){
 const el=$('desk-connection');if(!el)return;
 el.textContent=connectionLabel(connection());el.dataset.state=mutationAllowed()?'live':'paused';
 $('workspace-switch').disabled=gate.busy;
}
function beginMutation(){if(!mutationAllowed()){notice('Wait for a live connection and the current operation to finish.',true);return null;}const token=gate.begin();render();return token;}
function endMutation(token){gate.end(token);if(currentHospital)render();else updateConnection();}
function clearPrivateDesk(){
 accountMenu.show(false);showStaffSection('overview');
 const edit=$('ticket-change-dialog');if(edit?.open)edit.close();$('ticket-change-form')?.reset();
 currentTicket=null;queues=[];tickets=[];doctors=[];selectedQueue=null;selectedDoctor=null;queueConfirmed=false;
 for(const id of ['issue-modal','ticket-modal','queue-modal']){const el=$(id);if(el)el.hidden=true;}
 for(const id of ['recent-tickets','queue-detail','queue-tabs','missed-list','receipt-patient','receipt-visit','receipt-code','receipt-link','receipt-issued','receipt-queue','receipt-counter','receipt-facility','receipt-custom-note'])$(id)?.replaceChildren();
 $('receipt-qr')?.removeAttribute('src');
 for(const id of ['patient-name','patient-room','patient-gender','patient-doctor'])if($(id))$(id).value='';
}
window.addEventListener('offline',()=>{queueConfirmed=false;if(currentHospital)render();});
window.addEventListener('online',()=>{if(currentHospital){connectQueueStream(currentHospital.id,workspaceEpoch);render();}});

const loginButton=$('login-form').querySelector('[type=submit]');
const loadingLogin=bindSignInLoader(loginButton);
const loginVerification=createLoginVerification('ta_staff');
const show=(id,visible)=>$(id).hidden=!visible;
function view(name){if(name!=='login-view')loadingLogin(false);views.forEach(v=>show(v,v===name));show('logout',Boolean(auth?.currentUser));show('workspace-switch',name==='dashboard'&&memberships.filter(m=>isStaffRole(m.role)).length>1);show('public-board-link',name==='dashboard');accountMenu.show(name==='dashboard'&&Boolean(currentMember));show('admin-link',name==='dashboard'&&canManageStaff(currentMember?.role));window.scrollTo(0,0);}
function toast(message,error=false){const el=$('toast');el.textContent=message;el.classList.toggle('error',error);show('toast',true);clearTimeout(toastTimer);toastTimer=setTimeout(()=>show('toast',false),4600);}
function notice(message,error=false){const el=$('notice');el.textContent=message;el.classList.toggle('error',error);show('notice',true);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>show('notice',false),6000);}
function stopSubscriptions(){workspaceEpoch++;queueConfirmed=false;maintenanceKey=null;if(renderFrame!==null){cancelAnimationFrame(renderFrame);renderFrame=null;}stopQueues?.();stopTickets?.();stopMember?.();stopDoctors?.();stopHospital?.();stopHospital=null;stopQueues=stopTickets=stopMember=stopDoctors=null;doctors=[];
  if(!currentHospital){tickets=[];$('recent-tickets').replaceChildren();}}
function refreshRole(){show('new-queue',canManageDepartments(currentMember?.role));show('admin-link',canManageStaff(currentMember?.role));$('role-chip').textContent=(currentMember?.role||'receptionist').toUpperCase();$('staff-greeting-name').textContent=currentMember?staffGreeting(currentMember):'';if(currentMember){const photo=avatarContents(currentMember,esc);$('staff-nav-avatar').innerHTML=photo;$('staff-profile-avatar').innerHTML=photo;}}
function syncCounters(){
 const c=hospitalCustomization(currentHospital),allowed=counterOptions(c,queues);
 if(!allowed.includes(selectedCounter))selectedCounter=allowed[0]||1;
 const select=$('counter-select'),html=allowed.map(n=>'<option value="'+n+'">Counter '+n+(n>c.counters?' · finish only':'')+'</option>').join('');
 if(select.innerHTML!==html)select.innerHTML=html;
 select.value=String(selectedCounter);
}
function render(){
  if(!currentHospital)return;
  syncCounters();updateConnection();
  $('facility-heading').textContent=`${currentHospital.name} · ${new Date().toLocaleDateString([], {weekday:'long',month:'long',day:'numeric'})}`;
  $('stat-waiting').textContent=queues.reduce((n,q)=>n+q.waiting,0);
  $('stat-active').textContent=queues.reduce((n,q)=>n+(q.activeCount||0),0);
  $('stat-completed').textContent=queues.reduce((n,q)=>n+(q.served||0),0);
  if(!selectedQueue||!queues.some(q=>q.id===selectedQueue)){selectedQueue=queues[0]?.id;selectedDoctor=null;}
  $('queue-tabs').innerHTML=queues.map(q=>`<button class="queue-tab ${selectedQueue===q.id?'active':''}" data-queue="${esc(q.id)}" type="button">${esc(q.name)}</button>`).join('');
  $('queue-tabs').querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{selectedQueue=b.dataset.queue;selectedDoctor=null;render();}));
  const q=queues.find(q=>q.id===selectedQueue);
  $('issue-ticket').disabled=!mutationAllowed()||!q||!!q?.paused||selectedCounter>hospitalCustomization(currentHospital).counters;
  $('new-queue').disabled=!mutationAllowed();
  if(q){
    const available=doctors.filter(d=>d.departmentId===q.id);
    if(!selectedDoctor||!available.some(d=>d.id===selectedDoctor))selectedDoctor=available.find(d=>d.active)?.id||available[0]?.id||null;
    const d=available.find(d=>d.id===selectedDoctor),lane=d?getDoctorLane(q,d.id):null;
    const active=Boolean(lane?.active),paused=Boolean(q.paused||lane?.paused);
    const belongsHere=active&&lane.active.counter===`Counter ${selectedCounter}`;
    const doctorList=available.map(doc=>{
      const ln=getDoctorLane(q,doc.id);
      return `<button type="button" class="doctor-tab ${selectedDoctor===doc.id?'selected':''}" data-doctor-queue="${esc(doc.id)}"><span>${esc(doc.name)}</span><small>${ln.waitingNumbers.length} waiting · ${doc.active?'Available':'Inactive'}${ln.paused?' · On break':''}</small></button>`;
    }).join('');
    const detail=d?`<div class="doctor-queue-heading"><div><span class="kicker">DOCTOR-SPECIFIC QUEUE</span><h3>Dr. ${esc(d.name)}</h3><small>${esc(d.roomNumber?'Room '+d.roomNumber:'Room assigned on each ticket')}</small></div><span class="state-pill ${paused?'paused':''}">${paused?'⏸ ON BREAK':d.active?'● ACCEPTING':'INACTIVE'}</span></div><div class="serving-box"><div><span>NOW SERVING</span><strong>${esc(lane.active?.code||'—')}</strong><small>${active?`Called from ${esc(lane.active.counter||'reception')}`:'No patient currently being served'}</small></div><span class="serving-symbol">↗</span></div><div class="queue-facts"><span><b>${lane.waitingNumbers.length}</b> waiting for this doctor</span><span><b>${lane.served||0}</b> completed</span><span><b>${lane.avgMinutes||8} min</b> average</span></div><div class="queue-buttons"><button class="btn btn-primary" data-action="next" ${paused||active||!lane.waitingNumbers.length||!d.active||selectedCounter>hospitalCustomization(currentHospital).counters?'disabled':''}>Call next ↗</button><button class="btn btn-positive" data-action="complete" ${!belongsHere?'disabled':''}>✓ Complete</button><button class="btn btn-danger" data-action="skip" ${!belongsHere?'disabled':''}>Skip</button><button class="btn btn-outline" data-action="${lane.paused?'resume':'pause'}" ${q.paused?'disabled':''}>${lane.paused?'▶ Resume':'⏸ Doctor break'}</button></div><section class="delay-notice-panel" aria-label="Doctor delay notice"><div class="delay-notice-heading"><span class="delay-notice-icon" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.7"/><path d="M12 7v5l3 2" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></span><div><strong>Delay notice</strong><small>Share an update with patients waiting for this doctor.</small></div></div><div class="delay-notice-controls"><label class="visually-hidden" for="doctor-delay-select">Delay notice</label><select id="doctor-delay-select" data-delay-select><option value="">No notice</option><option value="running-late" ${lane.pauseReason==='running-late'?'selected':''}>Running late</option><option value="unexpected-delay" ${lane.pauseReason==='unexpected-delay'?'selected':''}>Unexpected delay</option><option value="extended-service" ${lane.pauseReason==='extended-service'?'selected':''}>Extended service</option></select><button type="button" class="btn btn-small btn-outline" data-delay-save ${!mutationAllowed()?'disabled':''}>Update notice</button></div></section><p class="queue-caption">${active&&!belongsHere?`This patient belongs to ${esc(lane.active.counter)}. Select that counter to finish the ticket.`:'Each doctor has an independent FIFO line. Actions are committed atomically across reception counters.'}</p></div>`:'<div class="empty-state">No doctors registered in this department. Ask the administrator to add a doctor.</div>';
    $('queue-detail').innerHTML=`<div class="queue-view"><div class="queue-topline"><div><strong>${esc(q.name)}</strong><small>${esc(q.prefix)} · ${q.waiting} waiting across ${available.length} doctors</small></div><span class="state-pill ${q.paused?'paused':''}">${q.paused?'⏸ DEPARTMENT PAUSED':'● LIVE'}</span></div><button type="button" class="btn btn-small btn-outline" data-action="${q.paused?'resume-department':'pause-department'}">${q.paused?'▶ Resume department':'⏸ Pause department'}</button><div class="doctor-tabs" role="group" aria-label="Select doctor queue">${doctorList||'<p class="queue-caption">No doctors added yet.</p>'}</div>${detail}</div>`;
    $('queue-detail').querySelectorAll('[data-doctor-queue]').forEach(btn=>btn.addEventListener('click',()=>{selectedDoctor=btn.dataset.doctorQueue;render();}));
    $('queue-detail').querySelector('[data-delay-save]')?.addEventListener('click',async()=>{const reason=$('queue-detail').querySelector('[data-delay-select]').value,hid=currentHospital.id,epoch=workspaceEpoch,doctorId=selectedDoctor;const token=beginMutation();if(!token)return;try{await setDoctorDelay(hid,q.id,doctorId,reason);if(epoch===workspaceEpoch)notice('Delay notice updated.');}catch(e){if(epoch===workspaceEpoch)notice(helpfulError(e),true);}finally{endMutation(token);}});
    $('queue-detail').querySelectorAll('[data-action]').forEach(btn=>btn.addEventListener('click',()=>action(q.id,selectedDoctor,btn.dataset.action,btn)));
  }else $('queue-detail').innerHTML=queueConfirmed?'<div class="empty-state">No department yet. Ask your hospital administrator to create one.</div>':'<div class="report-skeleton" aria-hidden="true"><i></i><i></i><b></b></div><p role="status">Connecting to departments…</p>';
  const today=dayKey(),latest=tickets.filter(t=>t.dayKey===today);
  renderV26(today);
  if(!mutationAllowed())document.querySelectorAll('#queue-detail [data-action],#missed-list [data-recall],#issue-form [type=submit]').forEach(b=>b.disabled=true);
  else if(!$('issue-form').querySelector('[type=submit]').classList.contains('is-loading'))$('issue-form').querySelector('[type=submit]').disabled=false;
  $('activity-count').textContent=`${latest.length} recent`;
  $('recent-tickets').innerHTML=latest.length?latest.slice(0,14).map(t=>`<div class="activity-item"><div class="activity-token">${esc(t.code)}</div><div class="activity-main"><b>${esc(t.patientName||'Older ticket')} · ${esc(t.queueName||'Service desk')}</b><small>Dr. ${esc(t.doctorName||'—')} · ${esc(fmt(t.createdAt))}${t.calledCounter?' · '+esc(t.calledCounter):''}</small></div><span class="activity-state">${esc(ticketStatusLabel(t))}</span>${t.status==='waiting'?'<button type="button" class="btn btn-small btn-outline" data-change-ticket="'+esc(t.id)+'" '+(!mutationAllowed()?'disabled':'')+'>Edit / transfer</button>':''}</div>`).join(''):'<div class="empty-state">No tickets today. Create the first walk-in ticket to get started.</div>';
}
function renderV26(today=dayKey()){
  if(!currentHospital)return;
  const minutes=graceMinutes(currentHospital.recallGraceMinutes);
  const now=Date.now(),missed=tickets.filter(x=>x.dayKey===today&&recallEligibility(x,now,minutes,today).ok);
  $('missed-list').innerHTML=missed.length?missed.map(x=>`<div class="v26-mini-item"><div><strong>${esc(x.code)} · ${esc(x.patientName)}</strong><small>Dr. ${esc(x.doctorName||'—')} · ${esc(x.queueName||'—')} · missed ${esc(fmt(x.finishedAt))} · ${minutes}-minute grace</small></div><button type="button" class="btn btn-small btn-outline" data-recall="${esc(x.id)}">${esc(t('recall'))}</button></div>`).join(''):`<div class="empty-state">${esc(t('noMissed'))}</div>`;
}
$('missed-list').addEventListener('click',async e=>{
  const b=e.target.closest('[data-recall]');if(!b||!currentHospital)return;
  const ticket=tickets.find(x=>x.id===b.dataset.recall);if(!ticket)return;
  const token=beginMutation();if(!token)return;const hid=currentHospital.id,epoch=workspaceEpoch;
  b.disabled=true;
  try{const result=await recallMissedTicket(hid,ticket.queueId,ticket.id);testSignal(hid,ticket.queueId,ticket.id);if(epoch!==workspaceEpoch)return;notice(`${result.code} recalled to the END of the doctor queue.`,false);}
  catch(err){if(epoch===workspaceEpoch)notice(helpfulError(err),true);}finally{endMutation(token);}
});
bindLanguage(()=>render());
async function action(id,doctorId,kind,button){
  const token=beginMutation();if(!token)return;const epoch=workspaceEpoch,hid=currentHospital.id,counter=selectedCounter;
  button.disabled=true;button.textContent='Updating…';
  try{if(kind==='next'&&selectedCounter>hospitalCustomization(currentHospital).counters)throw Error('This counter is available for finishing active tickets only.');const r=await performAction(hid,id,kind,doctorId,counter);
    signalQueueChange(auth.currentUser,hid,id,reportPushTest);
    if(epoch!==workspaceEpoch)return;
    notice(`${r.code?r.code+' · ':''}${{next:'Called from '+r.counter,complete:'Marked complete',skip:'Skipped',pause:'Doctor on break',resume:'Doctor resumed','pause-department':'Department paused','resume-department':'Department resumed'}[kind]}.`);
  }catch(e){if(epoch===workspaceEpoch)notice(helpfulError(e),true);}finally{endMutation(token);}
}
$('counter-select').addEventListener('change',e=>{
  selectedCounter=Number(e.target.value);
  if(currentHospital)persistent.setItem('turnahead-counter-'+currentHospital.id,String(selectedCounter));
  render();
});
function connectQueueStream(hid,epoch){
 stopQueues?.();queueConfirmed=false;maintenanceKey=null;
 stopQueues=observeQueues(hid,(data,meta)=>{if(epoch!==workspaceEpoch)return;queues=data;queueConfirmed=Boolean(meta?.confirmed);updateConnection();scheduleRender();maintainConfirmedQueues();},e=>{if(epoch!==workspaceEpoch)return;queueConfirmed=false;render();notice(helpfulError(e),true);});
}
async function openHospital(member,resolved=null){
  stopSubscriptions();clearPrivateDesk();currentHospital=null;currentMember=null;show('dashboard',false);const epoch=workspaceEpoch;
  const nextHospital=resolved||await getHospital(member.hospitalId,{server:true});if(epoch!==workspaceEpoch||!auth.currentUser)return;
  currentMember=member;currentHospital=nextHospital;
  persistent.setItem('turnahead-hospital',member.hospitalId);
  $('public-board-link').href=boardLink(member.hospitalId,location.href);
  $('admin-link').href='./admin.html?hospital='+encodeURIComponent(member.hospitalId);
  $('workspace-switch').innerHTML=memberships.filter(m=>isStaffRole(m.role)).map(m=>`<option value="${esc(m.hospitalId)}" ${m.hospitalId===member.hospitalId?'selected':''}>${esc(m.hospitalName||m.hospitalId)}</option>`).join('');
  refreshRole();
  selectedCounter=Number(persistent.getItem('turnahead-counter-'+member.hospitalId))||1;
  if(selectedCounter<1||selectedCounter>12)selectedCounter=1;
  $('counter-select').value=String(selectedCounter);
  queues=[];tickets=[];selectedQueue=null;selectedDoctor=null;applyHospitalBrand(currentHospital);render();view('dashboard');showStaffSection('overview');
  stopMember=watchMembership(member.hospitalId,auth.currentUser.uid,updated=>{
    if(epoch!==workspaceEpoch)return;
    if(!updated?.active||!isStaffRole(updated.role)){toast('Your access to this hospital has been disabled.',true);stopSubscriptions();currentHospital=null;routeCurrentUser();return;}
    currentMember=updated;refreshRole();
  },e=>toast(helpfulError(e),true));
  stopHospital=watchHospital(member.hospitalId,h=>{if(epoch!==workspaceEpoch||currentHospital?.id!==h.id)return;currentHospital=h;applyHospitalBrand(h);scheduleRender();},e=>notice(helpfulError(e),true));
  // Subscribe first: patients and reception see updates without waiting on daily maintenance.
  connectQueueStream(member.hospitalId,epoch);
  stopTickets=observeTickets(member.hospitalId,data=>{if(epoch!==workspaceEpoch)return;tickets=data;scheduleRender();},e=>notice(helpfulError(e),true),100);
  stopDoctors=watchDoctors(member.hospitalId,data=>{if(epoch!==workspaceEpoch)return;doctors=data;refreshDoctorChoices();scheduleRender();},e=>notice(helpfulError(e),true));
  // Bootstrap is still authorized and atomic. Rollover is driven by confirmed queue snapshots.
  if(canManageDepartments(member.role))bootstrap(member.hospitalId).catch(e=>{if(epoch===workspaceEpoch)notice(helpfulError(e),true);});
}
async function routeCurrentUser(){
  const seq=++authEpoch;
  stopSubscriptions();clearPrivateDesk();currentHospital=null;currentMember=null;
  const user=auth?.currentUser;
  if(!user){loadingLogin(false);memberships=[];view('login-view');loginVerification.mount();if(pendingSignOut){toast('You have been signed out successfully.');pendingSignOut=false;}return;}
  show('logout',true);
  try{
    if(!user.emailVerified){$('verify-detail').textContent=`We sent a verification link to ${user.email}. Open the email, confirm your address, then return here.`;view('verify-view');return;}
    loadingLogin(true,'Checking access');
    const preferred=persistent.getItem('turnahead-hospital');
    const session=await resolveWorkspace(user,preferred,m=>isStaffRole(m.role));if(seq!==authEpoch)return;
    memberships=session.memberships;
    // Resolve only the selected hospital before showing the dashboard; other names are not blocking login.
    if(!memberships.some(m=>isStaffRole(m.role))){
      // Account login is NOT authorization. Never expose operational data to an unregistered email.
      $('no-access-detail').textContent='You are not registered as authorized hospital staff. Ask your hospital administrator to add your work email.';
      view('no-access-view');pendingSignIn=false;return;
    }
    const chosen=session.member;
    if(seq!==authEpoch)return;
    await openHospital(chosen,session.hospital);
  }catch(e){if(seq!==authEpoch)return;toast(helpfulError(e),true);view('no-access-view');}
  finally{if(seq===authEpoch&&pendingSignIn && currentHospital){toast('Logged in successfully. Welcome back!');pendingSignIn=false;}if(seq===authEpoch&&!currentHospital)loadingLogin(false);}
}
$('login-form').addEventListener('submit',async e=>{
  e.preventDefault();if(loginButton.disabled)return;
  loadingLogin(true);$('login-error').textContent='';pendingSignIn=true;
  try{await loginVerification.verify();await login($('email').value,$('password').value);$('password').value='';loginVerification.reset();}
  catch(err){loginVerification.reset();pendingSignIn=false;loadingLogin(false);
    const invalid=String(err?.code||'').includes('auth/invalid-credential');
    $('login-error').textContent=invalid?'You are not registered for staff access or these credentials are incorrect. Ask your hospital administrator to confirm your account.':helpfulError(err);
  }
});
$('staff-show-password').addEventListener('click',()=>{const field=$('password'),button=$('staff-show-password'),visible=field.type==='password';field.type=visible?'text':'password';button.setAttribute('aria-pressed',String(visible));button.textContent=visible?'Hide password':'Show password';});
$('staff-forgot-password').addEventListener('click',async()=>{const field=$('email'),button=$('staff-forgot-password');if(!field.reportValidity()||!auth)return;button.disabled=true;try{const {sendPasswordResetEmail}=await import('https://www.gstatic.com/firebasejs/12.19.0/firebase-auth.js');await sendPasswordResetEmail(auth,field.value.trim());$('login-error').textContent='If the account exists, a password reset email has been sent.';}catch(e){$('login-error').textContent=e?.code==='auth/user-not-found'?'If the account exists, a password reset email has been sent.':helpfulError(e);}finally{button.disabled=false;}});

$('verify-send').addEventListener('click',async()=>{try{await requestVerification();toast('Verification email sent. Check your inbox.');}catch(e){toast(helpfulError(e),true);}});
$('verify-refresh').addEventListener('click',async()=>{try{if(await refreshVerification())await routeCurrentUser();else toast('Email is not verified yet. Please open the link in your inbox.',true);}catch(e){toast(helpfulError(e),true);}});
$('access-signout').addEventListener('click',async()=>{try{await logout();}catch(e){toast(helpfulError(e),true);}});
$('workspace-switch').addEventListener('change',e=>{
  if(gate.busy)return;
  const m=memberships.find(x=>x.hospitalId===e.target.value);
  if(m&&isStaffRole(m.role))openHospital(m).catch(err=>toast(helpfulError(err),true));
});
$('logout').addEventListener('click',async()=>{
  pendingSignOut=true;try{stopSubscriptions();clearPrivateDesk();show('dashboard',false);await logout();}catch(e){pendingSignOut=false;toast(helpfulError(e),true);}
});
function refreshDoctorChoices(){
  const selector=$('patient-doctor'),current=selector.value;
  const selectedDepartment=queues.find(q=>q.id===selectedQueue);
  const choices=doctors.filter(d=>doctorAvailable(d,selectedQueue)&&!selectedDepartment?.paused&&!selectedDepartment?.lanes?.[d.id]?.paused);
  selector.innerHTML='<option value="">Select the doctor</option>'+choices.map(d=>`<option value="${esc(d.id)}">${esc(d.name)}${d.roomNumber?' · Room '+esc(d.roomNumber):''}</option>`).join('');
  if(choices.some(d=>d.id===current))selector.value=current;
  else if(choices.some(d=>d.id===selectedDoctor))selector.value=selectedDoctor;
  $('doctor-help').textContent=choices.length?'Select the available doctor the patient is visiting.':'No available doctor in this department. Ask reception to resume the paused queue, or an administrator to add an active doctor.';
}
$('patient-doctor').addEventListener('change',()=>{const d=doctors.find(x=>x.id===$('patient-doctor').value);if(d?.roomNumber)$('patient-room').value=d.roomNumber;});
$('issue-ticket').addEventListener('click',()=>{
  if(!queues.some(x=>x.id===selectedQueue)||!mutationAllowed())return;
  $('patient-name').value='';$('patient-room').value='';$('patient-gender').value='';refreshDoctorChoices();show('issue-modal',true);$('patient-name').focus();
});
$('issue-form').addEventListener('submit',async e=>{
  e.preventDefault();const q=queues.find(x=>x.id===selectedQueue);if(!q||!currentHospital)return;
  const token=beginMutation();if(!token)return;const epoch=workspaceEpoch,hid=currentHospital.id,counter=selectedCounter;
  const b=e.target.querySelector('[type=submit]');b.disabled=true;b.classList.add('is-loading');
  try{
    if(selectedCounter>hospitalCustomization(currentHospital).counters)throw Error('Select a configured reception counter.');
    const issueStarted=performance.now();
    const issued=await issueTicket(hid,q.id,$('patient-name').value,{patientGender:$('patient-gender').value,doctorId:$('patient-doctor').value,roomNumber:$('patient-room').value,counterNumber:counter});
    if(epoch!==workspaceEpoch)return;
    // Local timing only: no patient data or identifiers in metrics; never uploaded.
    const savedAt=performance.now();
    currentTicket=issued;
    const custom=hospitalCustomization(currentHospital);$('receipt-custom-note').textContent=custom.receiptNote;$('receipt-custom-note').hidden=!custom.receiptNote;
    $('receipt-facility').textContent=currentHospital.name;$('receipt-code').textContent=currentTicket.code;
    $('receipt-patient').textContent=patientDisplayName(currentTicket);
    $('receipt-visit').textContent=`Dr. ${currentTicket.doctorName} · Room ${currentTicket.roomNumber}`;
    $('receipt-queue').textContent=currentTicket.queue;
    $('receipt-counter').textContent=`Issued at Counter ${counter}`;
    $('receipt-issued').textContent=`${new Date(currentTicket.createdAt).toLocaleString('en-PK',{dateStyle:'medium',timeStyle:'short',timeZone:'Asia/Karachi'})} PKT`;
    const qrStarted=performance.now();
    $('receipt-qr').src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(window.turnaheadQR.svg(currentTicket.trackingUrl));
    const qrFinished=performance.now();
    try{performance.clearMeasures('turnahead-ticket-save');performance.clearMeasures('turnahead-qr-encode');performance.measure('turnahead-ticket-save',{start:issueStarted,end:savedAt});performance.measure('turnahead-qr-encode',{start:qrStarted,end:qrFinished});}catch{}
    $('receipt-link').textContent=currentTicket.trackingUrl;
    show('issue-modal',false);show('ticket-modal',true);
  }catch(err){if(epoch===workspaceEpoch)notice(helpfulError(err),true);}finally{b.classList.remove('is-loading');endMutation(token);}
});
$('close-issue').addEventListener('click',()=>show('issue-modal',false));
$('issue-modal').addEventListener('click',e=>{if(e.target===$('issue-modal'))show('issue-modal',false);});
$('close-ticket').addEventListener('click',()=>show('ticket-modal',false));
$('ticket-modal').addEventListener('click',e=>{if(e.target===$('ticket-modal'))show('ticket-modal',false);});
$('print-button').addEventListener('click',()=>window.print());
$('copy-button').addEventListener('click',async()=>{if(!currentTicket)return;try{await navigator.clipboard.writeText(currentTicket.trackingUrl);$('copy-button').textContent='Copied ✓';setTimeout(()=>$('copy-button').textContent='Copy tracking link',1800);}catch{notice('Copy unavailable. Select the link shown on the receipt.',true);}});
$('new-queue').addEventListener('click',()=>{if(mutationAllowed()&&canManageDepartments(currentMember?.role))show('queue-modal',true);});
$('close-queue').addEventListener('click',()=>show('queue-modal',false));
$('queue-modal').addEventListener('click',e=>{if(e.target===$('queue-modal'))show('queue-modal',false);});
$('queue-form').addEventListener('submit',async e=>{
  e.preventDefault();const token=beginMutation();if(!token)return;const epoch=workspaceEpoch,hid=currentHospital.id,b=e.target.querySelector('[type=submit]');b.disabled=true;
  try{const q=await createQueue(hid,$('queue-name').value);if(epoch!==workspaceEpoch)return;selectedQueue=q.id;$('queue-name').value='';show('queue-modal',false);notice(`${q.name} has been created.`);}catch(err){if(epoch===workspaceEpoch)notice(helpfulError(err),true);}finally{b.disabled=false;endMutation(token);}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){show('ticket-modal',false);show('queue-modal',false);show('issue-modal',false);}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden)maintainConfirmedQueues(true);});
let lastSeenDay=dayKey();
setInterval(()=>{const today=dayKey();if(today!==lastSeenDay){lastSeenDay=today;maintainConfirmedQueues(true);}},15000);
if(!configured){$('login-error').textContent='Firebase is not configured yet. See the repository setup guide.';view('login-view');}
else observeAuth(()=>routeCurrentUser());

$('staff-profile-file').addEventListener('change',async e=>{
 if(!currentHospital||!currentMember)return;const file=e.target.files?.[0];if(!file)return;
 const epoch=workspaceEpoch,hid=currentHospital.id,input=e.target;input.disabled=true;accountMenu.busy(true);
 try{const photo=await compressProfilePhoto(file);if(epoch!==workspaceEpoch||currentHospital?.id!==hid)return;await updateOwnProfilePhoto(hid,photo);if(epoch===workspaceEpoch&&!(currentHospital?.id!==hid))notice('Profile photo saved.');}
 catch(err){if(epoch===workspaceEpoch)notice(helpfulError(err),true);}finally{input.value='';input.disabled=false;accountMenu.busy(false);}
});
$('staff-profile-remove').addEventListener('click',async()=>{
 if(!currentHospital||!currentMember)return;const epoch=workspaceEpoch,hid=currentHospital.id;accountMenu.busy(true);
 try{await updateOwnProfilePhoto(hid,'');if(epoch===workspaceEpoch&&!(currentHospital?.id!==hid))notice('Profile photo removed.');}
 catch(err){if(epoch===workspaceEpoch)notice(helpfulError(err),true);}finally{accountMenu.busy(false);}
});

let editTicketId=null,guideStep=0;
const staffGuide=[['Select your counter','Choose the physical counter you are operating.'],['Choose a doctor','Select a department, then the active doctor.'],['Issue the ticket','Enter only the required patient details and print the private QR.'],['Call and finish','Call next, then complete or skip using the same counter.'],['Recover safely','If offline, stop operations. Reconnect and verify the current ticket before retrying.']];
function renderStaffGuide(){const [title,description]=staffGuide[guideStep];$('staff-guide-title').textContent=title;$('staff-guide-description').textContent=description;$('staff-guide-count').textContent=(guideStep+1)+' of '+staffGuide.length;$('staff-guide-prev').disabled=guideStep===0;$('staff-guide-next').disabled=guideStep===staffGuide.length-1;}
$('staff-guide-prev').onclick=()=>{guideStep=Math.max(0,guideStep-1);renderStaffGuide();};$('staff-guide-next').onclick=()=>{guideStep=Math.min(staffGuide.length-1,guideStep+1);renderStaffGuide();};renderStaffGuide();
$('recent-tickets').addEventListener('click',e=>{
 const b=e.target.closest('[data-change-ticket]');if(!b||!mutationAllowed())return;
 const ticket=tickets.find(x=>x.id===b.dataset.changeTicket&&x.status==='waiting');if(!ticket)return;
 editTicketId=ticket.id;$('change-name').value=ticket.patientName;$('change-title').value=ticket.patientGender;$('change-room').value=ticket.roomNumber;
 $('change-doctor').innerHTML=doctors.filter(x=>x.active||x.id===ticket.doctorId).map(x=>'<option value="'+esc(x.id)+'">'+esc((queues.find(q=>q.id===x.departmentId)?.name||'Department')+' · '+x.name)+'</option>').join('');
 $('change-doctor').value=ticket.doctorId;$('change-mode').value='correction';$('change-state').textContent='';$('ticket-change-dialog').showModal();
});
$('change-mode').addEventListener('change',()=>{const transfer=$('change-mode').value==='transfer';$('change-name').disabled=transfer;$('change-title').disabled=transfer;$('change-doctor').disabled=!transfer;});
$('change-cancel').onclick=()=>{$('ticket-change-dialog').close();$('ticket-change-form').reset();editTicketId=null;};
$('ticket-change-dialog').addEventListener('close',()=>{$('ticket-change-form').reset();$('change-name').disabled=false;$('change-title').disabled=false;$('change-doctor').disabled=true;editTicketId=null;});
$('ticket-change-form').addEventListener('submit',async e=>{
 e.preventDefault();const ticket=tickets.find(x=>x.id===editTicketId&&x.status==='waiting');if(!ticket||!currentHospital){$('change-state').textContent='Ticket is no longer waiting.';return;}
 const mode=$('change-mode').value,doctorId=mode==='transfer'?$('change-doctor').value:ticket.doctorId,details={patientName:$('change-name').value,patientGender:$('change-title').value,roomNumber:$('change-room').value};
 if(mode==='transfer'&&doctorId===ticket.doctorId){$('change-state').textContent='Choose a different doctor.';return;}
 const hid=currentHospital.id,epoch=workspaceEpoch,token=beginMutation();if(!token)return;
 const b=e.target.querySelector('[type=submit]');b.disabled=true;
 try{const result=await changeWaitingTicket(hid,ticket.queueId,ticket.id,doctorId,details);testSignal(hid,ticket.queueId,ticket.id);if(epoch===workspaceEpoch){$('ticket-change-dialog').close();notice(result.kind==='department-transfer'?'Transferred to '+result.code+'. Existing QR remains valid; tell the patient their new code or reprint.':'Ticket updated. The existing QR remains valid.');}}
 catch(err){if(epoch===workspaceEpoch)$('change-state').textContent=helpfulError(err);}
 finally{b.disabled=false;endMutation(token);}
});
