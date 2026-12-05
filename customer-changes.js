/* Customer request UI, scoped by authenticated owner; never edits a booking directly. */
let changeRequestRef=null,changeRequests={},changeRequestsReady=false,changeRequestsError=false;
function redrawCustomerChanges(){if(document.getElementById('lumianMyBookings')?.open)openLumianBookings();}
function disconnectChangeRequests(){if(changeRequestRef)changeRequestRef.off();changeRequestRef=null;changeRequests={};changeRequestsReady=false;changeRequestsError=false;}
function connectChangeRequests(uid){
 disconnectChangeRequests();if(window.LUMIAN_RULES_V2_ENABLED===false)return;const ref=customerDatabase.ref('bookingChangeRequests/'+uid);changeRequestRef=ref;
 ref.on('value',s=>{if(changeRequestRef!==ref)return;changeRequests=s.val()||{};changeRequestsReady=true;changeRequestsError=false;redrawCustomerChanges();},()=>{if(changeRequestRef!==ref)return;changeRequestsReady=false;changeRequestsError=true;redrawCustomerChanges();});
}
function appendChangeActions(card,b){
 if(window.LUMIAN_RULES_V2_ENABLED===false){if(LumianChanges.active(b)){const p=document.createElement("p");p.className="text-xs mt-2";p.textContent="일정 변경 또는 취소는 매장에 문의해 주세요.";card.append(p)}return;}
 const rows=Object.values(changeRequests[b.key]||{}).sort((a,z)=>z.createdAt-a.createdAt);
 if(rows.length){
  const status=rows[0],p=document.createElement('p');p.className='text-xs text-gold mt-3';
  p.textContent=(status.kind==='cancel'?'취소':'변경')+' 요청 · '+({pending:'검토 중 (기존 예약 유지)',approved:'승인 완료',rejected:'거절됨'})[status.status]+(status.kind==='change'?' · '+status.targetDate+' '+status.targetTime:'');card.append(p);
 }
 if(!LumianChanges.active(b)||rows.some(r=>r.status==='pending'))return;
 try{if(LumianChanges.timestamp(LumianGrid.dateKey(Number(b.year),Number(b.month),Number(b.day)),b.time)<=Date.now())return;}catch(e){return;}
 if(!changeRequestsReady){if(changeRequestsError){const p=document.createElement('p');p.className='text-xs mt-2';p.textContent='변경 요청 기능을 사용할 수 없습니다. 매장에 문의해 주세요.';card.append(p);}return;}
 for(const [kind,label] of [['change','일정 변경 요청'],['cancel','취소 요청']]){
  const btn=document.createElement('button');btn.type='button';btn.className='text-sm text-gold border border-gold/30 rounded-lg p-2 mt-2 mr-2';btn.textContent=label;btn.onclick=()=>showCustomerChange(b,kind);card.append(btn);
 }
}
function showCustomerChange(b,kind){
 if(window.LUMIAN_RULES_V2_ENABLED===false)return;
 const d=document.createElement('dialog');d.className='rounded-2xl bg-[#163023] text-white p-5 w-[calc(100%-32px)] max-w-sm m-auto border border-gold/30';d.style.cssText='position:fixed;inset:0;max-width:360px;width:calc(100% - 32px);margin:auto';d.innerHTML='<form class="space-y-3"><h2 class="text-lg text-gold font-bold"></h2><p class="text-sm">관리자 승인 전에는 기존 예약이 유지됩니다.</p><div class="space-y-2" data-target><label class="block text-sm">희망 날짜<input type="date" class="block w-full rounded-lg bg-[#10271e] p-3 mt-1"></label><label class="block text-sm">희망 시간<select class="block w-full rounded-lg bg-[#10271e] p-3 mt-1"></select></label></div><p role="status" class="text-sm text-gold"></p><button type="submit" class="w-full bg-[#cfb583] text-[#10271e] rounded-lg p-3 font-bold">요청 보내기</button><button type="button" class="w-full p-3" data-close>닫기</button></form>';
 const form=d.querySelector('form'),date=d.querySelector('input'),time=d.querySelector('select'),message=d.querySelector('[role=status]'),submit=form.querySelector('[type=submit]');
 d.querySelector('h2').textContent=kind==='cancel'?'예약 취소 요청':'예약 일정 변경 요청';d.querySelector('[data-target]').hidden=kind==='cancel';date.required=time.required=kind==='change';date.min=LumianChanges.today();date.value=date.min;
 function slots(){time.replaceChildren();const picked=new Date(date.value+'T00:00:00');let starts=[];try{starts=availableStarts(picked,getDurationFromProgram(b.program),b.key).filter(t=>date.value!==LumianGrid.dateKey(Number(b.year),Number(b.month),Number(b.day))||t!==b.time);}catch(e){}for(const t of starts)time.add(new Option(t,t));if(!starts.length)time.add(new Option('가능한 시간 없음',''));submit.disabled=kind==='change'&&!starts.length;}
 if(kind==='change'){date.addEventListener('change',slots);slots();}
 d.querySelector('[data-close]').onclick=()=>d.close();d.addEventListener('close',()=>d.remove(),{once:true});
 form.onsubmit=async e=>{e.preventDefault();submit.disabled=true;try{
  const user=await ensureCustomerAuth();if(user.uid!==receiptUid||!changeRequestsReady||Object.values(changeRequests[b.key]||{}).some(r=>r.status==='pending'))throw Error('request-unavailable');
  const current=receiptRows.find(x=>x.key===b.key);if(!current)throw Error('missing');
  const request=LumianChanges.requestFor(current,kind,date.value,time.value);
  if(kind==='change'&&!availableStarts(new Date(date.value+'T00:00:00'),getDurationFromProgram(b.program),b.key).includes(time.value))throw Error('unavailable');
  request.createdAt=firebase.database.ServerValue.TIMESTAMP;
  await customerDatabase.ref('bookingChangeRequests/'+user.uid+'/'+b.key).push(request);
  d.close();
 }catch(e){message.textContent='요청을 저장하지 못했습니다. 예약 상태와 연결을 확인해 주세요.';submit.disabled=false;}};
 document.body.append(d);d.showModal();
}
