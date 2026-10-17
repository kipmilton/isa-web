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
const orderId='541043e1-c6b8-4760-8700-d4a7657e4db5';
try {
 await db.connect(); await db.query('BEGIN READ ONLY'); await db.query('SET LOCAL ROLE postgres');
 const queries={
 order: `SELECT id,status,payment_status,fulfillment_method,delivery_location_lat,delivery_location_lng FROM orders WHERE id=$1`,
 fulfillment: `SELECT * FROM vendor_fulfillments WHERE order_id=$1`,
 delivery: `SELECT id,status,little_cab_trip_id,driver_name,driver_phone,tracking_url,created_at FROM deliveries WHERE order_id=$1`,
 events: `SELECT event_type,trip_id,source,received_at FROM delivery_events WHERE delivery_id IN(SELECT id FROM deliveries WHERE order_id=$1) ORDER BY received_at DESC LIMIT 10`,
 quote: `SELECT id,vendor_id,courier_provider,fee_kes,pickup_lat,pickup_lng,dropoff_lat,dropoff_lng FROM delivery_estimates WHERE order_id=$1`,
 pickup: `SELECT latitude,longitude,is_active,is_primary FROM vendor_pickup_locations WHERE vendor_id IN(SELECT vendor_id FROM order_items WHERE order_id=$1)`
 };
 const report={};
 for(const [name,sql] of Object.entries(queries)){report[name]=(await db.query(sql,[orderId])).rows;console.log(JSON.stringify({name,rows:report[name]}));}
 writeFileSync('artifacts/order-payment-recovery-20261017/booking-verification.json',JSON.stringify(report,null,2));
 const logs=(await db.query(`SELECT endpoint,method,http_status,jsonb_build_object('error',response->>'error','validations',response->'validations') AS response,created_at FROM little_cab_api_logs ORDER BY created_at DESC LIMIT 12`)).rows;
 console.log(JSON.stringify({name:'api_logs',rows:logs}));
 const functions=(await db.query(`SELECT proname,pg_get_functiondef(oid) definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('vendor_order_action','claim_delivery_job','invoke_delivery_automation')`)).rows;
 console.log(JSON.stringify({name:'functions',rows:functions}));
 console.log(JSON.stringify({name:'cron',rows:(await db.query('SELECT jobname,schedule,active FROM cron.job')).rows}));
 await db.query('ROLLBACK');
} catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code,e.message);process.exitCode=1;}finally{await db.end();}


