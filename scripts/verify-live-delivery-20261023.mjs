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
 const rows=(await db.query("SELECT name,decrypted_secret FROM vault.decrypted_secrets WHERE name IN ('delivery_project_url','little_cab_sync_secret')")).rows;
 const config=Object.fromEntries(rows.map(r=>[r.name,r.decrypted_secret]));
 if(config.delivery_project_url!=='https://cwaeldxeuqxzcohnflun.supabase.co')throw Error('Unexpected project');
 const response=await fetch(config.delivery_project_url+'/functions/v1/little-cab-worker',{method:'POST',headers:{'content-type':'application/json','x-sync-secret':config.little_cab_sync_secret},body:JSON.stringify({inspect:true}),signal:AbortSignal.timeout(20000)});
 const runtime=await response.json();
 if(!response.ok||!runtime.dispatchEnabled||!runtime.liveConfirmed||runtime.vehicle==='TESTING'||!runtime.configured||runtime.dhl?.environment!=='production'||!runtime.dhl?.bookingEnabled||!runtime.dhl?.configured||!runtime.paymentProviderLive)throw Error('Live runtime configuration check failed');
 const readiness=(await db.query(`SELECT count(*) total_active_products,
 count(*) FILTER(WHERE weight_kg>0 AND length_cm>0 AND width_cm>0 AND height_cm>0) measured_products,
 count(*) FILTER(WHERE weight_kg>0 AND length_cm>0 AND width_cm>0 AND height_cm>0 AND EXISTS(SELECT 1 FROM public.vendor_pickup_locations v JOIN public.profiles pr ON pr.id=v.vendor_id WHERE v.vendor_id=p.vendor_id AND v.is_active AND v.dhl_address->>'countryCode'='KE' AND length(coalesce(nullif(v.contact_phone,''),pr.phone_number,''))>5)) ready_products
 FROM public.products p WHERE p.status='approved' AND p.is_active`)).rows[0];
 const settings=(await db.query("SELECT key,value FROM public.app_settings WHERE key IN ('dhl_booking_enabled','vendor_order_acceptance_paused') ORDER BY key")).rows;
 await db.query('ROLLBACK');
 const report={checkedAt:new Date().toISOString(),runtime,readiness,settings,physicalShipmentRequested:false};
 writeFileSync('artifacts/live-delivery-20261023/runtime.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
