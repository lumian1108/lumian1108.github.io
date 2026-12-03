/* Shared reservation grid helpers. No database permissions are granted by this module. */
(function(root){
'use strict';
function reservedMinutes(duration){ return (Math.floor(duration/30)+1)*30; }
function cells(start,duration){
 if(!Number.isInteger(start)||start<0||start%30!==0||!Number.isInteger(duration)||duration<1||duration>120||start+reservedMinutes(duration)>1440)throw new Error('invalid-reservation-grid');
 return Array.from({length:reservedMinutes(duration)/30},(_,i)=>String(start/30+i));
}
function dateKey(year,month,day){
 const d=new Date(Date.UTC(year,month-1,day));
 if(!Number.isInteger(year)||year<2020||year>2100||d.getUTCFullYear()!==year||d.getUTCMonth()+1!==month||d.getUTCDate()!==day)throw new Error('invalid-date');
 return String(year)+'-'+String(month).padStart(2,'0')+'-'+String(day).padStart(2,'0');
}
function buildCreatePatch(id,booking){
 if(!/^[A-Za-z0-9_-]{20}$/.test(id))throw new Error('invalid-id');
 if(!/^([01]\d|2[0-3]):(00|30)$/.test(booking.time))throw new Error('invalid-time');
 const [h,m]=booking.time.split(':').map(Number),date=dateKey(booking.year,booking.month,booking.day),start=h*60+m;
 const patch={['bookings/'+id]:{...booking,gridDate:date,gridStart:start}};
 for(const cell of cells(start,booking.duration))patch['occupancy/'+date+'/'+cell]=id;
 return patch;
}
const api={cells,dateKey,buildCreatePatch,reservedMinutes};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.LumianGrid=api;
})(typeof globalThis!=='undefined'?globalThis:this);
