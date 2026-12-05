const {test,before,after}=require('node:test');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {ref,update,get,set}=require('firebase/database');
const {buildCreatePatch}=require('./reservation-grid.js');
const fs=require('node:fs');
let env;
before(async()=>{env=await initializeTestEnvironment({projectId:'demo-lumian',database:{host:'127.0.0.1',port:9000,rules:fs.readFileSync('database.rules.DRAFT.json','utf8')}});await env.withSecurityRulesDisabled(async c=>{await set(ref(c.database(),'adminAccess/admin'),true)})});
after(async()=>{if(env)await env.cleanup()});
const id1='abcdefghijklmnopqrst',id2='bcdefghijklmnopqrstu';
function patch(id,uid,time='10:00'){const b={year:2027,month:1,day:4,time,duration:60,name:'Test',phone:'01000000000',program:'수분 · 보습 장벽 케어 | 60분 | 88,000원',status:'pending',ownerUid:uid,createdAt:'2026-12-03T00:00:00Z'};const p=buildCreatePatch(id,b);p['bookingReceipts/'+uid+'/'+id]={year:b.year,month:b.month,day:b.day,time,program:b.program,status:b.status};return p}
test('concurrent overlap, private reads and cancellation',async()=>{const a=env.authenticatedContext('a').database(),b=env.authenticatedContext('b').database(),admin=env.authenticatedContext('admin').database();const results=await Promise.allSettled([update(ref(a),patch(id1,'a')),update(ref(b),patch(id2,'b','11:00'))]);require('node:assert/strict').equal(results.filter(x=>x.status==='fulfilled').length,1);const win=results[0].status==='fulfilled'?id1:id2,uid=win===id1?'a':'b',other=uid==='a'?b:a;await assertFails(get(ref(other,'bookings/'+win)));await assertFails(get(ref(other,'bookings')));await assertSucceeds(get(ref(other,'occupancy')));await assertFails(set(ref(other,'bookings/'+win+'/status'),'confirmed'));const booking=(await get(ref(admin,'bookings/'+win))).val();const p={['bookings/'+win+'/status']:'cancelled',['bookingReceipts/'+uid+'/'+win+'/status']:'cancelled'};for(const cell of require('./reservation-grid.js').cells(booking.gridStart,booking.duration))p['occupancy/'+booking.gridDate+'/'+cell]=null;await assertSucceeds(update(ref(admin),p));await assertSucceeds(update(ref(other),patch(win===id1?id2:id1,uid==='a'?'b':'a','11:00')));});
test('reject incomplete occupancy and private admin data access',async()=>{const a=env.authenticatedContext('a').database();const p=patch('cdefghijklmnopqrstuv','a','15:00');delete p['occupancy/2027-01-04/30'];await assertFails(update(ref(a),p));await assertFails(get(ref(a,'adminPayments')));await assertFails(get(ref(a,'adminMemberships')));});

test('phone booking cannot overwrite occupied cells; forged duration denied',async()=>{
 const a=env.authenticatedContext('a').database(),admin=env.authenticatedContext('admin').database();
 const id='defghijklmnopqrstuvw',phoneId='efghijklmnopqrstuvwx';
 await assertSucceeds(update(ref(a),patch(id,'a','16:00')));
 const b={...patch(phoneId,'a','16:30')['bookings/'+phoneId],status:'confirmed',source:'phone'};
 delete b.ownerUid;
 await assertFails(update(ref(admin),buildCreatePatch(phoneId,b)));
 const forged=patch('fghijklmnopqrstuvwxy','a','18:00');
 forged['bookings/fghijklmnopqrstuvwxy'].duration=30;
 await assertFails(update(ref(a),forged));
 await assertFails(set(ref(a,'occupancy/2027-01-04/32'),null));
});
test('owner receipt access and unauthorized review access',async()=>{
 const a=env.authenticatedContext('a').database(),b=env.authenticatedContext('b').database();
 await assertSucceeds(get(ref(a,'bookingReceipts/a')));
 await assertFails(get(ref(b,'bookingReceipts/a')));
 await assertFails(get(ref(a,'reviewRequests')));
 await assertFails(set(ref(a,'settings/booking/openHour'),0));
});

