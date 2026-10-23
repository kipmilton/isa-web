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


try{await db.connect();await db.query('BEGIN READ ONLY');await db.query('SET LOCAL ROLE postgres');const jobs=(await db.query('SELECT event_status,status,count(*) count FROM public.return_notification_jobs GROUP BY event_status,status ORDER BY event_status,status')).rows;const logs=(await db.query("SELECT count(*) count FROM public.email_logs WHERE template='generic_notification' AND variables->>'dedup_key' LIKE 'return-%'")).rows[0];const configured=(await db.query("SELECT EXISTS(SELECT 1 FROM vault.decrypted_secrets WHERE name='return_email_worker_secret') configured")).rows[0];await db.query('ROLLBACK');console.log(JSON.stringify({jobs,returnEmails:logs.count,...configured},null,2));}finally{await db.end();}
