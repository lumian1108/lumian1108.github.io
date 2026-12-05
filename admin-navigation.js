/* Five destinations, one registry shared by the home bar and menu. */
(function(root){
'use strict';
const groups=[
 {id:'home',label:'홈',icon:'fa-house'},
 {id:'booking',label:'예약',icon:'fa-calendar-days',items:[
  ['calendar','예약 달력','월별 예약과 날짜별 일정','fa-calendar-days'],
  ['all','전체 예약','검색 · 예약 상태 확인','fa-list'],
  ['pending','승인 대기','접수된 예약 승인','fa-hourglass-half'],
  ['confirmed','예약 확정','확정된 예약 확인','fa-check'],
  ['changes','변경·취소 요청','고객 요청 확인 및 처리','fa-calendar-check'],
  ['attendance','방문 완료·노쇼','방문 상태 및 처리 이력','fa-user-check'],
  ['manual','전화 예약 등록','직접 예약 추가','fa-phone']]},
 {id:'customers',label:'고객',icon:'fa-users',items:[
  ['crm','고객 관리','고객 검색 · 예약 이력','fa-users'],
  ['members','회원권 관리','잔여량 · 유효기간 · 사용 이력','fa-id-card']]},
 {id:'sales',label:'매출',icon:'fa-wallet',items:[
  ['payments','결제·매출 관리','실제 결제 기록 · 월별 매출','fa-chart-line'],
  ['expenses','지출 관리','지출 기록 · 수입과 지출 차액','fa-receipt'],
  ['insights','운영 분석','매출 통계 · 고객 예약 유형','fa-chart-column']]},
 {id:'more',label:'더보기',icon:'fa-bars',items:[
  ['reviews','고객 후기','후기 확인 및 관리','fa-star'],
  ['settings','운영 설정','영업시간 · 휴무일','fa-gear'],
  ['overview','매장 전체 현황','예약 전체 집계 · 예상 매출','fa-chart-pie']]}
];
const api={groups};if(typeof module!=='undefined'&&module.exports){module.exports=api;return;}
const $=id=>document.getElementById(id);
const actions={
 calendar:()=>{showAdminView('calendar');$('calendarView').scrollIntoView({behavior:'smooth',block:'start'})},
 all:()=>openBookingCategory('all'),pending:()=>openBookingCategory('pending'),confirmed:()=>openBookingCategory('confirmed'),
 changes:()=>openChangeRequests(),attendance:()=>openAttendance(),manual:()=>openManualBooking(),
 crm:()=>showAdminView('customers'),members:()=>openMembership(),payments:()=>openSales(),expenses:()=>openExpenses(),
 insights:()=>openAdminInsights(),reviews:()=>showAdminView('reviews'),settings:()=>showAdminView('settings'),overview:()=>openAdminFeature('home')
};
const sheet=$('adminGroupDialog'),sheetRows=$('adminGroupRows'),bar=$('adminTabBar'),drawer=$('adminDrawerGroups');
function icon(name){const i=document.createElement('i');i.className='fa-solid '+name;i.setAttribute('aria-hidden','true');return i}
function text(tag,value,cls){const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n}
function highlight(id){for(const b of bar.children){const selected=b.dataset.group===id;b.setAttribute('aria-current',selected?'page':'false');b.classList.toggle('is-selected',selected)}}
function openGroup(id){
 if($('dashboardSection').classList.contains('hidden'))return;
 toggleAdminMenu(false);
 const group=groups.find(g=>g.id===id);if(!group)return;
 if(id==='home'){if(sheet.open)sheet.close();highlight('home');showAdminView('home');return}
 $('adminGroupTitle').textContent=id==='more'?'더보기':group.label+' 관리';sheetRows.replaceChildren();
 for(const [key,label,description,glyph] of group.items){
  if(window.LUMIAN_RULES_V2_ENABLED===false&&['changes','attendance','expenses'].includes(key))continue;
  const b=document.createElement('button');b.type='button';b.className='admin-group-item';b.dataset.route=key;
  const tile=text('span','','admin-group-icon');tile.append(icon(glyph));const detail=text('span','','admin-group-detail');detail.append(text('strong',label),text('small',description));b.append(tile,detail,icon('fa-chevron-right'));
  b.onclick=()=>{sheet.close();actions[key]()};sheetRows.append(b)
 }
 highlight(id);if(!sheet.open)sheet.showModal();
}
root.openAdminGroup=openGroup;
sheet.addEventListener('close',()=>highlight('home'));
for(const group of groups){
 const b=document.createElement('button');b.type='button';b.dataset.group=group.id;b.append(icon(group.icon),text('span',group.label));b.onclick=()=>openGroup(group.id);bar.append(b);
 const item=document.createElement('button');item.type='button';item.className='admin-nav-btn';item.append(icon(group.icon),text('span',group.label),icon('fa-chevron-right'));item.onclick=()=>openGroup(group.id);drawer.append(item);
}
highlight('home');
let paymentsRef=null,bookingsReady=false,paymentReady=false,payments={};
function day(){return LumianRecords.today()}
function countRows(){
 const rows=Object.values(allBookings||{}).filter(b=>b&&typeof b==='object');
 const today=rows.filter(b=>LumianRecords.bookingDate(b)===day()&&(!b.status||['pending','confirmed'].includes(b.status)));
 return {today:today.sort((a,b)=>String(a.time||'').localeCompare(String(b.time||''),'en',{numeric:true})),pending:rows.filter(b=>b.status==='pending').length};
}
function render(){
 const {today,pending}=countRows(),list=$('adminHomeScheduleRows');
 $('adminHomeDate').textContent=day().replace(/-/g,'.');
 $('adminHomeToday').textContent=bookingsReady?today.length+'건':'—';$('adminHomePending').textContent=bookingsReady?pending+'건':'—';
 $('adminHomePayment').textContent=paymentReady?Object.values(payments).filter(p=>p&&p.date===day()&&Number.isSafeInteger(p.amount)&&p.amount>=0).reduce((s,p)=>s+p.amount,0).toLocaleString('ko-KR')+'원':'—';
 list.replaceChildren();if(!bookingsReady){list.textContent='예약을 불러오는 중입니다.';return}
 if(!today.length){list.textContent='오늘 예정된 예약이 없습니다.';return}
 for(const b of today.slice(0,3)){const row=document.createElement('button');row.type='button';row.className='admin-home-schedule-row';row.onclick=()=>openBookingCategory('today');
  const detail=text('span','','admin-home-schedule-text');detail.append(text('strong',b.name||'고객'),text('small',b.program||'프로그램 미확인'));row.append(text('time',b.time||'미정'),detail,text('span',b.status==='pending'?'승인 대기':'확정',b.status==='pending'?'admin-home-status pending':'admin-home-status'));list.append(row)}
}
root.renderAdminHome=()=>{bookingsReady=true;render()};
root.startAdminHome=()=>{if(paymentsRef)return;render();paymentsRef=database.ref('adminPayments');paymentsRef.on('value',s=>{payments=s.val()||{};paymentReady=true;render()},()=>{paymentReady=false;render()})};
root.stopAdminHome=()=>{if(paymentsRef)paymentsRef.off();paymentsRef=null;payments={};paymentReady=false;bookingsReady=false;render()};
})(typeof globalThis==="undefined"?this:globalThis);
