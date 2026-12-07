/* Local-only program shortlist; stores program names, not customer data. */
(function(){
'use strict';
const key='lumianFavoritePrograms';
let favorites=new Set(),comparison=new Set();
try{const saved=JSON.parse(localStorage.getItem(key)||'[]');if(Array.isArray(saved))favorites=new Set(saved.filter(v=>lumianServices.some(s=>s.name===v)));}catch(e){}
const dialog=document.getElementById('careCompareDialog'),list=document.getElementById('careCompareList'),notice=document.getElementById('careCompareNotice');
function update(){for(const el of document.querySelectorAll('[data-favorite-program]')){const selected=favorites.has(el.dataset.favoriteProgram);el.setAttribute('aria-pressed',String(selected));el.textContent=selected?'♥ 찜 완료':'♡ 찜하기';}const count=document.getElementById('careFavoritesCount');count.textContent=String(favorites.size);}
function toggle(name){if(favorites.has(name))favorites.delete(name);else favorites.add(name);try{localStorage.setItem(key,JSON.stringify([...favorites]));}catch(e){notice.textContent='이 기기에 저장할 수 없어 현재 화면에서만 유지됩니다.';}update();}
function createButton(text,action){const btn=document.createElement('button');btn.type='button';btn.className='care-tool-btn';btn.textContent=text;btn.onclick=action;return btn;}
function renderCards(){
 for(const card of document.querySelectorAll('#serviceCards article')){if(card.querySelector('[data-favorite-program]'))continue;const name=card.querySelector('h4')?.textContent,service=lumianServices.find(s=>s.name===name);if(!service)continue;const row=document.createElement('div');row.className='care-tool-row';
 const favorite=createButton('♡ 찜하기',()=>toggle(name));favorite.dataset.favoriteProgram=name;
 const compare=createButton('비교 담기',()=>{if(comparison.has(name))comparison.delete(name);else if(comparison.size<3)comparison.add(name);else{openTool(false);notice.textContent='최대 3개까지 비교할 수 있습니다.';return;}syncCompare();});
 compare.dataset.compareProgram=name;row.append(favorite,compare);card.append(row);
 }update();syncCompare();
}
function syncCompare(){for(const el of document.querySelectorAll('[data-compare-program]')){let chosen=comparison.has(el.dataset.compareProgram);el.setAttribute('aria-pressed',String(chosen));el.textContent=chosen?'비교 선택됨':'비교 담기';}document.getElementById('careCompareCount').textContent=String(comparison.size);}
function line(parent,label,value){const row=document.createElement('p');row.className='care-tool-line';const strong=document.createElement('strong');strong.textContent=label;const span=document.createElement('span');span.textContent=value;row.append(strong,span);parent.append(row);}
function renderTool(onlyFavorites){
 list.replaceChildren();notice.textContent=onlyFavorites?'찜한 프로그램만 모아 볼 수 있습니다. 프로그램명을 누르면 이미지와 상세 안내가 열립니다.':'담은 프로그램만 비교합니다. 프로그램명을 누르면 이미지와 상세 안내가 열립니다. (최대 3개)';
 document.getElementById('careCompareTitle').textContent=onlyFavorites?'찜한 프로그램':'프로그램 비교';
 const selected=onlyFavorites?favorites:comparison;
 if(!selected.size){list.textContent=onlyFavorites?'아직 찜한 프로그램이 없습니다.':'아직 비교할 프로그램을 담지 않았습니다.';return;}
 const programs=lumianServices.filter(s=>selected.has(s.name));
 const order=programs.map(s=>lumianServices.indexOf(s));
 for(const s of programs){const card=document.createElement('article');card.className='care-tool-card';const h=document.createElement('h3');
 const detail=createButton(s.name,()=>openServiceDetail(lumianServices.indexOf(s),false,1,order));detail.className='care-tool-detail-link';detail.setAttribute('aria-label',s.name+' 이미지 및 상세 보기');
 const hint=document.createElement('span');hint.className='care-tool-detail-hint';hint.textContent='이미지·상세 보기 ›';detail.append(hint);h.append(detail);card.append(h);line(card,'관리 시간',s.time+'분');line(card,'가격',formatServicePrice(s.price));line(card,'추천 대상',s.for);line(card,'관리 특징',s.benefit);
 const actions=document.createElement('div');actions.className='care-tool-row';actions.append(createButton('예약하기',()=>{dialog.close();chooseService(lumianServices.indexOf(s));}),createButton('목록에서 빼기',()=>{if(onlyFavorites)toggle(s.name);else comparison.delete(s.name);syncCompare();renderTool(onlyFavorites);}));card.append(actions);list.append(card);}
}
function openTool(onlyFavorites){renderTool(onlyFavorites);if(!dialog.open)dialog.showModal();}
document.getElementById('careFavoritesOpen').onclick=()=>openTool(true);
document.getElementById('careCompareOpen').onclick=()=>openTool(false);
new MutationObserver(renderCards).observe(document.getElementById('serviceCards'),{childList:true});renderCards();
})();
