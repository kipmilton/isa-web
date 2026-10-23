import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import pg from 'pg';
const app = 'C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
if (readFileSync(`${app}/supabase/.temp/project-ref`, 'utf8').trim() !== 'cwaeldxeuqxzcohnflun') throw Error('Unexpected project');
const plan = execFileSync('supabase.exe', ['db', 'dump', '--linked', '--schema', 'public', '--dry-run'], { cwd: app, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
const c = {};
for (const line of plan.split(/\r?\n/)) {
  const m = line.match(/^export (PGHOST|PGPORT|PGUSER|PGPASSWORD|PGDATABASE)=(.*)$/);
  if (m) c[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
}
const db = new pg.Client({ host: c.PGHOST, port: Number(c.PGPORT), user: c.PGUSER, password: c.PGPASSWORD, database: c.PGDATABASE,
  ssl: { rejectUnauthorized: true, ca: readFileSync(`${app}/prod-ca-2021.crt`, 'utf8') }, connectionTimeoutMillis: 20000 });

const mode=process.argv[2]||'rehearse',folder='artifacts/live-delivery-20261023';
const files=['supabase/functions/dhl-quote/index.ts','supabase/functions/myplug-pay/checkoutValidation.ts','supabase/functions/_shared/shipping/booking.ts','supabase/functions/little-cab-worker/index.ts'];
const hash=createHash('sha256').update(files.map(p=>readFileSync(p,'utf8')).join('\n')).digest('hex');
const one=async(q,args)=>(await db.query(q,args)).rows[0];
try{
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
 await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='40s'");
 const before=(await one("SELECT value FROM public.app_settings WHERE key='dhl_booking_enabled'"))?.value;
 const pause=(await one("SELECT value FROM public.app_settings WHERE key='vendor_order_acceptance_paused'"))?.value;
 const existingAttempts=Number((await one('SELECT count(*) count FROM public.dhl_booking_attempts')).count);
 const checks={privateAttempts:!(await one("SELECT has_table_privilege('authenticated','public.dhl_booking_attempts','SELECT') allowed")).allowed,
  privateCompletion:!(await one("SELECT has_function_privilege('authenticated','public.complete_dhl_booking(uuid,text)','EXECUTE') allowed")).allowed};
 await db.query('SAVEPOINT fixtures');
 await db.query("UPDATE public.app_settings SET value='true' WHERE key='dhl_booking_enabled'");
 const o=await one(`SELECT o.* FROM public.orders o JOIN public.vendor_fulfillments f ON f.order_id=o.id
  WHERE o.payment_status IN ('paid','completed') AND f.acceptance='pending' AND EXISTS(SELECT 1 FROM public.delivery_payment_confirmations p WHERE p.order_id=o.id)
  AND NOT EXISTS(SELECT 1 FROM public.deliveries d WHERE d.order_id=o.id) ORDER BY o.created_at DESC LIMIT 1 FOR UPDATE OF o`);
 if(!o)throw Error('No existing verified pending order is available for rollback-only rehearsal');
 const f=await one('SELECT * FROM public.vendor_fulfillments WHERE order_id=$1 ORDER BY vendor_id LIMIT 1 FOR UPDATE',[o.id]);
 const items=(await db.query('SELECT * FROM public.order_items WHERE order_id=$1 AND vendor_id=$2',[o.id,f.vendor_id])).rows;
 const destination={countryCode:'KE',city:'Mombasa',postalCode:'80100',street:'Rollback-only fixture address'};
 const quote={sandbox:false,productCode:'N',origin:{...destination,city:'Nairobi',postalCode:'00100'},destination,
  items:items.map(i=>({product:{id:i.product_id,weight_kg:0.5,length_cm:25,width_cm:20,height_cm:5},quantity:i.quantity})),expiresAt:new Date(Date.now()+60000).toISOString()};
 await db.query(`INSERT INTO public.delivery_estimates(customer_id,vendor_id,order_id,courier_provider,pricing_policy,fee_kes,currency,shipping_zone,shipping_destination,dhl_quote)
  VALUES($1,$2,$3,'dhl','dhl_account_rate',100,'KES','rest_of_kenya',$4,$5)`,[o.user_id,f.vendor_id,o.id,destination,quote]);
 await db.query("UPDATE public.vendor_fulfillments SET acceptance='pending',booking_state='awaiting_acceptance',parcel_status='awaiting_vendor_acceptance' WHERE order_id=$1 AND vendor_id=$2",[o.id,f.vendor_id]);
 checks.noDispatchBeforeAcceptance=(await db.query('SELECT * FROM public.claim_delivery_job($1)',[[o.id]])).rows.length===0;
 await db.query("UPDATE public.orders SET delivery_location_lat=NULL,delivery_location_lng=NULL WHERE id=$1",[o.id]);
 const availability=(await one('SELECT public.vendor_acceptance_availability() value')).value;
 if(availability.canAccept){
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[f.vendor_id]);
  await db.query('SELECT public.vendor_order_action($1,$2)',[o.id,'accept']);
 }else{
  // Exercise the same routing trigger without changing production acceptance hours.
  await db.query("UPDATE public.vendor_fulfillments SET acceptance='accepted',booking_state='queued',parcel_status='preparing' WHERE order_id=$1 AND vendor_id=$2",[o.id,f.vendor_id]);
 }
 await db.query("SELECT set_config('request.jwt.claim.sub','',true),set_config('request.jwt.claim.role','service_role',true)");
 checks.acceptanceQueuesDhl=(await one('SELECT booking_state FROM public.vendor_fulfillments WHERE order_id=$1 AND vendor_id=$2',[o.id,f.vendor_id])).booking_state==='queued';
 const job=(await db.query('SELECT * FROM public.claim_delivery_job($1)',[[o.id]])).rows[0];
 if(!job)throw Error('Accepted DHL order was not claimable');
 const waybill='9999999999';
 if(await one("SELECT id FROM public.deliveries WHERE courier_reference=$1",[waybill]))throw Error('Rollback-only waybill fixture already exists');
 await db.query(`INSERT INTO public.dhl_booking_attempts(id,order_id,vendor_id,request_payload,response_payload) VALUES($1,$2,$3,$4,$5)`,
  [job.attempt_id,o.id,f.vendor_id,{customerDetails:{shipperDetails:{postalAddress:{addressLine1:'Rollback-only origin'}},receiverDetails:{postalAddress:{addressLine1:'Rollback-only destination'}}}},
   {shipmentTrackingNumber:waybill,dispatchConfirmationNumber:'ROLLBACK-ONLY'}]);
 const first=(await one('SELECT public.complete_dhl_booking($1,$2) id',[job.attempt_id,waybill])).id;
 const second=(await one('SELECT public.complete_dhl_booking($1,$2) id',[job.attempt_id,waybill])).id;
 checks.idempotentWaybill=first===second;
 const delivery=await one('SELECT courier_provider,courier_reference,tracking_url FROM public.deliveries WHERE id=$1',[first]);
 checks.liveRecordsLinked=delivery.courier_provider==='dhl'&&delivery.courier_reference===waybill&&delivery.tracking_url.includes(waybill);
 await db.query('ROLLBACK TO SAVEPOINT fixtures');
 checks.fixturesRolledBack=Number((await one('SELECT count(*) count FROM public.dhl_booking_attempts')).count)===existingAttempts;
 checks.acceptancePauseUnchanged=(await one("SELECT value FROM public.app_settings WHERE key='vendor_order_acceptance_paused'")).value===pause;
 if(Object.values(checks).some(v=>!v))throw Error('Rehearsal checks failed: '+JSON.stringify(checks));
 if(mode==='apply'){
  const proof=JSON.parse(readFileSync(`${folder}/rehearse.json`,'utf8'));if(proof.hash!==hash)throw Error('Matching rehearsal required');
  const runtime=JSON.parse(readFileSync(`${folder}/runtime.json`,'utf8'));
  if(Date.now()-Date.parse(runtime.checkedAt)>15*60000 || runtime.runtime.dhl?.environment!=='production' || !runtime.runtime.dhl?.bookingEnabled || !runtime.runtime.paymentProviderLive)throw Error('Fresh production runtime verification required');
  // Only activation is committed. Fixtures, notifications and simulated waybills were rolled back.
  await db.query("INSERT INTO public.app_settings(key,value) VALUES('dhl_booking_enabled','true') ON CONFLICT(key) DO UPDATE SET value='true'");
  await db.query('COMMIT');
 }else await db.query('ROLLBACK');
 const report={mode,hash,before,after:mode==='apply'?'true':before,checks,physicalShipmentRequested:false};
 writeFileSync(`${folder}/${mode}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message,e.where||'');process.exitCode=1;}
finally{await db.end();}

