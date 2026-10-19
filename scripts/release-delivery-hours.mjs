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
const version='20261018090000',mode=process.argv[2] || 'rehearse';
const sql=readFileSync(`supabase/migrations/${version}_vendor_acceptance_hours.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
const folder='artifacts/launch-20261018';
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 await db.query("SET LOCAL lock_timeout='5s'");await db.query("SET LOCAL statement_timeout='30s'");
 if(mode==='apply') {
  const rehearsal=JSON.parse(readFileSync(`${folder}/hours-rehearsal.json`,'utf8'));
  if(rehearsal.hash!==hash || !rehearsal.passed)throw Error('Exact migration rehearsal required');
 }
 const before=(await db.query("SELECT pg_get_functiondef('public.vendor_order_action(uuid,text)'::regprocedure) definition")).rows[0].definition;
 if(mode==='rehearse')writeFileSync(`${folder}/vendor-order-action-before.sql`,before);
 if(mode!=='verify')await db.query(sql);
 if(mode==='apply') {
  await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'vendor_acceptance_hours']);
  const paused=(await db.query('SELECT public.vendor_acceptance_availability() result')).rows[0].result;
  if(paused.canAccept || !paused.paused)throw Error('Test pause is not preserved');
  await db.query('COMMIT');console.log(JSON.stringify({mode,applied:true,paused:true}));
 } else {
  const originalPause=(await db.query('SELECT public.vendor_acceptance_availability() result')).rows[0].result;
  if(originalPause.canAccept || !originalPause.paused)throw Error('Test pause is not preserved');
  const fixture=(await db.query(`SELECT f.order_id,f.vendor_id FROM vendor_fulfillments f JOIN orders o ON o.id=f.order_id
    WHERE o.payment_status='completed' AND f.acceptance='pending' ORDER BY o.created_at LIMIT 1`)).rows[0];
  if(!fixture)throw Error('No existing paid pending parcel for rolled-back verification');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[fixture.vendor_id]);
  await db.query('SET LOCAL ROLE authenticated');
  await db.query('SAVEPOINT paused_acceptance');
  let denied=false;
  try {await db.query("SELECT public.vendor_order_action($1,'accept')",[fixture.order_id]);}
  catch(error){denied=error.message.includes('temporarily paused');await db.query('ROLLBACK TO SAVEPOINT paused_acceptance');}
  if(!denied)throw Error('Paused vendor acceptance was not blocked');
  await db.query('SET LOCAL ROLE postgres');
  await db.query("UPDATE public.app_settings SET value='false' WHERE key='vendor_order_acceptance_paused'");
  const cases=[['2026-10-18T04:59:59Z',false],['2026-10-18T05:00:00Z',true],['2026-10-18T18:59:59Z',true],['2026-10-18T19:00:00Z',false],['2026-10-18T21:00:00Z',false],['2026-10-19T05:00:00Z',true]];
  for(const [at,open] of cases) {
   const result=(await db.query('SELECT public.vendor_acceptance_availability($1::timestamptz) result',[at])).rows[0].result;
   if(result.canAccept!==open)throw Error('Hours boundary check failed: '+at);
  }
  await db.query('ROLLBACK');
  const result={mode,passed:true,hash,pausePreserved:true,pausedAcceptanceDenied:true,nairobiBoundariesPassed:cases.length,rolledBack:true};
  writeFileSync(`${folder}/hours-${mode==='rehearse'?'rehearsal':'verification'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }
}catch(error){await db.query('ROLLBACK').catch(()=>{});console.error(error.code||'',error.message);process.exitCode=1;}finally{await db.end();}
