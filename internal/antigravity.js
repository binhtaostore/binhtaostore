import {url,key} from './config.js';
const el=id=>document.getElementById(id);
const slot='bt-ag-report-v1';
const hex=bytes=>Array.from(new Uint8Array(bytes),v=>v.toString(16).padStart(2,'0')).join('');
const tell=msg=>{el('status').textContent=msg};
const safe={credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'};
async function report(verdict){
 const device_key=localStorage.getItem(slot);
 if(!device_key)throw Error();
 const r=await fetch(url+'/rest/v1/rpc/bt_ag_report',{...safe,method:'POST',
  headers:{apikey:key,'Content-Type':'application/json'},signal:AbortSignal.timeout(12000),
  body:JSON.stringify({device_key,verdict})});
 const data=await r.json();
 if(!r.ok)throw Error(data.message==='unpaired'?'unpaired':data.message==='too soon'?'busy':'offline');
 return data;
}
async function identify(){
 el('check').disabled=true;
 el('pair').hidden=true;
 tell('Đang kiểm tra quyền gửi…');
 try{
  if(window.self!==window.top)throw Error();
  if(!localStorage.getItem(slot))localStorage.setItem(slot,hex(crypto.getRandomValues(new Uint8Array(32))));
  const data=await report(null);
  if(data.paired!==true)throw Error();
  tell('Đã ghép trình duyệt. Sẵn sàng kiểm tra trang chủ.');
  el('check').disabled=false;
 }catch(e){
  if(e.message!=='unpaired'){tell('Không xác minh được. Kiểm tra mạng và quyền lưu dữ liệu trang.');return}
  const bytes=new TextEncoder().encode(localStorage.getItem(slot));
  el('fingerprint').textContent=hex(await crypto.subtle.digest('SHA-256',bytes));
  el('pair').hidden=false;
  tell('Chờ Giám đốc ghép trình duyệt này.');
 }
}
el('refresh').onclick=identify;
el('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(el('fingerprint').textContent);tell('Đã sao chép mã nhận diện.')}
 catch{tell('Chọn và sao chép mã nhận diện bên dưới.')}
};
el('check').onclick=async()=>{
 el('check').disabled=el('refresh').disabled=true;
 tell('Đang kiểm tra trang chủ…');
 let verdict='warn';
 try{
  const r=await fetch('./index.html',{...safe,signal:AbortSignal.timeout(10000)});
  if(r.ok && r.headers.get('content-type')?.includes('text/html') &&
    /<title>\s*Bình Táo Store\b/i.test(await r.text()))verdict='ok';
 }catch{/* Report that this browser could not verify the public page. */}
 try{
  const data=await report(verdict);
  if(data.outcome!==verdict||!Number.isFinite(Date.parse(data.checked)))throw Error();
  const time=new Date(data.checked).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
  tell('Đã gửi kết quả · '+time+' · '+(verdict==='ok'?'Trang chủ phản hồi đúng':'Chưa xác minh được trang chủ'));
 }catch(e){
  tell(e.message==='busy'?'Đã có kết quả trong 30 giây qua. Kiểm tra trong văn phòng.':'Chưa xác nhận đã gửi. Kiểm tra văn phòng trước khi thử lại.');
 }finally{el('refresh').disabled=false}
};
await identify();
