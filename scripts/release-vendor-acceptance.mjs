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
const version='20261017180000',mode=process.argv[2] || 'rehearse';
const sql=readFileSync(`supabase/migrations/${version}_accept_orders_before_courier_validation.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
const folder='artifacts/order-payment-recovery-20261017';
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 await db.query("SET LOCAL lock_timeout='5s'");await db.query("SET LOCAL statement_timeout='30s'");
 if(mode==='apply') {
  const rehearsal=JSON.parse(readFileSync(`${folder}/acceptance-rehearsal.json`,'utf8'));
  if(rehearsal.hash!==hash || !rehearsal.passed)throw Error('Exact migration rehearsal required');
 }
 const before=(await db.query("SELECT pg_get_functiondef('public.vendor_order_action(uuid,text)'::regprocedure) definition")).rows[0].definition;
 if(mode==='rehearse')writeFileSync(`${folder}/vendor-order-action-before.sql`,before);
 if(mode!=='verify')await db.query(sql);
 if(mode==='apply') {
  await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'accept_orders_before_courier_validation']);
  await db.query('COMMIT');console.log(JSON.stringify({mode,applied:true}));
 } else {
  const fixture=(await db.query(`SELECT f.order_id,f.vendor_id FROM vendor_fulfillments f JOIN orders o ON o.id=f.order_id
   WHERE o.order_number='OR2610170001' AND f.acceptance='pending' AND o.payment_status='completed'`)).rows[0];
  if(!fixture)throw Error('Rehearsal fixture unavailable');
  const admin=(await db.query('SELECT user_id FROM admin_roles WHERE public.is_admin_actor(user_id) LIMIT 1')).rows[0];
  await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
  await db.query('UPDATE orders SET delivery_location_lat=NULL WHERE id=$1',[fixture.order_id]);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[fixture.vendor_id]);
  await db.query('SET LOCAL ROLE authenticated');
  const response=(await db.query("SELECT public.vendor_order_action($1,'accept') result",[fixture.order_id])).rows[0].result;
  const vendorOrders=(await db.query('SELECT public.vendor_orders_safe() orders')).rows[0].orders;
  if(!response.ok || response.bookingState!=='blocked' || vendorOrders.find(o=>o.id===fixture.order_id)?.status!=='preparing')throw Error('Vendor acceptance verification failed');
  const repeat=(await db.query("SELECT public.vendor_order_action($1,'accept') result",[fixture.order_id])).rows[0].result;
  if(!repeat.ok || repeat.bookingState!=='blocked')throw Error('Idempotent acceptance failed');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[admin.user_id]);
  const attention=(await db.query("SELECT public.admin_delivery_list_v2('OR2610170001',0,true) parcels")).rows[0].parcels;
  if(!attention.some(p=>p.order_id===fixture.order_id && p.fulfillment?.acceptance==='accepted' && p.fulfillment?.last_error))throw Error('Missing admin follow-up');
  await db.query('ROLLBACK');
  const result={mode,passed:true,hash,acceptedWithMissingDeliveryDetails:true,preparingVisibleToVendor:true,adminAttentionVisible:true,idempotent:true,rolledBack:true};
  writeFileSync(`${folder}/acceptance-${mode==='rehearse'?'rehearsal':'verification'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }
} catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code || '',e.message);process.exitCode=1;}finally{await db.end();}

