import {db,page,read,logout} from './auth.js';
const el=id=>document.getElementById(id);
const form=el('login'), msg=el('msg'), pass=el('password'), code=el('code'), email=el('email');
let factor,reset=false;
function show(text){msg.textContent=text}
function unlock(){
 el('fields').disabled=false;
 el('submit').disabled=false;
}
async function next(){
 const {user}=await read(db.auth.getUser());
 const me=await read(db.from('bt_members').select('role').eq('id',user.id).single());
 if(me.role==='disabled')throw Error();
 if(me.role!=='agent'){
 const {currentLevel}=await read(db.auth.mfa.getAuthenticatorAssuranceLevel());
 if(currentLevel!=='aal2'){
 const {totp}=await read(db.auth.mfa.listFactors());
 factor=totp[0]?.id;
 if(!factor){
 const result=await read(db.auth.mfa.enroll({factorType:'totp',friendlyName:'Bình Táo '+Date.now()}));
 factor=result.id;
 el('qr').src=result.totp.qr_code;
 el('qr').hidden=false;
 }
 el('credentials').hidden=true;
 email.disabled=pass.disabled=true;
 code.hidden=false;code.required=true;
 el('submit').textContent='Xác thực';
 show(totp.length?'Nhập mã từ ứng dụng xác thực.':'Quét mã QR bằng ứng dụng xác thực rồi nhập 6 chữ số. Giữ kín mã QR.');
 return;
 }
 }
 location.replace(page('quan-tri.html'));
}
el('exit').onclick=logout;
el('toggle').onclick=()=>{
 pass.type=pass.type==='password'?'text':'password';
 el('toggle').textContent=pass.type==='text'?'Ẩn':'Hiện';
};
el('recover').onclick=async()=>{
 if(!email.reportValidity())return;
 el('recover').disabled=true;
 try{
 await read(db.auth.resetPasswordForEmail(email.value.trim(),{redirectTo:page('admin-login.html')+'?reset=1'}));
 show('Nếu tài khoản hợp lệ, hãy mở liên kết trong email ngay tại tab này.');
 }catch{show('Không gửi được yêu cầu. Vui lòng thử lại sau.')}
 el('recover').disabled=false;
};
form.onsubmit=async e=>{
 e.preventDefault();
 el('submit').disabled=true;
 try{
 if(reset){
 await read(db.auth.updateUser({password:pass.value}));
 return await logout();
 }
 if(factor){
 await read(db.auth.mfa.challengeAndVerify({factorId:factor,code:code.value}));
 }else{
 await read(db.auth.signInWithPassword({email:email.value.trim(),password:pass.value}));
 pass.value='';
 }
 await next();
 }catch{show('Không xác thực được. Kiểm tra thông tin, mã và quyền tài khoản.')}
 finally{el('submit').disabled=false}
};
async function init(){
 if(!db)return show('Chưa kết nối hệ thống quản trị. Đăng nhập đang tạm khóa.');
 const params=new URLSearchParams(location.search);
 const hash=new URLSearchParams(location.hash.slice(1));
 if(hash.has('error')){history.replaceState(null,'',page('admin-login.html'));throw Error()}
 if(params.has('reset')||hash.get('type')==='invite'||hash.get('type')==='recovery'){

 history.replaceState(null,'',page('admin-login.html'));
 if(params.has('code'))await read(db.auth.exchangeCodeForSession(params.get('code')));
 else await read(db.auth.setSession({access_token:hash.get('access_token'),refresh_token:hash.get('refresh_token')}));
 const {user}=await read(db.auth.getUser());
 el('login-title').textContent='Đặt mật khẩu';
 el('login-title').nextElementSibling.textContent=user.email;
 reset=true;
 email.disabled=true;el('emailGroup').hidden=el('recover').hidden=true;
 pass.autocomplete='new-password';pass.minLength=12;
 el('submit').textContent='Lưu mật khẩu mới';
 show('Nhập mật khẩu mới từ 12 ký tự.');
 }else show('');
 unlock();
}
init().catch(()=>show('Liên kết không hợp lệ hoặc đã hết hạn. Hãy yêu cầu lại.'));
