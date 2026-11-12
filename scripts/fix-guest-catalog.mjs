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



const migration = '20261112090000_fix_guest_catalog_profile_policy';
const sql = readFileSync(`supabase/migrations/${migration}.sql`, 'utf8');
const mode = process.argv[2] || 'rehearse';
if (!['rehearse', 'apply'].includes(mode)) throw Error('Invalid mode');
try {
 await db.connect();
 console.log(JSON.stringify({policies: (await db.query("SELECT policyname, roles, qual FROM pg_policies WHERE schemaname='public' AND tablename='profiles' AND policyname IN ('profiles_private_read','profiles_anonymous_read_denied')")).rows}));
 await db.query('BEGIN');
 await db.query('SET LOCAL ROLE postgres');
 await db.query("SET LOCAL lock_timeout='5s'");
 await db.query("SET LOCAL statement_timeout='30s'");
 await db.query(sql.replace(/^BEGIN;/, '').replace(/COMMIT;\s*$/, ''));
 await db.query('SET LOCAL ROLE anon');
 const products = (await db.query("SELECT * FROM public.products WHERE status='approved' AND is_active=true AND banned=false ORDER BY created_at DESC LIMIT 5")).rowCount;
 const profiles = (await db.query('SELECT id FROM public.profiles LIMIT 1')).rowCount;
 if (profiles !== 0) throw Error('Anonymous profiles exposed');
 const privileges = (await db.query("SELECT has_function_privilege('anon','public.can_review_vendor_applications()','EXECUTE') AS review, has_function_privilege('anon','public.review_vendor_application(uuid,text,text)','EXECUTE') AS mutate")).rows[0];
 if (privileges.review || privileges.mutate) throw Error('Anonymous reviewer privileges exposed');
 await db.query('SET LOCAL ROLE postgres');
 if (mode === 'apply') {
   await db.query('INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES($1,$2,$3)', ['20261112090000','fix_guest_catalog_profile_policy',[sql]]);
 }
 await db.query(mode === 'apply' ? 'COMMIT' : 'ROLLBACK');
 console.log(JSON.stringify({mode, guestProductsReturned: products, guestPrivateProfilesReturned: profiles, privileges, passed: true}));
} catch(e) {
 await db.query('ROLLBACK').catch(()=>{});
 console.error(e.code || '',e.message);process.exitCode=1;
} finally { await db.end(); }
