import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('all active pages load motion exactly once',()=>{
 for(const f of readdirSync(new URL('../public/',import.meta.url)).filter(f=>f.endsWith('.html'))){
  const h=read('public/'+f);
  // Error pages intentionally carry independent motion styles to survive broken asset paths.
  if(['404.html','error.html'].includes(f)){
   assert.match(h,/@media\(prefers-reduced-motion:reduce\)/);
   assert.doesNotMatch(h,/\.\/motion\.(css|js)/);
   continue;
  }
  assert.equal((h.match(/href="\.\/motion\.css\?v=1"/g)||[]).length,1,f);
  assert.equal((h.match(/src="\.\/motion\.js\?v=1"/g)||[]).length,1,f);
 }
});
test('motion protects print and reduced-motion users',()=>{
 const css=read('public/motion.css');
 assert.match(css,/@media screen and \(prefers-reduced-motion:no-preference\)/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
 assert.match(css,/@media print/);
 assert.doesNotMatch(css,/display\s*:\s*none|visibility\s*:\s*hidden|pointer-events\s*:/);
});
test('metric changes animate only actual new text; reduced motion cancels',()=>{
 let animations=0,cancels=0;const callbacks={};
 const reduce={matches:false,addEventListener(t,cb){callbacks[t]=cb;}};
 const metric={textContent:'3',isConnected:true,getClientRects:()=>[{}],animate(){animations++;return{cancel(){cancels++;},addEventListener(){}}}};
 const observers=[];
 const document={hidden:false,documentElement:{},body:{classList:{contains:()=>false}},getElementById:id=>id==='ahead-count'?metric:null,addEventListener(){}};
 vm.runInNewContext(read('public/motion.js'),{document,window:{MutationObserver:true,addEventListener(){}},matchMedia:q=>q==='print'?{matches:false,addEventListener(){}}:reduce,MutationObserver:class{constructor(cb){observers.push(cb);}observe(){}},setTimeout,clearTimeout});
 metric.textContent='2';observers[0]();assert.equal(animations,1);assert.equal(metric.textContent,'2');
 observers[0]();assert.equal(animations,1);
 reduce.matches=true;callbacks.change();assert.equal(cancels,1);
 metric.textContent='1';observers[0]();assert.equal(animations,1);assert.equal(metric.textContent,'1');
});
