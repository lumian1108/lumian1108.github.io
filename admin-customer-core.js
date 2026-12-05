/* Read-only customer record projection. A contact is not a verified identity. */
(function(root){
'use strict';
const records=typeof module!=='undefined'&&module.exports?require('./admin-records.js'):root.LumianRecords;
const entries=x=>Object.entries(x||{}).filter(([,v])=>v&&typeof v==='object'&&!Array.isArray(v));
const phoneKey=value=>String(value||'').replace(/[^0-9]/g,'').replace(/^82(?=10)/,'0');
const canNote=phone=>/^\d{7,15}$/.test(phone);
const date=b=>records.bookingDate(b);
const order=b=>date(b)+' '+String(b?.time||'');
const text=x=>String(x||'').trim();
function groupCustomers(bookings,members){
 const groups=new Map();let missing=0;
 function group(phone){if(!groups.has(phone))groups.set(phone,{phone,bookings:[],members:[],names:new Set()});return groups.get(phone)}
 for(const [key,b] of entries(bookings)){
  const phone=phoneKey(b.phone);if(!phone){missing++;continue}
  const g=group(phone);g.bookings.push({key,...b,key});if(text(b.name))g.names.add(text(b.name));
 }
 for(const [key,m] of entries(members)){
  const phone=phoneKey(m.phone);if(!phone)continue;
  const g=group(phone);g.members.push({key,...m,key});if(text(m.name))g.names.add(text(m.name));
 }
 const customers=[...groups.values()].map(g=>{
  g.bookings.sort((a,b)=>order(b).localeCompare(order(a))||a.key.localeCompare(b.key));
  const names=[...g.names];return {...g,names,name:text(g.bookings.find(b=>text(b.name))?.name)||text(g.members.find(m=>text(m.name))?.name)||'이름 미입력',confirmed:g.bookings.filter(b=>b.status==='confirmed').length,recent:order(g.bookings[0]),conflict:names.length>1}
 }).sort((a,b)=>b.recent.localeCompare(a.recent)||a.name.localeCompare(b.name,'ko'));
 return {customers,missing};
}
function summarize(group,attendance,payments,now=Date.now()){
 const visits=group.bookings.map(b=>{const a=records.latest(attendance?.[b.key],b);return {...b,visit:a?.status||null,recordable:records.canRecord(b,now)}});
 const paid=visits.flatMap(b=>{const p=payments?.[b.key];const amount=Number(p?.amount);return p&&p.amount!==null&&p.amount!==''&&Number.isSafeInteger(amount)&&amount>0?[{key:b.key,date:text(p.date),program:text(p.program)||text(b.program),amount}]:[]}).sort((a,b)=>b.date.localeCompare(a.date));
 return {visits,paid,completed:visits.filter(b=>b.visit==='completed').length,noShow:visits.filter(b=>b.visit==='noShow').length,totalPaid:paid.reduce((n,p)=>n+p.amount,0),members:group.members.map(m=>({...m,expiryInfo:records.expiryInfo(m,records.today(now))}))};
}
const api={phoneKey,canNote,groupCustomers,summarize};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LumianCustomerCore=api;
})(typeof globalThis==='undefined'?this:globalThis);
