import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createECDH,randomBytes} from 'node:crypto';
import {preparePush} from '../sender.js';
import worker from '../worker.js';
test('standard Web Push request generation using native Web Crypto',async()=>{
 const pair=await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},true,['sign','verify']);
 const publicKey=Buffer.from(await crypto.subtle.exportKey('raw',pair.publicKey)).toString('base64url');
 const privateKey=(await crypto.subtle.exportKey('jwk',pair.privateKey)).d;
 const device=createECDH('prime256v1');device.generateKeys();
 const subscription={endpoint:'https://fcm.googleapis.com/fcm/send/synthetic',keys:{p256dh:device.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}};
 const env={VAPID_PUBLIC_KEY:publicKey,VAPID_PRIVATE_KEY:privateKey,VAPID_SUBJECT:'https://example.test/'};
 const details=await preparePush(env,subscription,{kind:'called'});
 assert.equal(details.method,'POST');assert.ok(details.body.byteLength>0);assert.equal(details.headers.get('content-encoding'),'aes128gcm');
 assert.equal(details.headers.get('ttl'),'120');assert.match(details.headers.get('authorization'),/^vapid /i);
 assert.equal(details.headers.has('content-length'),false);assert.equal(details.redirect,'error');
 await assert.rejects(()=>preparePush(env,{...subscription,endpoint:'https://example.test/invalid'},{kind:'called'}));
});
test('disabled worker rejects subscription without accessing storage',async()=>{
 const r=await worker.fetch(new Request('https://worker.example.test/subscribe',{method:'POST',headers:{Origin:'https://example.test','Content-Type':'application/json'},body:'{}'}),{SITE_ROOT:'https://example.test/TurnAhead/',ENABLED:'false'},{});
 assert.equal(r.status,503);assert.equal((await r.json()).ok,false);
});

test('Worker configs enable redirect error support before the default compatibility date',()=>{
 for(const file of ['wrangler.staging.jsonc','wrangler.example.jsonc']){
  const config=readFileSync(new URL('../'+file,import.meta.url),'utf8');
  assert.match(config,/"fetch_redirect_error"/);
 }
});
