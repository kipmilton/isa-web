import { adminDb, callLittleCab } from '../_shared/littleCab/client.ts';
import { authenticated, json } from '../_shared/littleCab/http.ts';
import { applyStatus, check } from '../_shared/littleCab/automation.ts';
import { providerStatus } from '../_shared/littleCab/contracts.ts';
Deno.serve(async req => {
 if (req.method === 'OPTIONS') return json({});
 if (req.method !== 'POST') return json({error:'Method not allowed'},405);
 let actor;
 try { actor=await authenticated(req); } catch {return json({error:'Sign in to continue'},401);}
 try {
  // Use the caller's admin-only RPC as the authorization gate before any provider read.
  const access=await actor.client.rpc('admin_delivery_list_v2',{p_search:'',p_offset:0,p_attention:false});
  if(access.error) return json({error:'Admin access required'},403);
  const body=await req.json();
  if(!/^[A-Za-z0-9-]{10,150}$/.test(body.tripId || '') || !/^[0-9a-f-]{36}$/i.test(body.orderId || '') || !/^[0-9a-f-]{36}$/i.test(body.vendorId || '') || body.reconciled!==true || typeof body.note!=='string' || !body.note.trim() || body.note.length>1000) return json({error:'Trip ID, reconciliation confirmation and note required'},400);
  const snapshot=await callLittleCab({method:'GET',path:'/service/ride/'+encodeURIComponent(body.tripId)+'/status'});
  const tripId=snapshot?.tripId || snapshot?.TripId;
  if(tripId && tripId!==body.tripId) return json({error:'Provider returned a different trip'},409);
  if(snapshot?.corporateId!=null && String(snapshot.corporateId)!==Deno.env.get('LITTLE_CAB_CORPORATE_ID')) return json({error:'Trip belongs to a different corporate account'},409);
  const status=providerStatus(snapshot);
  if(!status) return json({error:'Little Cab did not return a recognized trip status. No link was made.'},409);
  const id=check(await adminDb.rpc('recover_little_cab_trip',{p_order_id:body.orderId,p_vendor_id:body.vendorId,p_trip_id:body.tripId,p_actor_id:actor.user.id,p_note:body.note.trim()}));
  const delivery=check(await adminDb.from('deliveries').select('*').eq('id',id).single());
  await applyStatus(delivery,snapshot,'sync');
  const handover=check(await adminDb.from('delivery_handover').select('end_code').eq('delivery_id',id).maybeSingle());
  return json({linked:true,status,hasEndCode:!!handover?.end_code});
 } catch {return json({error:'Could not reconcile this trip. Verify the trip belongs to this parcel and try again. No new ride was requested.'},400);}
});
