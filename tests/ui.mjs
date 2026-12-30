import {JSDOM} from 'jsdom';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const source=p=>readFileSync(p,'utf8');
const fixture={rooms:[{name:'Test',id:'cs',x:1,z:2,who:'Team',tasks:[{n:'<img>',st:'ok'}]}]};
const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
async function mount(path,role,script,doc){
 const dom=new JSDOM(source(path),{url:'https://example.test/'+path});
 const {window}=dom,{document}=window;
 window.HTMLElement.prototype.scrollIntoView=()=>{};
 const js=script?source(script):document.querySelector('script[type=module]').textContent;
 const mock={from(name){return {select(){return this},order(){return this},limit(){return this},then(resolve){resolve(name==='bt_members'?[{role,label:'Test',id:'1'}]:[])}}}};
 const args={document,window,db:mock,read:async q=>await q,guard:async()=>({role,label:'Test'}),logout:()=>{},loadDoc:async()=>({payload:doc}),Option:window.Option};
 await new AsyncFunction(...Object.keys(args),js.replace(/^import .*$/gm,''))(...Object.values(args));
 return document;
}
for(const role of ['owner','manager','sales','tech','agent']){
 const d=await mount('quan-tri.html',role,'internal/dashboard.js');
 const hidden=id=>d.getElementById(id).hidden;
 assert.equal(d.getElementById('notice').textContent,'');
 assert.equal(hidden('report'),!['owner','manager'].includes(role));
 assert.equal(hidden('access'),role!=='owner');
 assert.equal(hidden('move'),['agent','tech'].includes(role));
 assert.equal(hidden('stock'),role==='agent');
}
const office=await mount('van-phong/index.html','owner',null,fixture);
assert.equal(office.querySelector('#rname').textContent,'Test');
assert.equal(office.querySelector('#tasks img'),null);
const prices=await mount('dinh-gia/index.html','owner');
assert.ok(prices.querySelector('#model').options.length);
const sales=await mount('dinh-gia/index.html','sales',null,{models:[{name:'Test',price:100}],rates:{}});
assert.equal(sales.querySelector('[data-tab=banggia]'),null);
const login=new JSDOM(source('admin-login.html')).window.document;
assert.equal(login.querySelector('form').method,'post');
assert.equal(login.querySelector('fieldset').disabled,true);
assert.equal(login.querySelector('input[type=password]').name,'');
console.log('PASS: 5 dashboards, 3D room panel, prices, login fallback');
