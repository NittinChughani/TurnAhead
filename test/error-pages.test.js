import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const load=name=>readFileSync(new URL('../public/'+name,import.meta.url),'utf8');
function render(file,search='',pathname='/TurnAhead/error.html',saved='dark'){
 const html=load(file),nodes=new Map(),links={};
 function get(id){if(!nodes.has(id))nodes.set(id,{textContent:'',hidden:false,attrs:{},setAttribute(k,v){this.attrs[k]=v;},addEventListener(){}});return nodes.get(id);}
 const document={body:{dataset:{errorMode:html.match(/data-error-mode="([^"]+)"/)[1]}},documentElement:{dataset:{}},getElementById:get,querySelectorAll(sel){return [links[sel]??={href:''}];}};
 const script=html.match(/<script>([\s\S]+)<\/script>/)[1];
 runInNewContext(script,{document,location:{search,pathname},URLSearchParams,localStorage:{getItem:()=>saved},matchMedia:()=>({matches:false})});
 return {get,document,links};
}
test('native 404 always displays 404 and resolves nested GitHub Pages links',()=>{
 const r=render('404.html','?code=500','/TurnAhead/broken/nested/page');
 assert.equal(r.get('ticket-code').textContent,'404');
 assert.equal(r.links['[data-home]'].href,'/TurnAhead/');
 assert.equal(r.links['[data-help]'].href,'/TurnAhead/help.html');
 assert.equal(r.get('brand-logo').src,'/TurnAhead/assets/brand-dark-blended.webp');
});
test('shared error page preserves valid HTTP error codes and uses code-specific messages',()=>{
 const seen=new Set();
 for(const code of ['400','401','403','404','408','409','410','429','500','502','503','504']){
  const r=render('error.html','?code='+code,'/error.html','light');
  assert.equal(r.get('ticket-code').textContent,code);assert.match(r.document.title,new RegExp(code));
  seen.add(r.get('error-title').textContent);assert.equal(r.links['[data-home]'].href,'/');
 }
 assert.equal(seen.size,12);
});
test('unknown, offline and unsafe values are handled without reflecting raw input',()=>{
 assert.equal(render('error.html','?code=599').get('ticket-code').textContent,'599');
 assert.equal(render('error.html','?code=offline').get('error-label').textContent,'ERROR / OFFLINE');
 for(const value of ['','200','<img src=x>','constructor','__proto__','401abc']){
  const r=render('error.html','?code='+encodeURIComponent(value));
  assert.equal(r.get('ticket-code').textContent,'—');
  assert.equal(r.get('error-label').textContent,'ERROR / UNKNOWN');
 }
});
test('both error pages share styling and status mapping; no private data dependencies',()=>{
 const a=load('404.html'),b=load('error.html');
 assert.equal(a.match(/<style>([\s\S]+)<\/style>/)[1],b.match(/<style>([\s\S]+)<\/style>/)[1]);
 assert.equal(a.match(/<script>([\s\S]+)<\/script>/)[1],b.match(/<script>([\s\S]+)<\/script>/)[1]);
 for(const page of [a,b]){assert.match(page,/prefers-reduced-motion/);assert.match(page,/noindex,nofollow/);assert.match(page,/no-referrer/);assert.doesNotMatch(page,/firebase|web-analytics|fetch\(/i);}
});
