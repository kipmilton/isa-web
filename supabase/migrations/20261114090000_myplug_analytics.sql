BEGIN;
CREATE TABLE public.myplug_analytics_events (
 event_id uuid PRIMARY KEY,
 user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
 session_id uuid NOT NULL,
 platform text NOT NULL CHECK(platform IN ('web','android','ios')),
 event_name text NOT NULL CHECK(event_name IN ('page_view','screen_view','search','chat_search','filter_applied','view_item','add_to_cart','remove_from_cart','begin_checkout','purchase','share','login','sign_up','recommendation_results','select_item')),
 occurred_at timestamptz NOT NULL,
 received_at timestamptz NOT NULL DEFAULT now(),
 properties jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(properties)='object' AND octet_length(properties::text)<=2048)
);
CREATE INDEX myplug_analytics_time ON public.myplug_analytics_events(occurred_at DESC,event_name);
CREATE INDEX myplug_analytics_actor ON public.myplug_analytics_events(user_id,occurred_at DESC);
CREATE INDEX myplug_analytics_session ON public.myplug_analytics_events(session_id,received_at DESC);
ALTER TABLE public.myplug_analytics_events ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.myplug_analytics_events FROM anon,authenticated;
GRANT SELECT ON public.myplug_analytics_events TO authenticated;
CREATE POLICY analytics_admin_read ON public.myplug_analytics_events FOR SELECT TO authenticated
 USING(public.get_effective_admin_role(auth.uid()) IN ('cto','main_admin','ceo','digital_marketing_manager'));

