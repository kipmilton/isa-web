import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

test('shared customer intelligence: SQL security, identity, filters, ranking and purchase attribution', async t => {
 const db=new PGlite();
 const user=randomUUID(),other=randomUUID(),admin=randomUUID(),vendor=randomUUID(),vendor2=randomUUID();
 const install=randomUUID(),secret=randomUUID(),install2=randomUUID(),secret2=randomUUID();
 let products=[],batch,checkout,cartEvent;
 const q=async(sql,args=[]) => (await db.query(sql,args)).rows;
 const as=async(role,uid=null)=>{await db.exec('RESET ROLE');await q("SELECT set_config('request.jwt.claim.sub',$1,false)",[uid||'']);await q("SELECT set_config('request.jwt.claim.role',$1,false)",[role]);await db.exec('SET ROLE '+role);};
 const event=(name,properties={},platform='web')=>({event_id:randomUUID(),session_id:randomUUID(),occurred_at:new Date().toISOString(),event_name:name,platform,properties});
 const ingest=async(events,id=install,proof=secret)=> (await q('SELECT public.ingest_myplug_activity($1::jsonb,$2,$3,true) response',[JSON.stringify(events),id,proof]))[0].response;
 const recommend=async(id=install,proof=secret,platform='web',consent=true)=> (await q('SELECT public.get_myplug_recommendations($1,$2,$3,$4,10,NULL) response',[platform,id,proof,consent]))[0].response;
 const report=async(platform='all',customer=null)=> (await q("SELECT public.admin_myplug_customer_intelligence(now()-interval '30 days',now()+interval '1 minute',$1,$2,0) response",[platform,customer]))[0].response;
 try {
  await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role; CREATE SCHEMA auth;
   CREATE TABLE auth.users(id uuid PRIMARY KEY);
   CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
   GRANT USAGE ON SCHEMA auth TO anon,authenticated,service_role;
   CREATE TABLE public.test_admins(id uuid PRIMARY KEY);
   CREATE FUNCTION public.get_effective_admin_role(uuid) RETURNS text LANGUAGE sql SECURITY DEFINER AS $$ SELECT 'cto'::text FROM public.test_admins WHERE id=$1 $$;
   CREATE TABLE public.orders(id uuid PRIMARY KEY,user_id uuid,payment_status text);
   CREATE TABLE public.profiles(id uuid PRIMARY KEY,first_name text,last_name text,status text DEFAULT 'approved',vendor_account_status text DEFAULT 'active',is_temp_offline boolean DEFAULT false,is_suspended boolean DEFAULT false);
   CREATE TABLE public.products(id uuid PRIMARY KEY,vendor_id uuid,name text,main_category text,category text,price numeric DEFAULT 100,currency text DEFAULT 'KES',is_active boolean DEFAULT true,status text DEFAULT 'approved',banned boolean DEFAULT false,stock_quantity integer DEFAULT 10,created_at timestamptz DEFAULT now(),temp_offline_hidden boolean DEFAULT false);
   CREATE TABLE public.order_items(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),order_id uuid,product_id uuid,quantity integer);
   CREATE TABLE public.user_consent(user_id uuid,consent_type text,consent_given boolean,UNIQUE(user_id,consent_type));
   CREATE TABLE public.conversations(id uuid PRIMARY KEY,user_id uuid);
   CREATE TABLE public.user_product_interactions(id uuid,user_id uuid,product_id uuid);
   CREATE TABLE public.shopper_events(id uuid DEFAULT gen_random_uuid(),user_id uuid,session_id uuid,event_type text,product_id uuid,category_id text,metadata jsonb);
   CREATE TABLE public.recommendation_events(id uuid,user_id uuid);
   CREATE TABLE public.recommendation_sessions(id uuid,user_id uuid,query text,intent jsonb,ranking_metadata jsonb);
   GRANT ALL ON public.shopper_events,public.recommendation_events,public.user_product_interactions TO anon,authenticated;
   ALTER TABLE public.shopper_events ENABLE ROW LEVEL SECURITY;
   CREATE POLICY old_open ON public.shopper_events FOR ALL USING(true) WITH CHECK(true);`);
  for(const id of [user,other,admin,vendor,vendor2]){await q('INSERT INTO auth.users VALUES($1)',[id]);await q("INSERT INTO public.profiles(id,first_name,last_name) VALUES($1,'Test','Customer')",[id]);}
  await q('INSERT INTO public.test_admins VALUES($1)',[admin]);
  await q("INSERT INTO public.user_consent VALUES($1,'analytics',true)",[user]);
  await q("INSERT INTO public.recommendation_sessions VALUES($1,$2,'private chat password','{\"message\":\"private\"}','{\"prompt\":\"private\"}')",[randomUUID(),user]);
  for(let i=0;i<18;i++){
   const id=randomUUID(),cat=i<9?'Electronics':'Fashion';products.push({id,cat});
   await q('INSERT INTO public.products(id,vendor_id,name,main_category,category) VALUES($1,$2,$3,$4,$4)',[id,i%2?vendor:vendor2,cat+' '+i,cat]);
  }
  await db.exec(readFileSync('supabase/migrations/20261114090000_myplug_analytics.sql','utf8'));
  await db.exec(readFileSync('supabase/migrations/20261115090000_customer_intelligence.sql','utf8'));

  await t.test('migration strips legacy private recommendation text and removes broad vendor/anonymous access',async()=>{
   const rows=await q('SELECT query,intent,ranking_metadata FROM public.recommendation_sessions');assert.equal(rows[0].query,null);assert.deepEqual(rows[0].intent,{});
   await as('anon');await assert.rejects(q('INSERT INTO public.shopper_events(user_id) VALUES($1)',[user]),/permission denied/);
   await assert.rejects(q('SELECT * FROM public.myplug_analytics_installations'),/permission denied/);
   await as('authenticated',vendor);assert.equal((await q('SELECT * FROM public.recommendation_sessions')).length,0);
   await as('postgres');await q("INSERT INTO public.recommendation_sessions VALUES($1,$2,'another private prompt','{\"secret\":\"private\"}','{\"prompt\":\"private\"}')",[randomUUID(),user]);
   assert.ok((await q('SELECT query,intent FROM public.recommendation_sessions')).every(r=>r.query===null&&Object.keys(r.intent).length===0));
  });
  await t.test('anonymous history requires a capability and links only to its first authenticated account',async()=>{
   await as('anon');const e=event('search',{search_term:'linen',result_count:1},'ios');assert.equal((await ingest([e])).accepted.length,1);
   await as('authenticated',user);await recommend();
   await as('postgres');assert.equal((await q('SELECT user_id FROM public.myplug_analytics_events WHERE event_id=$1',[e.event_id]))[0].user_id,user);
   await as('authenticated',other);await assert.rejects(recommend(),/ownership denied/);
   await as('anon');await assert.rejects(recommend(install,randomUUID()),/ownership denied/);
  });
  await t.test('events derive account identity, redact terms, reject raw private metadata and deduplicate retries',async()=>{
   await as('authenticated',user);const e={...event('view_item',{item_id:products[0].id}),user_id:other};
   const result=await ingest([e,e,event('search',{search_term:'private@example.com'}),event('search',{message:'private transcript'})]);assert.equal(result.rejected.length,1);
   await as('postgres');const rows=await q('SELECT user_id,properties FROM public.myplug_analytics_events WHERE event_id=$1',[e.event_id]);assert.equal(rows.length,1);assert.equal(rows[0].user_id,user);
   assert.equal((await q("SELECT properties->>'search_term' term FROM public.myplug_analytics_events WHERE properties->>'search_term'='[redacted]'" )).length,1);
  });
  await t.test('assistant batches contain only eligible IDs and expose no conversation content',async()=>{
   await as('authenticated',user);const id=(await q('SELECT public.register_myplug_assistant_recommendations($1,$2,$3,$4,true) id',[[products[5].id,products[6].id],'web',install,secret]))[0].id;
   assert.ok(id);const ack=await ingest([event('recommendation_impression',{item_id:products[5].id,recommendation_id:id,recommendation_source:'private prompt'})]);assert.equal(ack.accepted.length,1);
   await as('postgres');assert.equal((await q("SELECT properties->>'recommendation_source' source FROM public.myplug_analytics_events WHERE properties->>'recommendation_id'=$1",[id]))[0].source,'assistant');
  });
  await t.test('legacy transport stays compatible but cannot forge server-only purchase items',async()=>{
   await as('authenticated',user);const good=event('search',{search_term:'linen',result_count:1}),forged=event('purchase_item',{item_id:products[5].id});
   await q('SELECT public.ingest_myplug_analytics($1)',[JSON.stringify([good,forged])]);
   await as('postgres');assert.equal((await q('SELECT event_id FROM public.myplug_analytics_events WHERE event_id=$1',[good.event_id])).length,1);assert.equal((await q('SELECT event_id FROM public.myplug_analytics_events WHERE event_id=$1',[forged.event_id])).length,0);
  });
  await t.test('customer cannot read raw analytics, another customer batch or administrative aggregates',async()=>{
   await as('authenticated',user);batch=await recommend();assert.ok(batch.session_id);assert.equal((await q('SELECT * FROM public.myplug_analytics_events')).length,0);
   await assert.rejects(report(),/access denied/);
   await as('authenticated',other);assert.equal((await q('SELECT * FROM public.myplug_recommendation_batches')).length,0);
   await assert.rejects(q('SELECT public.record_shopper_event($1,NULL,NULL,$2,NULL,NULL,$3)',[user,'product_clicked','{}']),/identity denied/);
  });
  await t.test('website and Android activity are unified; actual wishlist behavior changes personalized selections',async()=>{
   await as('authenticated',user);
   await ingest(products.slice(0,8).map(p=>event('add_to_wishlist',{item_id:p.id})),install2,secret2);
   const first=await recommend();assert.equal(first.items[0].product.main_category,'Electronics');
   await ingest(products.slice(0,8).map(p=>event('remove_from_wishlist',{item_id:p.id},'android')),install2,secret2);
   await ingest(products.slice(9,17).map(p=>event('add_to_cart',{item_id:p.id},'android')));
   const second=await recommend();assert.equal(second.items[0].product.main_category,'Fashion');
   assert.notEqual(first.items[0].product.id,second.items[0].product.id);
   assert.equal(new Set(second.items.map(i=>i.product.id)).size,second.items.length);
   assert.ok(new Set(second.items.map(i=>i.product.main_category)).size>1);
   assert.ok(second.items.some(i=>i.source==='trending'));assert.ok(second.items.some(i=>i.source==='new_arrival'));assert.ok(second.items.some(i=>i.source==='discovery'));
  });
  await t.test('all platform and date filters constrain customer profiles, interests, products, timelines and counts',async()=>{
   await as('authenticated',admin);
   for(const platform of ['all','web','mobile','android','ios']){
    const r=await report(platform,user);const allowed=platform==='all'?['web','android','ios']:platform==='mobile'?['android','ios']:[platform];
    assert.ok(r.timeline.every(e=>allowed.includes(e.platform)));assert.ok(r.platforms.every(e=>allowed.includes(e.platform)));
    assert.equal(r.customer_count,1);assert.equal(r.customers[0].user_id,user);assert.ok(r.interests.length>0||platform==='ios');
   }
   const all=await report('all',user),web=await report('web',user),mobile=await report('mobile',user);
   assert.equal(all.timeline_count,web.timeline_count+mobile.timeline_count);assert.equal(all.active_users,1);
   const empty=(await q("SELECT public.admin_myplug_customer_intelligence(now()-interval '60 days',now()-interval '50 days','all',NULL,0) r"))[0].r;
   assert.equal(empty.customer_count,0);assert.deepEqual(empty.events,{});
   await assert.rejects(report('invalid'),/Invalid report/);
  });
  await t.test('ineligible products and offline vendors are excluded immediately from every lane',async()=>{
   await as('postgres');const invalid=[products[0].id,products[1].id,products[2].id,products[3].id];
   await q('UPDATE public.products SET stock_quantity=0 WHERE id=$1',[invalid[0]]);await q('UPDATE public.products SET banned=true WHERE id=$1',[invalid[1]]);
   await q("UPDATE public.products SET status='pending' WHERE id=$1",[invalid[2]]);await q('UPDATE public.products SET is_active=false WHERE id=$1',[invalid[3]]);
   await as('authenticated',user);const r=await recommend();assert.ok(r.items.every(i=>!invalid.includes(i.product.id)));
   await as('postgres');await q('UPDATE public.profiles SET is_temp_offline=true WHERE id=$1',[vendor]);
   await as('authenticated',user);assert.ok((await recommend()).items.every(i=>i.product.vendor_id!==vendor));
   await as('postgres');await q('UPDATE public.profiles SET is_temp_offline=false WHERE id=$1',[vendor]);
  });
  await t.test('customer recent-history and vendor reporting RPCs expose only scoped products and aggregates',async()=>{
   await as('authenticated',other);assert.deepEqual((await q("SELECT public.get_myplug_recent_products('view_item',10) r"))[0].r,[]);
   await as('authenticated',user);assert.ok(Array.isArray((await q("SELECT public.get_myplug_recent_products('view_item',10) r"))[0].r));
   await as('authenticated',vendor);const r=(await q('SELECT public.myplug_vendor_product_intelligence() r'))[0].r;assert.ok('total_views'in r);assert.ok(!JSON.stringify(r).includes(user));
   await as('anon');await assert.rejects(q("SELECT public.get_myplug_recent_products('view_item',10)"),/permission denied/);
  });
  await t.test('verified recommendation context survives cart, checkout and paid-order ingestion; unpaid purchases retry',async()=>{
   await as('authenticated',user);batch=await recommend();const item=batch.items[0];
   const props={item_id:item.product.id,recommendation_id:batch.session_id,recommendation_source:'forged-source'};
   await ingest([event('recommendation_impression',props),event('select_item',props)]);
   cartEvent=event('add_to_cart',props);await ingest([cartEvent]);
   checkout=randomUUID();await as('postgres');await q("INSERT INTO public.orders VALUES($1,$2,'pending')",[checkout,user]);await q('INSERT INTO public.order_items(order_id,product_id,quantity) VALUES($1,$2,2)',[checkout,item.product.id]);
   await as('authenticated',user);await ingest([event('begin_checkout',{checkout_id:checkout})]);
   const purchase=event('purchase',{transaction_id:checkout});assert.deepEqual((await ingest([purchase])).retry,[purchase.event_id]);
   await as('postgres');await q("UPDATE public.orders SET payment_status='completed' WHERE id=$1",[checkout]);
   await as('authenticated',user);assert.deepEqual((await ingest([purchase])).accepted,[purchase.event_id]);
   const duplicate=event('purchase',{transaction_id:checkout});const replay=await ingest([purchase,duplicate]);
   assert.deepEqual(replay.accepted,[purchase.event_id]);assert.deepEqual(replay.duplicates,[duplicate.event_id]);
   await as('postgres');const rows=await q("SELECT properties FROM public.myplug_analytics_events WHERE event_name='purchase_item'");assert.equal(rows.length,1);assert.equal(rows[0].properties.quantity,2);assert.equal(rows[0].properties.recommendation_id,batch.session_id);assert.equal(rows[0].properties.recommendation_source,item.source);
   await as('authenticated',admin);assert.ok((await report()).recommendations.some(r=>r.converted_orders===1));
  });
  await t.test('consent withdrawal blocks subsequent server collection and disables personalization',async()=>{
   await as('postgres');await q("UPDATE public.user_consent SET consent_given=false WHERE user_id=$1",[user]);
   await as('authenticated',user);const e=event('view_item',{item_id:products[8].id});assert.deepEqual((await ingest([e])).rejected,[e.event_id]);
   const r=await recommend();assert.equal(r.personalized,false);assert.equal(r.session_id,null);
  });
 }finally{await db.close();}
});
