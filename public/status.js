const $=id=>document.getElementById(id);
function network(){$('status-network').textContent=navigator.onLine?'Online':'Offline';}
window.addEventListener('online',network);window.addEventListener('offline',network);network();
function detail(message,code){
 const node=$('status-detail');node.textContent=message;
 if(code==='offline'||/^[45][0-9]{2}$/.test(String(code))){
  const link=document.createElement('a');link.href='./error.html?code='+encodeURIComponent(code);link.textContent='View error details';link.className='text-link';
  node.append(document.createTextNode(' '),link);
 }
}
$('status-check').addEventListener('click',async()=>{
 const b=$('status-check');b.disabled=true;detail('Checking…');
 try{
  const r=await fetch('./manifest.webmanifest',{cache:'no-store'});
  $('status-site').textContent=r.ok?'Responding':'Unavailable';
  detail(r.ok?'Website check at '+new Date().toLocaleTimeString()+'. Database not checked.':'Website returned HTTP '+r.status+'. Database not checked.',r.ok?null:r.status);
 }catch{
  $('status-site').textContent='Unreachable';
  detail('Website could not be reached from this device.',navigator.onLine?null:'offline');
 }finally{b.disabled=false;}
});
