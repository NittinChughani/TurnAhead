import test from 'node:test';
import assert from 'node:assert/strict';
import {devicePilot} from '../pilot.js';
const origin='https://test.example';
const env={PILOT_TEST_ENABLED:'true',ENABLED:'false',PILOT_ORIGIN:origin,VAPID_PUBLIC_KEY:'sample-public-key'};
const get=path=>new Request(origin+path);
test('isolated pilot serves only from its configured origin and never with production enabled',async()=>{
 assert.equal(await devicePilot(get('/subscribe'),env,{},null,null),null);
 assert.equal((await devicePilot(get('/pilot'),{...env,ENABLED:'true'},{},null,null)).status,404);
 assert.equal((await devicePilot(get('/pilot'),{...env,PILOT_TEST_ENABLED:'false'},{},null,null)).status,404);
 const page=await devicePilot(get('/pilot'),env,{},null,null);
 assert.equal(page.status,200);assert.match(await page.text(),/No real patient data/);
 assert.equal((await devicePilot(get('/pilot-key'),env,{},null,null)).status,200);
});
test('pilot sender refuses missing origin, missing token, and expired code',async()=>{
 const request=(headers={})=>new Request(origin+'/pilot-test',{method:'POST',headers});
 assert.equal((await devicePilot(request(),env,{},null,null)).status,403);
 const headers={Origin:origin,'CF-Connecting-IP':'192.0.2.1',Authorization:'Bearer '+ 'A'.repeat(32)};
 assert.equal((await devicePilot(request(headers),env,{},null,async()=>{})).status,403);
 const expired={...env,VAPID_PRIVATE_KEY:'synthetic',PILOT_TEST_TOKEN:'A'.repeat(32),PILOT_TEST_EXPIRES:'1'};
 assert.equal((await devicePilot(request(headers),expired,{},null,async()=>{})).status,403);
});

test('pilot service worker uses a valid script response and uncached root registration',async()=>{
 const worker=await devicePilot(get('/pilot-sw.js?v=2'),env,{},null,null);
 assert.equal(worker.status,200);
 assert.match(worker.headers.get('content-type'),/^application\/javascript/);
 assert.equal(worker.headers.get('service-worker-allowed'),'/');
 assert.match(worker.headers.get('cache-control'),/no-store/);
 assert.equal(worker.headers.get('content-security-policy'),null);
 const script=await worker.text();assert.match(script,/addEventListener\('push'/);
 const client=await devicePilot(get('/pilot.js?v=2'),env,{},null,null);
 const js=await client.text();assert.match(js,/updateViaCache:'none'/);assert.match(js,/Service worker download failed/);
});
