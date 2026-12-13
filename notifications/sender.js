import {buildPushPayload} from '@block65/webcrypto-web-push';
import {safeEndpoint,validSubscription} from './policy.js';

export async function preparePush(env,subscription,data,{ttl=120,urgency='high'}={}){
 if(!validSubscription(subscription))throw Error('Invalid subscription.');
 const payload=await buildPushPayload({data,options:{ttl,urgency}},{endpoint:subscription.endpoint,expirationTime:null,keys:subscription.keys},{subject:env.VAPID_SUBJECT,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY});
 // Fetch calculates the actual encrypted body length. Never send a manual Content-Length.
 const headers=new Headers(payload.headers);headers.delete('content-length');
 return {method:'POST',headers,body:payload.body,redirect:'error'};
}
export async function deliverPush(subscription,prepared){
 if(!safeEndpoint(subscription.endpoint))throw Error('Unsupported push service.');
 return fetch(subscription.endpoint,prepared);
}
