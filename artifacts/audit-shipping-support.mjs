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
try {await db.connect();await db.query('BEGIN READ ONLY');await db.query('SET LOCAL ROLE postgres');for(const [name,sql] of Object.entries({fk:"SELECT conname,pg_get_constraintdef(oid) definition FROM pg_constraint WHERE conrelid='public.support_tickets'::regclass",triggers:"SELECT tgname,pg_get_triggerdef(oid) definition FROM pg_trigger WHERE tgrelid='public.support_tickets'::regclass AND NOT tgisinternal",admins:"SELECT user_id,role,is_active,is_suspended FROM admin_roles WHERE is_active AND NOT is_suspended LIMIT 3"}))console.log(JSON.stringify({name,rows:(await db.query(sql)).rows}));await db.query('ROLLBACK');}finally{await db.end();}