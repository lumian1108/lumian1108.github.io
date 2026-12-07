'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHmac}=require('node:crypto');
const c=require('./booking-sms-core.cjs');
const id='-0123456789ABCDEFGHI',now=Date.parse('2026-12-07T18:00:00Z');
const booking={ownerUid:'customer-test-uid',status:'pending',year:2026,month:12,day:10,time:'14:00',program:'테스트 프로그램',name:'테스트 이름',phone:'01000000000'};
const event={id,authId:booking.ownerUid,authType:'app_user',booking};
const config={apiKey:'test_key_123',apiSecret:'fake-secret-only-for-tests',from:'01000000001',to:'01000000002'};
function fakeStore(){
 const records=new Map(),budget=new Map();
 return {records,budget,readReceipt:async()=>booking,claim:async(id,v)=>{if(records.has(id))return false;records.set(id,v);return true},reserve:async(m,d)=>{const newValue=c.reserveBudget(budget.get(m)??null,d);if(!newValue)return false;budget.set(m,newValue);return true},finish:async(id,v)=>records.set(id,v)};
}
test('format privacy-safe short SMS and calendar validation',()=>{
 const text=c.bookingText(booking);assert.match(text,/12\/10 14:00/);assert(Buffer.byteLength(text)<=90);assert(!text.includes(booking.name));assert(!text.includes(booking.phone));assert.equal(c.bookingText({...booking,month:2,day:30}),null);
});
test('only authenticated new web bookings',()=>{
 assert(c.validateEvent(event));for(const variant of [{authType:'admin'},{authId:'other'},{authType:'unknown'},{booking:{...booking,status:'confirmed'}},{booking:{...booking,source:'phone'}},{id:'invalid'}])assert.equal(c.validateEvent({...event,...variant}),null);
});
test('disabled and invalid configuration perform no DB access or sends',async()=>{
 for(const [enabled,cfg,expected] of [[false,config,'disabled'],[true,{...config,to:'bad'},'configuration_required']])assert.equal(await c.processBooking({event,enabled,config:cfg,store:{},now}),expected);
});
test('receipt mismatch prevents dispatch',async()=>{
 const store=fakeStore();store.readReceipt=async()=>({...booking,status:'cancelled'});assert.equal(await c.processBooking({event,enabled:true,config,store,now}), 'receipt_mismatch');assert.equal(store.records.size,0);
});
test('concurrent duplicate events dispatch exactly once',async()=>{
 const store=fakeStore();let count=0;const send=async()=>{count++;return {status:'accepted',messageId:'test-id'}};
 const results=await Promise.all(Array.from({length:12},()=>c.processBooking({event,enabled:true,config,store,send,now})));
 assert.equal(count,1);assert.equal(results.filter(r=>r==='duplicate').length,11);assert.equal(store.records.get(id).status,'accepted');
});
test('network uncertainty marked unknown with no repeat',async()=>{
 const store=fakeStore();let count=0;const send=async()=>{count++;throw new Error('Network')};
 assert.equal(await c.processBooking({event,enabled:true,config,store,send,now}),'unknown');assert.equal(await c.processBooking({event,enabled:true,config,store,send,now}),'duplicate');assert.equal(count,1);
});
test('daily and monthly caps; KST day rollover',async()=>{
 assert.deepEqual(c.kstKeys(now),{month:'2026-12',day:'08'});
 const store=fakeStore();store.budget.set('2026-12',{count:c.DAY_LIMIT,days:{'08':c.DAY_LIMIT}});
 assert.equal(await c.processBooking({event,enabled:true,config,store,now,send:async()=>assert.fail('limit') }),'limit_reached');assert.equal(c.reserveBudget({count:c.MONTH_LIMIT,days:{}},'09'),undefined);
});
test('provider request HMAC, fixed recipient, explicit SMS, provider acceptance',async()=>{
 const result=await c.sendSolapi({config,text:c.bookingText(booking),id,now,fetchImpl:async(url,req)=>{
  assert.equal(url,'https://api.solapi.com/messages/v4/send-many/detail');
  const match=req.headers.Authorization.match(/date=([^,]+), salt=([^,]+), signature=(.+)$/);assert(match);assert.equal(createHmac('sha256',config.apiSecret).update(match[1]+match[2]).digest('hex'),match[3]);
  const body=JSON.parse(req.body);assert.equal(body.messages[0].to,config.to);assert.equal(body.messages[0].from,config.from);assert.equal(body.messages[0].type,'SMS');assert.equal(body.showMessageList,true);assert.equal(body.messages[0].customFields.bookingId,id);
  return {ok:true,json:async()=>({failedMessageList:[],messageList:[{messageId:'M-test',statusCode:'2000'}],groupInfo:{groupId:'G-test'}})};
 }});assert.deepEqual(result,{status:'accepted',messageId:'M-test',groupId:'G-test'});
});
test('provider failure and ambiguous response distinguished',async()=>{
 for(const [body,status] of [[{failedMessageList:[{statusCode:'3040'}]},'rejected'],[{failedMessageList:[],messageList:[]},'unknown'],[{unexpected:true},'unknown']]){
  assert.equal((await c.sendSolapi({config,text:'test',id,now,fetchImpl:async()=>({ok:true,json:async()=>body})})).status,status);
 }
});
