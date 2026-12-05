/* Reservation requests and atomic admin processing; no production data migration. */
(function(root){
'use strict';
const grid=typeof module!=='undefined'&&module.exports?require('./reservation-grid.js'):root.LumianGrid;
function timestamp(date,time){
 if(!/^20\d\d-\d\d-\d\d$/.test(date)||!/^([01]\d|2[0-3]):(00|30)$/.test(time))throw Error('invalid-date-time');
 const [y,m,d]=date.split('-').map(Number);grid.dateKey(y,m,d);
 return Date.parse(date+'T'+time+':00+09:00');
}
function today(now=Date.now()){return new Date(now+9*3600000).toISOString().slice(0,10);}
function active(b){return Boolean(b&&['pending','confirmed'].includes(b.status));}
function requestFor(b,kind,date='',time='',now=Date.now()){
 const originalDate=grid.dateKey(Number(b.year),Number(b.month),Number(b.day));
 if(!active(b)||timestamp(originalDate,b.time)<=now)throw Error('booking-not-active');
 if(kind==='change'){
  if(timestamp(date,time)<=now||(date===originalDate&&time===b.time))throw Error('invalid-target');
 }else if(kind==='cancel'){date='';time='';}else throw Error('invalid-kind');
 return {kind,originalDate,originalTime:b.time,targetDate:date,targetTime:time,createdAt:now,status:'pending'};
}
function buildResolution(uid,id,rid,b,r,occupied,approve,now=Date.now()){
 if(r?.status!=='pending')throw Error('already-resolved');
 const requestPath='bookingChangeRequests/'+uid+'/'+id+'/'+rid;
 const patch={[requestPath+'/status']:approve?'approved':'rejected'};
 if(!approve)return patch;
 if(!active(b)||b.ownerUid!==uid||b.gridDate!==r.originalDate||b.time!==r.originalTime||timestamp(b.gridDate,b.time)<=now)throw Error('stale-request');
 const bookingPath='bookings/'+id,receiptPath='bookingReceipts/'+uid+'/'+id;
 const oldCells=grid.cells(b.gridStart,b.duration);
 if(oldCells.some(c=>occupied[b.gridDate]?.[c]!==id))throw Error('incomplete-grid');
 if(r.kind==='cancel'){
  patch[bookingPath+'/status']='cancelled';patch[receiptPath+'/status']='cancelled';
  for(const c of oldCells)patch['occupancy/'+b.gridDate+'/'+c]=null;
 }else if(r.kind==='change'){
  if(timestamp(r.targetDate,r.targetTime)<=now)throw Error('past-target');
  const [year,month,day]=r.targetDate.split('-').map(Number),[h,m]=r.targetTime.split(':').map(Number),gridStart=h*60+m;
  const newCells=grid.cells(gridStart,b.duration);
  if(newCells.some(c=>occupied[r.targetDate]?.[c]&&occupied[r.targetDate][c]!==id))throw Error('occupied');
  for(const c of oldCells)if(b.gridDate!==r.targetDate||!newCells.includes(c))patch['occupancy/'+b.gridDate+'/'+c]=null;
  for(const c of newCells)if(b.gridDate!==r.targetDate||!oldCells.includes(c))patch['occupancy/'+r.targetDate+'/'+c]=id;
  const changes={year,month,day,time:r.targetTime,gridDate:r.targetDate,gridStart,changeRequestId:rid};
  for(const [k,v] of Object.entries(changes))patch[bookingPath+'/'+k]=v;
  for(const k of ['year','month','day','time'])patch[receiptPath+'/'+k]=changes[k];
 }else throw Error('invalid-kind');
 return patch;
}
const api={timestamp,today,active,requestFor,buildResolution};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LumianChanges=api;
})(typeof globalThis!=='undefined'?globalThis:this);
