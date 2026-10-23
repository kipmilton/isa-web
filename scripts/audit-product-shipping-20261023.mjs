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
 const pickups=(await db.query(`SELECT vendor_id,count(*) rows,
 count(*) FILTER(WHERE is_active AND latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180) gps_rows,
 count(*) FILTER(WHERE is_active AND dhl_address->>'countryCode'='KE') dhl_rows,
 jsonb_agg(jsonb_build_object('id',id,'primary',is_primary,'active',is_active,'gps_valid',latitude BETWEEN -90 AND 90 AND longitude BETWEEN -180 AND 180,'dhl_city',dhl_address->>'city','postal_code',dhl_address->>'postalCode','has_contact_name',length(coalesce(contact_name,''))>0,'has_contact_phone',length(coalesce(contact_phone,''))>0)) locations
 FROM public.vendor_pickup_locations GROUP BY vendor_id ORDER BY vendor_id`)).rows;
 const products=(await db.query(`SELECT count(*) total,count(*) FILTER(WHERE status='approved' AND is_active) active FROM public.products`)).rows[0];
 const columns=(await db.query(`SELECT column_name,data_type,column_default,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='products' AND column_name IN ('weight_kg','length_cm','width_cm','height_cm')`)).rows;
 await db.query('ROLLBACK');
 mkdirSync('artifacts/product-shipping-20261023',{recursive:true});
 const report={pickups,products,columns};writeFileSync('artifacts/product-shipping-20261023/before.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
