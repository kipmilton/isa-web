SELECT version,name FROM supabase_migrations.schema_migrations WHERE version='20261115090000';
SELECT to_regprocedure('public.ingest_myplug_activity(jsonb,uuid,text,boolean)') AS ingestion,
 to_regprocedure('public.get_myplug_recommendations(text,uuid,text,boolean,integer,text)') AS recommendations,
 to_regprocedure('public.admin_myplug_customer_intelligence(timestamptz,timestamptz,text,uuid,integer)') AS intelligence;
SELECT c.relname,c.relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
 WHERE n.nspname='public' AND c.relname IN ('myplug_analytics_events','myplug_analytics_installations','myplug_recommendation_batches','myplug_checkout_attribution');
SELECT tablename,policyname,roles,cmd,qual,with_check FROM pg_policies
 WHERE schemaname='public' AND tablename IN ('myplug_analytics_events','user_product_interactions','shopper_events','recommendation_events','recommendation_sessions','myplug_recommendation_batches');
SELECT has_function_privilege('anon','public.record_shopper_event(uuid,uuid,text,text,uuid,text,jsonb)','EXECUTE') AS anonymous_legacy_ingestion_should_be_false,
 has_table_privilege('authenticated','public.myplug_analytics_installations','SELECT') AS customer_installation_read_should_be_false,
 has_table_privilege('anon','public.shopper_events','INSERT') AS anonymous_direct_insert_should_be_false;
SELECT platform,event_name,count(*) events,max(received_at) last_received FROM public.myplug_analytics_events GROUP BY platform,event_name ORDER BY platform,event_name;
