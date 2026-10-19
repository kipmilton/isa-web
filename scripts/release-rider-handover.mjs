import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import pg from 'pg';
import { createHash } from 'node:crypto';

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

const isolationMode=process.argv[3]==='isolation',partialMode=process.argv[3]==='contacts'||isolationMode,eventMode=process.argv[3]==='events'||partialMode,version=isolationMode?'20261018203000':partialMode?'20261018200000':eventMode?'20261018193000':'20261018190000',migrationName=isolationMode?'replacement_handover_isolation':partialMode?'partial_rider_contact_notifications':eventMode?'courier_event_contact_compatibility':'delivery_handover_codes',mode=process.argv[2] || 'rehearse',folder='artifacts/rider-handover-20261018'+(isolationMode?'/isolation':partialMode?'/contacts':eventMode?'/events':'');
const sql=readFileSync(`supabase/migrations/${version}_${migrationName}.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
const assert=(ok,message)=>{if(!ok)throw Error(message);};
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');await db.query("SET LOCAL lock_timeout='5s'");await db.query("SET LOCAL statement_timeout='30s'");
 if(mode==='apply') {const rehearsal=JSON.parse(readFileSync(`${folder}/rehearsal.json`,'utf8'));assert(rehearsal.hash===hash && rehearsal.passed,'Exact migration rehearsal required');}
 if(mode==='rehearse') {const backup=(await db.query("SELECT pg_get_functiondef('public.apply_delivery_status(uuid,text,jsonb,text,text)'::regprocedure) definition")).rows[0].definition;writeFileSync(`${folder}/apply-status-before.sql`,backup);}
 if(mode!=='verify')await db.query(sql);
 const pause=(await db.query('SELECT public.vendor_acceptance_availability() result')).rows[0].result;assert(pause.paused,'Test pause must stay enabled');
 if(mode==='apply') {
  await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],migrationName]);await db.query('COMMIT');console.log(JSON.stringify({applied:true,pausePreserved:true}));
 }else{
  if(mode==='rehearse')assert((await db.query('SELECT count(*)::integer count FROM public.delivery_rider_email_jobs')).rows[0].count===0,'Historical emails must not be queued');
  const fixture=(await db.query("SELECT d.id,d.order_id,d.vendor_id,d.customer_id,d.little_cab_trip_id FROM public.deliveries d JOIN public.orders o ON o.id=d.order_id WHERE o.order_number='OR2610170002'")).rows[0];assert(fixture,'Test parcel missing');
  const other=(await db.query("SELECT vendor_id,user_id FROM public.order_items i JOIN public.orders o ON o.id=i.order_id WHERE vendor_id<>$1 AND user_id<>$2 LIMIT 1",[fixture.vendor_id,fixture.customer_id])).rows[0];
  const admin=(await db.query("SELECT user_id FROM public.admin_roles WHERE role='cto' AND is_active AND NOT is_suspended LIMIT 1")).rows[0].user_id;
  const act=async(id,role='authenticated')=>{await db.query('SET LOCAL ROLE postgres');await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role',$2,true)",[id||'',role]);await db.query(role==='authenticated'?'SET LOCAL ROLE authenticated':'SET LOCAL ROLE postgres');};
  const denied=async(sql,args)=>{await db.query('SAVEPOINT denied');let blocked=false;try{await db.query(sql,args);}catch{blocked=true;await db.query('ROLLBACK TO SAVEPOINT denied');}assert(blocked,'Expected denial: '+sql);};
  await act(null,'service_role');
  await db.query("UPDATE public.orders SET status='in_transit',actual_delivery_date=NULL,return_received_at=NULL WHERE id=$1",[fixture.order_id]);
  await db.query("UPDATE public.deliveries SET status='in_transit',completed_at=NULL WHERE id=$1",[fixture.id]);
  await db.query("UPDATE public.vendor_fulfillments SET parcel_status='in_transit' WHERE order_id=$1 AND vendor_id=$2",[fixture.order_id,fixture.vendor_id]);
  await db.query("UPDATE public.delivery_handover SET customer_confirmed_at=NULL,provider_completed_at=NULL,codes_at=NULL WHERE delivery_id=$1",[fixture.id]);
  const payload={tripStatus:'STARTED',driver:{name:'Fixture rider',mobile:'254700000000'},car:{plate:'TEST'},metrics:{otp:{startTrip:'1122',endTrip:'3344'}}};
  await db.query("SELECT public.apply_delivery_status($1,'in_transit',$2::jsonb,'sync',NULL)",[fixture.id,JSON.stringify(payload)]);
  await db.query("SELECT public.apply_delivery_status($1,'in_transit',$2::jsonb,'sync',NULL)",[fixture.id,JSON.stringify(payload)]);
  assert((await db.query("SELECT count(*)::integer n FROM public.delivery_rider_email_jobs WHERE delivery_id=$1",[fixture.id])).rows[0].n===2,'Rider emails must be deduplicated');
  assert(!(await db.query("SELECT latest_response#>'{metrics,otp}' otp FROM public.deliveries WHERE id=$1",[fixture.id])).rows[0].otp,'Raw response must not leak OTPs');
  await act(fixture.vendor_id);
  const vendor=(await db.query('SELECT public.vendor_delivery_progress($1) result',[fixture.order_id])).rows[0].result[0];assert(vendor.start_code==='1122' && !('end_code' in vendor) && !('customer_phone' in vendor),'Vendor pickup-only projection');
  assert((await db.query('SELECT id FROM public.deliveries WHERE id=$1',[fixture.id])).rowCount===0,'Vendor cannot read customer delivery row');
  await denied('SELECT end_code FROM public.delivery_handover WHERE delivery_id=$1',[fixture.id]);
  await act(fixture.customer_id);
  const customer=(await db.query('SELECT public.customer_delivery_handover($1) result',[fixture.order_id])).rows[0].result[0];assert(customer.can_confirm && !('end_code' in customer) && !('start_code' in customer),'Customer must confirm before code disclosure');
  await denied('SELECT latest_response FROM public.deliveries WHERE id=$1',[fixture.id]);
  await denied('SELECT public.customer_confirm_delivery($1,$2,true)',[fixture.id,fixture.customer_id]);
  await act(other.user_id);assert((await db.query('SELECT public.customer_delivery_handover($1) result',[fixture.order_id])).rows[0].result.length===0,'Another customer cannot access the parcel');
  await act(admin);await denied('SELECT public.admin_retry_delivery_booking($1,$2,$3,true)',[fixture.order_id,fixture.vendor_id,'Test pause must block retry']);
  await denied("SELECT public.admin_delivery_record_codes($1,$2,'little_cab','fixture','','in_transit','fixture',false,'123',NULL,NULL,NULL,NULL)",[fixture.order_id,fixture.vendor_id]);
  await db.query("SELECT public.admin_delivery_record_codes($1,$2,'little_cab',$3,'','in_transit','Rolled-back manual validation',false,'1122','3344','Fixture rider','254700000000','TEST')",[fixture.order_id,fixture.vendor_id,fixture.little_cab_trip_id]);
  await act(null,'service_role');
  await denied('SELECT public.customer_confirm_delivery($1,$2,false)',[fixture.id,fixture.customer_id]);
  await denied('SELECT public.customer_confirm_delivery($1,$2,true)',[fixture.id,other.user_id]);
  // Add a second vendor parcel inside this transaction to prove completion cannot
  // mark a whole multi-vendor order delivered after just the first handover.
  await db.query("INSERT INTO public.vendor_fulfillments(order_id,vendor_id,customer_id,acceptance,booking_state,parcel_status) VALUES($1,$2,$3,'accepted','booked','in_transit')",[fixture.order_id,other.vendor_id,fixture.customer_id]);
  const second=(await db.query("INSERT INTO public.deliveries(order_id,vendor_id,customer_id,status,pickup_lat,pickup_lng,pickup_address,dropoff_lat,dropoff_lng,dropoff_address,courier_provider) VALUES($1,$2,$3,'in_transit',0,36,'Fixture',0,36,'Fixture','little_cab') RETURNING id",[fixture.order_id,other.vendor_id,fixture.customer_id])).rows[0].id;
  await db.query("INSERT INTO public.delivery_handover(delivery_id,start_code,end_code,codes_at) VALUES($1,'1122','5566',now())",[second]);
  if(partialMode){await db.query("SELECT public.apply_delivery_status($1,'in_transit',$2::jsonb,'sync',NULL)",[second,JSON.stringify({tripStatus:'STARTED',metrics:{otp:{startTrip:'1122',endTrip:'5566'}}})]);assert((await db.query('SELECT count(*)::integer n FROM public.delivery_rider_email_jobs WHERE delivery_id=$1',[second])).rows[0].n===2,'Missing rider contacts must be visible through email jobs for admin intervention');}
  const confirmed=(await db.query('SELECT public.customer_confirm_delivery($1,$2,true) result',[fixture.id,fixture.customer_id])).rows[0].result;assert(confirmed.code==='3344','Confirmation reveals the saved end code');
  assert((await db.query('SELECT status FROM public.orders WHERE id=$1',[fixture.order_id])).rows[0].status==='in_transit','First parcel must not complete the whole order');
  const next={...payload,metrics:{otp:{startTrip:'1122',endTrip:'7788'}}};
  await db.query("SELECT public.apply_delivery_status($1,'in_transit',$2::jsonb,'sync',NULL)",[fixture.id,JSON.stringify(next)]);
  assert((await db.query('SELECT end_code FROM public.delivery_handover WHERE delivery_id=$1',[fixture.id])).rows[0].end_code==='7788','Rotating end code must refresh after customer confirmation');
  assert((await db.query('SELECT status FROM public.deliveries WHERE id=$1',[fixture.id])).rows[0].status==='delivered','A code refresh cannot reopen a delivered parcel');
  const stale={tripStatus:'STARTED',driver:{name:'Fixture rider',phone:'254700000000'},metrics:{otp:{startTrip:'1122',endTrip:'9900'}}};
  await db.query("INSERT INTO public.delivery_events(trip_id,event_key,event_type,source,payload,received_at) SELECT little_cab_trip_id,gen_random_uuid()::text,'STARTED','webhook',$2::jsonb,now()-interval '1 hour' FROM public.deliveries WHERE id=$1",[fixture.id,JSON.stringify(stale)]);
  await db.query("SELECT public.apply_delivery_status($1,'in_transit',$2::jsonb,'webhook',NULL)",[fixture.id,JSON.stringify(eventMode?{...stale,driver:{...stale.driver,mobile:stale.driver.phone}}:stale)]);
  assert((await db.query('SELECT end_code FROM public.delivery_handover WHERE delivery_id=$1',[fixture.id])).rows[0].end_code==='7788','Old event replay must not replace a fresh end code');
  assert((await db.query('SELECT id FROM public.delivery_code_sync_candidates()')).rows.some(r=>r.id===fixture.id),'Keep syncing after customer confirmation until the rider ends the trip');
  await db.query('SELECT public.customer_confirm_delivery($1,$2,true)',[second,fixture.customer_id]);
  assert((await db.query('SELECT status FROM public.orders WHERE id=$1',[fixture.order_id])).rows[0].status==='delivered','All parcels delivered must complete order');
  await db.query("SELECT public.apply_delivery_status($1,'delivered','{\"tripStatus\":\"ENDED\"}'::jsonb,'webhook',NULL)",[fixture.id]);
  assert(!(await db.query('SELECT id FROM public.delivery_code_sync_candidates()')).rows.some(r=>r.id===fixture.id),'Stop extra sync after provider completion');
  if(isolationMode){
   await db.query("UPDATE public.orders SET status='in_transit' WHERE id=$1",[fixture.order_id]);
   await db.query("UPDATE public.deliveries SET status='delivery_failed' WHERE id=$1",[fixture.id]);
   await act(admin);
   await db.query("SELECT public.admin_delivery_record_codes($1,$2,'other',$3,'','driver_assigned','Rolled-back replacement check',true,NULL,NULL,NULL,NULL,NULL)",[fixture.order_id,fixture.vendor_id,fixture.little_cab_trip_id]);
   await act(null,'service_role');
   const clean=(await db.query('SELECT start_code,end_code,customer_confirmed_at FROM public.delivery_handover WHERE delivery_id=$1',[fixture.id])).rows[0];
   assert(clean.start_code===null&&clean.end_code===null&&clean.customer_confirmed_at===null,'Replacement must clear previous codes and receipt confirmation');
  }
  assert((await db.query("SELECT EXISTS(SELECT 1 FROM cron.job WHERE jobname='myplug-website-order-notifications' AND active) ready")).rows[0].ready,'Notification worker schedule must be active');
  await db.query('ROLLBACK');
  const result={passed:true,hash,codesPrivate:true,vendorPickupOnly:true,customerConfirmationRequired:true,multiParcelCompletion:true,latestCodeAfterConfirmation:true,staleCodeReplayDenied:true,riderEmailsDeduplicated:true,historicalEmailSuppressed:true,pausePreserved:true,rolledBack:true};
  writeFileSync(`${folder}/${mode==='rehearse'?'rehearsal':'verification'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }
}catch(error){await db.query('ROLLBACK').catch(()=>{});console.error(error.code||'',error.message,error.where||'');process.exitCode=1;}finally{await db.end();}
