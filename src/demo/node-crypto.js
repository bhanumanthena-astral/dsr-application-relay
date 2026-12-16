// Browser stand-in for the few node:crypto functions domain code uses.
// Wired up only by `vite build --mode demo` (see vite.config.js).
import {Buffer} from 'buffer';
import {scrypt} from '@noble/hashes/scrypt.js';

globalThis.Buffer??=Buffer;
export const randomUUID=()=>crypto.randomUUID();
export const randomBytes=size=>Buffer.from(crypto.getRandomValues(new Uint8Array(size)));
export const scryptSync=(password,salt,dkLen)=>Buffer.from(scrypt(new TextEncoder().encode(password),new TextEncoder().encode(salt),{N:16384,r:8,p:1,dkLen}));
export function timingSafeEqual(a,b){
 if(a.length!==b.length)throw new RangeError('Input buffers must have the same byte length');
 let difference=0;for(let i=0;i<a.length;i++)difference|=a[i]^b[i];
 return difference===0;
}
