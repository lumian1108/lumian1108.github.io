/* Read-only operational summaries; original booking and payment records are unchanged. */
(function(){
'use strict';
const root=document.getElementById('adminInsights'),main=document.getElementById('insightsMain'),today=()=>LumianChanges.today();
let payments=null,unavailable=false,filter='all';
const dateOf=b=>[b.year,String(b.month).padStart(2,'0'),String(b.day).padStart(2,'0')].join('-');
const dayShift=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*86400000).toISOString().slice(0,10);
const money=n=>n.toLocaleString('ko-KR')+'원';
const validPayments=()=>Object.values(payments||{}).filter(p=>p&&Number.isSafeInteger(p.amount)&&p.amount>=0&&/^\d{4}-\d{2}-\d{2}$/.test(p.date));
function node(tag,value,cls){const el=document.createElement(tag);el.textContent=value;if(cls)el.className=cls;return el;}
function action(label,fn){const btn=node('button',label,'border border-gold/30 rounded-xl p-3 text-gold text-sm');btn.type='button';btn.onclick=fn;return btn;}
function section(title){const el=node('section','','admin-panel p-4 mb-3');el.append(node('h3',title,'font-bold text-gold mb-3'));main.append(el);return el;}
function closeThen(fn){root.close();fn();}
function bookings(){return Object.values(allBookings||{}).filter(b=>b&&typeof b==='object');}
function groupedCustomers(rows){const groups=new Map();for(const b of rows){const phone=String(b.phone||'').replace(/\D/g,'').replace(/^82(?=10)/,'0');if(!phone)continue;if(!groups.has(phone))groups.set(phone,[]);groups.get(phone).push(b);}return [...groups.values()];}
function csvValue(v){const s=String(v??'');return '"'+(/^[=+\-@\t\r\n]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"';}
function exportCsv(rows,month){const body=[['결제일','프로그램','실결제금액'],...rows.map(p=>[p.date,p.program||'미분류',p.amount])].map(r=>r.map(csvValue).join(',')).join('\r\n');const blob=new Blob(['\ufeff',body],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='lumian-sales-'+month+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function render(){
 main.replaceChildren();const rows=bookings(),now=today(),active=rows.filter(b=>LumianChanges.active(b)),pending=rows.filter(b=>b.status==='pending'),todayRows=rows.filter(b=>dateOf(b)===now&&(!b.status||LumianChanges.active(b)));
 const work=section('매장 업무 요약');const requests=Object.values(adminChangeRows||{}).flatMap(v=>Object.values(v||{})).flatMap(v=>Object.values(v||{})).filter(r=>r?.status==='pending').length;
 const actions=node('div','','grid grid-cols-2 gap-2');actions.append(action('오늘 예약 '+todayRows.length+'건',()=>closeThen(()=>openBookingCategory('today'))),action('승인 대기 '+pending.length+'건',()=>closeThen(()=>openBookingCategory('pending'))),action('고객 관리',()=>closeThen(()=>showAdminView('customers'))));if(window.LUMIAN_RULES_V2_ENABLED!==false)actions.append(action('변경·취소 '+(adminChangesError||adminChangesLoading?'—':requests+'건'),()=>closeThen(openChangeRequests)));work.append(actions);
 const crm=section('고객 예약 유형');const customers=groupedCustomers(rows),cutoff=dayShift(now,-90);let newCount=0,repeat=0,dormant=0;const cards=[];
 for(const group of customers){const prior=group.filter(b=>['confirmed','completed'].includes(b.status)||!b.status).filter(b=>dateOf(b)<=now).sort((a,b)=>dateOf(b).localeCompare(dateOf(a)));if(!prior.length)continue;const type=dateOf(prior[0])<cutoff?'dormant':prior.length>=2?'repeat':'new';if(type==='dormant')dormant++;else if(type==='repeat')repeat++;else newCount++;cards.push({type,b:prior[0],count:prior.length});}
 crm.append(node('p','최근 90일의 과거 확정 예약 기준 · 실제 방문 여부가 아닌 예약 이력입니다.','text-xs mb-2'));
 const choices=node('div','','flex flex-wrap gap-2 mb-3');for(const [key,label] of [['all','전체'],['new','첫 예약 '+newCount],['repeat','반복 예약 '+repeat],['dormant','90일 이상 '+dormant]]){const btn=action(label,()=>{filter=key;render();});btn.setAttribute('aria-pressed',String(filter===key));choices.append(btn)}crm.append(choices);const selected=cards.filter(x=>filter==='all'||x.type===filter);if(!selected.length)crm.append(node('p','해당 고객이 없습니다.','text-sm'));for(const c of selected){crm.append(node('p',(c.b.name||'이름 미확인')+' · '+c.count+'회 · 최근 '+dateOf(c.b),'text-sm py-2 border-b border-gold/10'));}
 const sales=section('실결제 매출');if(payments===null){sales.append(node('p',unavailable?'결제 기록을 읽지 못했습니다.':'결제 기록을 불러오는 중입니다.','text-sm'));return;}
 const month=document.getElementById('insightsMonth').value;const data=validPayments();const weekday=new Date(now+'T00:00:00Z').getUTCDay(),start=dayShift(now,-((weekday+6)%7)),end=dayShift(start,6);
 const monthly=data.filter(p=>p.date.startsWith(month+'-'));const sum=a=>a.reduce((n,x)=>n+x.amount,0);
 for(const [label,value] of [['오늘',sum(data.filter(p=>p.date===now))],['이번 주 (월~일)',sum(data.filter(p=>p.date>=start&&p.date<=end))],['선택 월',sum(monthly)]])sales.append(node('p',label+' · '+money(value),'text-sm py-2'));
 sales.append(node('p','예약 금액은 합산하지 않습니다. 기존에 등록된 실결제 내역만 포함합니다.','text-xs mb-3'),action('선택 월 CSV 다운로드',()=>exportCsv(monthly,month)));
 const popular=section('선택 월 예약 인기 프로그램');const counts=new Map();for(const b of rows.filter(b=>dateOf(b).startsWith(month+'-')&&(!b.status||['confirmed','completed'].includes(b.status))))counts.set(b.program||'미분류',(counts.get(b.program||'미분류')||0)+1);
 for(const [name,count] of [...counts].sort((a,b)=>b[1]-a[1]))popular.append(node('p',name+' · '+count+'건','text-sm py-2'));
 if(!counts.size)popular.append(node('p','확정 예약 기록이 없습니다.','text-sm'));
}
window.openAdminInsights=function(){
 toggleAdminMenu(false);if(document.getElementById('dashboardSection').classList.contains('hidden'))return;const month=document.getElementById('insightsMonth');if(!month.value)month.value=today().slice(0,7);month.onchange=render;
 if(!root.open)root.showModal();render();
 database.ref('adminPayments').once('value').then(s=>{payments=s.val()||{};unavailable=false;if(root.open)render();},()=>{payments=null;unavailable=true;if(root.open)render();});
};
})();
