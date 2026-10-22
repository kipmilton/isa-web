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

const query= db.query.bind(db);
db.query=async (...args)=>{try{return await query(...args);}catch(e){
 if(e.position&&typeof args[0]==='string'){const n=Number(e.position);console.error('SQL context:',args[0].slice(Math.max(0,n-100),n+100));}
 throw e;
}};
const mode=process.argv[2] || 'verify';
const folder='artifacts/order-return-reset-20261022';
const returnOrder='541043e1-c6b8-4760-8700-d4a7657e4db5';
const resetOrder='45dae639-2ac9-4616-9023-05a7c5e6964c';
const resetDelivery='bae679af-1322-4699-8539-5d45f9aeb2f2';
const returnItem='7b69703d-dbd3-465d-98b3-e73fc1dd21e3';
const version='20261022100000';
const sql=readFileSync(`supabase/migrations/${version}_return_receipt_settlement.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
const save=(name,value)=>{mkdirSync(folder,{recursive:true});writeFileSync(`${folder}/${name}.json`,JSON.stringify(value,null,2));};
const one=async(query,args)=>(await db.query(query,args)).rows[0];
async function worker(name,body){
 const config=(await db.query("SELECT name,decrypted_secret FROM vault.decrypted_secrets WHERE name IN ('delivery_project_url','little_cab_sync_secret')")).rows;
 const values=Object.fromEntries(config.map(r=>[r.name,r.decrypted_secret]));
 if(values.delivery_project_url!=='https://cwaeldxeuqxzcohnflun.supabase.co')throw Error('Unexpected worker project');
 const response=await fetch(values.delivery_project_url+'/functions/v1/'+name,{method:'POST',headers:{'content-type':'application/json','x-sync-secret':values.little_cab_sync_secret},body:JSON.stringify(body),signal:AbortSignal.timeout(150000)});
 const result=await response.json();if(!response.ok)throw Error(`${name} HTTP ${response.status}: ${result.error || 'failed'}`);
 return result;
}
async function verify(){return (await db.query(`SELECT o.order_number,o.status,o.payment_status,
 (SELECT jsonb_agg(jsonb_build_object('acceptance',f.acceptance,'booking_state',f.booking_state,'parcel_status',f.parcel_status,'attempt_id',f.attempt_id)) FROM public.vendor_fulfillments f WHERE f.order_id=o.id) fulfillments,
 (SELECT jsonb_agg(jsonb_build_object('id',d.id,'status',d.status,'trip_id',d.little_cab_trip_id)) FROM public.deliveries d WHERE d.order_id=o.id) deliveries,
 (SELECT jsonb_agg(jsonb_build_object('return_id',r.id,'status',r.status,'state',c.state,'trip_id',c.trip_id,'last_error',c.last_error,'has_start_code',c.start_code IS NOT NULL,'has_end_code',c.end_code IS NOT NULL,'wallet_amount',w.amount)) FROM public.return_requests r LEFT JOIN public.return_collections c ON c.return_id=r.id LEFT JOIN public.return_wallet_entries w ON w.return_id=r.id WHERE r.order_id=o.id) returns
 FROM public.orders o WHERE o.id=ANY($1) ORDER BY o.order_number`,[[returnOrder,resetOrder]])).rows;}
try {
 await db.connect();await db.query('SET ROLE postgres');
 await db.query("SELECT set_config('request.jwt.claim.role','service_role',false)");
 await db.query("SET lock_timeout='5s'; SET statement_timeout='40s'");
 if(mode.startsWith('migration-')){
  await db.query('BEGIN');
  const applied=await one('SELECT version FROM supabase_migrations.schema_migrations WHERE version=$1',[version]);
  if(!applied)await db.query(sql);
  const checks={privateCollections:!(await one("SELECT has_table_privilege('authenticated','return_collections','SELECT') allowed")).allowed,
   targetedClaimPrivate:!(await one("SELECT has_function_privilege('authenticated','public.claim_return_collection(uuid)','EXECUTE') allowed")).allowed,
   receiptDeferred:(await one("SELECT pg_get_functiondef('public.queue_approved_return()'::regprocedure) definition")).definition.includes('return_wallet_entries')===false};
  if(Object.values(checks).some(v=>!v))throw Error('Migration safety checks failed');
  if(mode==='migration-apply'){
   if(JSON.parse(readFileSync(`${folder}/migration-rehearse.json`,'utf8')).hash!==hash)throw Error('Matching migration rehearsal required');
   if(!applied)await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'return_receipt_settlement']);
   await db.query('COMMIT');
  }else await db.query('ROLLBACK');
  const report={mode,hash,checks};save(mode,report);console.log(JSON.stringify(report));
 }else if(mode==='inspect-courier'){
  const cancelled=await worker('return-collection-worker',{inspectDeliveryId:resetDelivery});
  const outbound=await worker('return-collection-worker',{inspectDeliveryId:'41c35adf-82c7-4c71-9a25-836a2c41d5f1'});
  const dispatch=await worker('little-cab-worker',{inspect:true});
  const report={cancelled,outbound,dispatch,checkedAt:new Date().toISOString()};save(mode,report);console.log(JSON.stringify(report));
 }else if(mode==='orders-rehearse'||mode==='orders-apply'){
  const proof=JSON.parse(readFileSync(`${folder}/inspect-courier.json`,'utf8'));
  if(proof.cancelled.deliveryId!==resetDelivery||!['cancelled','delivered','delivery_failed'].includes(proof.cancelled.status)||proof.outbound.status!=='delivered')throw Error('Carrier must confirm the old redispatch trip is terminal and the return outbound trip delivered');
  if(Date.now()-Date.parse(proof.checkedAt)>15*60000)throw Error('Fresh courier inspection required');
  if(!proof.dispatch.dispatchEnabled||!proof.dispatch.liveConfirmed||proof.dispatch.vehicle==='TESTING'||!proof.dispatch.configured)throw Error('Live dispatch configuration required');
  await db.query('BEGIN');
  await db.query('SELECT id FROM orders WHERE id=ANY($1) ORDER BY id FOR UPDATE',[[returnOrder,resetOrder]]);
  const ro=await one('SELECT * FROM orders WHERE id=$1',[returnOrder]);
  const so=await one('SELECT * FROM orders WHERE id=$1',[resetOrder]);
  if(ro.order_number!=='OR2610170002'||ro.status!=='delivered'||so.order_number!=='OR2610170003'||!['paid','awaiting_vendor_acceptance'].includes(so.status))throw Error('Order precondition changed');
  const paid=(await db.query('SELECT order_id FROM delivery_payment_confirmations WHERE order_id=ANY($1)',[[returnOrder,resetOrder]])).rowCount;
  if(paid!==2||![ro.payment_status,so.payment_status].every(s=>['paid','completed'].includes(s)))throw Error('Both orders require existing verified payment');
  await db.query(`CREATE TABLE IF NOT EXISTS public.order_maintenance_audit_20261022 (
   operation text PRIMARY KEY,order_id uuid NOT NULL REFERENCES orders(id),note text NOT NULL,snapshot jsonb NOT NULL,
   db_actor text NOT NULL DEFAULT session_user,created_at timestamptz NOT NULL DEFAULT now());
   ALTER TABLE public.order_maintenance_audit_20261022 ENABLE ROW LEVEL SECURITY;
   REVOKE ALL ON public.order_maintenance_audit_20261022 FROM PUBLIC,anon,authenticated;
   GRANT ALL ON public.order_maintenance_audit_20261022 TO service_role;`);
  const existing=await one('SELECT id,status FROM return_requests WHERE order_id=$1 AND order_item_id=$2',[returnOrder,returnItem]);
  let returnId=existing?.id;
  if(!existing){
   const original=(await one("SELECT pg_get_functiondef('public.return_block_reason(uuid,uuid)'::regprocedure) definition")).definition;
   const scoped=`(auth.role()='service_role' AND p_order='${returnOrder}'::uuid AND p_item='${returnItem}'::uuid)`;
   let exception=original.replace('IF p.return_eligible IS NOT TRUE THEN',`IF p.return_eligible IS NOT TRUE AND NOT ${scoped} THEN`)
    .replace("IF now() >= received + interval '24 hours' THEN",`IF now() >= received + interval '24 hours' AND NOT ${scoped} THEN`);
   if(exception===original||!exception.includes(`AND NOT ${scoped}`))throw Error('Return validation definition changed');
   // The exception exists only inside this transaction and only for this exact item.
   // Payment, ownership, delivered status, completion time, and duplicate checks remain intact.
   await db.query(exception);
   returnId=(await one(`INSERT INTO return_requests(order_id,user_id,product_id,vendor_id,order_item_id,reason,message,return_type,status,admin_notes)
    SELECT o.id,o.user_id,i.product_id,i.vendor_id,i.id,'Support-authorized return',
    'Return collection requested by the operator on 22 October 2026.','refund','pending',
    'Operator explicitly requested return of OR2610170002; support exception for item eligibility and expired return window. Refund only after vendor receipt.'
    FROM orders o JOIN order_items i ON i.order_id=o.id WHERE o.id=$1 AND i.id=$2 RETURNING id`,[returnOrder,returnItem])).id;
   await db.query(original);
   if((await one("SELECT pg_get_functiondef('public.return_block_reason(uuid,uuid)'::regprocedure) definition")).definition!==original)throw Error('Return policy restoration failed');
   await db.query(`INSERT INTO order_maintenance_audit_20261022(operation,order_id,note,snapshot) VALUES('return_OR2610170002',$1,$2,$3)`,[returnOrder,'Operator requested a one-item eligibility/window support exception; normal policy restored before commit.',{returnId,itemId:returnItem,originalStatus:ro.status,receiptRefundAmount:705}]);
  }else if(!['pending','approved'].includes(existing.status))throw Error('Existing return needs reconciliation');
  await db.query("UPDATE return_requests SET status='approved' WHERE id=$1 AND status='pending'",[returnId]);
  const collection=await one('SELECT return_id,state,trip_id FROM return_collections WHERE return_id=$1',[returnId]);
  if(!collection)throw Error('Approval did not queue collection');
  if(await one('SELECT return_id FROM return_wallet_entries WHERE return_id=$1',[returnId]))throw Error('Wallet must not be credited before receipt');
  const priorReset=await one("SELECT operation FROM order_maintenance_audit_20261022 WHERE operation='reset_OR2610170003'");
  if(!priorReset){
   const d=await one('SELECT * FROM deliveries WHERE id=$1 AND order_id=$2 FOR UPDATE',[resetDelivery,resetOrder]);
   if(!d||d.status!=='cancelled'||d.little_cab_trip_id!==proof.cancelled.tripId)throw Error('Only the confirmed cancelled trip may be archived');
   const f=await one('SELECT * FROM vendor_fulfillments WHERE order_id=$1 AND vendor_id=$2 FOR UPDATE',[resetOrder,d.vendor_id]);
   if(f.booking_state!=='booked'||f.parcel_status!=='cancelled')throw Error('Fulfillment changed');
   const snapshot={order:so,delivery:d,fulfillment:f,children:{}};
   for(const table of ['delivery_events','delivery_status_history','delivery_handover','delivery_rider_email_jobs'])snapshot.children[table]=(await db.query(`SELECT * FROM public.${table} WHERE delivery_id=$1`,[d.id])).rows;
   await db.query(`INSERT INTO order_maintenance_audit_20261022(operation,order_id,note,snapshot) VALUES('reset_OR2610170003',$1,$2,$3)`,[resetOrder,'Operator requested awaiting vendor acceptance and a fresh booking after acceptance. Prior cancelled trip and all dependent records archived.',snapshot]);
   await db.query('DELETE FROM deliveries WHERE id=$1 AND status=$2',[d.id,'cancelled']);
   await db.query(`UPDATE vendor_fulfillments SET acceptance='pending',booking_state='awaiting_acceptance',parcel_status='awaiting_vendor_acceptance',accepted_at=NULL,
    attempts=0,attempt_id=NULL,lease_until=NULL,last_error=NULL,next_attempt_at=now(),updated_at=now() WHERE order_id=$1 AND vendor_id=$2`,[resetOrder,d.vendor_id]);
   await db.query("UPDATE orders SET status='awaiting_vendor_acceptance',vendor_accepted_at=NULL,updated_at=now() WHERE id=$1",[resetOrder]);
  }
  const report={mode,hash,returnId,collection,orders:await verify()};
  if(mode==='orders-apply'){
   if(JSON.parse(readFileSync(`${folder}/orders-rehearse.json`,'utf8')).hash!==hash)throw Error('Matching order rehearsal required');
   await db.query('COMMIT');
  }else await db.query('ROLLBACK');
  save(mode,report);console.log(JSON.stringify(report));
 }else if(mode==='dispatch-return'){
  const applied=JSON.parse(readFileSync(`${folder}/orders-apply.json`,'utf8'));
  const result=await worker('return-collection-worker',{returnId:applied.returnId});
  const report={result,orders:await verify()};save(mode,report);console.log(JSON.stringify(report));
 }else if(mode==='verify'){
  const report={orders:await verify()};save('verification',report);console.log(JSON.stringify(report));
 }else throw Error('Unknown operation mode');
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message,e.where||'',e.position||'');process.exitCode=1;}
finally{await db.end();}
