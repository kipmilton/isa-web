import {execFileSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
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

try {
 await db.connect();await db.query('BEGIN READ ONLY');await db.query('SET LOCAL ROLE postgres');
 const orders=await db.query(`SELECT o.id,o.order_number,o.status,o.payment_status,o.fulfillment_method,o.created_at,o.updated_at,o.return_received_at,
 (o.delivery_location_lat IS NOT NULL AND o.delivery_location_lng IS NOT NULL) has_customer_coordinates,
 (SELECT jsonb_agg(jsonb_build_object('item_id',i.id,'vendor_id',i.vendor_id,'product_id',i.product_id,'quantity',i.quantity,'total_price',i.total_price)) FROM order_items i WHERE i.order_id=o.id) items,
 (SELECT jsonb_agg(to_jsonb(f)) FROM vendor_fulfillments f WHERE f.order_id=o.id) fulfillments,
 (SELECT jsonb_agg(jsonb_build_object('id',d.id,'vendor_id',d.vendor_id,'status',d.status,'trip_id',d.little_cab_trip_id,'courier_provider',d.courier_provider,'completed_at',d.completed_at,'courier_reference',d.courier_reference)) FROM deliveries d WHERE d.order_id=o.id) deliveries,
 (SELECT jsonb_agg(jsonb_build_object('id',r.id,'order_item_id',r.order_item_id,'status',r.status,'return_type',r.return_type)) FROM return_requests r WHERE r.order_id=o.id) returns,
 EXISTS(SELECT 1 FROM delivery_payment_confirmations pc WHERE pc.order_id=o.id) verified_payment
 FROM orders o WHERE o.order_number=ANY($1) ORDER BY o.order_number`,[['OR2610170002','OR2610170003']]);
 const schema=await db.query(`SELECT table_name,column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('return_requests','return_collections','delivery_replacements','vendor_fulfillments') ORDER BY table_name,ordinal_position`);
 const funcs=await db.query(`SELECT proname,pg_get_functiondef(p.oid) definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND proname IN ('guard_return_request','return_block_reason','approve_return_collection','queue_approved_return','vendor_order_action','claim_delivery_booking','invoke_little_cab_worker')`);
 const migrations=await db.query(`SELECT version FROM supabase_migrations.schema_migrations WHERE version>='20261017000000' ORDER BY version`);
 const secrets=await db.query(`SELECT name FROM vault.decrypted_secrets WHERE name ILIKE '%cab%' OR name ILIKE '%delivery%' ORDER BY name`);
 const operational=await db.query(`SELECT 'constraints' kind,jsonb_agg(jsonb_build_object('table',conrelid::regclass::text,'definition',pg_get_constraintdef(oid))) data FROM pg_constraint WHERE confrelid='public.deliveries'::regclass
 UNION ALL SELECT 'return_eligibility',jsonb_agg(jsonb_build_object('item_id',i.id,'block_reason',public.return_block_reason(i.order_id,i.id))) FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.order_number='OR2610170002'
 UNION ALL SELECT 'availability',public.vendor_acceptance_availability()`);
 const report={operational:operational.rows,orders:orders.rows,schema:schema.rows,functions:funcs.rows,migrations:migrations.rows,secretNames:secrets.rows};
 mkdirSync('artifacts/order-return-reset-20261022',{recursive:true});
 writeFileSync('artifacts/order-return-reset-20261022/inspection.json',JSON.stringify(report,null,2));
 await db.query('ROLLBACK');
 console.log(JSON.stringify({operational:operational.rows,orders:orders.rows,migrations:migrations.rows,secretNames:secrets.rows},null,2));
} catch(e){console.error(e.code || '',e.message);process.exitCode=1;} finally {await db.end();}
