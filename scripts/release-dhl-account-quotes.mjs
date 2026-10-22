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

const mode=process.argv[2] || 'rehearse',version='20261020160000',folder='artifacts/vendor-simple-dhl-live-20261020';
const sql=readFileSync(`supabase/migrations/${version}_dhl_account_quotes_only.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 await db.query("SET LOCAL lock_timeout='5s'");await db.query("SET LOCAL statement_timeout='40s'");
 await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
 const applied=(await db.query('SELECT 1 FROM supabase_migrations.schema_migrations WHERE version=$1',[version])).rowCount;
 const priceHash=async()=>(await db.query("SELECT md5(COALESCE(string_agg(e.id::text||':'||e.fee_kes::text,',' ORDER BY e.id),'')) hash FROM public.delivery_estimates e JOIN public.orders o ON o.id=e.order_id WHERE o.payment_status IN ('paid','completed')")).rows[0].hash;
 const paidBefore=await priceHash();
 if(!applied)await db.query(sql);
 const checks={};
 checks.anonymousDenied=!(await db.query("SELECT has_function_privilege('anon','public.request_delivery_shipping_quote(uuid,jsonb,jsonb,text,text)','EXECUTE') allowed")).rows[0].allowed;
 await db.query('SAVEPOINT fixtures');
 const o=(await db.query("SELECT o.* FROM public.orders o WHERE o.created_at<now()-interval '1 day' AND o.payment_status IN ('pending','failed') AND o.status NOT IN ('delivered','refunded','cancelled') AND EXISTS(SELECT 1 FROM public.order_items i WHERE i.order_id=o.id AND i.vendor_id IS NOT NULL) ORDER BY o.created_at DESC LIMIT 1 FOR UPDATE")).rows[0];
 if(!o || !['pending','failed'].includes(o.payment_status))throw Error('Expected unpaid rollback fixture');
 const vendors=(await db.query('SELECT DISTINCT vendor_id FROM public.order_items WHERE order_id=$1 AND vendor_id IS NOT NULL',[o.id])).rows;
 if(!vendors.length)throw Error('No fixture vendors');
 await db.query('UPDATE public.orders SET delivery_estimate_id=NULL WHERE id=$1',[o.id]);
 await db.query('DELETE FROM public.delivery_estimates WHERE order_id=$1',[o.id]);
 const dest={countryCode:'KE',country:'Kenya',county:'Mombasa',town:'Bamburi',street:'Rollback fixture only',postalCode:'80101'};
 await db.query('SAVEPOINT flat_tariff');let flatDenied=false;
 try{await db.query("INSERT INTO public.delivery_estimates(vendor_id,customer_id,pickup_lat,pickup_lng,dropoff_lat,dropoff_lng,fee_kes,currency,courier_provider,pricing_policy) VALUES($1,$2,-1.2,36.9,-4,39.7167,2000,'KES','dhl','dhl_domestic_flat_2000')",[vendors[0].vendor_id,o.user_id]);}catch(e){flatDenied=e.message.includes('confirmed DHL');await db.query('ROLLBACK TO SAVEPOINT flat_tariff');}
 checks.flatTariffInsertDenied=flatDenied;
 const ids=[];
 for(const v of vendors) {
  ids.push((await db.query("INSERT INTO public.delivery_estimates(order_id,vendor_id,customer_id,pickup_lat,pickup_lng,dropoff_lat,dropoff_lng,fee_kes,currency,courier_provider,pricing_policy,shipping_zone,shipping_destination) VALUES(NULL,$1,$2,-1.2,36.9,-4,39.7167,2000,'KES','dhl','dhl_admin_approved','rest_of_kenya',$3) RETURNING id",[v.vendor_id,o.user_id,dest])).rows[0].id);
 }
 await db.query('UPDATE public.orders SET delivery_location_lat=-4,delivery_location_lng=39.7167,delivery_fee=$2,shipping_amount=$2 WHERE id=$1',[o.id,2000*vendors.length]);
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[o.user_id]);await db.query('SET LOCAL ROLE authenticated');
 await db.query('SELECT public.link_order_delivery_estimates($1,$2)',[o.id,ids]);
 const metadata=(await db.query('SELECT delivery_zone,delivery_destination FROM public.orders WHERE id=$1',[o.id])).rows[0];
 checks.destinationLinked=metadata.delivery_zone==='rest_of_kenya' && metadata.delivery_destination.postalCode==='80101';
 await db.query('SAVEPOINT immutable');let denied=false;
 try{const changed=await db.query("UPDATE public.delivery_estimates SET courier_provider='little_cab' WHERE id=$1",[ids[0]]);denied=changed.rowCount===0;}catch{denied=true;await db.query('ROLLBACK TO SAVEPOINT immutable');}
 checks.routingImmutable=denied && (await db.query('SELECT courier_provider FROM public.delivery_estimates WHERE id=$1',[ids[0]])).rows[0].courier_provider==='dhl';
 await db.query('SET LOCAL ROLE postgres');await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
 await db.query('UPDATE public.delivery_estimates SET dropoff_lat=0,dropoff_lng=0 WHERE id=ANY($1)',[ids]);
 await db.query('UPDATE public.orders SET delivery_location_lat=0,delivery_location_lng=0 WHERE id=$1',[o.id]);
 await db.query("SELECT set_config('request.jwt.claim.role','authenticated',true)");await db.query('SET LOCAL ROLE authenticated');
 await db.query('SAVEPOINT invalid_destination');denied=false;
 try{await db.query('SELECT public.link_order_delivery_estimates($1,$2)',[o.id,ids]);}catch{denied=true;await db.query('ROLLBACK TO SAVEPOINT invalid_destination');}
 checks.placeholderCheckoutDenied=denied;
 const ordersBefore=(await db.query('SELECT count(*) count FROM public.orders WHERE user_id=$1',[o.user_id])).rows[0].count;
 const product=(await db.query('SELECT product_id FROM public.order_items WHERE order_id=$1 LIMIT 1',[o.id])).rows[0].product_id;
 const requestId=(await db.query('SELECT gen_random_uuid() id')).rows[0].id;
 const args=[requestId,{countryCode:'GB',city:'London',street:'Rollback fixture only',postalCode:'SW1A 1AA'},[{product_id:product,quantity:1}],'Quote rehearsal recipient','+254700000000'];
 const query='SELECT public.request_delivery_shipping_quote($1,$2,$3,$4,$5) id';
 const first=(await db.query(query,[args[0],JSON.stringify(args[1]),JSON.stringify(args[2]),args[3],args[4]])).rows[0].id;
 const second=(await db.query(query,[args[0],JSON.stringify(args[1]),JSON.stringify(args[2]),args[3],args[4]])).rows[0].id;
 checks.noOrderCreated=(await db.query('SELECT count(*) count FROM public.orders WHERE user_id=$1',[o.user_id])).rows[0].count===ordersBefore;
 checks.quoteRequestIdempotent=first===second && first===requestId;
 const domesticId=(await db.query('SELECT gen_random_uuid() id')).rows[0].id;
 await db.query(query,[domesticId,JSON.stringify({countryCode:'KE',city:'Mombasa',county:'Mombasa',town:'Bamburi',street:'Rollback quote request only',postalCode:'80101'}),JSON.stringify(args[2]),args[3],args[4]]);
 checks.domesticInquiryCreated=(await db.query('SELECT count(*) count FROM public.support_tickets WHERE id=$1',[domesticId])).rows[0].count==='1';
 const ticket=(await db.query('SELECT title,description,status FROM public.support_tickets WHERE id=$1',[requestId])).rows[0];
 checks.adminInboxTicket=ticket.title==='DHL shipping quote' && ticket.description.includes('GB') && ticket.description.includes('No order has been placed');
 await db.query('SET LOCAL ROLE postgres');
 const admin=(await db.query('SELECT id FROM public.profiles WHERE public.is_admin_actor(id) LIMIT 1')).rows[0];if(!admin)throw Error('Admin fixture missing');
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[admin.id]);await db.query('SET LOCAL ROLE authenticated');
 checks.adminCanRead=(await db.query('SELECT count(*) count FROM public.support_tickets WHERE id=$1',[requestId])).rows[0].count==='1';
 await db.query("UPDATE public.support_tickets SET response='Quote received for review',responded_by=$2,responded_at=now() WHERE id=$1",[requestId,admin.id]);
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[o.user_id]);
 checks.customerCanReadReply=(await db.query('SELECT response FROM public.support_tickets WHERE id=$1',[requestId])).rows[0]?.response==='Quote received for review';
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[vendors[0].vendor_id]);
 checks.otherUserCannotRead=(await db.query('SELECT count(*) count FROM public.support_tickets WHERE id=$1',[requestId])).rows[0].count==='0';
 if(Object.values(checks).some(v=>!v))throw Error('DHL rehearsal checks failed: '+JSON.stringify(checks));
 await db.query('ROLLBACK TO SAVEPOINT fixtures');
 checks.paidPricesUnchanged=(await priceHash())===paidBefore;
 if(!checks.paidPricesUnchanged)throw Error('Historical paid prices changed');
 if(mode==='apply') {
  const proof=JSON.parse(readFileSync(`${folder}/rehearse.json`,'utf8'));if(proof.hash!==hash)throw Error('Exact rehearsal required');
  if(!applied)await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'dhl_account_quotes_only']);
  await db.query('COMMIT');
 }else await db.query('ROLLBACK');
 const result={mode,hash,checks,fixturesRolledBack:true,applied:mode==='apply'};writeFileSync(`${folder}/${mode}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
