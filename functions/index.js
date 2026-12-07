'use strict';
const {onValueCreated}=require('firebase-functions/v2/database');
const {defineBoolean,defineJsonSecret}=require('firebase-functions/params');
const {initializeApp}=require('firebase-admin/app');
const {getDatabase}=require('firebase-admin/database');
const logger=require('firebase-functions/logger');
const {processBooking,reserveBudget}=require('./booking-sms-core.cjs');
initializeApp();
const enabled=defineBoolean('LUMIAN_SMS_ENABLED',{default:false});
const sms=defineJsonSecret('LUMIAN_SMS_CONFIG');
exports.notifyAdminNewBooking=onValueCreated({
 ref:'/bookings/{bookingId}',instance:'lumian-booking-default-rtdb',region:'us-central1',
 secrets:[sms],retry:false,maxInstances:2,timeoutSeconds:30
},async event=>{
 if(!enabled.value())return;
 const db=getDatabase();
 const logs=db.ref('_adminSmsNotifications');
 const store={
  readReceipt:async(uid,id)=>(await db.ref('bookingReceipts/'+uid+'/'+id).once('value')).val(),
  claim:async(id,value)=>(await logs.child('bookings/'+id).transaction(old=>old===null?value:undefined)).committed,
  reserve:async(month,day)=>(await logs.child('budget/'+month).transaction(old=>reserveBudget(old,day))).committed,
  finish:async(id,value)=>logs.child('bookings/'+id).set(value)
 };
 try{
  const status=await processBooking({event:{id:event.params.bookingId,authId:event.authId,authType:event.authType,booking:event.data.val()},enabled:true,config:sms.value(),store});
  logger.info('New booking SMS processing',{status,bookingId:event.params.bookingId});
 }catch{
  // Avoid printing provider messages, secrets, customer data or request bodies.
  logger.error('New booking SMS processing failed; inspect private notification record');
 }
});
