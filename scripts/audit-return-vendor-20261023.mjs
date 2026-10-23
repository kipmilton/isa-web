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


try{
 await db.connect();await db.query('BEGIN READ ONLY');await db.query('SET LOCAL ROLE postgres');
 const cron=(await db.query("SELECT jobname,schedule,active FROM cron.job WHERE jobname LIKE '%return%' OR command LIKE '%return-collection-worker%' OR command LIKE '%website-order-worker%' ORDER BY jobname")).rows;
 const emails=(await db.query("SELECT template,count(*) count FROM public.email_logs WHERE template LIKE '%return%' OR template IN ('vendor_rider_assigned','customer_rider_on_way') GROUP BY template ORDER BY template")).rows;
 const functions=(await db.query("SELECT proname,pg_get_functiondef(oid) definition FROM pg_proc WHERE oid IN ('public.return_collection_list()'::regprocedure,'public.confirm_return_receipt(uuid,text)'::regprocedure)")).rows;
 const returns=(await db.query(`SELECT r.id,r.user_id,r.vendor_id,o.order_number,r.status,c.courier_provider,c.state,c.parcel_status,c.start_code IS NOT NULL has_start_code,c.end_code IS NOT NULL has_end_code,c.received_at IS NOT NULL received,w.amount refunded_amount
 FROM public.return_requests r JOIN public.orders o ON o.id=r.order_id LEFT JOIN public.return_collections c ON c.return_id=r.id LEFT JOIN public.return_wallet_entries w ON w.return_id=r.id ORDER BY r.created_at DESC LIMIT 15`)).rows;
 const codes=[];for(const r of returns.filter(r=>r.has_start_code||r.has_end_code)){
  for(const [role,actor] of [['customer',r.user_id],['vendor',r.vendor_id]]){
   await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[actor]);
   const rows=(await db.query('SELECT public.return_collection_list() rows')).rows[0].rows;
   const row=rows.find(x=>x.return_id===r.id);codes.push({order:r.order_number,role,startVisible:!!row?.start_code,endVisible:!!row?.end_code,canReceive:!!row?.can_receive,received:r.received});
  }
 }
 await db.query('ROLLBACK');
 const checks={activeReturnWorker:cron.some(r=>r.active&&r.jobname.includes('return')),customerNeverSeesEnd:codes.filter(r=>r.role==='customer').every(r=>!r.endVisible),vendorEndRequiresReceipt:codes.filter(r=>r.role==='vendor').every(r=>!r.endVisible||r.received)};
 const report={cron,emails,returns:returns.map(({id,user_id,vendor_id,...r})=>r),codes,checks,definitions:functions};
 mkdirSync('artifacts/return-vendor-audit-20261023',{recursive:true});writeFileSync('artifacts/return-vendor-audit-20261023/before.json',JSON.stringify(report,null,2));console.log(JSON.stringify({...report,definitions:undefined},null,2));
}catch(e){console.error(e.message);process.exitCode=1;}finally{await db.end();}


