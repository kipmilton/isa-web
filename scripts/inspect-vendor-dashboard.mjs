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
 await db.connect();await db.query('BEGIN READ ONLY');await db.query('SET LOCAL ROLE postgres');
 const vendors=(await db.query(`SELECT DISTINCT i.vendor_id FROM order_items i JOIN orders o ON o.id=i.order_id WHERE o.order_number LIKE 'OR261017%' AND o.payment_status IN ('completed','paid') AND i.vendor_id IS NOT NULL`)).rows;
 const reports=[];
 for(const {vendor_id} of vendors) {
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[vendor_id]);await db.query('SET LOCAL ROLE authenticated');
  const orders=(await db.query('SELECT public.vendor_orders_safe() orders')).rows[0].orders;
  const active=orders.filter(o=>!['cancelled','refunded','vendor_rejected','failed'].includes(o.status));
  reports.push({vendor_id,orderNumbers:orders.map(o=>o.order_number),sales:active.reduce((n,o)=>n+Number(o.total_amount||0),0),awaitingAcceptance:orders.filter(o=>['pending','paid','awaiting_vendor_acceptance'].includes(o.status)).length});
  await db.query('SET LOCAL ROLE postgres');
 }
 const availability=(await db.query('SELECT public.vendor_acceptance_availability() result')).rows[0].result;
 if(!availability.paused)throw Error('Temporary acceptance pause changed unexpectedly');
 await db.query('ROLLBACK');
 writeFileSync('artifacts/vendor-data-pricing-20261018/live-vendor-data.json',JSON.stringify({reports,acceptancePaused:true},null,2));console.log(JSON.stringify({reports,acceptancePaused:true}));
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
