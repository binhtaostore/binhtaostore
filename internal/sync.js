import {key,url} from './config.js';
const form=document.querySelector('form'),msg=document.querySelector('output');
async function sync(batch){
 const secret=localStorage.getItem('bt-office-pc-v1');
 if(!secret)throw Error();
 const result=await fetch(url+'/rest/v1/rpc/bt_sync',{method:'POST',headers:{apikey:key,'Content-Type':'application/json'},body:JSON.stringify({secret,batch}),cache:'no-store',redirect:'error',credentials:'omit'});
 if(!result.ok){
 const info=await result.json().catch(()=>({}));
 const reasons={unpaired:'PC chưa ghép',stale:'Thời gian cũ hoặc trùng','invalid batch':'Sai thời gian hoặc định dạng',incomplete:'Thiếu hoặc trùng mã','invalid status':'Sai trạng thái hoặc giờ chạy tiếp'};
 const reason=Object.hasOwn(reasons,info.message)?reasons[info.message]:'Kiểm tra cấu hình';
 const code=/^[A-Z0-9]{5,10}$/.test(info.code)?info.code:'';
 throw Object.assign(Error(),{hint:reason+' ('+result.status+' '+code+')'});
 }
 return await result.json();
}
form.onsubmit=async e=>{
 e.preventDefault();form.querySelector('button').disabled=true;
 try{
 const batch=JSON.parse(document.getElementById('payload').value);
 if(!batch||!Array.isArray(batch.tasks)||batch.tasks.length!==12)throw Error();
 if(await sync(batch)!==12)throw Error();
 form.reset();msg.textContent='Đã đồng bộ 12/12 • '+batch.stamp;
 }catch(error){
 const hint=error.hint||(error instanceof SyntaxError?'Sai JSON':error instanceof TypeError?'Kiểm tra kết nối':'Kiểm tra số lượng mã và quyền máy');
 msg.textContent='Chưa xác nhận đồng bộ. '+hint+'. Không tự gửi lại.';
 }
 finally{form.querySelector('button').disabled=false}
};
try{
 if(await sync(null)!==0)throw Error();
 msg.textContent='PC đã ghép • Sẵn sàng nhận 12 trạng thái lịch';form.hidden=false;
}catch{msg.textContent='Máy chưa ghép, hết hạn hoặc mất kết nối. Liên hệ Giám đốc.'}
