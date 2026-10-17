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
const mode=process.argv[2] || 'inspect';
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 const secret=(await db.query("SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name='little_cab_sync_secret' LIMIT 1")).rows[0]?.decrypted_secret;
 if(!secret)throw Error('Worker authentication missing');
 if(mode==='accept') {
  const f=(await db.query('SELECT vendor_id,acceptance,booking_state FROM vendor_fulfillments WHERE order_id=$1',[orderId])).rows[0];
  if(!f)throw Error('Missing verified vendor fulfillment');
  const rides=(await db.query('SELECT little_cab_trip_id FROM deliveries WHERE order_id=$1',[orderId])).rows;
  if(rides.length)throw Error('An existing delivery requires review; refusing another booking');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[f.vendor_id]);
  await db.query('SET LOCAL ROLE authenticated');
  console.log(JSON.stringify({acceptance:(await db.query("SELECT public.vendor_order_action($1,'accept') result",[orderId])).rows[0].result}));
  await db.query('COMMIT');
 } else { await db.query('ROLLBACK'); }
 if(mode==='inspect' || mode==='dispatch') {
  const response=await fetch('https://cwaeldxeuqxzcohnflun.supabase.co/functions/v1/little-cab-worker',{
   method:'POST',headers:{'Content-Type':'application/json','x-sync-secret':secret},
   body:JSON.stringify(mode==='inspect'?{inspect:true}:{orderId}),signal:AbortSignal.timeout(150000)
  });
  const result={mode,http:response.status,result:await response.json()};
  writeFileSync(`artifacts/order-payment-recovery-20261017/booking-${mode}.json`,JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
 }
} catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code || '',e.message);process.exitCode=1;}finally{await db.end();}