test('legacy booking remains readable and admin can update status without grid',async()=>{
 const id='legacy-history-test1',path='bookings/'+id;
 await env.withSecurityRulesDisabled(async c=>{await set(ref(c.database(),path),{year:2026,month:11,day:9,time:'10:00',program:'Legacy',status:'pending',name:'Test',phone:'1'})});
 const admin=env.authenticatedContext('admin').database(),a=env.authenticatedContext('a').database();
 await assertFails(get(ref(a,path)));
 await assertFails(set(ref(a,path+'/status'),'confirmed'));
 await assertSucceeds(set(ref(admin,path+'/status'),'confirmed'));
 await assertSucceeds(set(ref(admin,path+'/status'),'cancelled'));
 await assertFails(update(ref(admin,path),{name:'Changed',status:'cancelled'}));
});

test('change requests are owner-only and approval atomically moves the reservation',async()=>{
 const {buildResolution,requestFor}=require('./reservation-changes.js');
 const a=env.authenticatedContext('a').database(),b=env.authenticatedContext('b').database(),admin=env.authenticatedContext('admin').database();
 const id='changebooking0000001',rid='changerequest0000001',cancelId='cancelrequest0000001';
 const p=patch(id,'a','10:00');p['bookings/'+id].day=5;p['bookings/'+id].gridDate='2027-01-05';p['bookingReceipts/a/'+id].day=5;
 for(const k of Object.keys(p))if(k.startsWith('occupancy/')){p[k.replace('2027-01-04','2027-01-05')]=p[k];delete p[k]}
 await assertSucceeds(update(ref(a),p));
 const booking=(await get(ref(admin,'bookings/'+id))).val();
 const r=requestFor(booking,'change','2027-01-05','10:30',Date.parse('2026-12-01T00:00:00Z'));
 const path='bookingChangeRequests/a/'+id+'/'+rid;
 await assertFails(set(ref(b,path),r));
 await assertSucceeds(set(ref(a,path),r));
 await assertSucceeds(get(ref(a,path)));await assertFails(get(ref(b,path)));await assertFails(get(ref(a,'bookingChangeRequests')));
 await assertFails(set(ref(a,path+'/status'),'approved'));await assertFails(set(ref(a,path),null));
 await assertFails(set(ref(admin,path+'/status'),'approved'));
 const occ=(await get(ref(admin,'occupancy'))).val();
 const resolution=buildResolution('a',id,rid,booking,r,occ,true,Date.parse('2026-12-01T00:00:00Z'));
 const incomplete={...resolution};delete incomplete['occupancy/2027-01-05/20'];await assertFails(update(ref(admin),incomplete));
 const noReceipt={...resolution};delete noReceipt['bookingReceipts/a/'+id+'/time'];await assertFails(update(ref(admin),noReceipt));
 await assertFails(update(ref(a),resolution));await assertSucceeds(update(ref(admin),resolution));
 const moved=(await get(ref(admin,'bookings/'+id))).val();
 require('node:assert/strict').equal(moved.time,'10:30');
 require('node:assert/strict').equal((await get(ref(a,'bookingReceipts/a/'+id+'/time'))).val(),'10:30');
 require('node:assert/strict').equal((await get(ref(a,'occupancy/2027-01-05/20'))).exists(),false);
 const cancel=requestFor(moved,'cancel','','',Date.parse('2026-12-01T00:00:00Z'));
 await assertSucceeds(set(ref(a,'bookingChangeRequests/a/'+id+'/'+cancelId),cancel));
 const cancelPatch=buildResolution('a',id,cancelId,moved,cancel,(await get(ref(admin,'occupancy'))).val(),true,Date.parse('2026-12-01T00:00:00Z'));
 await assertSucceeds(update(ref(admin),cancelPatch));
 require('node:assert/strict').equal((await get(ref(admin,'bookings/'+id+'/status'))).val(),'cancelled');
});

