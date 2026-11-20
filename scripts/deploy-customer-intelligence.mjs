// Default is READ ONLY. --apply performs only the single reviewed follow-up migration.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import pg from 'pg';
const mobile='C:/Users/Milton/Desktop/ISA-APP04/ISA-APP01';
const version='20261115090000',name='customer_intelligence';
const file=`supabase/migrations/${version}_${name}.sql`;
const sql=readFileSync(file,'utf8').replaceAll('\r\n','\n');
if(readFileSync(`${mobile}/supabase/.temp/project-ref`,'utf8').trim()!=='cwaeldxeuqxzcohnflun')throw Error('Unexpected linked project');
if(readFileSync(`${mobile}/${file}`,'utf8').replaceAll('\r\n','\n')!==sql)throw Error('Website/mobile migration copies differ');
let db;
try{
 const raw=execFileSync('supabase.exe',['db','dump','--linked','--schema','public','--dry-run'],{cwd:mobile,encoding:'utf8',stdio:['ignore','pipe','pipe']});
 const settings={};for(const line of raw.split(/\r?\n/)){const m=line.match(/^export (PGHOST|PGPORT|PGUSER|PGPASSWORD|PGDATABASE)=(.*)$/);if(m)settings[m[1]]=m[2].replace(/^['"]|['"]$/g,'');}
 db=new pg.Client({host:settings.PGHOST,port:Number(settings.PGPORT),user:settings.PGUSER,password:settings.PGPASSWORD,database:settings.PGDATABASE,
  connectionTimeoutMillis:15000,ssl:{rejectUnauthorized:true,ca:readFileSync(`${mobile}/prod-ca-2021.crt`,'utf8')}});
 await db.connect();
 const applied=(await db.query('SELECT version FROM supabase_migrations.schema_migrations WHERE version=$1',[version])).rows.length>0;
 const exists=(await db.query("SELECT to_regprocedure('public.ingest_myplug_activity(jsonb,uuid,text,boolean)') IS NOT NULL present")).rows[0].present;
 console.log(JSON.stringify({project:'cwaeldxeuqxzcohnflun',version,applied,functionPresent:exists,sha256:createHash('sha256').update(sql).digest('hex')}));
 if(!process.argv.includes('--apply'))process.exitCode=applied&&exists?0:2;
 else if(applied||exists){if(!applied||!exists)throw Error('Partial deployment detected; reconcile before applying');console.log('Already applied; no changes made.');}
 else{
  const base=(await db.query("SELECT to_regclass('public.myplug_analytics_events') IS NOT NULL present")).rows[0].present;
  if(!base)throw Error('Base analytics migration is required');
  const body=sql.replace(/^([\s\S]*?)BEGIN;\s*/,'').replace(/COMMIT;\s*$/,'');
  await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');await db.query("SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='120s'");
  await db.query(body);
  await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],name]);
  await db.query('COMMIT');console.log('Applied the single follow-up migration and recorded its ledger entry.');
 }
}catch(error){if(db)await db.query('ROLLBACK').catch(()=>{});console.error(String(error.message).replace(/postgres(?:ql)?:\/\/\S+/g,'[redacted database URL]'));process.exitCode=1;}
finally{if(db)await db.end();}
