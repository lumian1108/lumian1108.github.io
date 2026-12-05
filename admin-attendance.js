/* Admin-only append-only visit history. No changes to calendar occupancy, payment or membership balances. */
(function(){
'use strict';
const d=document.getElementById('attendanceDialog'),list=document.getElementById('attendanceRows'),msg=document.getElementById('attendanceMessage'),filter=document.getElementById('attendanceFilter'),search=document.getElementById('attendanceSearch');
let history={},ready=false,connection=null,busy=false;
const labels={completed:'방문 완료',noShow:'노쇼',unrecorded:'미기록'};
function el(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function btn(text,fn){const b=el('button',text,'border border-gold/30 rounded-lg px-3 py-2.5 text-sm');b.type='button';b.onclick=fn;return b;}
function render(){
 list.replaceChildren();if(!ready){list.textContent='방문 기록을 불러오지 못했거나 불러오는 중입니다.';return;}
 const q=search.value.trim().toLowerCase(),rows=Object.entries(allBookings||{}).filter(([k,b])=>LumianRecords.canRecord(b)).sort((a,b)=>(LumianRecords.bookingDate(b[1])+b[1].time).localeCompare(LumianRecords.bookingDate(a[1])+a[1].time));
 const counts={completed:0,noShow:0,unrecorded:0};
 for(const [key,b] of rows){
  const record=LumianRecords.latest(history[key],b),status=record?.status||'unrecorded';counts[status]++;
  if(filter.value!=='all'&&status!==filter.value)continue;
  if(q&&!([b.name,b.phone,b.program,LumianRecords.bookingDate(b)].join(' ').toLowerCase().includes(q)))continue;
  const card=el('article','','admin-panel p-4 mb-3');const heading=el('h3',(b.name||'이름 미확인')+' · '+labels[status],'font-bold text-gold');card.append(heading,el('p',LumianRecords.bookingDate(b)+' '+b.time+' · '+(b.program||'프로그램 미확인'),'text-xs mt-2'),el('p',b.phone||'연락처 미확인','text-xs mt-1'));
  const actions=el('div','','flex flex-wrap gap-2 mt-3');
  for(const s of ['completed','noShow','unrecorded'])if(s!==status){const button=btn(labels[s]+(s==='unrecorded'?'으로 정정':' 기록'),()=>save(key,b,s,status));button.disabled=busy;actions.append(button)}
  card.append(actions);
  const events=Object.values(history[key]||{}).filter(e=>e&&labels[e.status]).sort((a,b)=>Number(b.at)-Number(a.at));if(events.length){const audit=el('details','','mt-3');audit.append(el('summary','처리 이력 '+events.length+'건','text-xs text-gold'));for(const e of events)audit.append(el('p',labels[e.status]+' · '+e.date+' '+e.time+' · '+new Date(e.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'})+' · '+e.reason,'text-xs mt-2'));card.append(audit)}
  list.append(card);
 }
 document.getElementById('attendanceCounts').textContent='방문 완료 '+counts.completed+'건 · 노쇼 '+counts.noShow+'건 · 미기록 '+counts.unrecorded+'건';
 if(!list.children.length)list.textContent='조건에 맞는 종료 예약이 없습니다.';
}
async function save(key,original,status,prior){
 if(busy||!ready)return;
 const reason=prompt(prior==='unrecorded'?'처리 메모 (선택)':'정정 사유를 입력하세요.', '');if(reason===null||(prior!=='unrecorded'&&!reason.trim()))return;
 if(!confirm(labels[status]+'으로 기록하시겠습니까? 예약과 결제·회원권은 변경되지 않습니다.'))return;
 busy=true;render();msg.textContent='';
 try{
  const b=(await database.ref('bookings/'+key).once('value')).val();
  if(!LumianRecords.canRecord(b)||LumianRecords.bookingDate(b)!==LumianRecords.bookingDate(original)||b.time!==original.time)throw Error('stale');
  const old=(await database.ref('adminAttendance/'+key).once('value')).val();if((LumianRecords.latest(old,b)?.status||'unrecorded')!==prior)throw Error('stale');
  const uid=firebase.auth().currentUser?.uid;if(!uid)throw Error('auth');
  await database.ref('adminAttendance/'+key).push({status,reason:reason.trim().slice(0,200),date:LumianRecords.bookingDate(b),year:b.year,month:b.month,day:b.day,time:b.time,actor:uid,at:firebase.database.ServerValue.TIMESTAMP});
  msg.textContent='처리 이력을 저장했습니다.';
 }catch(e){msg.textContent='저장하지 못했습니다. 예약의 변경 여부와 연결·권한을 확인하세요.'}finally{busy=false;render()}
}
window.openAttendance=function(){
 if(window.LUMIAN_RULES_V2_ENABLED===false)return;
 toggleAdminMenu(false);if(document.getElementById('dashboardSection').classList.contains('hidden'))return;
 if(!d.open)d.showModal();if(!connection){ready=false;connection=database.ref('adminAttendance');connection.on('value',s=>{history=s.val()||{};ready=true;render()},()=>{ready=false;connection=null;render()})}render();
};
window.refreshAttendance=()=>{if(d.open)render()};
filter.onchange=render;search.oninput=render;
})();
