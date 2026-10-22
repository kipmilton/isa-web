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


try {
 await db.connect();await db.query('BEGIN READ ONLY');await db.query('SET LOCAL ROLE postgres');
 const orders=(await db.query(`SELECT o.id,o.order_number,o.status,o.payment_status,o.return_received_at,
 (SELECT jsonb_agg(jsonb_build_object('item_id',i.id,'product_id',i.product_id,'vendor_id',i.vendor_id,'quantity',i.quantity,'total',i.total_price,'block_reason',public.return_block_reason(o.id,i.id))) FROM order_items i WHERE i.order_id=o.id) items,
 (SELECT jsonb_agg(jsonb_build_object('id',d.id,'status',d.status,'trip_id',d.little_cab_trip_id)) FROM deliveries d WHERE d.order_id=o.id) deliveries,
 (SELECT jsonb_agg(jsonb_build_object('id',r.id,'status',r.status,'item_id',r.order_item_id,'collection_state',c.state,'trip_id',c.trip_id,'attempt_id',c.attempt_id,'last_error',c.last_error,'wallet',w.amount)) FROM return_requests r LEFT JOIN return_collections c ON c.return_id=r.id LEFT JOIN return_wallet_entries w ON w.return_id=r.id WHERE r.order_id=o.id) returns
 FROM orders o WHERE o.order_number=ANY($1) ORDER BY o.order_number`,[['OR2610170001','OR2610170002','OR2610170003']])).rows;
 const logs=(await db.query(`SELECT endpoint,http_status,response,created_at FROM little_cab_api_logs WHERE endpoint LIKE '%request-ride%' ORDER BY created_at DESC LIMIT 5`)).rows;
 const schema=(await db.query(`SELECT table_name,column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('order_returns','order_status_history') ORDER BY table_name,ordinal_position`)).rows;
 const triggers=(await db.query(`SELECT c.relname table_name,t.tgname,pg_get_functiondef(p.oid) definition FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_proc p ON p.oid=t.tgfoid WHERE NOT t.tgisinternal AND c.relname IN ('return_requests','order_returns')`)).rows;
 const constraints=(await db.query(`SELECT conrelid::regclass::text table_name,pg_get_constraintdef(oid) definition FROM pg_constraint WHERE conrelid IN ('public.orders'::regclass,'public.order_returns'::regclass,'public.return_requests'::regclass) AND contype='c'`)).rows;
 const report={orders,logs,schema,triggers,constraints};
 writeFileSync('artifacts/order-return-reset-20261022/corrected-inspection.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({orders,logs,constraints},null,2));await db.query('ROLLBACK');
}catch(e){console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
