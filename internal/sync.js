import {key,url} from './config.js';
const form=document.querySelector('form'),msg=document.querySelector('output');
async function sync(batch){
 const secret=localStorage.getItem('bt-office-pc-v1');
 if(!secret)throw Error();
 const result=await fetch(url+'/rest/v1/rpc/bt_sync',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({secret,batch}),cache:'no-store',redirect:'error',credentials:'omit'});
 if(!result.ok)throw Error();
 return await result.json();
}
form.onsubmit=async e=>{
 e.preventDefault();form.querySelector('button').disabled=true;
 try{
 const batch=JSON.parse(form.elements.payload.value);
 if(!batch||!Array.isArray(batch.tasks)||batch.tasks.length!==12)throw Error();
 if(await sync(batch)!==12)throw Error();
 form.reset();msg.textContent='Đã đồng bộ 12/12 • '+batch.stamp;
 }catch{msg.textContent='Chưa xác nhận đồng bộ. Kiểm tra mã, giờ, trạng thái và quyền máy. Không tự gửi lại.'}
 finally{form.querySelector('button').disabled=false}
};
try{
 if(await sync(null)!==0)throw Error();
 msg.textContent='PC đã ghép • Sẵn sàng nhận 12 trạng thái';form.hidden=false;
}catch{msg.textContent='Máy chưa ghép, hết hạn hoặc mất kết nối. Liên hệ Giám đốc.'}
