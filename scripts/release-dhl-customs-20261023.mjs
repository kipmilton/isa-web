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


const mode=process.argv[2]||'rehearse',folder='artifacts/dhl-customs-20261023';
if(!['rehearse','apply'].includes(mode))throw Error('Invalid mode');
const sql=readFileSync('supabase/migrations/20261024001000_admin_international_customs.sql','utf8'),hash=createHash('sha256').update(sql).digest('hex');
const one=async(q,p)=>(await db.query(q,p)).rows[0];
try {
 await db.connect();await db.query('BEGIN');await db.query('SET LOCAL ROLE postgres');await db.query("SELECT set_config('request.jwt.claim.role','service_role',true)");
 await db.query("SET LOCAL lock_timeout='5s';SET LOCAL statement_timeout='40s'");
 if(mode==='apply'&&JSON.parse(readFileSync(`${folder}/rehearse.json`,'utf8')).hash!==hash)throw Error('Rehearsal hash mismatch');
 const before=await one('SELECT (SELECT count(*) FROM public.deliveries) deliveries,(SELECT count(*) FROM public.dhl_booking_attempts) attempts');
 await db.query(sql);
 const checks={privateWrite:!(await one("SELECT has_table_privilege('authenticated','public.dhl_customs_reviews','UPDATE') allowed")).allowed,
  serviceOnlyApproval:!(await one("SELECT has_function_privilege('authenticated','public.save_dhl_customs_review(uuid,uuid,uuid,uuid,jsonb,jsonb)','EXECUTE') allowed")).allowed};
 await db.query('SAVEPOINT fixtures');
 const o=await one(`SELECT o.* FROM public.orders o JOIN public.vendor_fulfillments f ON f.order_id=o.id WHERE o.payment_status IN ('paid','completed') AND f.acceptance='pending' AND EXISTS(SELECT 1 FROM public.delivery_payment_confirmations WHERE order_id=o.id) AND NOT EXISTS(SELECT 1 FROM public.deliveries WHERE order_id=o.id) ORDER BY o.created_at DESC LIMIT 1 FOR UPDATE OF o`);
 if(!o)throw Error('No rollback-only verified paid fixture');
 const f=await one('SELECT * FROM public.vendor_fulfillments WHERE order_id=$1 ORDER BY vendor_id LIMIT 1 FOR UPDATE',[o.id]);
 const destination={countryCode:'US',city:'Los Angeles',postalCode:'90001',street:'Rollback-only test address'};
 await db.query('DELETE FROM public.delivery_estimates WHERE order_id=$1 AND vendor_id=$2',[o.id,f.vendor_id]);
 const e=await one(`INSERT INTO public.delivery_estimates(customer_id,vendor_id,order_id,courier_provider,pricing_policy,fee_kes,currency,shipping_zone,shipping_destination,dhl_quote) VALUES($1,$2,$3,'dhl','dhl_account_rate',100,'KES','international',$4,$5) RETURNING id`,[o.user_id,f.vendor_id,o.id,destination,{sandbox:false,productCode:'P',items:[]}]);
 await db.query('UPDATE public.orders SET delivery_destination=$2 WHERE id=$1',[o.id,destination]);
 await db.query("UPDATE public.vendor_fulfillments SET acceptance='accepted',booking_state='queued' WHERE order_id=$1 AND vendor_id=$2",[o.id,f.vendor_id]);
 checks.vendorAcceptanceHeld=(await one('SELECT booking_state FROM public.vendor_fulfillments WHERE order_id=$1 AND vendor_id=$2',[o.id,f.vendor_id])).booking_state==='blocked';
 await db.query("UPDATE public.vendor_fulfillments SET booking_state='processing' WHERE order_id=$1 AND vendor_id=$2",[o.id,f.vendor_id]);
 checks.retryCannotBypass=(await one('SELECT booking_state FROM public.vendor_fulfillments WHERE order_id=$1 AND vendor_id=$2',[o.id,f.vendor_id])).booking_state==='blocked';
 const admin=await one('SELECT id FROM public.profiles WHERE public.is_admin_actor(id) LIMIT 1');if(!admin)throw Error('No admin fixture');
 await db.query('SELECT public.save_dhl_customs_review($1,$2,$3,$4,$5,NULL)',[o.id,f.vendor_id,e.id,admin.id,{draft:true}]);
 checks.draftDoesNotDispatch=(await one('SELECT booking_state FROM public.vendor_fulfillments WHERE order_id=$1 AND vendor_id=$2',[o.id,f.vendor_id])).booking_state==='blocked';
 await db.query('SELECT public.save_dhl_customs_review($1,$2,$3,$4,$5,$6)',[o.id,f.vendor_id,e.id,admin.id,{confirmed:true},{confirmed:true,incoterm:'DAP',currency:'KES',items:[]}]);
 checks.approvalQueues=(await one('SELECT booking_state FROM public.vendor_fulfillments WHERE order_id=$1 AND vendor_id=$2',[o.id,f.vendor_id])).booking_state==='queued';
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,true),set_config('request.jwt.claim.role','authenticated',true)",[o.user_id]);
 await db.query('SET LOCAL ROLE authenticated');
 checks.customerCannotRead=(await one('SELECT count(*) count FROM public.dhl_customs_reviews')).count==='0';
 await db.query('SET LOCAL ROLE postgres');
 await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[admin.id]);
 const p=await one("SELECT id,status FROM public.products WHERE status='approved' LIMIT 1");
 await db.query('SELECT public.admin_product_shipping_update($1,$2)',[p.id,{weight_kg:0.7,length_cm:20,width_cm:10,height_cm:5,customs_description:'Cotton T-shirt',hs_code:'610910',manufacturer_country:'CN'}]);
 checks.productEditorPreservesApproval=(await one('SELECT status,weight_kg FROM public.products WHERE id=$1',[p.id])).status===p.status;
 await db.query('ROLLBACK TO SAVEPOINT fixtures');
 const after=await one('SELECT (SELECT count(*) FROM public.deliveries) deliveries,(SELECT count(*) FROM public.dhl_booking_attempts) attempts');checks.noShipments=JSON.stringify(before)===JSON.stringify(after);
 if(Object.values(checks).some(x=>!x))throw Error(JSON.stringify(checks));
 if(mode==='apply')await db.query('INSERT INTO supabase_migrations.schema_migrations(version,name,statements) VALUES($1,$2,$3)',['20261024001000','admin_international_customs',[sql]]);
 await db.query(mode==='apply'?'COMMIT':'ROLLBACK');
 const report={mode,hash,checks,committed:mode==='apply'};writeFileSync(`${folder}/${mode}.json`,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}catch(e){await db.query('ROLLBACK').catch(()=>{});console.error(e.code||'',e.message);process.exitCode=1;}finally{await db.end();}
