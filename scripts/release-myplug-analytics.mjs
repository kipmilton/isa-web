import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
import pg from 'pg';
const app = 'C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
if (readFileSync(`${app}/supabase/.temp/project-ref`, 'utf8').trim() !== 'cwaeldxeuqxzcohnflun') throw Error('Unexpected Supabase project');
const dry = execFileSync('supabase.exe', ['db','dump','--linked','--schema','public','--dry-run'], { cwd: app, encoding: 'utf8', stdio: ['ignore','pipe','pipe'] });
const config = {};
for (const line of dry.split(/\r?\n/)) { const m = line.match(/^export (PGHOST|PGPORT|PGUSER|PGPASSWORD|PGDATABASE)=(.*)$/); if (m) config[m[1]] = m[2].replace(/^['"]|['"]$/g, ''); }
const db = new pg.Client({ host: config.PGHOST, port: Number(config.PGPORT), user: config.PGUSER, password: config.PGPASSWORD, database: config.PGDATABASE, ssl: { rejectUnauthorized: true, ca: readFileSync(`${app}/prod-ca-2021.crt`, 'utf8') }, connectionTimeoutMillis: 20000 });
const sql = readFileSync('supabase/migrations/20261114090000_myplug_analytics.sql','utf8');
const body = sql.replace(/^BEGIN;\s*/, '').replace(/COMMIT;\s*$/, '');
const hash = createHash('sha256').update(sql).digest('hex');
const report = { hash, tests: [], applied: false };
const check = (name, condition) => { if (!condition) throw Error(name); report.tests.push(name); };
try {
 await db.connect();
 const exists = (await db.query("SELECT to_regclass('public.myplug_analytics_events') object")).rows[0].object;
 if (exists) throw Error('Analytics table already exists; review existing migration before running again');
 await db.query('BEGIN'); await db.query('SET LOCAL ROLE postgres'); await db.query("SET LOCAL lock_timeout='5s'"); await db.query(body);
 const event = { event_id: randomUUID(), session_id: randomUUID(), event_name: 'search', platform: 'android', occurred_at: new Date().toISOString(), properties: { search_term: 'analytics-rehearsal', search_category: 'All', result_count: 0, results_found: false } };
 await db.query('SET LOCAL ROLE anon');
 await db.query('SELECT public.ingest_myplug_analytics($1::jsonb)', [JSON.stringify([event])]);
 await db.query('SELECT public.ingest_myplug_analytics($1::jsonb)', [JSON.stringify([event])]);
 await db.query('SET LOCAL ROLE postgres');
 const stored = (await db.query('SELECT * FROM public.myplug_analytics_events WHERE event_id=$1',[event.event_id])).rows;
 check('anonymous storage and duplicate ID protection',stored.length===1 && stored[0].user_id===null);
 check('zero results and Android metadata',stored[0].properties.results_found===false && stored[0].platform==='android');
 const perms = (await db.query("SELECT has_table_privilege('anon','public.myplug_analytics_events','select') a,has_table_privilege('authenticated','public.myplug_analytics_events','insert') i,relrowsecurity r FROM pg_class WHERE oid='public.myplug_analytics_events'::regclass")).rows[0];
 check('raw insertion denied, anonymous read denied, RLS enabled',!perms.a && !perms.i && perms.r);
 await db.query('SET LOCAL ROLE authenticated'); await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[randomUUID()]);
 check('ordinary users cannot read other analytics',(await db.query('SELECT count(*)::int n FROM public.myplug_analytics_events')).rows[0].n===0);
 await db.query('SAVEPOINT denied');
 let denied = false; try { await db.query("SELECT public.admin_myplug_analytics(now()-interval '1 day',now())"); } catch(e) { denied=e.code==='42501'; await db.query('ROLLBACK TO SAVEPOINT denied'); }
 check('ordinary users cannot call admin aggregates',denied);
 await db.query('SET LOCAL ROLE postgres'); await db.query("SELECT set_config('request.jwt.claim.sub','',true)");
 const admin = (await db.query("SELECT user_id FROM public.admin_roles WHERE public.get_effective_admin_role(user_id) IN ('cto','main_admin','ceo','digital_marketing_manager') LIMIT 1")).rows[0];
 if (admin) {
  await db.query('SET LOCAL ROLE authenticated'); await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[admin.user_id]);
  const result=(await db.query("SELECT public.admin_myplug_analytics(now()-interval '1 hour',now()+interval '1 minute') report")).rows[0].report;
  check('authorized admin dashboard uses stored event',result.events.search>=1 && result.rankings.some(r=>r.section==='zero_results' && r.label==='analytics-rehearsal'));
  await db.query('SET LOCAL ROLE postgres');
 }
 await db.query('ROLLBACK');
 report.rehearsal = 'passed; all synthetic events rolled back';
 if(process.argv.includes('--apply')) {
  await db.query('BEGIN'); await db.query('SET LOCAL ROLE postgres'); await db.query(body);
  await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',['20261114090000',[sql],'myplug_analytics']);
  await db.query('COMMIT'); report.applied=true;
  report.retentionScheduled=(await db.query("SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_cron') enabled")).rows[0].enabled;
 }
 mkdirSync('artifacts/myplug-analytics',{recursive:true}); writeFileSync('artifacts/myplug-analytics/database-verification.json',JSON.stringify(report,null,2)); console.log(JSON.stringify(report));
} catch(e) { await db.query('ROLLBACK').catch(()=>{}); console.error(e.message); process.exitCode=1; }
finally { await db.end(); }
