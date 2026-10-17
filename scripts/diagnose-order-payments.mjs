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
try {
 await db.connect();
 await db.query('BEGIN READ ONLY');
 await db.query('SET LOCAL ROLE postgres');
 const queries = {
 policies: `SELECT policyname,cmd,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='orders'`,
 orders: `SELECT o.id,o.order_number,o.status,o.payment_status,t.id transaction_id,t.status transaction_status,t.reference_id,t.order_id linked_order,t.gateway_response->>'payment_status_description' gateway_status,EXISTS(SELECT 1 FROM delivery_payment_confirmations c WHERE c.order_id=o.id) verified FROM orders o LEFT JOIN transactions t ON t.order_id=o.id WHERE o.order_number LIKE 'OR261017%' ORDER BY o.order_number`,
 admin: `SELECT proname,pg_get_functiondef(oid) definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('is_admin_actor','is_admin_active')`
 };
 for (const [name,sql] of Object.entries(queries)) console.log(JSON.stringify({name,rows:(await db.query(sql)).rows}));
 await db.query('ROLLBACK');
} catch(e) { console.error(e.code,e.message); process.exitCode=1; } finally { await db.end(); }

