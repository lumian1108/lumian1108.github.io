/* Existing CRM view, with progressive disclosure; all customer data stays in admin-only paths. */
(function(){
'use strict';
const C=LumianCustomerCore,$=id=>document.getElementById(id),root=$('crmList'),detail=$('crmDetail'),listPanel=$('crmListPanel'),dialog=$('adminFeatureDialog');
let state={},status={},active=false,selected=null,section='visits',watchers=[],noteWatch=null,notes={},noteStatus='loading',saving=false;
const labels={pending:'승인 대기',confirmed:'예약 확정',cancelled:'취소',canceled:'취소',completed:'관리 완료',noShow:'노쇼',unrecorded:'방문 미기록'};
const expiryLabels={active:'유효',soon:'만료 예정',expired:'만료',paused:'정지',used:'소진',cancelled:'해지',unknown:'확인 필요'};
const money=n=>Number(n).toLocaleString('ko-KR')+'원';
function el(tag,text,cls){const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e}
function button(text,fn,cls='crm-action'){const b=el('button',text,cls);b.type='button';b.onclick=fn;return b}
function rows(){return C.groupCustomers(allBookings,state.members||{})}
function scrollTop(){$('adminFeatureContent').scrollTop=0}
function selectedGroup(){return rows().customers.find(g=>g.phone===selected)}
function messageFor(k,empty){return status[k]==='ready'?empty:status[k]==='error'?'데이터를 읽을 수 없습니다. 권한이나 연결을 확인해 주세요.':'불러오는 중입니다.'}
function showList(){selected=null;disconnectNotes();detail.hidden=true;listPanel.hidden=false;scrollTop();render()}
function disconnectNotes(){if(noteWatch){noteWatch();noteWatch=null}notes={};noteStatus='loading'}
function openGroup(phone){disconnectNotes();selected=phone;section='visits';listPanel.hidden=true;detail.hidden=false;$('crmNoteText').value='';$('crmNoteMessage').textContent='';if(window.LUMIAN_RULES_V2_ENABLED===false)noteStatus='disabled';else if(C.canNote(phone)){
 const r=database.ref('adminCustomerNotes/'+phone);const cb=s=>{if(selected!==phone)return;notes=s.val()||{};noteStatus='ready';renderDetail()};r.on('value',cb,()=>{if(selected===phone){noteStatus='error';renderDetail()}});noteWatch=()=>r.off('value',cb)
 }else noteStatus='error';scrollTop();renderDetail()}
function render(){
 if(!active)return;
 const {customers,missing}=rows();$('crmTotal').textContent=customers.length+'명';$('crmRepeat').textContent=customers.filter(x=>x.confirmed>=2).length+'명';$('crmMissing').textContent=[missing?'연락처 없는 예약 '+missing+'건은 고객 집계에서 제외됩니다.':'',status.members!=='ready'?messageFor('members',''):''].filter(Boolean).join(' ');
 const q=$('crmSearch').value.trim().toLowerCase(),digits=q.replace(/[^0-9]/g,'');root.replaceChildren();
 for(const g of customers.filter(g=>!q||g.names.some(n=>n.toLowerCase().includes(q))||(digits&&g.phone.includes(digits)))){
  const b=button('',()=>openGroup(g.phone),'crm-card');const main=el('span',null,'crm-card-text');main.append(el('strong',g.name),el('span',g.phone+' · 예약 '+g.bookings.length+'건'+(status.members==='ready'?' · 회원권 '+g.members.length+'건':''),'crm-muted'));
  if(g.conflict)main.append(el('span','같은 연락처에 다른 이름이 있습니다.','crm-warning'));b.append(main,el('span','›','crm-chevron'));root.append(b);
 }
 if(!root.children.length)root.textContent='해당 고객이 없습니다.';
 if(selected)renderDetail();
}
function renderDetail(){
 if(!active||!selected)return;const g=selectedGroup();if(!g){showList();return}
 const summary=C.summarize(g,state.attendance,state.payments);
 $('crmDetailName').textContent=g.name;$('crmDetailPhone').textContent=g.phone;$('crmDetailCall').href='tel:'+g.phone;
 $('crmIdentityNote').textContent=g.conflict?'동일 연락처의 이름: '+g.names.join(' · ')+' — 다른 사람일 수 있으므로 기록을 확인해 주세요.':'연락처 기준으로 연결된 기록입니다. 본인 인증 정보는 아닙니다.';
 $('crmVisitCount').textContent=status.attendance==='ready'?summary.completed+'건':'—';
 $('crmMemberCount').textContent=status.members==='ready'?g.members.length+'건':'—';
 $('crmPaymentTotal').textContent=status.payments==='ready'?money(summary.totalPaid):'—';
 for(const b of detail.querySelectorAll('[data-crm-section]'))b.setAttribute('aria-pressed',String(b.dataset.crmSection===section));
 const content=$('crmDetailRows');content.replaceChildren();$('crmNotePanel').hidden=section!=='notes'||noteStatus==='disabled';
 function item(title,sub,extra){const r=el('article',null,'crm-record');r.append(el('strong',title),el('span',sub,'crm-muted'));if(extra)r.append(el('span',extra,'crm-muted'));content.append(r)}
 if(section==='visits'){
  if(!summary.visits.length)content.textContent='연결된 예약 내역이 없습니다.';
  for(const b of summary.visits){const v=status.attendance==='ready'?(b.visit==='completed'?'방문 완료':b.visit==='noShow'?'노쇼':b.recordable?'방문 미기록':''):status.attendance==='error'?'방문 기록 확인 불가':status.attendance==='disabled'?'방문 기록 기능 준비 중':'방문 기록 확인 중';item(b.program||'프로그램 미입력',(LumianRecords.bookingDate(b)||'날짜 미확인')+' '+(b.time||'')+' · '+(labels[b.status]||'상태 미확인'),v)}
 }else if(section==='members'){
  if(status.members!=='ready'||!summary.members.length)content.textContent=messageFor('members','연결된 회원권이 없습니다.');
  for(const m of summary.members){const balance=m.balance==null||!Number.isFinite(Number(m.balance))?'잔여량 확인 필요':Number(m.balance).toLocaleString('ko-KR')+(m.type==='money'?'원':'회')+' 남음';item(m.label||m.program||'회원권',balance+' · '+(expiryLabels[m.expiryInfo.kind]||'확인 필요'),m.expiry?'유효기간 '+m.expiry:'유효기간 미입력')}
  if(g.members.length){const b=button('회원권 관리에서 상세 처리',()=>{const search=$('memberSearch');search.value=g.phone;openMembership();$('memberExpiryFilter').value='all';renderMembership()});content.append(b)}
 }else if(section==='payments'){
  if(status.payments!=='ready'||!summary.paid.length)content.textContent=messageFor('payments','연결된 등록 결제 기록이 없습니다.');
  else for(const p of summary.paid)item(money(p.amount),p.date||'결제일 미확인',p.program||'프로그램 미입력');
  content.append(el('p','예약 ID로 연결된 실제 등록 결제만 표시합니다. 회원권 판매금액은 중복 집계하지 않습니다.','crm-muted'));
 }else{
  if(noteStatus!=='ready'||!Object.keys(notes).length)content.textContent=noteStatus==='loading'?'메모 불러오는 중입니다.':noteStatus==='error'?'메모 권한 또는 연결을 확인해 주세요.':noteStatus==='disabled'?'메모 기능은 운영 보안 설정 적용 후 사용할 수 있습니다.':'등록된 관리 메모가 없습니다.';
  for(const n of Object.values(notes).filter(n=>n&&typeof n.text==='string').sort((a,b)=>Number(b.at)-Number(a.at)))item(n.text,Number(n.at)>0?new Date(n.at).toLocaleString('ko-KR',{timeZone:'Asia/Seoul'}):'등록일 미확인');
 }
 $('crmNoteSave').disabled=saving||noteStatus!=='ready'||!C.canNote(g.phone)||g.conflict;
 $('crmNoteText').disabled=$('crmNoteSave').disabled;
 if(g.conflict&&section==='notes')$('crmNoteMessage').textContent='연락처에 여러 이름이 있어 새 메모 등록을 잠시 제한합니다.';
}
function watch(k,path){status[k]='loading';const r=database.ref(path),cb=s=>{state[k]=s.val()||{};status[k]='ready';render()};r.on('value',cb,()=>{delete state[k];status[k]='error';render()});watchers.push(()=>r.off('value',cb))}
function stop(){if(!active)return;active=false;watchers.forEach(f=>f());watchers=[];disconnectNotes();state={};status={};selected=null;detail.hidden=true;listPanel.hidden=false;root.replaceChildren();$('crmNoteText').value='';$('crmDetailRows').replaceChildren()}
window.openCustomerCRM=()=>{if(active){render();return}active=true;watch('members','adminMemberships');watch('payments','adminPayments');if(window.LUMIAN_RULES_V2_ENABLED!==false)watch('attendance','adminAttendance');else status.attendance='disabled';render()};
window.closeCustomerCRM=stop;window.renderCRM=render;
dialog.addEventListener('close',stop);
$('crmBack').onclick=showList;
detail.querySelectorAll('[data-crm-section]').forEach(b=>b.onclick=()=>{section=b.dataset.crmSection;renderDetail()});
$('crmNoteForm').onsubmit=async e=>{
 e.preventDefault();const g=selectedGroup(),value=$('crmNoteText').value.trim(),phone=selected,actor=firebase.auth().currentUser?.uid;
 if(window.LUMIAN_RULES_V2_ENABLED===false||!g||g.conflict||!C.canNote(phone)||!actor||saving||noteStatus!=='ready'||!value||value.length>500)return;
 saving=true;renderDetail();$('crmNoteMessage').textContent='저장 중…';
 try{await database.ref('adminCustomerNotes/'+phone).push({text:value,actor,at:firebase.database.ServerValue.TIMESTAMP});if(active&&selected===phone){$('crmNoteText').value='';$('crmNoteMessage').textContent='메모 저장 완료'}}
 catch(e){if(active&&selected===phone)$('crmNoteMessage').textContent='저장 실패: 연결 및 권한을 확인해 주세요.'}
 finally{saving=false;if(active&&selected)renderDetail()}
};
})();
