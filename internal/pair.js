import {db,read} from './auth.js';
const storageKey='bt-office-pc-v1';
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
export async function pair(enable){
 if(!confirm(enable?'Chỉ ghép Chrome trên PC này trong 90 ngày? Máy ghép trước sẽ mất quyền đồng bộ.':'Ngắt quyền đồng bộ trên mọi PC?'))return;
 const token=hex(crypto.getRandomValues(new Uint8Array(32)));
 const fingerprint=enable?hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token)))):null;
 await read(db.rpc('bt_pair',{fingerprint}));
 if(enable)localStorage.setItem(storageKey,token);
 else localStorage.removeItem(storageKey);
 return true;
}
