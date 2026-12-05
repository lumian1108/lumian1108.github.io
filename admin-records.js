/* Pure operational helpers: keep the reservation and membership source records intact. */
(function(root){
'use strict';
function dateKey(y,m,d){
 y=Number(y);m=Number(m);d=Number(d);
 if(!Number.isInteger(y)||y<2000||y>2100||!Number.isInteger(m)||!Number.isInteger(d))return '';
 const v=new Date(Date.UTC(y,m-1,d));
 if(v.getUTCFullYear()!==y||v.getUTCMonth()+1!==m||v.getUTCDate()!==d)return '';
 return v.toISOString().slice(0,10);
}
function today(now=Date.now()){return new Date(now+9*3600000).toISOString().slice(0,10)}
function bookingDate(b){return b?dateKey(b.year,b.month,b.day):''}
function canRecord(b,now=Date.now()){
 if(!b||!['confirmed',undefined,null,''].includes(b.status))return false;
 const date=bookingDate(b);
 if(!date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(b.time||''))return false;
 const start=Date.parse(date+'T'+b.time+':00+09:00');
 // For legacy bookings without duration, require the next calendar day.
 const duration=Number(b.duration);
 return Number.isFinite(duration)&&duration>0&&duration<=1440?start+duration*60000<=now:date<today(now);
}
function latest(events,b){
 return Object.entries(events||{}).filter(([id,e])=>e&&e.date===bookingDate(b)&&e.time===b?.time&&['completed','noShow','unrecorded'].includes(e.status))
 .sort((a,z)=>Number(z[1].at)-Number(a[1].at)||z[0].localeCompare(a[0]))[0]?.[1]||null;
}
function expiryInfo(r,day=today()){
 if(!r||typeof r!=='object')return {kind:'unknown',days:null};
 if(r.status==='cancelled')return {kind:'cancelled',days:null};
 if(!Number.isFinite(Number(r.balance))||r.balance==null||r.balance==='')return {kind:'unknown',days:null};
 if(Number(r.balance)<=0)return {kind:'used',days:null};
 if(r.expiry){
  const p=String(r.expiry).split('-');
  if(p.length!==3||dateKey(...p)!==r.expiry)return {kind:'unknown',days:null};
  const days=Math.round((Date.parse(r.expiry+'T00:00:00Z')-Date.parse(day+'T00:00:00Z'))/86400000);
  if(!Number.isFinite(days))return {kind:'unknown',days:null};
  if(days<0)return {kind:'expired',days};
  if(days<=30)return {kind:'soon',days};
 }
 if(r.status==='paused')return {kind:'paused',days:null};
 if(r.status&&r.status!=='active')return {kind:'unknown',days:null};
 return {kind:'active',days:null};
}
function matchesExpiryFilter(r,info,filter){return filter==='all'||(filter==='paused'&&r.status==='paused')||(filter==='active'&&(!r.status||r.status==='active')&&['active','soon'].includes(info.kind))||(!['active','paused'].includes(filter)&&filter===info.kind)}
const api={dateKey,today,bookingDate,canRecord,latest,expiryInfo,matchesExpiryFilter};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LumianRecords=api;
})(typeof globalThis==='undefined'?this:globalThis);
