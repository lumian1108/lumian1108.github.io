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
