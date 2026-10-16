import { adminDb } from '../_shared/littleCab/client.ts';
import { check,processBooking } from '../_shared/littleCab/automation.ts';
import { json,requireSecret } from '../_shared/littleCab/http.ts';
Deno.serve(async req=>{
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 if(!requireSecret(req,'LITTLE_CAB_SYNC_SECRET','x-sync-secret')) return json({error:'Unauthorized'},401);
 if(Deno.env.get('LITTLE_CAB_DISPATCH_ENABLED')!=='true') return json({ok:true,processed:0,disabled:true});
 const testing=Deno.env.get('LITTLE_CAB_VEHICLE_TYPE')==='TESTING';
 const orderIds=(Deno.env.get('LITTLE_CAB_UAT_ORDER_IDS') || '').split(',').map(id=>id.trim()).filter(Boolean);
 if(testing && (!orderIds.length || orderIds.some(id=>! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)))) return json({error:'Explicit test order IDs are required for UAT dispatch'},503);
 try {
   const routes=testing?JSON.parse(Deno.env.get('LITTLE_CAB_UAT_ROUTES') || '{}'):{};
   const jobs=check(await adminDb.rpc('claim_delivery_job',{p_order_ids:testing?orderIds:null}));
   if(jobs?.[0]) await processBooking(jobs[0],routes[jobs[0].order_id]);
   return json({ok:true,processed:jobs?.length || 0});
 } catch {return json({error:'Delivery worker failed'},500);}
});