test('attendance is admin-only, append-only, bound to existing confirmed reservation',async()=>{
 const admin=env.authenticatedContext('admin').database(),customer=env.authenticatedContext('a').database(),anon=env.unauthenticatedContext().database();
 const key='attendance-test',b={year:2026,month:11,day:9,time:'10:00',status:'confirmed',name:'Test',phone:'000'},path='adminAttendance/'+key;
 await env.withSecurityRulesDisabled(async c=>{await set(ref(c.database(),'bookings/'+key),b)});
 const event={year:2026,month:11,day:9,date:'2026-11-09',time:'10:00',status:'completed',reason:'Test',actor:'admin',at:{'.sv':'timestamp'}};
 await assertFails(set(ref(customer,path+'/first'),{...event,actor:'a'}));
 await assertFails(set(ref(admin,path+'/bad'),{...event,time:'11:00'}));
 await assertFails(set(ref(admin,path+'/forged'),{...event,actor:'a'}));
 await assertSucceeds(set(ref(admin,path+'/first'),event));
 await assertFails(get(ref(customer,path)));await assertFails(get(ref(anon,path)));
 await assertFails(set(ref(admin,path+'/first/status'),'noShow'));await assertFails(set(ref(admin,path+'/first'),null));
 await assertSucceeds(set(ref(admin,path+'/second'),{...event,status:'noShow',reason:'Correction'}));
 await assertFails(set(ref(admin,'adminAttendance/missing/event'),event));
 require('node:assert/strict').deepEqual((await get(ref(admin,'bookings/'+key))).val(),b);
 require('node:assert/strict').equal(Object.keys((await get(ref(admin,path))).val()).length,2);
});

test('expense ledger can only be added or voided by admin; source records are immutable',async()=>{
 const admin=env.authenticatedContext('admin').database(),customer=env.authenticatedContext('a').database(),anon=env.unauthenticatedContext().database();
 const expense={date:'2026-12-05',category:'임대료',amount:100,description:'Test',actor:'admin',at:{'.sv':'timestamp'}},path='adminExpenses/testExpense',voidPath='adminExpenseVoids/testExpense';
 await assertFails(set(ref(customer,path),{...expense,actor:'a'}));await assertFails(set(ref(admin,path),{...expense,amount:-1}));await assertFails(set(ref(admin,path),{...expense,amount:1.5}));
 await assertSucceeds(set(ref(admin,path),expense));await assertFails(get(ref(customer,path)));await assertFails(get(ref(anon,'adminExpenses')));
 await assertFails(set(ref(admin,path+'/amount'),200));await assertFails(set(ref(admin,path),null));
 const v={reason:'Correction',actor:'admin',at:{'.sv':'timestamp'}};
 await assertFails(set(ref(customer,voidPath),{...v,actor:'a'}));await assertFails(set(ref(admin,'adminExpenseVoids/missing'),v));await assertSucceeds(set(ref(admin,voidPath),v));
 await assertFails(set(ref(admin,voidPath),null));await assertFails(get(ref(customer,voidPath)));await assertFails(set(ref(admin,voidPath+'/reason'),'Changed'));
 require('node:assert/strict').equal((await get(ref(admin,path+'/amount'))).val(),100);
});

test('customer management notes are admin-only and append-only',async()=>{
 const admin=env.authenticatedContext('admin').database(),customer=env.authenticatedContext('a').database(),anon=env.unauthenticatedContext().database();
 const path='adminCustomerNotes/01000000000/demoNote',note={text:'Prefers afternoon',actor:'admin',at:{'.sv':'timestamp'}};
 await assertFails(set(ref(customer,path),{...note,actor:'a'}));
 await assertFails(set(ref(admin,'adminCustomerNotes/invalid/demo'),note));
 await assertFails(set(ref(admin,path),{...note,actor:'a'}));await assertFails(set(ref(admin,path),{...note,text:''}));await assertFails(set(ref(admin,path),{...note,extra:true}));
 await assertSucceeds(set(ref(admin,path),note));await assertSucceeds(get(ref(admin,'adminCustomerNotes/01000000000')));
 await assertFails(get(ref(anon,path)));await assertFails(get(ref(customer,path)));await assertFails(get(ref(customer,'adminCustomerNotes')));
 await assertFails(set(ref(admin,path+'/text'),'Changed'));await assertFails(set(ref(admin,path),null));
 await assertSucceeds(set(ref(admin,'adminCustomerNotes/01000000000/second'),{...note,text:'Correction'}));
});
