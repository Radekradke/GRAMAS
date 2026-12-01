// Generates the VAPID key pair for the reminders server. Run once: node push/generate-vapid.mjs
import { toBase64Url } from './src/webpush.js';

const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
const publicKey = toBase64Url(await crypto.subtle.exportKey('raw', keys.publicKey));
const { d } = await crypto.subtle.exportKey('jwk', keys.privateKey);
console.log('Chave pública (VAPID_PUBLIC_KEY, também VITE_VAPID_PUBLIC_KEY no app):');
console.log(publicKey);
console.log('\nChave privada (secret VAPID_PRIVATE_KEY, nunca publique):');
console.log(d);
