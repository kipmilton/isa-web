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


const mode=process.argv[2]||'rehearse';
if(!['rehearse','apply'].includes(mode))throw Error('Invalid mode');
const file='supabase/migrations/20261023213000_product_shipping_measurements.sql';
const sql=readFileSync(file,'utf8'),hash=createHash('sha256').update(sql).digest('hex');
const folder='artifacts/product-shipping-20261023';
const one=async(q,p)=>(await db.query(q,p)).rows[0];
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
 await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='40s'");
 if(mode==='apply'&&JSON.parse(readFileSync(`${folder}/rehearse.json`,'utf8')).hash!==hash)throw Error('Rehearsal hash differs');
 await db.query('LOCK TABLE public.products IN SHARE ROW EXCLUSIVE MODE');
 const snapshot=async()=>one(`SELECT md5(coalesce(jsonb_agg(to_jsonb(p)-'weight_kg'-'length_cm'-'width_cm'-'height_cm'-'updated_at' ORDER BY id)::text,'')) hash,count(*) count FROM public.products p`);
 const pickup=async()=>(await one(`SELECT md5(coalesce(jsonb_agg(to_jsonb(p) ORDER BY id)::text,'')) hash FROM public.vendor_pickup_locations p`)).hash;
 const before=await snapshot(),pickupBefore=await pickup();
 await db.query(sql);
 const after=await snapshot();
 const checks={unchangedCatalogue:before.hash===after.hash&&before.count===after.count,unchangedPickups:pickupBefore===await pickup(),allMeasurementsSaved:Number((await one(`SELECT count(*) count FROM public.products WHERE weight_kg=0.9 AND length_cm=30 AND width_cm=10 AND height_cm=45`)).count)===Number(before.count)};
 const fixture=(await one('SELECT id FROM public.products LIMIT 1')).id;
 for(const [label,value] of [['missing','NULL'],['zero','0'],['negative','-1'],['nan',"'NaN'::numeric"],['infinite',"'Infinity'::numeric"]]){
  await db.query('SAVEPOINT invalid_measurement');
  let rejected=false;
  try {await db.query(`UPDATE public.products SET weight_kg=${value} WHERE id=$1`,[fixture]);}catch(e){if(!['23502','23514'].includes(e.code))throw e;rejected=true;}
  await db.query('ROLLBACK TO SAVEPOINT invalid_measurement');checks[label+'Rejected']=rejected;
 }
 checks.noDefaults=(await one(`SELECT count(*) count FROM information_schema.columns WHERE table_schema='public' AND table_name='products' AND column_name IN ('weight_kg','length_cm','width_cm','height_cm') AND is_nullable='NO' AND column_default IS NULL`)).count==='4';
 if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
 if(mode==='apply')await db.query(`INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES($1,$2,$3)`,['20261023213000','product_shipping_measurements',[sql]]);
 await db.query(mode==='apply'?'COMMIT':'ROLLBACK');
 const report={mode,hash,count:Number(before.count),checks,committed:mode==='apply'};
 mkdirSync(folder,{recursive:true});writeFileSync(`${folder}/${mode}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}

