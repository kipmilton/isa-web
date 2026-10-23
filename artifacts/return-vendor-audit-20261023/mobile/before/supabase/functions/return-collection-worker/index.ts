import {bookDhlReturn,syncDhlReturn} from '../_shared/shipping/returnDhl.ts';
import {processReturnEmail} from '../_shared/shipping/returnEmails.ts';
import {adminDb,callLittleCab,getLittleCabToken} from '../_shared/littleCab/client.ts';
import {coordinates,kenyaPhone,providerStatus,vehicleEstimate} from '../_shared/littleCab/contracts.ts';
import {json,requireSecret} from '../_shared/littleCab/http.ts';
const check=(r:any)=>{if(r.error)throw new Error(r.error.message);return r.data;};
export function collectionPayload(job:any,vehicle:string,corporateId:string){
 const r=job.route;
 if(!coordinates(r.pickup_lat,r.pickup_lng)||!coordinates(r.dropoff_lat,r.dropoff_lng))throw new Error('Valid collection coordinates required');
 return {type:'CORPORATE',driver:Deno.env.get('LITTLE_CAB_DRIVER_EMAIL')||'',rider:{mobileNumber:kenyaPhone(r.pickup_phone),name:r.pickup_name||'MyPlug customer',email:/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.pickup_email||'')?r.pickup_email:'support@myplug.co.ke',picture:typeof r.pickup_picture==='string'&&r.pickup_picture.startsWith('https://')?r.pickup_picture:'https://www.myplug.co.ke/myplug-logo.png'},skipDrivers:[],
 vehicle:{type:vehicle,details:{itemCarried:`${r.quantity}x ${r.item}`.slice(0,500),size:String(r.quantity),recipientName:r.dropoff_name,
 recipientMobile:kenyaPhone(r.dropoff_phone),recipientAddress:r.dropoff_address||'',contactPerson:r.dropoff_name,
 deliveryNotes:'MyPlug return '+job.return_id,typeOfAddress:'Business'}},
 pickUp:{latlng:r.pickup_lat+','+r.pickup_lng,address:r.pickup_address||''},
 dropOff:{latlng:r.dropoff_lat+','+r.dropoff_lng,address:r.dropoff_address||''},dropOffs:[],corporate:{corporateId}};
}
async function apply(job:any,payload:any){
 const otp=payload?.metrics?.otp;
 const codes:any={};
 if(/^[0-9]{4}$/.test(String(otp?.startTrip ?? '')))codes.start_code=String(otp.startTrip);
 if(/^[0-9]{4}$/.test(String(otp?.endTrip ?? '')))codes.end_code=String(otp.endTrip);
 if(Object.keys(codes).length)check(await adminDb.from('return_collections').update(codes).eq('return_id',job.return_id));
 const status=providerStatus(payload);if(status)check(await adminDb.rpc('apply_return_collection_status',{p_return_id:job.return_id,p_status:status}));}
