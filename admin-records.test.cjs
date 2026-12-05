const {test}=require('node:test'),assert=require('node:assert/strict'),R=require('./admin-records.js');
const now=Date.parse('2026-12-05T01:00:00+09:00');
test('Korean date, end time, legacy compatibility, no automatic attendance',()=>{
 assert.equal(R.today(now),'2026-12-05');
 const b={year:2026,month:12,day:5,time:'00:30',duration:60,status:'confirmed'};
 assert.equal(R.canRecord(b,now),false);assert.equal(R.canRecord({...b,duration:30},now),true);
 assert.equal(R.canRecord({...b,status:'pending'},now),false);assert.equal(R.canRecord({...b,status:'cancelled'},now),false);
 assert.equal(R.canRecord({...b,day:4,duration:undefined,status:undefined},now),true);
 assert.equal(R.canRecord({...b,day:31,month:11},now),false);
 assert.equal(R.latest({},b),null);
 const events={a:{date:'2026-12-05',time:'00:30',status:'completed',at:1},b:{date:'2026-12-05',time:'00:30',status:'noShow',at:2},c:{date:'2026-12-05',time:'09:30',status:'completed',at:3}};
 assert.equal(R.latest(events,b).status,'noShow');
 assert.equal(R.latest(events,{...b,time:'11:30'}),null);
});
test('expiry classification retains historic records and distinguishes valid-through-date',()=>{
 const day='2026-12-05',r={balance:2};
 assert.deepEqual(R.expiryInfo({...r,expiry:day},day),{kind:'soon',days:0});
 assert.equal(R.expiryInfo({...r,expiry:'2026-12-04'},day).kind,'expired');
 assert.equal(R.expiryInfo({...r,expiry:'2027-01-04'},day).kind,'soon');
 assert.equal(R.expiryInfo({...r,expiry:'2027-01-05'},day).kind,'active');
 assert.equal(R.expiryInfo({...r,expiry:'2026-02-31'},day).kind,'unknown');
 assert.equal(R.expiryInfo({...r,status:'cancelled'},day).kind,'cancelled');
 assert.equal(R.expiryInfo({...r,balance:0},day).kind,'used');
 assert.equal(R.expiryInfo({...r,status:'paused'},day).kind,'paused');
 assert.equal(R.expiryInfo(r,day).kind,'active');
 assert.equal(R.matchesExpiryFilter(r,{kind:'soon'},'active'),true);
 assert.equal(R.matchesExpiryFilter({...r,status:'paused'},{kind:'soon'},'paused'),true);
 assert.equal(R.matchesExpiryFilter({...r,status:'cancelled'},{kind:'cancelled'},'active'),false);
});
