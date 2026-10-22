import { adminDb } from '../littleCab/client.ts';
import { dhlAccessConfigured } from './myDhl.ts';
import { dhlEnvironment,getDhlTracking } from './dhlApi.ts';
export function dhlTrackingStatus(shipment:any) {
 const events=Array.isArray(shipment?.events)?[...shipment.events]:[];
 events.sort((a,b)=>`${b.date || ''}T${b.time || ''}`.localeCompare(`${a.date || ''}T${a.time || ''}`));
 for(const event of events){
  const description=String(event.description || '').trim().toLowerCase();
  if(description==='delivered' || description.startsWith('delivered -'))return 'delivered';
  if(event.typeCode==='PU' || description==='shipment picked up')return 'picked_up';
  if(description==='with delivery courier' || description.startsWith('departed from facility') || description.startsWith('arrived at dhl delivery facility'))return 'in_transit';
 }
 // Provider status "Success" means the query succeeded, not that delivery completed.
 return null;
}
export async function syncDhlDeliveries() {
 if(!dhlAccessConfigured() || dhlEnvironment()!=='production')return;
 const result=await adminDb.from('deliveries').select('id,courier_reference').eq('courier_provider','dhl').not('courier_reference','is',null).not('status','in','(delivered,cancelled,delivery_failed)').order('last_sync_at',{ascending:true,nullsFirst:true}).limit(5);
 if(result.error)return;
 await Promise.all((result.data || []).map(async(delivery:any)=>{
  try{
   await adminDb.from('deliveries').update({last_sync_at:new Date().toISOString()}).eq('id',delivery.id);
   const response=await getDhlTracking(delivery.courier_reference);
   const shipment=response?.shipments?.find((s:any)=>s.shipmentTrackingNumber===delivery.courier_reference);
   const status=dhlTrackingStatus(shipment);
   if(status)await adminDb.rpc('apply_delivery_status',{p_delivery_id:delivery.id,p_status:status,p_payload:response,p_source:'sync',p_tracking_url:'https://www.dhl.com/global-en/home/tracking.html?tracking-id='+delivery.courier_reference});
  }catch{/* A read failure leaves the last verified status intact. */}
 }));
}
