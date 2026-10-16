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
try {
  await db.connect();
  if (['--rehearse', '--apply', '--verify'].includes(process.argv[2])) {
    const mode = process.argv[2];
    const version = '20261016090000';
    const sql = readFileSync(`supabase/migrations/${version}_paid_order_notifications.sql`, 'utf8');
    const hash = createHash('sha256').update(sql).digest('hex');
    if (mode === '--apply') {
      const rehearsal = JSON.parse(readFileSync('artifacts/backend-release-20261016/migration-rehearsal.json', 'utf8'));
      if (rehearsal.hash !== hash || !rehearsal.passed) throw Error('Rehearsal required for this exact SQL');
    }
    await db.query('BEGIN');
    await db.query('SET LOCAL ROLE postgres');
    await db.query("SET LOCAL lock_timeout='5s'");
    await db.query("SET LOCAL statement_timeout='60s'");
    const before = (await db.query(`SELECT p.oid,md5(pg_get_functiondef(p.oid)) hash FROM pg_proc p
      WHERE p.pronamespace='public'::regnamespace AND p.prokind IN ('f','p') ORDER BY p.oid`)).rows;
    const triggersBefore = (await db.query(`SELECT oid,md5(pg_get_triggerdef(oid)) hash FROM pg_trigger WHERE NOT tgisinternal ORDER BY oid`)).rows;
    const applied = (await db.query('SELECT version FROM supabase_migrations.schema_migrations WHERE version=$1', [version])).rows.length > 0;
    if (mode !== '--verify') {
      if (applied) throw Error('Migration already applied; use --verify');
      const collisions = (await db.query(`SELECT to_regclass('public.order_notification_jobs') AS queue,
        to_regprocedure('public.claim_order_notification()') AS claim,
        to_regprocedure('public.retry_order_notifications(uuid)') AS retry,
        to_regprocedure('public.invoke_website_order_worker()') AS worker`)).rows[0];
      if (Object.values(collisions).some(Boolean)) throw Error('New object name collision; review required');
      await db.query(sql);
      await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)', [version, [sql], 'paid_order_notifications']);
      const existingAfter = (await db.query('SELECT oid,md5(pg_get_functiondef(oid)) hash FROM pg_proc WHERE oid=ANY($1::oid[]) ORDER BY oid', [before.map(f => f.oid)])).rows;
      if (JSON.stringify(before) !== JSON.stringify(existingAfter)) throw Error('Existing function changed unexpectedly');
      const triggersAfter = (await db.query(`SELECT oid,md5(pg_get_triggerdef(oid)) hash FROM pg_trigger WHERE NOT tgisinternal ORDER BY oid`)).rows;
      if (JSON.stringify(triggersBefore) !== JSON.stringify(triggersAfter)) throw Error('Existing triggers changed unexpectedly');
    } else if (!applied) throw Error('Migration is not applied');
    const checks = (await db.query(`SELECT
      (SELECT relrowsecurity FROM pg_class WHERE oid='public.order_notification_jobs'::regclass) AS rls,
      has_table_privilege('anon','public.order_notification_jobs','SELECT') AS anon_read,
      has_table_privilege('authenticated','public.order_notification_jobs','INSERT') AS customer_write,
      has_function_privilege('authenticated','public.claim_order_notification()','EXECUTE') AS customer_claim,
      has_function_privilege('service_role','public.claim_order_notification()','EXECUTE') AS service_claim,
      (SELECT count(*)::int FROM cron.job WHERE jobname='myplug-website-order-notifications' AND active) AS cron_count,
      (SELECT count(*)::int FROM public.order_notification_jobs) AS queued_orders`)).rows[0];
    if (!checks.rls || checks.anon_read || checks.customer_write || checks.customer_claim || !checks.service_claim || checks.cron_count !== 1) throw Error('Queue permissions or scheduler check failed');
    if (mode === '--rehearse') {
      await db.query('ROLLBACK');
      writeFileSync('artifacts/backend-release-20261016/migration-rehearsal.json', JSON.stringify({ passed: true, hash, checks, existingFunctionsUnchanged: before.length, existingTriggersUnchanged: triggersBefore.length }, null, 2));
    } else {
      await db.query('COMMIT');
      writeFileSync(`artifacts/backend-release-20261016/migration-${mode.slice(2)}.json`, JSON.stringify({ hash, checks, at: new Date().toISOString() }, null, 2));
    }
    console.log(JSON.stringify({ mode, checks, existingFunctionsChecked: before.length, existingTriggersChecked: triggersBefore.length, result: mode === '--rehearse' ? 'Rolled back successfully' : 'Verified' }, null, 2));
    await db.end();
    process.exit(0);
  }
  await db.query('BEGIN READ ONLY');
  await db.query('SET LOCAL ROLE postgres');
  await db.query("SET LOCAL statement_timeout='30s'");
  const queries = {
    prerequisites: `SELECT to_regprocedure('public.is_admin_actor(uuid)')::text AS admin, to_regprocedure('public.confirm_delivery_payment(uuid,uuid)')::text AS confirm, to_regclass('public.order_notification_jobs')::text AS queue`,
    constraints: `SELECT conrelid::regclass::text AS table_name, conname, pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid IN ('public.orders'::regclass,'public.payments'::regclass,'public.transactions'::regclass) AND contype='c'`,
    columns: `SELECT table_name,column_name,data_type FROM information_schema.columns WHERE table_schema='public' AND table_name IN ('orders','order_items','products','delivery_estimates','payments') ORDER BY table_name,ordinal_position`,
    triggers: `SELECT c.relname,t.tgname,p.proname FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid JOIN pg_proc p ON p.oid=t.tgfoid WHERE NOT t.tgisinternal AND c.relnamespace='public'::regnamespace AND c.relname IN ('orders','payments','transactions')`,
    cron: `SELECT jobid,jobname,schedule,active FROM cron.job`,
    vault: `SELECT name FROM vault.secrets WHERE name IN ('delivery_project_url','little_cab_sync_secret')`,
    migration: `SELECT version,name FROM supabase_migrations.schema_migrations WHERE version >= '20260930000000' ORDER BY version`,
  };
  const report = {};
  for (const [name, sql] of Object.entries(queries)) report[name] = (await db.query(sql)).rows;
  const functions = (await db.query(`SELECT proname,pg_get_functiondef(oid) AS definition FROM pg_proc WHERE pronamespace='public'::regnamespace AND proname IN ('confirm_delivery_payment','invoke_delivery_automation','admin_delivery_record','is_admin_actor')`)).rows;
  writeFileSync('artifacts/backend-release-20261016/database-preflight.json', JSON.stringify({ ...report, functions }, null, 2));
  console.log(JSON.stringify({ ...report, columns: report.columns.map(c => `${c.table_name}.${c.column_name}:${c.data_type}`) }, null, 2));
  await db.query('ROLLBACK');
} catch (error) {
  await db.query('ROLLBACK').catch(() => {});
  console.error('Preflight stopped:', error.code || '', error.message);
  process.exitCode = 1;
} finally { await db.end(); }
