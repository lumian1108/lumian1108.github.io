/* Pure cashbook calculations. No booking or membership writes. */
(function(root){
'use strict';
const records=typeof module!=='undefined'&&module.exports?require('./admin-records.js'):root.LumianRecords;
const categories=['임대료','관리용품','광고비','공과금','인건비','기타'];
function validDate(date){return typeof date==='string'&&/^20\d\d-\d\d-\d\d$/.test(date)&&records.dateKey(...date.split('-'))===date}
function validateExpense(e,today=records.today()){
 return e&&validDate(e.date)&&e.date<=today&&categories.includes(e.category)&&Number.isSafeInteger(e.amount)&&e.amount>0&&e.amount<=100000000&&typeof e.description==='string'&&e.description.trim().length>0&&e.description.length<=200;
}
function totals(payments,expenses,voids,month){
 const list=Object.entries(expenses||{}).filter(([id,e])=>validateExpense(e,'2100-12-31')&&e.date.startsWith(month+'-'));
 const active=list.filter(([id])=>!voids?.[id]);
 const sum=a=>a.reduce((n,x)=>n+x.amount,0);
 const revenue=sum(Object.values(payments||{}).filter(p=>p&&validDate(p.date)&&p.date.startsWith(month+'-')&&Number.isSafeInteger(p.amount)&&p.amount>=0));
 const spent=sum(active.map(([,e])=>e));
 return {revenue,spent,net:revenue-spent,rows:list.sort((a,b)=>b[1].date.localeCompare(a[1].date)||b[0].localeCompare(a[0]))};
}
const api={categories,validateExpense,totals};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LumianExpense=api;
})(typeof globalThis==='undefined'?this:globalThis);
