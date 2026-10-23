import { adminDb } from '../_shared/littleCab/client.ts';
import { check,processBooking } from '../_shared/littleCab/automation.ts';
import { json,requireSecret } from '../_shared/littleCab/http.ts';
Deno.serve(async req=>{
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 if(!requireSecret(req,'LITTLE_CAB_SYNC_SECRET','x-sync-secret')) return json({error:'Unauthorized'},401);
 let payload:any;
 try {payload=await req.json();} catch {return json({error:'Invalid JSON'},400);}
 if(payload.inspect===true) return json({
   dispatchEnabled:Deno.env.get('LITTLE_CAB_DISPATCH_ENABLED')==='true',
   liveConfirmed:Deno.env.get('LITTLE_CAB_LIVE_CONFIRMED')==='true',
   vehicle:Deno.env.get('LITTLE_CAB_VEHICLE_TYPE') || null,
   liveBookingsFrom:Deno.env.get('LITTLE_CAB_LIVE_BOOKINGS_FROM') || null,
   configured:['LITTLE_CAB_HOST','LITTLE_CAB_USERNAME','LITTLE_CAB_PASSWORD','LITTLE_CAB_CORPORATE_ID','LITTLE_CAB_WEBHOOK_SECRET'].every(key=>!!Deno.env.get(key)),
   dhl:{environment:Deno.env.get('DHL_ENVIRONMENT') || 'test',bookingEnabled:Deno.env.get('DHL_BOOKING_ENABLED')==='true',
    configured:['DHL_API_USERNAME','DHL_API_PASSWORD','DHL_ACCOUNT_NUMBER'].every(key=>!!Deno.env.get(key))},
   paymentProviderLive:(Deno.env.get('PESAPAL_BASE_URL') || 'https://pay.pesapal.com/v3/api')==='https://pay.pesapal.com/v3/api',
 });
 if(payload.orderId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.orderId)) return json({error:'Invalid order ID'},400);
 if(Deno.env.get('LITTLE_CAB_DISPATCH_ENABLED')!=='true') return json({ok:true,processed:0,disabled:true});
 const testing=Deno.env.get('LITTLE_CAB_VEHICLE_TYPE')==='TESTING';
 const orderIds=(Deno.env.get('LITTLE_CAB_UAT_ORDER_IDS') || '').split(',').map(id=>id.trim()).filter(Boolean);
 if(testing && (!orderIds.length || orderIds.some(id=>! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))) return json({error:'Explicit test order IDs are required for UAT dispatch'},503);
 try {
   const availability=check(await adminDb.rpc('vendor_acceptance_availability'));
   if(!availability?.canAccept) return json({ok:true,processed:0,paused:availability?.paused,reason:availability?.reason});
   const routes=testing?JSON.parse(Deno.env.get('LITTLE_CAB_UAT_ROUTES') || '{}'):{};
   if(testing && payload.orderId && !orderIds.includes(payload.orderId)) return json({error:'Order is outside configured UAT scope'},403);
   const jobs=check(await adminDb.rpc('claim_delivery_job',{p_order_ids:payload.orderId?[payload.orderId]:testing?orderIds:null}));
   if(jobs?.[0]) await processBooking(jobs[0],routes[jobs[0].order_id]);
   return json({ok:true,processed:jobs?.length || 0});
 } catch {return json({error:'Delivery worker failed'},500);}
});
