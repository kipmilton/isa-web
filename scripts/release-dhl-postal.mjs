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

const mode=process.argv[2] || 'rehearse',version='20261020200000',folder='artifacts/dhl-postal-20261020';
const sql=readFileSync(`supabase/migrations/${version}_dhl_postal_pickups.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='40s'");
 await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
 const applied=(await db.query('SELECT 1 FROM supabase_migrations.schema_migrations WHERE version=$1',[version])).rowCount;
 const paidHash=async()=>(await db.query("SELECT md5(COALESCE(string_agg(e.id::text||':'||e.fee_kes::text,',' ORDER BY e.id),'')) hash FROM public.delivery_estimates e JOIN public.orders o ON o.id=e.order_id WHERE o.payment_status IN ('paid','completed')")).rows[0].hash;
 const before=await paidHash();
 const pause=(await db.query("SELECT value FROM public.app_settings WHERE key='vendor_order_acceptance_paused'")).rows[0]?.value;
 if(!applied)await db.query(sql);
 const checks={};
 checks.privateAttempts=!(await db.query("SELECT has_table_privilege('authenticated','public.dhl_booking_attempts','SELECT') allowed")).rows[0].allowed;
 checks.completionServiceOnly=!(await db.query("SELECT has_function_privilege('authenticated','public.complete_dhl_booking(uuid,text)','EXECUTE') allowed")).rows[0].allowed;
 checks.bookingDisabled=(await db.query("SELECT value FROM public.app_settings WHERE key='dhl_booking_enabled'")).rows[0]?.value==='false';
 await db.query('SAVEPOINT fixtures');
 const pickup=(await db.query('SELECT id,latitude,longitude FROM public.vendor_pickup_locations LIMIT 1')).rows[0];
 if(!pickup)throw Error('No pickup fixture');
 const address={countryCode:'KE',county:'Nairobi',city:'Nairobi',postalCode:'00100',street:'Rollback fixture street'};
 await db.query('UPDATE public.vendor_pickup_locations SET dhl_address=$2 WHERE id=$1',[pickup.id,address]);
 const saved=(await db.query('SELECT dhl_address,latitude,longitude FROM public.vendor_pickup_locations WHERE id=$1',[pickup.id])).rows[0];
 checks.postalAddressSaved=saved.dhl_address.postalCode==='00100';checks.gpsUnchanged=saved.latitude===pickup.latitude && saved.longitude===pickup.longitude;
 await db.query('SAVEPOINT invalid');let denied=false;
 try{await db.query("UPDATE public.vendor_pickup_locations SET dhl_address='{}'::jsonb || jsonb_build_object('countryCode','KE','city','Nairobi','postalCode','100','street','Bad code') WHERE id=$1",[pickup.id]);}catch{denied=true;await db.query('ROLLBACK TO SAVEPOINT invalid');}
 checks.invalidPostalDenied=denied;
 const o=(await db.query("SELECT o.* FROM public.orders o WHERE o.payment_status IN ('pending','failed') AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.vendor_id IS NOT NULL) ORDER BY o.created_at DESC LIMIT 1 FOR UPDATE")).rows[0];
 if(!o)throw Error('No unpaid fixture');
 const vendors=(await db.query('SELECT DISTINCT vendor_id FROM public.order_items WHERE order_id=$1 AND vendor_id IS NOT NULL',[o.id])).rows;
 await db.query('UPDATE public.orders SET delivery_estimate_id=NULL WHERE id=$1',[o.id]);await db.query('DELETE FROM public.delivery_estimates WHERE order_id=$1',[o.id]);
 const ids=[],destination={countryCode:'KE',city:'Mombasa',postalCode:'80100',street:'Rollback fixture only'};
 for(const v of vendors)ids.push((await db.query("INSERT INTO public.delivery_estimates(vendor_id,customer_id,fee_kes,currency,courier_provider,pricing_policy,shipping_zone,shipping_destination) VALUES($1,$2,1234.56,'KES','dhl','dhl_admin_approved','rest_of_kenya',$3) RETURNING id",[v.vendor_id,o.user_id,destination])).rows[0].id);
 await db.query('UPDATE public.orders SET delivery_location_lat=NULL,delivery_location_lng=NULL,delivery_fee=$2,shipping_amount=$2 WHERE id=$1',[o.id,1234.56*vendors.length]);
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[o.user_id]);await db.query('SET LOCAL ROLE authenticated');
 await db.query('SELECT public.link_order_delivery_estimates($1,$2)',[o.id,ids]);
 const linked=(await db.query('SELECT delivery_destination,delivery_location_lat FROM public.orders WHERE id=$1',[o.id])).rows[0];
 checks.postalLinkWithoutGps=linked.delivery_destination.postalCode==='80100' && linked.delivery_location_lat===null;
 await db.query('SET LOCAL ROLE postgres');await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
 await db.query('SAVEPOINT test_quote');
 await db.query("UPDATE public.delivery_estimates SET pricing_policy='dhl_account_rate',dhl_quote=jsonb_build_object('sandbox',true,'expiresAt',now()+interval '1 hour') WHERE id=ANY($1)",[ids]);
 await db.query("SELECT set_config('request.jwt.claim.role','authenticated',true)");await db.query('SET LOCAL ROLE authenticated');
 denied=false;try{await db.query('SELECT public.link_order_delivery_estimates($1,$2)',[o.id,ids]);}catch{denied=true;await db.query('ROLLBACK TO SAVEPOINT test_quote');}
 checks.testQuoteCannotBePaid=denied;
 await db.query('SET LOCAL ROLE postgres');await db.query('ROLLBACK TO SAVEPOINT fixtures');
 checks.paidPricesUnchanged=await paidHash()===before;
 checks.acceptancePauseUnchanged=(await db.query("SELECT value FROM public.app_settings WHERE key='vendor_order_acceptance_paused'")).rows[0]?.value===pause;
 if(Object.values(checks).some(v=>!v))throw Error('Checks failed: '+JSON.stringify(checks));
 if(mode==='apply'){
  const proof=JSON.parse(readFileSync(`${folder}/rehearse.json`,'utf8'));if(proof.hash!==hash)throw Error('Exact rehearsal required');
  if(!applied)await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'dhl_postal_pickups']);
  await db.query('COMMIT');
 }else await db.query('ROLLBACK');
 const result={mode,hash,checks,fixturesRolledBack:true,applied:mode==='apply'};writeFileSync(`${folder}/${mode}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code || '',e.message);process.exitCode=1;}finally{await db.end();}
