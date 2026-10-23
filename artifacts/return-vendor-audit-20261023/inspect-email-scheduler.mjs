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


try{await db.connect();await db.query('BEGIN READ ONLY');await db.query('SET LOCAL ROLE postgres');console.log(JSON.stringify({functions:(await db.query("SELECT proname,pg_get_functiondef(oid) definition FROM pg_proc WHERE proname LIKE '%return%email%'")).rows,jobs:(await db.query("SELECT jobname,schedule,active FROM cron.job WHERE jobname LIKE '%return%'")).rows,tables:(await db.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND (table_name LIKE '%return%email%' OR table_name LIKE '%return%notification%')")).rows},null,2));await db.query('ROLLBACK');}finally{await db.end();}
