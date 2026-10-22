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

const mode=process.argv[2] || 'rehearse',version='20261019180000';
const sql=readFileSync(`supabase/migrations/${version}_booking_response_recovery.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
 await db.query("SET LOCAL lock_timeout='5s'");
 const applied=(await db.query('SELECT 1 FROM supabase_migrations.schema_migrations WHERE version=$1',[version])).rowCount;
 if(!applied)await db.query(sql);
 const checks={};
 checks.private=!(await db.query("SELECT has_function_privilege('authenticated','public.recover_little_cab_trip(uuid,uuid,text,uuid,uuid,text)','EXECUTE') allowed")).rows[0].allowed;
 if(!checks.private)throw Error('Recovery RPC exposed');
 await db.query('SAVEPOINT fixtures');
 const o=(await db.query("SELECT o.id,f.vendor_id FROM public.orders o JOIN public.vendor_fulfillments f ON f.order_id=o.id WHERE o.order_number='OR2610170001' FOR UPDATE OF o,f")).rows[0];
 // Fixtures and any notification wakeups are rolled back before committing the migration.
 await db.query('DELETE FROM public.deliveries WHERE order_id=$1 AND vendor_id=$2',[o.id,o.vendor_id]);
 const attempt=(await db.query('SELECT gen_random_uuid() id')).rows[0].id;
 await db.query("UPDATE public.vendor_fulfillments SET attempt_id=$3,booking_state='needs_review' WHERE order_id=$1 AND vendor_id=$2",[o.id,o.vendor_id,attempt]);
 await db.query("INSERT INTO public.delivery_booking_attempts(id,order_id,vendor_id,request_payload) VALUES($1,$2,$3,'{}')",[attempt,o.id,o.vendor_id]);
 const args=[o.id,o.vendor_id,'RECOVERY-ROLLBACK-ONLY-2026-10',attempt];
 const first=(await db.query('SELECT public.recover_little_cab_trip($1,$2,$3,$4) id',args)).rows[0].id;
 const second=(await db.query('SELECT public.recover_little_cab_trip($1,$2,$3,$4) id',args)).rows[0].id;
 checks.idempotent=first===second;
 const state=(await db.query('SELECT booking_state FROM public.vendor_fulfillments WHERE order_id=$1 AND vendor_id=$2',[o.id,o.vendor_id])).rows[0].booking_state;
 checks.recovered=state==='booked';
 await db.query('SAVEPOINT denied');let denied=false;
 try {await db.query("SELECT public.recover_little_cab_trip($1,$2,'OTHER-TRIP-ROLLBACK-ONLY',$3)",[o.id,o.vendor_id,attempt]);}catch{denied=true;await db.query('ROLLBACK TO SAVEPOINT denied');}
 checks.noReplacement=denied;
 await db.query('SAVEPOINT stale');denied=false;
 try {await db.query("SELECT public.recover_little_cab_trip($1,$2,$3,gen_random_uuid())",[o.id,o.vendor_id,args[2]]);}catch{denied=true;await db.query('ROLLBACK TO SAVEPOINT stale');}
 checks.staleDenied=denied;
 await db.query('SAVEPOINT forged');denied=false;
 try {await db.query("SELECT public.recover_little_cab_trip($1,$2,$3)",[o.id,o.vendor_id,args[2]]);}catch{denied=true;await db.query('ROLLBACK TO SAVEPOINT forged');}
 checks.noAnonymousLink=denied;
 if(Object.values(checks).some(v=>!v))throw Error('Rehearsal check failed');
 await db.query('ROLLBACK TO SAVEPOINT fixtures');
 if(mode==='apply') {
  const proof=JSON.parse(readFileSync('artifacts/booking-recovery-rehearse.json','utf8'));
  if(proof.hash!==hash)throw Error('Exact rehearsal required');
  if(!applied)await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'booking_response_recovery']);
  await db.query('COMMIT');
 }else await db.query('ROLLBACK');
 const report={mode,hash,checks,fixturesRolledBack:true,applied:mode==='apply'};
 writeFileSync(`artifacts/booking-recovery-${mode}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report));
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
