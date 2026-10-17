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
const mode = process.argv[2] || 'inspect';
const reportPath = 'artifacts/order-payment-recovery-20261017';
try {
 await db.connect();
 await db.query('BEGIN');
 await db.query('SET LOCAL ROLE postgres');
 await db.query("SET LOCAL lock_timeout='5s'");
 await db.query("SET LOCAL statement_timeout='30s'");
 if (['rehearse', 'apply'].includes(mode)) {
  const version = '20261017160000';
  const sql = readFileSync(`supabase/migrations/${version}_align_admin_order_update_access.sql`, 'utf8');
  const applied = (await db.query('SELECT version FROM supabase_migrations.schema_migrations WHERE version=$1', [version])).rowCount;
  if (applied) throw Error('Migration already applied');
  await db.query(sql);
  const policies = (await db.query("SELECT policyname,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='orders' AND policyname='Admins can update orders'")).rows;
  if (policies.length !== 1 || !policies[0].qual.includes('is_admin_actor')) throw Error('Policy verification failed');
  await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)', [version, [sql], 'align_admin_order_update_access']);
  await db.query(mode === 'apply' ? 'COMMIT' : 'ROLLBACK');
  writeFileSync(`${reportPath}/migration-${mode}.json`, JSON.stringify({ at: new Date().toISOString(), policies }, null, 2));
  console.log(JSON.stringify({ mode, policies }));
 } else if (mode === 'access') {
  const vendors = (await db.query(`SELECT DISTINCT i.vendor_id FROM order_items i JOIN orders o ON o.id=i.order_id
   WHERE o.order_number LIKE 'OR261017%' AND o.payment_status='completed' AND i.vendor_id IS NOT NULL`)).rows;
  const admin = (await db.query('SELECT user_id FROM admin_roles WHERE public.is_admin_actor(user_id) LIMIT 1')).rows[0];
  if (!admin) throw Error('No admin identity available for RLS verification');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)", [admin.user_id]);
  await db.query('SET LOCAL ROLE authenticated');
  const updated = await db.query("UPDATE orders SET status=status WHERE order_number='OR2610170007' RETURNING id");
  if (updated.rowCount !== 1) throw Error('Admin order UPDATE still blocked');
  const visible = [];
  for (const vendor of vendors) {
   await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)", [vendor.vendor_id]);
   const rows = (await db.query('SELECT public.vendor_orders_safe() orders')).rows[0].orders;
   visible.push({ orders: rows.filter(o => o.order_number?.startsWith('OR261017')).map(o => o.order_number) });
  }
  await db.query('ROLLBACK');
  const result = { adminUpdatePassed: true, vendorViews: visible };
  writeFileSync(`${reportPath}/access-verification.json`, JSON.stringify(result, null, 2));
  console.log(JSON.stringify(result));
 } else {
  const orders = (await db.query(`SELECT o.id,o.order_number,o.status,o.payment_status,o.total_amount,
   t.id transaction_id,t.reference_id,t.status transaction_status,
   EXISTS(SELECT 1 FROM delivery_payment_confirmations c WHERE c.order_id=o.id) verified,
   (SELECT count(*)::int FROM order_items i WHERE i.order_id=o.id AND i.vendor_id IS NOT NULL) vendor_items,
   (SELECT count(*)::int FROM vendor_fulfillments f WHERE f.order_id=o.id) fulfillments,
   (SELECT jsonb_agg(jsonb_build_object('vendor_id',f.vendor_id,'acceptance',f.acceptance,'booking_state',f.booking_state)) FROM vendor_fulfillments f WHERE f.order_id=o.id) vendor_state,
   (SELECT status FROM order_notification_jobs j WHERE j.order_id=o.id) notifications
   FROM orders o LEFT JOIN transactions t ON t.order_id=o.id
   WHERE o.order_number LIKE 'OR261017%' ORDER BY o.order_number`)).rows;
  const functions = (await db.query(`SELECT proname,pg_get_functiondef(oid) definition FROM pg_proc WHERE pronamespace='public'::regnamespace
   AND proname IN ('confirm_delivery_payment','vendor_orders_safe','invoke_delivery_automation')`)).rows;
  const constraints = (await db.query(`SELECT conrelid::regclass::text table_name,pg_get_constraintdef(oid) definition FROM pg_constraint
   WHERE conrelid IN ('orders'::regclass,'payments'::regclass,'transactions'::regclass) AND contype='c'`)).rows;
  await db.query('ROLLBACK');
  writeFileSync(`${reportPath}/${mode}.json`, JSON.stringify({ at: new Date().toISOString(), orders, functions, constraints }, null, 2));
  console.log(JSON.stringify({ mode, orders, ...(mode === 'inspect' ? { functions, constraints } : {}) }));
  if (mode === 'reconcile') {
   const results = [];
   for (const order of orders) {
    if (process.argv[3] && order.order_number !== process.argv[3]) continue;
    if (!order.reference_id) { results.push({ order: order.order_number, error: 'Missing payment reference' }); continue; }
    const response = await fetch('https://cwaeldxeuqxzcohnflun.supabase.co/functions/v1/myplug-pay/webhook', {
     method: 'POST', headers: { 'Content-Type': 'application/json' },
     body: JSON.stringify({ OrderTrackingId: order.reference_id }), signal: AbortSignal.timeout(60000),
    });
    const body = await response.json();
    const result = { order: order.order_number, http: response.status, status: body.data?.status, error: body.error };
    results.push(result); console.log(JSON.stringify(result));
    writeFileSync(`${reportPath}/provider-reconciliation.json`, JSON.stringify(results, null, 2));
   }
  }
 }
} catch (error) {
 await db.query('ROLLBACK').catch(() => {});
 console.error(error.code || '', error.message); process.exitCode = 1;
} finally { await db.end(); }