export async function bookCollection(job:any){
 if(job.courier_provider==='dhl')return await bookDhlReturn(job);
 let submitted=false,booked=false;
 const update=async(patch:any,state?:string)=>{let q=adminDb.from('return_collections').update({...patch,updated_at:new Date().toISOString()}).eq('return_id',job.return_id).eq('attempt_id',job.attempt_id);if(state)q=q.eq('state',state);return check(await q.select());};
 try{
 const vehicle=Deno.env.get('LITTLE_CAB_VEHICLE_TYPE'),corporate=Deno.env.get('LITTLE_CAB_CORPORATE_ID');
 if(Deno.env.get('LITTLE_CAB_DISPATCH_ENABLED')!=='true'||!vehicle||vehicle==='TESTING'||!corporate||Deno.env.get('LITTLE_CAB_LIVE_CONFIRMED')!=='true')throw new Error('Live return courier access required');
 const payload=collectionPayload(job,vehicle,corporate);const token=await getLittleCabToken();
 const params=new URLSearchParams({from_latlng:payload.pickUp.latlng,to_latlng:payload.dropOff.latlng,mobile:payload.rider.mobileNumber});
 const quote=vehicleEstimate(await callLittleCab({method:'GET',path:'/service/ride/estimate?'+params,token}),Deno.env.get('LITTLE_CAB_ESTIMATE_VEHICLE_TYPE')||vehicle);
 if(quote.maximum>2000){await update({state:'blocked',last_error:'Return route above KSh 2,000 requires support courier arrangement'});return;}
 if(!(await update({state:'submitted',booking_request:payload},'processing'))?.length)return;
 submitted=true;
 // Never retry a mutating request when its outcome is unknown. Poll saved trips instead.
 const result=await callLittleCab({method:'POST',path:'/service/ride/request-ride',body:payload,token,timeoutMs:120000});
 await update({booking_response:result});
 if(typeof result?.tripId!=='string'||!result.tripId.trim())throw new Error('No trip ID');
 await update({state:'booked',trip_id:result.tripId,last_error:null});
 booked=true;
 await apply(job,result);
 }catch(error){
 await update({state:booked?'booked':submitted?'needs_review':job.attempts>=5?'blocked':'queued',booking_response:!booked?{error:error instanceof Error?error.name:'Error',code:typeof (error as any)?.code==='string'?(error as any).code:null,http_status:(error as any)?.httpStatus||null,trip_id:(error as any)?.tripId||null}:undefined,last_error:booked?'Booked trip status refresh failed; polling will retry':submitted?'Courier outcome uncertain; reconcile before another booking':'Collection preflight failed; verify courier configuration and saved route',next_attempt_at:new Date(Date.now()+60000*Math.min(job.attempts,5)).toISOString()});
 }
}
Deno.serve(async req=>{
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(!requireSecret(req,'LITTLE_CAB_SYNC_SECRET','x-sync-secret'))return json({error:'Unauthorized'},401);
 try{
 const body=await req.json().catch(()=>({}));
 // Operations can verify an existing trip without dispatching or changing its state.
 if(body.inspectDeliveryId){
  if(!/^[0-9a-f-]{36}$/i.test(body.inspectDeliveryId))return json({error:'Invalid delivery'},400);
  const delivery=check(await adminDb.from('deliveries').select('id,little_cab_trip_id,courier_provider').eq('id',body.inspectDeliveryId).single());
  if(delivery.courier_provider!=='little_cab' || !delivery.little_cab_trip_id)return json({error:'LittleCab trip unavailable'},409);
  const snapshot=await callLittleCab({method:'GET',path:'/service/ride/'+encodeURIComponent(delivery.little_cab_trip_id)+'/status'});
  const statusFields:any[]=[];
  const inspect=(value:any,path:string,depth:number)=>{
   if(!value||typeof value!=='object'||depth>3)return;
   for(const [key,entry] of Object.entries(value)){
    if(/^(tripstatus|status|state)$/i.test(key)&&['string','number','boolean'].includes(typeof entry))statusFields.push({path:path+key,value:entry});
    if(entry&&typeof entry==='object'&&!Array.isArray(entry))inspect(entry,path+key+'.',depth+1);
   }
  };inspect(snapshot,'',0);
  return json({deliveryId:delivery.id,tripId:delivery.little_cab_trip_id,status:providerStatus(snapshot),statusFields,keys:Object.keys(snapshot||{})});
 }
 if(body.returnId&&!/^[0-9a-f-]{36}$/i.test(body.returnId))return json({error:'Invalid return'},400);
 let tripQuery=adminDb.from('return_collections').select('*').in('state',['booked','delivered']).order('updated_at').limit(5);
 if(body.returnId)tripQuery=tripQuery.eq('return_id',body.returnId);
 const trips=check(await tripQuery);
 const syncing=Promise.all((trips||[]).map(async(trip:any)=>{try{
 check(await adminDb.from('return_collections').update({updated_at:new Date().toISOString()}).eq('return_id',trip.return_id));
 if(trip.courier_provider==='dhl'){await syncDhlReturn(trip);return {return_id:trip.return_id,ok:true};}
 await apply(trip,await callLittleCab({method:'GET',path:'/service/ride/'+encodeURIComponent(trip.trip_id)+'/status'}));return {return_id:trip.return_id,ok:true};
 }catch{return {return_id:trip.return_id,ok:false};}}));
 const jobs=check(await adminDb.rpc('claim_return_collection',body.returnId?{p_return_id:body.returnId}:undefined));if(jobs?.[0])await bookCollection(jobs[0]);
 const results=await syncing;
 // Separate queue failure must not hide a successfully booked collection.
 for(let n=0;n<3;n++){try{await processReturnEmail(adminDb);}catch{break;}}
 return json({ok:true,processed:jobs?.length||0,results});
 }catch{return json({error:'Return collection worker failed'},500);}
});
