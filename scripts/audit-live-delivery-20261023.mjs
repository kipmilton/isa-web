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
 const settings=(await db.query("SELECT key,value FROM public.app_settings WHERE key IN ('dhl_booking_enabled','vendor_order_acceptance_paused') ORDER BY key")).rows;
 const availability=(await db.query('SELECT public.vendor_acceptance_availability() value')).rows[0].value;
 const cron=(await db.query("SELECT jobid,jobname,schedule,active FROM cron.job WHERE jobname ILIKE '%delivery%' OR jobname ILIKE '%cab%' ORDER BY jobid")).rows;
 const functions=(await db.query("SELECT proname,pg_get_functiondef(p.oid) definition FROM pg_proc p JOIN pg_namespace n ON n.oid=p.pronamespace WHERE n.nspname='public' AND proname IN ('vendor_order_action','route_delivery_fulfillment','confirm_delivery_payment','claim_delivery_job','invoke_little_cab_worker','link_order_delivery_estimates','delivery_payment_candidates')")).rows;
 const recent=(await db.query(`SELECT o.order_number,o.status,o.payment_status,f.acceptance,f.booking_state,f.last_error,e.courier_provider,e.shipping_zone,
 EXISTS(SELECT 1 FROM public.delivery_payment_confirmations p WHERE p.order_id=o.id) verified_payment
 FROM public.orders o JOIN public.vendor_fulfillments f ON f.order_id=o.id LEFT JOIN public.delivery_estimates e ON e.order_id=o.id AND e.vendor_id=f.vendor_id
 ORDER BY o.created_at DESC LIMIT 20`)).rows;
 const counts=(await db.query(`SELECT count(*) total_dhl_attempts,count(*) FILTER(WHERE response_payload->>'shipmentTrackingNumber' IS NOT NULL) confirmed_waybills FROM public.dhl_booking_attempts`)).rows;
 await db.query('ROLLBACK');
 const report={settings,availability,cron,functions,recent,counts};writeFileSync('artifacts/live-delivery-20261023/audit.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({settings,availability,cron,recent,counts},null,2));
}catch(e){console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
