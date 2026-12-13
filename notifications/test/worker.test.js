import test from 'node:test';
import assert from 'node:assert/strict';
import {createECDH,randomBytes} from 'node:crypto';
import webpush from 'web-push';
import worker from '../worker.js';
test('standard Web Push request generation with synthetic keys',()=>{
 const vapid=webpush.generateVAPIDKeys(),device=createECDH('prime256v1');device.generateKeys();
 const details=webpush.generateRequestDetails({endpoint:'https://fcm.googleapis.com/fcm/send/synthetic',keys:{p256dh:device.getPublicKey().toString('base64url'),auth:randomBytes(16).toString('base64url')}},JSON.stringify({kind:'called'}),{TTL:120,urgency:'high',vapidDetails:{subject:'https://example.test/',publicKey:vapid.publicKey,privateKey:vapid.privateKey}});
 assert.equal(details.method,'POST');assert.ok(details.body.length>0);assert.equal(details.headers['Content-Encoding'],'aes128gcm');
});
test('disabled worker rejects subscription without accessing storage',async()=>{
 const r=await worker.fetch(new Request('https://worker.example.test/subscribe',{method:'POST',headers:{Origin:'https://example.test','Content-Type':'application/json'},body:'{}'}),{SITE_ROOT:'https://example.test/TurnAhead/',ENABLED:'false'},{});
 assert.equal(r.status,503);assert.equal((await r.json()).ok,false);
});
