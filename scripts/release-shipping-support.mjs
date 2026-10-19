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

const mode=process.argv[2] || 'rehearse',version='20261018160000';
const sql=readFileSync(`supabase/migrations/${version}_support_ticket_admin_visibility.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
const folder='artifacts/shipping-support-20261018';
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');await db.query("SET LOCAL lock_timeout='5s'");
 if(mode==='apply') {
  const rehearsal=JSON.parse(readFileSync(`${folder}/ticket-rehearsal.json`,'utf8'));
  if(!rehearsal.passed||rehearsal.hash!==hash)throw Error('Exact rehearsal required');
 }
 if(mode!=='verify')await db.query(sql);
 if(mode==='apply') {
  await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'support_ticket_admin_visibility']);
  await db.query('COMMIT');console.log(JSON.stringify({applied:true}));
 }else{
  const customer=(await db.query("SELECT user_id FROM orders WHERE order_number='OR2610170002'")).rows[0].user_id;
  const outsider=(await db.query("SELECT user_id FROM orders WHERE user_id<>$1 LIMIT 1",[customer])).rows[0].user_id;
  const admin=(await db.query("SELECT user_id FROM admin_roles WHERE role='cto' AND is_active AND NOT is_suspended LIMIT 1")).rows[0].user_id;
  const act=async id=>{await db.query('SET LOCAL ROLE postgres');await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[id]);await db.query('SET LOCAL ROLE authenticated');};
  await act(customer);
  const ticket=(await db.query("INSERT INTO public.support_tickets(user_id,title,description,category,priority,status) VALUES($1,'ROLLED_BACK_VERIFICATION','Order help test','order','medium','open') RETURNING id",[customer])).rows[0];
  await act(outsider);if((await db.query('SELECT id FROM public.support_tickets WHERE id=$1',[ticket.id])).rowCount)throw Error('Ticket visible to another customer');
  await act(admin);if((await db.query('SELECT id FROM public.support_tickets WHERE id=$1',[ticket.id])).rowCount!==1)throw Error('Admin cannot see new ticket');
  if((await db.query("UPDATE public.support_tickets SET response='ROLLED_BACK_REPLY',status='resolved',responded_by=$2,responded_at=now() WHERE id=$1 RETURNING id",[ticket.id,admin])).rowCount!==1)throw Error('Admin cannot respond');
  await act(customer);const reply=(await db.query('SELECT response FROM public.support_tickets WHERE id=$1',[ticket.id])).rows[0];if(reply?.response!=='ROLLED_BACK_REPLY')throw Error('Customer cannot see reply');
  const parcels=(await db.query("SELECT status,driver_name IS NOT NULL has_rider,tracking_url IS NOT NULL has_link FROM public.deliveries WHERE customer_id=$1",[customer])).rows;
  if(!parcels.some(p=>p.status==='delivered'))throw Error('Actual delivered Little Cab parcel is not visible');
  await db.query('SET LOCAL ROLE postgres');const pause=(await db.query('SELECT public.vendor_acceptance_availability() result')).rows[0].result;if(!pause.paused)throw Error('Pause not preserved');
  await db.query('ROLLBACK');
  const result={passed:true,hash,customerTicketCreated:true,adminReceived:true,customerReadReply:true,otherCustomerDenied:true,customerDeliveryVisible:true,pausePreserved:true,rolledBack:true};
  writeFileSync(`${folder}/ticket-${mode==='rehearse'?'rehearsal':'verification'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
