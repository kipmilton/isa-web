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


const mode=process.argv[2]||'rehearse',folder='artifacts/return-vendor-audit-20261023';if(!['rehearse','apply'].includes(mode))throw Error('Invalid mode');
const sql=readFileSync('supabase/migrations/20261024002000_return_customer_emails.sql','utf8'),hash=createHash('sha256').update(sql).digest('hex');
try{
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');await db.query("SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='40s'");
 if(mode==='apply'&&JSON.parse(readFileSync(`${folder}/rehearse.json`,'utf8')).hash!==hash)throw Error('Rehearsal hash mismatch');
 await db.query('LOCK TABLE public.return_requests,public.return_collections,public.return_wallet_entries IN SHARE ROW EXCLUSIVE MODE');
 const snapshot=async()=>(await db.query(`SELECT (SELECT md5(coalesce(jsonb_agg(to_jsonb(r) ORDER BY id)::text,'')) FROM public.return_requests r) requests,(SELECT md5(coalesce(jsonb_agg(to_jsonb(c) ORDER BY return_id)::text,'')) FROM public.return_collections c) collections,(SELECT md5(coalesce(jsonb_agg(to_jsonb(w) ORDER BY return_id)::text,'')) FROM public.return_wallet_entries w) wallets`)).rows[0];
 const before=await snapshot();await db.query(sql);const after=await snapshot();
 const checks={existingReturnsUnchanged:JSON.stringify(before)===JSON.stringify(after),noHistoricEmailsQueued:(await db.query('SELECT count(*) count FROM public.return_email_jobs')).rows[0].count==='0',serviceOnlyClaims:!(await db.query("SELECT has_function_privilege('authenticated','public.claim_return_email()','EXECUTE') allowed")).rows[0].allowed,workerScheduled:(await db.query("SELECT count(*) count FROM cron.job WHERE active AND jobname='myplug-return-collections'")).rows[0].count==='1'};
 if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
 if(mode==='apply')await db.query('INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES($1,$2,$3)',['20261024002000','return_customer_emails',[sql]]);
 await db.query(mode==='apply'?'COMMIT':'ROLLBACK');const report={mode,hash,checks,committed:mode==='apply'};writeFileSync(`${folder}/${mode}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.message);process.exitCode=1;}finally{await db.end();}
