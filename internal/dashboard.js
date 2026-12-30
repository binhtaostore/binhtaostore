import {guard,db,read,logout,loadDoc,saveDoc} from './auth.js';
const roles={owner:'Giám đốc',manager:'Quản lý',sales:'Bán hàng',tech:'Kỹ thuật',agent:'Agent AI',disabled:'Đã khóa'};
const states={new:'Chờ làm',doing:'Đang làm',done:'Đã xong'};
const $=id=>document.getElementById(id);
const me=await guard(['owner','manager','sales','tech','agent']);
const admin=['owner','manager'].includes(me.role);
const currency=x=>BigInt(x).toLocaleString('vi-VN')+' ₫';
const zone={timeZone:'Asia/Ho_Chi_Minh'};
const stamp=x=>new Date(x).toLocaleString('vi-VN',zone);
const notice=s=>$('notice').textContent=s;
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
function select(el,options){
 el.replaceChildren(...Object.entries(options).map(([key,text])=>new Option(text,key)));
}
function table(id,heads,rows){
 const t=node('table','');
 for(const [i,row] of [heads,...rows].entries()){
 const tr=t.insertRow();
 for(const text of row)tr.append(node(i?'td':'th',text));
 }
 $(id).replaceChildren(rows.length?t:node('p','Chưa có dữ liệu.'));
}
function bind(form,fn){
 form.onsubmit=async e=>{
 e.preventDefault();
 const btn=form.querySelector('button');
 btn.disabled=true;
 notice('');
 try{
 const done=await fn(new FormData(form));
 if(done===false)return;
 form.reset();
 notice('Đã lưu.');
 try{await render()}catch{notice('Đã ghi dữ liệu. Hãy tải lại trang để xem kết quả.')}
 }catch(err){
 notice(err.message==='insufficient stock'?'Không đủ hàng trong kho.':err.code==='23505'?'Mã đã tồn tại. Tải lại để kiểm tra.':'Chưa xác nhận được thay đổi. Kiểm tra dữ liệu, quyền và kết nối trước khi thử lại.');
 }finally{btn.disabled=false}
 };
}
$('exit').onclick=logout;
$('refresh').onclick=()=>location.reload();
$('me').textContent=me.label+' · '+roles[me.role];
$('prices').hidden=!(admin||me.role==='sales');
$('office').hidden=$('report').hidden=$('history').hidden=$('team').hidden=$('assign').hidden=!admin;
$('access').hidden=me.role!=='owner';
$('stock').hidden=me.role==='agent';
$('move').hidden=$('prices').hidden;
$('tasks').hidden=false;
const move=$('move').elements;
if(admin)move.type.add(new Option('Nhập kho','in'));
move.type.onchange=()=>{move.amount.hidden=move.amount.disabled=move.type.value==='in'};
let request=crypto.randomUUID(),members=[],office;
bind($('move'),async f=>{
 const sale=f.get('type')==='sale';
 const units=Number(f.get('qty'))*(sale?-1:1);
 const amount=Number(f.get('amount'));
 if(!confirm([sale?'Bán':'Nhập',Math.abs(units),f.get('sku'),currency(amount)].join(' · ')))return false;
 await read(db.rpc('bt_move',{request_id:request,product:f.get('sku'),units,amount}));
 request=crypto.randomUUID();
 move.amount.hidden=move.amount.disabled=false;
});
bind($('assign'),f=>read(db.from('bt_jobs').insert({assignee:f.get('person'),title:f.get('title')})));
const fields=$('grant').elements;
select(fields.role,Object.fromEntries(Object.entries(roles).filter(([r])=>r!=='owner')));
bind($('grant'),async f=>{
 const id=f.get('uid').trim(),label=f.get('label').trim(),role=f.get('role');
 if(!confirm(label+' · '+id+' → '+roles[role]+'?'))return false;
 const q=db.from('bt_members');
 await read((members.some(m=>m.id===id)?q.update({label,role}).eq('id',id):q.insert({id,label,role})).select().single());
});
bind($('upload'),async f=>{
 const file=f.get('file');
 if(file.size>2000000)throw Error();
 const data=JSON.parse(await file.text());
 if(!Array.isArray(data.rooms)||!data.rooms.length||data.rooms.some(r=>!/^[-a-z0-9_]+$/i.test(r.id)||typeof r.name!=='string'||!Number.isFinite(r.x)||!Number.isFinite(r.z)||!Array.isArray(r.tasks)))throw Error();
 if(!confirm('Lưu '+data.rooms.length+' phòng?'))return false;
 await saveDoc(office,data);
});
const person=id=>members.find(m=>m.id===id)?.label||id||'Hệ thống';
async function render(){
 if(admin){
 members=await read(db.from('bt_members').select().order('label'));
 $('members').replaceChildren();
 for(const m of members){
 const edit=me.role==='owner'&&m.role!=='owner';
 const b=node(edit?'button':'p',m.label+' · '+roles[m.role]);
 if(edit)b.onclick=()=>{
 $('access').open=true;
 fields.uid.value=m.id; fields.label.value=m.label; fields.role.value=m.role;
 fields.label.focus();
 };
 $('members').append(b,document.createTextNode(' '));
 }
 select($('assign').elements.person,Object.fromEntries(members.filter(m=>m.role!=='disabled').map(m=>[m.id,m.label])));
 office=await loadDoc('office');
 const daily=await read(db.from('bt_daily').select().order('day',{ascending:false}).limit(30));
 const today=new Date().toLocaleDateString('sv-SE',zone);
 $('total').textContent=currency(daily.find(d=>d.day===today)?.total||0);
 table('daily',['Ngày','Đã bán','Doanh thu'],daily.map(d=>[d.day,d.sold,currency(d.total)]));
 const logs=await read(db.from('bt_log').select().order('id',{ascending:false}).limit(50));
 const types={bridge:'Đồng bộ PC',bt_members:'Tài khoản',bt_jobs:'Công việc',bt_docs:'Tài liệu',bt_ledger:'Giao dịch'};
 table('logs',['Thời gian','Người thực hiện','Thao tác','Mã'],logs.map(l=>{
 const [type,verb]=l.action.split('.');
 return [stamp(l.created_at),person(l.actor),(verb==='INSERT'?'Thêm ':'Sửa ')+types[type],l.item];
 }));
 }
 if(me.role!=='agent'){
 const stock=await read(db.from('bt_stock').select().order('sku'));
 table('items',['Mã hàng','Số lượng'],stock.map(r=>[r.sku,r.qty]));
 }
 const jobs=await read(db.from('bt_jobs').select().order('created_at',{ascending:false}));
 $('jobs').replaceChildren();
 if(!jobs.length)$('jobs').append(node('p','Chưa có công việc.'));
 for(const job of jobs){
 const form=node('form','');form.className='row';
 const status=node('select','');status.name='state';select(status,states);status.value=job.state;
 const note=Object.assign(node('input',''),{name:'result',placeholder:'Kết quả',maxLength:2000,value:job.result});
 form.append(node('b',(admin?person(job.assignee)+' · ':'')+job.title),status,note,node('button','Lưu'));
 bind(form,f=>read(db.from('bt_jobs').update({state:f.get('state'),result:f.get('result')}).eq('id',job.id).select().single()));
 $('jobs').append(form);
 }
}
try{await render();notice('')}catch{notice('Không tải đủ dữ liệu. Kiểm tra kết nối rồi làm mới.')}
if(me.role==='owner'){
 const box=node('details','');
 box.append(node('summary','Đồng bộ Claude trên PC'),node('p','Chỉ ghép Chrome trên máy cửa hàng. Quyền cập nhật trạng thái hết hạn sau 90 ngày, độc lập với phiên đăng nhập.'));
 for(const enable of [true,false]){
 const button=node('button',enable?'Ghép Chrome này':'Ngắt đồng bộ');
 button.onclick=async()=>{
 button.disabled=true;
 try{
 const {pair}=await import('./pair.js');
 if(await pair(enable))notice(enable?'Đã ghép Chrome này.':'Đã ngắt đồng bộ.');
 }catch{notice('Chưa xác nhận thay đổi quyền PC.')}
 finally{button.disabled=false}
 };
 box.append(button,document.createTextNode(' '));
 }
 $('team').append(box);
}
