'use strict';
const {createHmac,randomBytes}=require('node:crypto');
const DAY_LIMIT=30,MONTH_LIMIT=300;
const pad=n=>String(n).padStart(2,'0');
const keyOk=id=>typeof id==='string'&&/^[A-Za-z0-9_-]{20}$/.test(id);
const uidOk=uid=>typeof uid==='string'&&uid.length>0&&uid.length<=128&&!/[.#$\[\]/\x00-\x1f\x7f]/.test(uid);
function bookingText(b){
 if(!b||!Number.isInteger(b.year)||b.year<2026||b.year>2100||!Number.isInteger(b.month)||!Number.isInteger(b.day)||!/^([01]\d|2[0-3]):(00|30)$/.test(b.time))return null;
 const date=new Date(Date.UTC(b.year,b.month-1,b.day));
 if(date.getUTCFullYear()!==b.year||date.getUTCMonth()+1!==b.month||date.getUTCDate()!==b.day)return null;
 const text='[루미안] 신규 예약 신청 '+b.month+'/'+b.day+' '+b.time+' 관리자에서 확인';
 return Buffer.byteLength(text,'utf8')<=90?text:null;
}
function validateEvent(e){
 const b=e.booking;
 if(!keyOk(e.id)||!b||b.status!=='pending'||b.source!=null||e.authType!=='app_user'||!uidOk(b.ownerUid)||e.authId!==b.ownerUid)return null;
 const text=bookingText(b);
 if(!text||typeof b.program!=='string'||!b.program||b.program.length>200)return null;
 return text;
}
function receiptMatches(b,r){
 return !!r&&['pending','confirmed'].includes(r.status)&&['year','month','day','time','program'].every(k=>b[k]===r[k]);
}
function validConfig(c){
 // Fixed verified sender and shop-admin recipient only; never take either number from a booking.
 return !!c&&typeof c.apiKey==='string'&&/^[A-Za-z0-9_-]{8,128}$/.test(c.apiKey)&&typeof c.apiSecret==='string'&&c.apiSecret.length>=16&&/^[0-9]{8,11}$/.test(c.from)&&/^010[0-9]{8}$/.test(c.to);
}
function kstKeys(now){
 const d=new Date(now+9*60*60*1000);
 return {month:d.toISOString().slice(0,7),day:pad(d.getUTCDate())};
}
function reserveBudget(current,day){
 const value=current===null?{count:0,days:{}}:current;
 if(!value||!Number.isSafeInteger(value.count)||value.count<0||!value.days||typeof value.days!=='object')return;
 const today=value.days[day]??0;
 if(!Number.isSafeInteger(today)||today<0||value.count>=MONTH_LIMIT||today>=DAY_LIMIT)return;
 return {count:value.count+1,days:{...value.days,[day]:today+1}};
}
async function sendSolapi({config,text,id,fetchImpl=fetch,now=Date.now()}){
 const date=new Date(now).toISOString(),salt=randomBytes(20).toString('hex');
 const signature=createHmac('sha256',config.apiSecret).update(date+salt).digest('hex');
 let response,body;
 try{
  response=await fetchImpl('https://api.solapi.com/messages/v4/send-many/detail',{
   method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
   headers:{'Content-Type':'application/json',Authorization:'HMAC-SHA256 apiKey='+config.apiKey+', date='+date+', salt='+salt+', signature='+signature},
   body:JSON.stringify({messages:[{to:config.to,from:config.from,text,type:'SMS',autoTypeDetect:false,customFields:{bookingId:id}}],showMessageList:true})
  });
  body=await response.json();
 }catch{return {status:'unknown',reason:'network_or_response'};}
 const code=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(x)?x:null;
 const failed=body?.failedMessageList;
 if(Array.isArray(failed)&&failed.length)return {status:'rejected',reason:code(failed[0]?.statusCode)||'provider_rejected'};
 const item=body?.messageList?.[0];
 if(response.ok&&Array.isArray(failed)&&failed.length===0&&body?.messageList?.length===1&&item?.statusCode==='2000'&&code(item.messageId))return {status:'accepted',messageId:item.messageId,groupId:code(body?.groupInfo?.groupId)};
 // An ambiguous response must never be automatically re-sent.
 return {status:'unknown',reason:'unconfirmed_provider_response'};
}
async function processBooking({event,enabled,config,store,send=sendSolapi,now=Date.now()}){
 if(!enabled)return 'disabled';
 const text=validateEvent(event);
 if(!text)return 'ignored';
 if(!validConfig(config))return 'configuration_required';
 const receipt=await store.readReceipt(event.booking.ownerUid,event.id);
 if(!receiptMatches(event.booking,receipt))return 'receipt_mismatch';
 const claimed=await store.claim(event.id,{status:'claimed',at:now});
 if(!claimed)return 'duplicate';
 const keys=kstKeys(now);
 if(!await store.reserve(keys.month,keys.day)){
  await store.finish(event.id,{status:'limit_reached',at:now});
  return 'limit_reached';
 }
 // Once claimed, never automatically retry even after a crash or network error.
 // Logs contain IDs/status only; no name, phone, API key or message text.
 let result;
 try{result=await send({config,text,id:event.id,now});}
 catch{result={status:'unknown',reason:'dispatch_error'};}
 await store.finish(event.id,{...result,at:now});
 return result.status;
}
module.exports={DAY_LIMIT,MONTH_LIMIT,bookingText,validateEvent,validConfig,receiptMatches,kstKeys,reserveBudget,sendSolapi,processBooking};
