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
 const migration=(await db.query("SELECT version FROM supabase_migrations.schema_migrations WHERE version='20261024001000'")).rows.length===1;
 const trigger=(await db.query("SELECT tgenabled FROM pg_trigger WHERE tgname='zz_international_customs_hold'")).rows[0]?.tgenabled==='O';
 const counts=(await db.query('SELECT (SELECT count(*) FROM public.dhl_customs_reviews) customs_reviews,(SELECT count(*) FROM public.dhl_booking_attempts) booking_attempts')).rows[0];
 await db.query('ROLLBACK');
 const endpoints={};for(const name of ['dhl-customs','dhl-quote','dhl-label']){const r=await fetch(`https://cwaeldxeuqxzcohnflun.supabase.co/functions/v1/${name}`,{method:'POST',headers:{'content-type':'application/json'},body:'{"action":"list"}',signal:AbortSignal.timeout(20000)});endpoints[name]=r.status===401;}
 const parity={};for(const file of ['_shared/shipping/customs.ts','_shared/shipping/dhlApi.ts','_shared/shipping/booking.ts','dhl-quote/index.ts','dhl-customs/index.ts','myplug-pay/checkoutValidation.ts','dhl-label/index.ts'])parity[file]=readFileSync(`supabase/functions/${file}`,'utf8')===readFileSync(`${app}/supabase/functions/${file}`,'utf8');
 if(!migration||!trigger||Object.values(endpoints).some(x=>!x)||Object.values(parity).some(x=>!x))throw Error('Verification failed');
 const report={checkedAt:new Date().toISOString(),migration,trigger,counts,endpoints,appBackendParity:parity,noPhysicalShipmentRequested:true};writeFileSync('artifacts/dhl-customs-20261023/verification.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){console.error(e.message);process.exitCode=1;}finally{await db.end();}
