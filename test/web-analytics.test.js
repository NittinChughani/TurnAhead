import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const dir=new URL('../public/',import.meta.url);
const code=readFileSync(new URL('web-analytics.js',dir),'utf8');
const origin='https://nittinchughani.github.io';
function run(url,referrer='',duplicate=false){
 const scripts=[];
 const document={referrer,querySelector:()=>duplicate?{}:null,createElement:()=>({setAttribute(name,value){this[name]=value}}),body:{append:s=>scripts.push(s)}};
 runInNewContext(code,{location:new URL(url),document,URL});
 return scripts;
}
test('analytics loads once for the official public pages only',()=>{
 for(const path of ['', 'index.html','pricing.html','about.html','help.html','privacy.html','terms.html','demo.html']){
  const scripts=run(origin+'/TurnAhead/'+path);
  assert.equal(scripts.length,1);assert.equal(scripts[0].src,'https://static.cloudflareinsights.com/beacon.min.js');
  assert.equal(scripts[0].type,'module');assert.match(JSON.parse(scripts[0]['data-cf-beacon']).token,/^[a-f0-9]{32}$/);
 }
 assert.equal(run(origin+'/TurnAhead/','',true).length,0);
 for(const path of ['track.html','admin.html','desk.html','board.html','activate.html','status.html','v4-preview/index.html','index.html?ticket=private','pricing.html#private'])assert.equal(run(origin+'/TurnAhead/'+path).length,0);
 assert.equal(run('http://127.0.0.1:4173/index.html').length,0);
 assert.equal(run(origin+'/OtherProject/index.html').length,0);
 assert.equal(run(origin+'/TurnAhead/',origin+'/TurnAhead/track.html?ticket=private').length,0);
 assert.equal(run(origin+'/TurnAhead/',origin+'/TurnAhead/desk.html').length,0);
});
test('HTML only installs the analytics loader on approved public pages',()=>{
 const allowed=new Set(['index.html','pricing.html','about.html','help.html','privacy.html','terms.html','demo.html']);
 for(const name of readdirSync(dir).filter(x=>x.endsWith('.html'))){
  const html=readFileSync(new URL(name,dir),'utf8');
  assert.equal(html.includes('./web-analytics.js?v=1'),allowed.has(name),name);
  assert.doesNotMatch(html,/static\.cloudflareinsights\.com/);
 }
});
