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

const mode=process.argv[2]||'verify',folder='artifacts/order-return-reset-20261022';
const version='20261022120000';
const sql=readFileSync(`supabase/migrations/${version}_recorded_return_collections.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
const scriptHash=createHash('sha256').update(readFileSync(new URL(import.meta.url))).digest('hex');
const ids=['dcb2ee54-bfd3-4914-a57d-87f78a1514e2','45dae639-2ac9-4616-9023-05a7c5e6964c'];
const wrong='541043e1-c6b8-4760-8700-d4a7657e4db5';
const vendor='bf8cf78c-35b3-491d-aea7-d288d879f7d6';
const save=(name,value)=>writeFileSync(`${folder}/corrected-${name}.json`,JSON.stringify(value,null,2));
const one=async(q,args)=>(await db.query(q,args)).rows[0];
async function callWorker(body){
 const rows=(await db.query("SELECT name,decrypted_secret FROM vault.decrypted_secrets WHERE name IN ('delivery_project_url','little_cab_sync_secret')")).rows;
 const config=Object.fromEntries(rows.map(r=>[r.name,r.decrypted_secret]));
 if(config.delivery_project_url!=='https://cwaeldxeuqxzcohnflun.supabase.co')throw Error('Unexpected project');
 const response=await fetch(config.delivery_project_url+'/functions/v1/return-collection-worker',{method:'POST',headers:{'content-type':'application/json','x-sync-secret':config.little_cab_sync_secret},body:JSON.stringify(body),signal:AbortSignal.timeout(150000)});
 const result=await response.json();if(!response.ok)throw Error('Return worker HTTP '+response.status);return result;
}
async function verify(){
 return (await db.query(`SELECT o.order_number,o.status,o.payment_status,
  (SELECT jsonb_agg(jsonb_build_object('acceptance',f.acceptance,'booking_state',f.booking_state,'parcel_status',f.parcel_status)) FROM public.vendor_fulfillments f WHERE f.order_id=o.id) fulfillment,
  (SELECT jsonb_agg(jsonb_build_object('id',r.id,'status',r.status,'linked_status',lr.status,'collection',c.state,'trip_id',c.trip_id,'last_error',c.last_error,'wallet_amount',w.amount,'has_start_code',c.start_code IS NOT NULL,'has_end_code',c.end_code IS NOT NULL))
   FROM public.return_requests r LEFT JOIN public.order_returns lr ON lr.id=r.linked_order_return_id LEFT JOIN public.return_collections c ON c.return_id=r.id LEFT JOIN public.return_wallet_entries w ON w.return_id=r.id WHERE r.order_id=o.id) returns
  FROM public.orders o WHERE o.id=ANY($1) ORDER BY o.order_number`,[[...ids,wrong]])).rows;
}
try{
 await db.connect();await db.query('SET ROLE postgres');await db.query("SELECT set_config('request.jwt.claim.role','service_role',false)");
 await db.query("SET lock_timeout='5s'; SET statement_timeout='40s'");
 if(mode.startsWith('migration-')){
  await db.query('BEGIN');
  const applied=await one('SELECT version FROM supabase_migrations.schema_migrations WHERE version=$1',[version]);
  if(!applied)await db.query(sql);
  const checks={privateClaim:!(await one("SELECT has_function_privilege('authenticated','public.claim_return_collection(uuid)','EXECUTE') allowed")).allowed,
   receiptStillRequired:(await one("SELECT pg_get_functiondef('public.confirm_return_receipt(uuid,text)'::regprocedure) definition")).definition.includes("c.end_code IS NULL")};
  if(Object.values(checks).some(x=>!x))throw Error('Migration checks failed');
  if(mode==='migration-apply'){
   if(JSON.parse(readFileSync(`${folder}/corrected-migration-rehearse.json`,'utf8')).hash!==hash)throw Error('Matching rehearsal required');
   if(!applied)await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'recorded_return_collections']);
   await db.query('COMMIT');
  }else await db.query('ROLLBACK');
  const report={mode,hash,checks};save(mode,report);console.log(JSON.stringify(report));
 }else if(mode==='rehearse'||mode==='apply'){
  await db.query('BEGIN');
  await db.query('SELECT id FROM public.orders WHERE id=ANY($1) ORDER BY id FOR UPDATE',[[...ids,wrong]]);
  await db.query('SELECT id FROM public.profiles WHERE id=$1 FOR UPDATE',[vendor]);
  const items=(await db.query(`SELECT i.*,o.order_number,o.user_id,o.currency,o.payment_status FROM public.order_items i JOIN public.orders o ON o.id=i.order_id
   WHERE i.order_id=ANY($1) ORDER BY o.order_number`,[ids])).rows;
  if(items.length!==2||items[0].order_number!=='OR2610170001'||items[1].order_number!=='OR2610170003'||items.some(i=>i.vendor_id!==vendor||Number(i.total_price)!==700||i.quantity!==1||!['paid','completed'].includes(i.payment_status)||i.currency!=='KES'))throw Error('Exact purchased-item preconditions changed');
  if((await db.query('SELECT order_id FROM public.delivery_payment_confirmations WHERE order_id=ANY($1)',[ids])).rowCount!==2)throw Error('Verified payments required for both refunds');
  const previous=await one("SELECT snapshot FROM public.order_maintenance_audit_20261022 WHERE operation='correct_returns_OR0001_OR0003'");
  let returnIds=[];
  if(previous){returnIds=previous.snapshot.returnIds;}
  else{
   const before=await verify();
   const earnings=(await db.query('SELECT id,status,updated_at FROM public.vendor_earnings WHERE order_id=ANY($1) AND vendor_id=$2',[ids,vendor])).rows;
   const original=(await one("SELECT pg_get_functiondef('public.guard_return_request()'::regprocedure) definition")).definition;
   const scope=`(auth.role()='service_role' AND NEW.order_id IN ('${ids[0]}'::uuid,'${ids[1]}'::uuid,'${wrong}'::uuid))`;
   const transition="IF NOT ((OLD.status='pending' AND NEW.status IN ('approved','rejected')) OR (OLD.status='approved' AND NEW.status='completed')) THEN";
   let exception=original.replace('why:=public.return_block_reason(NEW.order_id,i.id);',`why:=CASE WHEN ${scope} THEN NULL ELSE public.return_block_reason(NEW.order_id,i.id) END;`)
    .replace(transition,transition.replace(' THEN',` AND NOT ${scope} THEN`))
    .replace("IF NEW.status='completed' AND NOT EXISTS(",`IF NEW.status='completed' AND NOT ${scope} AND NOT EXISTS(`);
   if(exception===original||!exception.includes('why:=CASE')||!exception.includes(`AND NOT ${scope} THEN`))throw Error('Return guard definition changed');
   await db.query(exception);
   const erroneous=await one('SELECT id,status FROM public.return_requests WHERE order_id=$1 FOR UPDATE',[wrong]);
   if(erroneous){
    if(await one('SELECT return_id FROM public.return_wallet_entries WHERE return_id=$1',[erroneous.id]))throw Error('Wrong-order refund requires separate reconciliation');
    await db.query("UPDATE public.return_requests SET status='rejected',admin_notes='Operator corrected the order number to OR2610170001. Do not dispatch this return. Prior POST returned HTTP 500 without a trip ID; carrier reconciliation remains necessary.' WHERE id=$1",[erroneous.id]);
    await db.query("UPDATE public.return_collections SET state='needs_review',last_error='Wrong order corrected by operator; do not retry. Original courier request returned HTTP 500 with no trip ID. Reconcile with LittleCab.',updated_at=now() WHERE return_id=$1",[erroneous.id]);
   }
   for(const item of items){
    let r=await one('SELECT id,status FROM public.return_requests WHERE order_id=$1 AND order_item_id=$2 FOR UPDATE',[item.order_id,item.id]);
    if(!r){
     r=await one(`INSERT INTO public.return_requests(order_id,user_id,product_id,vendor_id,order_item_id,reason,message,return_type,status,admin_notes)
      VALUES($1,$2,$3,$4,$5,'Operator-authorized returned order','Operator requested completed return and immediate wallet settlement on 22 October 2026.','refund','pending',$6) RETURNING id,status`,
      [item.order_id,item.user_id,item.product_id,item.vendor_id,item.id,item.order_number==='OR2610170001'?'Completed return recorded by operator; book physical return collection separately. KSh 700 wallet refund authorized now.':'Completed return recorded by operator. No courier collection requested. KSh 700 wallet refund authorized now.']);
    }
    if(!['pending','approved','completed'].includes(r.status))throw Error('Existing target return needs reconciliation');
    if(item.order_number==='OR2610170001'){
     if(r.status==='pending')await db.query("UPDATE public.return_requests SET status='approved' WHERE id=$1",[r.id]);
     if(!await one('SELECT return_id FROM public.return_collections WHERE return_id=$1',[r.id]))throw Error('Physical return collection was not queued');
     await db.query(`UPDATE public.return_collections SET route=route||'{"recorded_return":true,"refund_authorized_before_receipt":true}'::jsonb WHERE return_id=$1`,[r.id]);
    }else if(await one('SELECT return_id FROM public.return_collections WHERE return_id=$1',[r.id]))throw Error('OR2610170003 must not have a courier collection');
    await db.query("UPDATE public.return_requests SET status='completed',processed_at=now() WHERE id=$1 AND status<>'completed'",[r.id]);
    await db.query(`INSERT INTO public.return_wallet_entries(return_id,order_id,vendor_id,customer_id,amount,currency) VALUES($1,$2,$3,$4,$5,'KES') ON CONFLICT(return_id) DO NOTHING`,[r.id,item.order_id,item.vendor_id,item.user_id,item.total_price]);
    const credit=await one('SELECT amount,vendor_id,customer_id FROM public.return_wallet_entries WHERE return_id=$1',[r.id]);
    if(Number(credit.amount)!==700||credit.vendor_id!==vendor||credit.customer_id!==item.user_id)throw Error('Wallet entry mismatch');
    returnIds.push(r.id);
   }
   await db.query(original);
   if((await one("SELECT pg_get_functiondef('public.guard_return_request()'::regprocedure) definition")).definition!==original)throw Error('Normal return policy was not restored');
   // Preserve earning rows; the wallet ledger itself accounts for the authorized deductions.
   for(const e of earnings)await db.query('UPDATE public.vendor_earnings SET status=$2,updated_at=$3 WHERE id=$1',[e.id,e.status,e.updated_at]);
   await db.query("UPDATE public.orders SET status='delivered',updated_at=now() WHERE id=ANY($1)",[ids]);
   await db.query("UPDATE public.vendor_fulfillments SET acceptance='accepted',booking_state='booked',parcel_status='delivered',lease_until=NULL,last_error=NULL,updated_at=now() WHERE order_id=ANY($1)",[ids]);
   await db.query(`INSERT INTO public.order_maintenance_audit_20261022(operation,order_id,note,snapshot) VALUES('correct_returns_OR0001_OR0003',$1,$2,$3)`,
    [ids[0],'Operator corrected return targets, explicitly authorized both KSh 700 refunds now, and requested a physical return ride for OR2610170001 only.',{before,returnIds,totalWalletCredit:1400,vendorDeduction:1400,normalGuardRestored:true}]);
  }
  const orders=await verify();
  const targets=orders.filter(o=>['OR2610170001','OR2610170003'].includes(o.order_number));
  if(targets.length!==2||targets.some(o=>o.status!=='delivered'||o.returns?.length!==1||o.returns[0].status!=='completed'||o.returns[0].linked_status!=='completed'||Number(o.returns[0].wallet_amount)!==700))throw Error('Completed-return verification failed');
  if(targets.find(o=>o.order_number==='OR2610170003').returns[0].collection!==null)throw Error('Unrequested courier collection found');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[vendor]);
  const visible=(await one('SELECT public.return_collection_list() rows')).rows.filter(r=>returnIds.includes(r.return_id));
  if(visible.length!==2||visible.some(r=>r.status!=='completed'))throw Error('Both returns must be visible to the owning vendor');
  const report={mode,hash,scriptHash,returnIds,totalWalletCredit:1400,vendorDeduction:1400,vendorVisible:visible.map(r=>({order_number:r.order_number,status:r.status,collection_state:r.collection_state,refund_amount:r.refund_amount})),orders};
  if(mode==='apply'){
   const proof=JSON.parse(readFileSync(`${folder}/corrected-rehearse.json`,'utf8'));if(proof.hash!==hash||proof.scriptHash!==scriptHash)throw Error('Exact corrected-operation rehearsal required');
   await db.query('COMMIT');
  }else await db.query('ROLLBACK');
  save(mode,report);console.log(JSON.stringify(report));
 }else if(mode==='dispatch'){
  const report=JSON.parse(readFileSync(`${folder}/corrected-apply.json`,'utf8'));
  const result=await callWorker({returnId:report.returnIds[0]});
  const value={result,orders:await verify()};save('dispatch',value);console.log(JSON.stringify(value));
 }else if(mode==='verify'){
  const value={orders:await verify()};save('verification',value);console.log(JSON.stringify(value));
 }else throw Error('Unknown mode');
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message,e.where||'');process.exitCode=1;}
finally{await db.end();}

