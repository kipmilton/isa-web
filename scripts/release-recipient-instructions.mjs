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

const version='20261018130000', mode=process.argv[2] || 'rehearse';
const sql=readFileSync(`supabase/migrations/${version}_recipient_and_private_order_instructions.sql`,'utf8');
const hash=createHash('sha256').update(sql).digest('hex');
const folder='artifacts/recipient-instructions-20261018';
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');
 await db.query("SET LOCAL lock_timeout='5s'");await db.query("SET LOCAL statement_timeout='30s'");
 if(mode==='apply') {
  const rehearsal=JSON.parse(readFileSync(`${folder}/migration-rehearsal.json`,'utf8'));
  if(rehearsal.hash!==hash || !rehearsal.passed)throw Error('Exact migration rehearsal required');
 }
 if(mode==='rehearse')writeFileSync(`${folder}/vendor-orders-safe-before.sql`,(await db.query("SELECT pg_get_functiondef('public.vendor_orders_safe()'::regprocedure) definition")).rows[0].definition);
 if(mode!=='verify')await db.query(sql);
 const pause=(await db.query('SELECT public.vendor_acceptance_availability() result')).rows[0].result;
 if(pause.canAccept || !pause.paused)throw Error('Test pause must remain enabled');
 if(mode==='apply') {
  await db.query('INSERT INTO supabase_migrations.schema_migrations(version,statements,name) VALUES($1,$2,$3)',[version,[sql],'recipient_and_private_order_instructions']);
  await db.query("NOTIFY pgrst, 'reload schema'");
  await db.query('COMMIT');console.log(JSON.stringify({mode,applied:true,pausePreserved:true}));
 } else {
  const fixture=(await db.query(`SELECT o.id,o.user_id,i.vendor_id FROM public.orders o JOIN public.order_items i ON i.order_id=o.id WHERE o.order_number='OR2610170002' LIMIT 1`)).rows[0];
  if(!fixture)throw Error('Existing test order missing');
  await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
  await db.query("UPDATE public.orders SET recipient_name='Recipient verification fixture',delivery_instructions='PRIVATE_COURIER_ONLY_0712345678',packaging_instructions='VENDOR_PACKAGING_ONLY_WRAP' WHERE id=$1",[fixture.id]);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[fixture.vendor_id]);
  await db.query('SET LOCAL ROLE authenticated');
  const orders=(await db.query('SELECT public.vendor_orders_safe() result')).rows[0].result;
  const order=orders.find(o=>o.id===fixture.id);
  if(!order || order.recipient_name!=='Recipient verification fixture' || order.customer_name!==order.recipient_name)throw Error('Edited recipient not visible');
  if(order.packaging_instructions!=='VENDOR_PACKAGING_ONLY_WRAP' || order.packaging_guidelines!==order.packaging_instructions)throw Error('Packaging instructions not visible');
  if(!order.pickup_location?.address)throw Error('Saved pickup address unavailable');
  if(order.delivery_fee!==0 || order.shipping_amount!==0)throw Error('Vendor delivery fee must be zero');
  for(const key of ['customer_phone','customer_email','delivery_instructions','shipping_address','delivery_location_address','notes'])if(key in order)throw Error('Private field in vendor DTO: '+key);
  if(JSON.stringify(order).includes('PRIVATE_COURIER_ONLY'))throw Error('Courier instruction leak');
  if(order.items.some(i=>i.vendor_id!==fixture.vendor_id))throw Error('Other vendor items leaked');
  await db.query('SET LOCAL ROLE postgres');
  await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
  await db.query('UPDATE public.orders SET recipient_name=NULL,packaging_instructions=NULL WHERE id=$1',[fixture.id]);
  const expected=(await db.query("SELECT btrim(concat_ws(' ',first_name,last_name)) name FROM public.profiles WHERE id=$1",[fixture.user_id])).rows[0].name;
  await db.query("SELECT set_config('request.jwt.claim.role','authenticated',true)");await db.query('SET LOCAL ROLE authenticated');
  const legacy=(await db.query('SELECT public.vendor_orders_safe() result')).rows[0].result.find(o=>o.id===fixture.id);
  if(legacy.recipient_name!==expected)throw Error('Legacy account name fallback failed');
  await db.query('ROLLBACK');
  const result={mode,passed:true,hash,editedRecipientVisible:true,legacyNameFallback:true,packagingSeparated:true,privateFieldsExcluded:true,savedPickupVisible:true,vendorFeeZero:true,pausePreserved:true,rolledBack:true};
  writeFileSync(`${folder}/migration-${mode==='rehearse'?'rehearsal':'verification'}.json`,JSON.stringify(result,null,2));console.log(JSON.stringify(result));
 }
}catch(error){await db.query('ROLLBACK').catch(()=>{});console.error(error.code||'',error.message);process.exitCode=1;}finally{await db.end();}
