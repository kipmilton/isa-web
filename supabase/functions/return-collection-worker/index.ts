import {adminDb,callLittleCab,getLittleCabToken} from '../_shared/littleCab/client.ts';
import {coordinates,kenyaPhone,providerStatus,vehicleEstimate} from '../_shared/littleCab/contracts.ts';
import {json,requireSecret} from '../_shared/littleCab/http.ts';
const check=(r:any)=>{if(r.error)throw new Error(r.error.message);return r.data;};
export function collectionPayload(job:any,vehicle:string,corporateId:string){
 const r=job.route;
 if(!coordinates(r.pickup_lat,r.pickup_lng)||!coordinates(r.dropoff_lat,r.dropoff_lng))throw new Error('Valid collection coordinates required');
 return {type:'CORPORATE',driver:'',rider:{mobileNumber:kenyaPhone(r.pickup_phone),name:r.pickup_name||'MyPlug customer',email:'',picture:''},skipDrivers:[],
 vehicle:{type:vehicle,details:{itemCarried:`${r.quantity}x ${r.item}`.slice(0,500),size:String(r.quantity),recipientName:r.dropoff_name,
 recipientMobile:kenyaPhone(r.dropoff_phone),recipientAddress:r.dropoff_address||'',contactPerson:r.dropoff_name,
 deliveryNotes:'MyPlug return '+job.return_id,typeOfAddress:'Business'}},
 pickUp:{latlng:r.pickup_lat+','+r.pickup_lng,address:r.pickup_address||''},
 dropOff:{latlng:r.dropoff_lat+','+r.dropoff_lng,address:r.dropoff_address||''},dropOffs:[],corporate:{corporateId}};
}
async function apply(job:any,payload:any){const status=providerStatus(payload);if(status)check(await adminDb.rpc('apply_return_collection_status',{p_return_id:job.return_id,p_status:status}));}
export async function bookCollection(job:any){
 let submitted=false;
 const update=async(patch:any,state?:string)=>{let q=adminDb.from('return_collections').update({...patch,updated_at:new Date().toISOString()}).eq('return_id',job.return_id).eq('attempt_id',job.attempt_id);if(state)q=q.eq('state',state);return check(await q.select());};
 try{
 const vehicle=Deno.env.get('LITTLE_CAB_VEHICLE_TYPE'),corporate=Deno.env.get('LITTLE_CAB_CORPORATE_ID');
 if(!vehicle||vehicle==='TESTING'||!corporate||Deno.env.get('LITTLE_CAB_LIVE_CONFIRMED')!=='true')throw new Error('Live return courier access required');
 const payload=collectionPayload(job,vehicle,corporate);const token=await getLittleCabToken();
 const params=new URLSearchParams({from_latlng:payload.pickUp.latlng,to_latlng:payload.dropOff.latlng,mobile:payload.rider.mobileNumber});
 const quote=vehicleEstimate(await callLittleCab({method:'GET',path:'/service/ride/estimate?'+params,token}),Deno.env.get('LITTLE_CAB_ESTIMATE_VEHICLE_TYPE')||vehicle);
 if(quote.maximum>2000){await update({state:'blocked',last_error:'Return route above KSh 2,000 requires support courier arrangement'});return;}
 if(!(await update({state:'submitted'},'processing'))?.length)return;
 submitted=true;
 // Never retry a mutating request when its outcome is unknown. Poll saved trips instead.
 const result=await callLittleCab({method:'POST',path:'/service/ride/request-ride',body:payload,token,timeoutMs:120000});
 if(typeof result?.tripId!=='string'||!result.tripId.trim())throw new Error('No trip ID');
 await update({state:'booked',trip_id:result.tripId,last_error:null});
 await apply(job,result);
 }catch{
 await update({state:submitted?'needs_review':job.attempts>=5?'blocked':'queued',last_error:submitted?'Courier outcome uncertain; reconcile before another booking':'Collection preflight failed; verify courier configuration and saved route',next_attempt_at:new Date(Date.now()+60000*Math.min(job.attempts,5)).toISOString()});
 }
}
Deno.serve(async req=>{
 if(req.method!=='POST')return json({error:'Method not allowed'},405);
 if(!requireSecret(req,'LITTLE_CAB_SYNC_SECRET','x-sync-secret'))return json({error:'Unauthorized'},401);
 if(Deno.env.get('LITTLE_CAB_DISPATCH_ENABLED')!=='true')return json({ok:true,disabled:true,processed:0});
 try{
 const trips=check(await adminDb.from('return_collections').select('*').eq('state','booked').order('updated_at').limit(5));
 const syncing=Promise.all((trips||[]).map(async(trip:any)=>{try{
 check(await adminDb.from('return_collections').update({updated_at:new Date().toISOString()}).eq('return_id',trip.return_id));
 await apply(trip,await callLittleCab({method:'GET',path:'/service/ride/'+encodeURIComponent(trip.trip_id)+'/status'}));return {return_id:trip.return_id,ok:true};
 }catch{return {return_id:trip.return_id,ok:false};}}));
 const jobs=check(await adminDb.rpc('claim_return_collection'));if(jobs?.[0])await bookCollection(jobs[0]);
 const results=await syncing;
 return json({ok:true,processed:jobs?.length||0,results});
 }catch{return json({error:'Return collection worker failed'},500);}
});
