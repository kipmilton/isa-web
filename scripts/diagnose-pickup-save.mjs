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
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 const columns=(await db.query("SELECT column_name,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='vendor_pickup_locations' ORDER BY ordinal_position")).rows;
 console.log(JSON.stringify({columns}));
 const admin=(await db.query("SELECT id FROM public.profiles WHERE public.is_admin_actor(id) LIMIT 1")).rows[0];
 const pickup=(await db.query('SELECT id,vendor_id FROM public.vendor_pickup_locations LIMIT 1')).rows[0];
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[admin.id]);await db.query('SET LOCAL ROLE authenticated');
 await db.query('SAVEPOINT fixture');
 try{
 const result=await db.query("UPDATE public.vendor_pickup_locations SET dhl_address=$2 WHERE id=$1 RETURNING id",[pickup.id,{countryCode:'KE',county:'Nairobi',city:'Nairobi',postalCode:'00100',street:'Rollback test only'}]);
 console.log(JSON.stringify({adminPostalSave:result.rowCount===1}));
 }catch(e){console.log(JSON.stringify({adminPostalSave:false,code:e.code,error:e.message}));}
 await db.query('ROLLBACK');
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code || '',e.message);process.exitCode=1;}finally{await db.end();}
