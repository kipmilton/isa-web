import {adminDb} from '../littleCab/client.ts';
import {buildDhlShipment,createDhlShipment,dhlEnvironment,getDhlTracking,nextDhlShippingTime,quoteDhl} from './dhlApi.ts';
import {dhlAccessConfigured} from './myDhl.ts';
import {dhlTrackingStatus} from './tracking.ts';
const check=(r:any)=>{if(r.error)throw Error('DHL_RETURN_DATABASE_ERROR');return r.data;};

export async function bookDhlReturn(job:any) {
 let submitted=false;
 const update=async(patch:any,state?:string)=>{
  let q=adminDb.from('return_collections').update({...patch,updated_at:new Date().toISOString()}).eq('return_id',job.return_id).eq('attempt_id',job.attempt_id);
  if(state)q=q.eq('state',state);
  return check(await q.select('return_id'));
 };
 try {
  if(!dhlAccessConfigured() || dhlEnvironment()!=='production' || Deno.env.get('DHL_BOOKING_ENABLED')!=='true')throw Error('DHL_RETURN_NOT_CONFIGURED');
  const r=job.route,shippingDateTime=nextDhlShippingTime();
  if(r.origin?.countryCode!=='KE' || r.destination?.countryCode!=='KE')throw Error('DHL_RETURN_CUSTOMS_REVIEW_REQUIRED');
  const quote=await quoteDhl({origin:r.origin,destination:r.destination,items:r.items,shippingDateTime,declaredValue:Number(r.declared_value)});
  const rate=quote.rates.filter((v:any)=>v.sandbox===false).sort((a:any,b:any)=>a.fee-b.fee)[0];
  if(!rate)throw Error('DHL_RETURN_LIVE_RATE_REQUIRED');
  const payload=buildDhlShipment({origin:r.origin,destination:r.destination,items:r.items,productCode:rate.productCode,shippingDateTime,
   reference:'RETURN-'+job.return_id,accountNumber:Deno.env.get('DHL_ACCOUNT_NUMBER')!,
   shipper:{name:r.pickup_name,phone:r.pickup_phone},receiver:{name:r.dropoff_name,phone:r.dropoff_phone}});
  if(!(await update({state:'submitted',booking_request:payload,collection_fee:rate.fee},'processing'))?.length)return;
  submitted=true;
  const response=await createDhlShipment(payload,job.attempt_id);
  // Persist the carrier evidence before linking the waybill. Never retry an uncertain POST.
  await update({booking_response:response});
  if(!/^\d{10}$/.test(response?.shipmentTrackingNumber || ''))throw Error('DHL_RETURN_WAYBILL_MISSING');
  await update({state:'booked',trip_id:response.shipmentTrackingNumber,last_error:response.dispatchConfirmationNumber?null:'DHL waybill created; admin must confirm collection with DHL.'});
 }catch(error){
  const code=error instanceof Error && /^DHL_[A-Z_]+$/.test(error.message)?error.message:'DHL_RETURN_BOOKING_FAILED';
  await update({state:submitted?'needs_review':'blocked',last_error:submitted?'DHL return outcome uncertain; reconcile before another booking.':code});
 }
}

export async function syncDhlReturn(job:any) {
 if(!dhlAccessConfigured() || dhlEnvironment()!=='production')return;
 const response=await getDhlTracking(job.trip_id);
 const shipment=response?.shipments?.find((s:any)=>s.shipmentTrackingNumber===job.trip_id);
 const status=dhlTrackingStatus(shipment);
 if(status)check(await adminDb.rpc('apply_return_collection_status',{p_return_id:job.return_id,p_status:status}));
}
