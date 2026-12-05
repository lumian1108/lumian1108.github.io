/* Admin request inbox. Requests are retained after processing. */
let adminChangeRows={},adminChangesLoading=true,adminChangesError=false;
function connectAdminChanges(){
 if(window.LUMIAN_RULES_V2_ENABLED===false)return;
 database.ref('bookingChangeRequests').on('value',s=>{adminChangeRows=s.val()||{};adminChangesLoading=false;adminChangesError=false;renderChangeRequests();},()=>{adminChangesLoading=false;adminChangesError=true;renderChangeRequests();});
}
function openChangeRequests(){
 if(window.LUMIAN_RULES_V2_ENABLED===false)return;
 toggleAdminMenu(false);if(document.getElementById('dashboardSection').classList.contains('hidden'))return;
 const d=document.getElementById('bookingChangesDialog');if(!d.open)d.showModal();renderChangeRequests();
}
function renderChangeRequests(){
 const list=document.getElementById('bookingChangeList');if(!list)return;list.replaceChildren();
 if(adminChangesLoading||adminChangesError){list.textContent=adminChangesLoading?'요청을 불러오는 중입니다.':'요청을 읽을 수 없습니다. 보안 규칙과 연결을 확인해 주세요.';return;}
 const rows=[];
 for(const [uid,bookings] of Object.entries(adminChangeRows))for(const [id,requests] of Object.entries(bookings||{}))for(const [rid,r] of Object.entries(requests||{}))rows.push({uid,id,rid,r});
 rows.sort((a,b)=>(a.r.status==='pending'?0:1)-(b.r.status==='pending'?0:1)||b.r.createdAt-a.r.createdAt);
 document.getElementById('bookingChangeCount').textContent='검토 대기 '+rows.filter(x=>x.r.status==='pending').length+'건';
 if(!rows.length){list.textContent='접수된 변경·취소 요청이 없습니다.';return;}
 for(const {uid,id,rid,r} of rows){
  const card=document.createElement('article');card.className='rounded-xl border border-gold/20 p-4 bg-[#163023] space-y-2';
  const b=allBookings[id];for(const line of [(r.kind==='change'?'일정 변경':'예약 취소')+' · '+({pending:'검토 대기',approved:'승인 완료',rejected:'거절'})[r.status],b?b.name+' · '+b.program:'원래 예약 기록 없음','기존: '+r.originalDate+' '+r.originalTime,r.kind==='change'?'희망: '+r.targetDate+' '+r.targetTime:'']){
   if(!line)continue;const p=document.createElement('p');p.className='text-sm break-words';p.textContent=line;card.append(p);
  }
  if(r.status==='pending')for(const [approve,label] of [[true,'승인'],[false,'거절']]){
   const btn=document.createElement('button');btn.type='button';btn.className='border border-gold/40 rounded-lg text-gold px-4 py-2 mr-2';btn.textContent=label;btn.onclick=async()=>{
    if(!confirm(label+' 처리하시겠습니까? '+(approve?'예약과 시간표가 함께 반영됩니다.':'기존 예약은 유지됩니다.')))return;
    for(const x of card.querySelectorAll('button'))x.disabled=true;
    try{
     const path='bookingChangeRequests/'+uid+'/'+id+'/'+rid;
     const [bs,rs,os,ss]=await Promise.all(['bookings/'+id,path,'occupancy','settings/booking'].map(p=>database.ref(p).once('value')));
     const booking=bs.val(),request=rs.val(),occupied=os.val()||{},settings=ss.val()||{};
     if(approve&&request?.kind==='change'){
      const start=Number(request.targetTime.slice(0,2))*60+Number(request.targetTime.slice(3)),day=new Date(request.targetDate+'T00:00:00Z').getUTCDay(),end=Number(day===3?settings.wednesdayCloseHour??17:settings.closeHour??20)*60;
      const holidays=['2026-12-25'];if((settings.closedDates||[]).includes(request.targetDate)||holidays.includes(request.targetDate)||start<Number(settings.openHour??9)*60||start+LumianGrid.reservedMinutes(booking.duration)>end)throw Error('closed');
     }
     const patch=LumianChanges.buildResolution(uid,id,rid,booking,request,occupied,approve);
     await database.ref().update(patch);
    }catch(e){alert('처리하지 못했습니다. 예약 상태, 영업시간 또는 새 시간의 중복 여부를 확인해 주세요.');}finally{for(const x of card.querySelectorAll('button'))x.disabled=false;}
   };card.append(btn);
  }
  list.append(card);
 }
}