CREATE FUNCTION public.ingest_myplug_analytics(p_events jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e jsonb; props jsonb; name text; sid uuid; uid uuid := auth.uid();
BEGIN
 IF jsonb_typeof(p_events) IS DISTINCT FROM 'array' OR jsonb_array_length(p_events)>25 THEN RAISE EXCEPTION 'Invalid event batch'; END IF;
 FOR e IN SELECT value FROM jsonb_array_elements(p_events) LOOP
  sid := (e->>'session_id')::uuid; name := e->>'event_name'; props := e->'properties';
  PERFORM pg_advisory_xact_lock(hashtextextended(sid::text,0));
  IF (SELECT count(*) FROM public.myplug_analytics_events WHERE session_id=sid AND received_at>now()-interval '1 minute') >= 120 THEN CONTINUE; END IF;
  IF jsonb_typeof(props) IS DISTINCT FROM 'object' OR octet_length(props::text)>2048 THEN CONTINUE; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(props) k WHERE k NOT IN ('page_path','page_location','screen_name','search_term','search_category','result_count','results_found','item_id','quantity','checkout_id','transaction_id','method','content_type')) THEN CONTINUE; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_each(props) p WHERE jsonb_typeof(p.value) NOT IN ('string','number','boolean','null') OR length(p.value::text)>256) THEN CONTINUE; END IF;
  IF coalesce(props->>'search_term','') ~* '(@|https?:|[0-9]{7,}|password|token|secret|address|phone)' THEN props := jsonb_set(props,'{search_term}','"[redacted]"'); END IF;
  IF e->>'platform' NOT IN ('web','android','ios') OR (e->>'occurred_at')::timestamptz NOT BETWEEN now()-interval '1 day' AND now()+interval '5 minutes' THEN CONTINUE; END IF;
  IF name='purchase' THEN
   IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.orders o WHERE o.id::text=props->>'transaction_id' AND o.user_id=uid AND o.payment_status='completed') THEN CONTINUE; END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended(props->>'transaction_id',1));
   IF EXISTS(SELECT 1 FROM public.myplug_analytics_events a WHERE a.event_name='purchase' AND a.properties->>'transaction_id'=props->>'transaction_id') THEN CONTINUE; END IF;
  END IF;
  INSERT INTO public.myplug_analytics_events(event_id,user_id,session_id,platform,event_name,occurred_at,properties)
  VALUES((e->>'event_id')::uuid,uid,sid,e->>'platform',name,(e->>'occurred_at')::timestamptz,props) ON CONFLICT DO NOTHING;
 END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.ingest_myplug_analytics(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ingest_myplug_analytics(jsonb) TO anon,authenticated;

CREATE FUNCTION public.admin_myplug_analytics(p_start timestamptz,p_end timestamptz) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR public.get_effective_admin_role(auth.uid()) IS NULL OR public.get_effective_admin_role(auth.uid()) NOT IN ('cto','main_admin','ceo','digital_marketing_manager') THEN RAISE EXCEPTION 'Analytics access denied' USING ERRCODE='42501'; END IF;
 IF p_start>=p_end OR p_end-p_start>interval '366 days' THEN RAISE EXCEPTION 'Invalid date range'; END IF;
 WITH selected AS (SELECT *,coalesce(user_id::text,session_id::text) actor FROM public.myplug_analytics_events WHERE occurred_at>=p_start AND occurred_at<p_end),
 counts AS (SELECT event_name,count(*) total FROM selected GROUP BY event_name),
 rankings AS (
 SELECT 'top_searches' section,properties->>'search_term' label,count(*) total FROM selected WHERE event_name='search' GROUP BY 2
 UNION ALL SELECT 'zero_results',coalesce(properties->>'search_term',properties->>'search_category'),count(*) FROM selected WHERE event_name IN ('search','chat_search') AND properties->>'results_found'='false' GROUP BY 2
 UNION ALL SELECT 'products',properties->>'item_id',count(*) FROM selected WHERE event_name='view_item' GROUP BY 2
 UNION ALL SELECT 'screens',coalesce(properties->>'screen_name',properties->>'page_path'),count(*) FROM selected WHERE event_name IN ('screen_view','page_view') GROUP BY 2
 UNION ALL SELECT 'platforms',platform,count(*) FROM selected GROUP BY platform
 UNION ALL SELECT 'daily',to_char(occurred_at AT TIME ZONE 'Africa/Nairobi','YYYY-MM-DD'),count(DISTINCT actor) FROM selected GROUP BY 2
 UNION ALL SELECT 'registrations',to_char(occurred_at AT TIME ZONE 'Africa/Nairobi','YYYY-MM-DD'),count(*) FROM selected WHERE event_name='sign_up' GROUP BY 2
 ), ranked AS (SELECT *,row_number() OVER(PARTITION BY section ORDER BY total DESC,label) rn FROM rankings)
 SELECT jsonb_build_object(
  'active_users',(SELECT count(DISTINCT actor) FROM selected),
  'dau',(SELECT count(DISTINCT coalesce(user_id::text,session_id::text)) FROM public.myplug_analytics_events WHERE occurred_at>=p_end-interval '1 day' AND occurred_at<p_end),
  'wau',(SELECT count(DISTINCT coalesce(user_id::text,session_id::text)) FROM public.myplug_analytics_events WHERE occurred_at>=p_end-interval '7 days' AND occurred_at<p_end),
  'mau',(SELECT count(DISTINCT coalesce(user_id::text,session_id::text)) FROM public.myplug_analytics_events WHERE occurred_at>=p_end-interval '30 days' AND occurred_at<p_end),
  'events',coalesce((SELECT jsonb_object_agg(event_name,total) FROM counts),'{}'),
  'rankings',coalesce((SELECT jsonb_agg(jsonb_build_object('section',section,'label',label,'total',total) ORDER BY section,total DESC) FROM ranked WHERE rn<=20 OR section IN ('daily','registrations')),'[]'),
  'first_event_at',(SELECT min(occurred_at) FROM public.myplug_analytics_events),
  'last_event_at',(SELECT max(occurred_at) FROM public.myplug_analytics_events)
 ) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_myplug_analytics(timestamptz,timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.admin_myplug_analytics(timestamptz,timestamptz) TO authenticated;

CREATE FUNCTION public.purge_myplug_analytics() RETURNS void LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 DELETE FROM public.myplug_analytics_events WHERE received_at<now()-interval '90 days';
$$;
REVOKE ALL ON FUNCTION public.purge_myplug_analytics() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.purge_myplug_analytics() TO service_role;
DO $$ BEGIN
 IF EXISTS(SELECT 1 FROM pg_extension WHERE extname='pg_cron') THEN
  PERFORM cron.schedule('myplug-analytics-retention','17 2 * * *','SELECT public.purge_myplug_analytics()');
 END IF;
END $$;
COMMIT;
