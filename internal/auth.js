import {url,key} from './config.js';
export const page = name => new URL('../'+name,import.meta.url).href;
export const ready = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url) && /^sb_publishable_[\w-]+$/.test(key);
export const db = ready && window.supabase?.createClient(url,key,{auth:{
 storage:sessionStorage, storageKey:'bt-session', flowType:'pkce',detectSessionInUrl:false
}});
export async function read(query){
 const {data,error}=await query;
 if(error) throw error;
 return data;
}
export async function logout(){
 try{await db.auth.signOut({scope:'local'})}finally{
 sessionStorage.removeItem('bt-session');
 location.replace(page('admin-login.html'));
 }
}
export async function guard(roles){
 try{
 if(!db)throw Error();
 const {user}=await read(db.auth.getUser());
 const me=await read(db.from('bt_members').select().eq('id',user.id).single());
 const {currentLevel}=await read(db.auth.mfa.getAuthenticatorAssuranceLevel());
 if(!roles.includes(me.role)||(me.role!=='agent' && currentLevel!=='aal2'))throw Error();
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 db.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')location.replace(page('admin-login.html'))});
 const check=async()=>{
 try{
 const row=await read(db.from('bt_members').select('role').eq('id',user.id).single());
 if(row.role!==me.role)throw Error();
 }catch{location.replace(page('admin-login.html'))}
 };
 setInterval(check,60000);
 return me;
 }catch{
 location.replace(page('admin-login.html'));
 throw Error('Cần đăng nhập và có quyền phù hợp');
 }
}
export async function loadDoc(kind){
 return await read(db.from('bt_docs').select().eq('kind',kind).maybeSingle()) || {kind,revision:0};
}
export async function saveDoc(doc,payload){
 const table=db.from('bt_docs');
 const q=doc.revision?table.update({payload}).eq('kind',doc.kind).eq('revision',doc.revision)
 :table.insert({kind:doc.kind,payload});
 const row=await read(q.select('revision').single());
 doc.revision=row.revision;
}
