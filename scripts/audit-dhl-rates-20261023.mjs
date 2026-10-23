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
 const quotes=(await db.query(`SELECT id,created_at,fee_kes,currency,pricing_policy,shipping_zone,
 shipping_destination->>'countryCode' country,coalesce(shipping_destination->>'city',shipping_destination->>'town') city,
 dhl_quote->>'sandbox' sandbox,dhl_quote->>'productCode' product_code,dhl_quote->>'name' service_name,dhl_quote->>'fee' provider_fee,
 dhl_quote->>'expiresAt' expires_at,
 (SELECT jsonb_agg(jsonb_build_object('quantity',x->'quantity','product_id',x#>>'{product,id}','weight_kg',x#>'{product,weight_kg}','length_cm',x#>'{product,length_cm}','width_cm',x#>'{product,width_cm}','height_cm',x#>'{product,height_cm}')) FROM jsonb_array_elements(coalesce(dhl_quote->'items','[]'::jsonb)) x) items
 FROM public.delivery_estimates WHERE courier_provider='dhl' ORDER BY created_at DESC LIMIT 60`)).rows;
 const products=(await db.query(`SELECT count(*) total_products,count(*) FILTER(WHERE weight_kg IS NULL OR weight_kg=0) missing_weight,
 count(*) FILTER(WHERE length_cm IS NULL OR length_cm=0 OR width_cm IS NULL OR width_cm=0 OR height_cm IS NULL OR height_cm=0) missing_dimensions
 FROM public.products WHERE status='approved' AND is_active`)).rows;
 const summary=(await db.query(`SELECT shipping_zone,round(fee_kes,2) fee,count(*) count,min(created_at) first_at,max(created_at) last_at FROM public.delivery_estimates WHERE courier_provider='dhl' GROUP BY shipping_zone,round(fee_kes,2) ORDER BY max(created_at) DESC LIMIT 25`)).rows;
 await db.query('ROLLBACK');
 const secretMetadata=JSON.parse(execFileSync('supabase.exe',['secrets','list','--project-ref','cwaeldxeuqxzcohnflun','--output','json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']}));
 const digest=value=>createHash('sha256').update(value).digest('hex');
 const environmentSetting=secretMetadata.find(x=>x.name==='DHL_ENVIRONMENT');
 const environment=environmentSetting?.value===digest('production')?'production':environmentSetting?.value===digest('test')?'test':'unconfirmed';
 const configuration={environment,environmentUpdatedAt:environmentSetting?.updated_at,
 credentials:secretMetadata.filter(x=>['DHL_API_USERNAME','DHL_API_PASSWORD','DHL_ACCOUNT_NUMBER'].includes(x.name)).map(x=>({name:x.name,configured:true,updatedAt:x.updated_at})),
 bookingEnabled:secretMetadata.find(x=>x.name==='DHL_BOOKING_ENABLED')?.value===digest('true')};
 const report={configuration,quotes,products,summary};writeFileSync('artifacts/dhl-rate-audit-20261023/database-quotes.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({configuration,latestQuotes:quotes.slice(0,3),products},null,2));
}catch(e){console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
