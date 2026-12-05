/* Append-only expense ledger; voiding preserves the original item and a separate audit event. */
(function(){
'use strict';
const d=document.getElementById('expensesDialog'),form=document.getElementById('expenseForm'),month=document.getElementById('expenseMonth'),list=document.getElementById('expenseRows'),summary=document.getElementById('expenseSummary'),message=document.getElementById('expenseMessage'),date=document.getElementById('expenseDate'),cat=document.getElementById('expenseCategory'),amount=document.getElementById('expenseAmount'),desc=document.getElementById('expenseDescription'),save=form.querySelector('button[type=submit]');
let data=null,loading=false,busy=false;
const currency=n=>n.toLocaleString('ko-KR')+'원';
for(const c of LumianExpense.categories){const o=document.createElement('option');o.textContent=c;o.value=c;cat.append(o)}
function p(text,cls='text-sm'){const e=document.createElement('p');e.textContent=text;e.className=cls;return e;}
function render(){
 list.replaceChildren();summary.replaceChildren();save.disabled=busy||!data;
 if(!data){summary.textContent=loading?'기록을 불러오는 중입니다.':'기록을 불러오지 못했습니다. 연결 및 권한을 확인해 주세요.';return}
 const t=LumianExpense.totals(data.payments,data.expenses,data.voids,month.value);
 for(const [label,value] of [['등록 실결제액',t.revenue],['등록 지출액',t.spent],['등록 수입 − 지출',t.net]])summary.append(p(label+' · '+currency(value),'text-sm py-1'));
 for(const [id,e] of t.rows){const card=document.createElement('article');card.className='admin-panel p-3 mb-2';const v=data.voids[id];card.append(p(e.date+' · '+e.category+' · '+currency(e.amount)+(v?' (취소됨)':''),'font-bold text-sm text-gold'),p(e.description,'text-xs mt-2'));
  if(v)card.append(p('취소 사유: '+v.reason,'text-xs mt-2'));else{const button=document.createElement('button');button.type='button';button.className='mt-2 rounded-lg border border-gold/30 p-2 text-xs';button.textContent='지출 기록 취소';button.disabled=busy;button.onclick=()=>voidExpense(id);card.append(button)}list.append(card);
 }
 if(!list.children.length)list.textContent='선택한 월의 지출 기록이 없습니다.';
}
async function load(){loading=true;data=null;render();try{const [expenses,voids,payments]=await Promise.all(['adminExpenses','adminExpenseVoids','adminPayments'].map(path=>database.ref(path).once('value')));data={expenses:expenses.val()||{},voids:voids.val()||{},payments:payments.val()||{}};}catch(e){data=null}finally{loading=false;render()}}
function actor(){const uid=firebase.auth().currentUser?.uid;if(!uid)throw Error('auth');return uid}
async function voidExpense(id){
 if(busy||!data||data.voids[id])return;const reason=prompt('지출 취소 사유를 입력해 주세요. 원본 기록은 보존됩니다.','');if(!reason?.trim())return;
 if(!confirm('지출 합계에서 제외하시겠습니까?'))return;busy=true;render();
 try{await database.ref('adminExpenseVoids/'+id).set({reason:reason.trim().slice(0,200),actor:actor(),at:firebase.database.ServerValue.TIMESTAMP});await load();message.textContent='취소 이력을 저장했습니다.'}catch(e){message.textContent='처리하지 못했습니다. 이미 취소되었거나 권한·연결을 확인해야 합니다.'}finally{busy=false;render()}
}
form.onsubmit=async e=>{e.preventDefault();if(busy||!data)return;const input={date:date.value,category:cat.value,amount:Number(amount.value),description:desc.value.trim()};
 if(!LumianExpense.validateExpense(input)){message.textContent='날짜, 항목, 양의 정수 금액과 설명을 확인해 주세요.';return}
 if(!confirm(currency(input.amount)+' 지출 기록을 등록하시겠습니까?'))return;
 busy=true;render();try{await database.ref('adminExpenses').push({...input,actor:actor(),at:firebase.database.ServerValue.TIMESTAMP});form.reset();date.value=LumianRecords.today();month.value=input.date.slice(0,7);await load();message.textContent='지출을 저장했습니다.'}catch(e){message.textContent='저장하지 못했습니다. 연결 및 권한을 확인해 주세요.'}finally{busy=false;render()}
};
window.openExpenses=()=>{if(window.LUMIAN_RULES_V2_ENABLED===false)return;toggleAdminMenu(false);if(document.getElementById('dashboardSection').classList.contains('hidden'))return;const today=LumianRecords.today();date.max=today;if(!date.value)date.value=today;if(!month.value)month.value=today.slice(0,7);if(!d.open)d.showModal();if(!loading&&!busy)load()};
month.onchange=render;
})();
