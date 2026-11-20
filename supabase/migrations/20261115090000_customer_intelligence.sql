-- Follow-up to 20261114090000. Apply once to the SHARED website/mobile project.
-- Private application conversations are intentionally not read or altered here.
BEGIN;
ALTER TABLE public.myplug_analytics_events DROP CONSTRAINT myplug_analytics_events_event_name_check;
ALTER TABLE public.myplug_analytics_events ADD CONSTRAINT myplug_analytics_events_event_name_check CHECK
 (event_name IN ('page_view','screen_view','session_start','navigation','search','chat_search','filter_applied',
 'view_item','product_click','product_impression','add_to_wishlist','remove_from_wishlist',
 'add_to_cart','remove_from_cart','begin_checkout','purchase','purchase_item','share','login','sign_up',
 'recommendation_results','recommendation_impression','select_item'));

CREATE TABLE public.myplug_analytics_installations (
 id uuid PRIMARY KEY, secret_hash text NOT NULL, user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
 created_at timestamptz NOT NULL DEFAULT now(), last_seen_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.myplug_analytics_installations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.myplug_analytics_installations FROM PUBLIC,anon,authenticated;
ALTER TABLE public.myplug_analytics_events ADD COLUMN installation_id uuid REFERENCES public.myplug_analytics_installations(id) ON DELETE SET NULL;
CREATE INDEX myplug_analytics_installation ON public.myplug_analytics_events(installation_id,occurred_at);
CREATE INDEX myplug_analytics_product ON public.myplug_analytics_events((properties->>'item_id'),occurred_at DESC);

CREATE TABLE public.myplug_recommendation_batches (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
 installation_id uuid REFERENCES public.myplug_analytics_installations(id) ON DELETE CASCADE,
 platform text NOT NULL CHECK(platform IN ('web','android','ios')),
 product_ids uuid[] NOT NULL, sources jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.myplug_recommendation_batches ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.myplug_recommendation_batches FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.myplug_recommendation_batches TO authenticated;
CREATE POLICY recommendations_own ON public.myplug_recommendation_batches FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE INDEX myplug_recommendation_owner ON public.myplug_recommendation_batches(user_id,created_at DESC);

-- Defense in depth for older application backends that still write decision rows directly.
CREATE FUNCTION public.myplug_sanitize_decision_log() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 NEW.query:=NULL; NEW.intent:='{}'; NEW.ranking_metadata:='{}';
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION public.myplug_sanitize_decision_log() FROM PUBLIC,anon,authenticated;
DO $$ BEGIN
 IF to_regclass('public.recommendation_sessions') IS NOT NULL THEN
  CREATE TRIGGER myplug_private_decision_log BEFORE INSERT OR UPDATE ON public.recommendation_sessions
   FOR EACH ROW EXECUTE FUNCTION public.myplug_sanitize_decision_log();
 END IF;
END $$;

CREATE TABLE public.myplug_checkout_attribution (
 order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
 product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
 batch_id uuid NOT NULL REFERENCES public.myplug_recommendation_batches(id) ON DELETE CASCADE,
 source text NOT NULL, PRIMARY KEY(order_id,product_id)
);
ALTER TABLE public.myplug_checkout_attribution ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.myplug_checkout_attribution FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.myplug_account_allows_analytics(p_user uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT NOT EXISTS(SELECT 1 FROM public.user_consent WHERE user_id=p_user AND consent_type='analytics' AND consent_given=false);
$$;
REVOKE ALL ON FUNCTION public.myplug_account_allows_analytics(uuid) FROM PUBLIC,anon,authenticated;

-- An installation secret is a random capability, never a caller-supplied customer identity.
-- A claimed installation cannot be reclaimed by another account, even with its old secret.
CREATE FUNCTION public.myplug_register_installation(p_id uuid,p_secret text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE i public.myplug_analytics_installations;
BEGIN
 IF p_id IS NULL OR p_secret IS NULL OR p_secret !~ '^[0-9a-f-]{36}$' THEN RAISE EXCEPTION 'Invalid installation'; END IF;
 INSERT INTO public.myplug_analytics_installations(id,secret_hash)
 VALUES(p_id,encode(sha256(convert_to(p_secret,'UTF8')),'hex')) ON CONFLICT DO NOTHING;
 SELECT * INTO i FROM public.myplug_analytics_installations WHERE id=p_id FOR UPDATE;
 IF i.secret_hash<>encode(sha256(convert_to(p_secret,'UTF8')),'hex') OR
   (i.user_id IS NOT NULL AND i.user_id IS DISTINCT FROM auth.uid()) THEN
  RAISE EXCEPTION 'Installation ownership denied' USING ERRCODE='42501';
 END IF;
 IF auth.uid() IS NOT NULL AND public.myplug_account_allows_analytics(auth.uid()) THEN
  UPDATE public.myplug_analytics_installations SET user_id=auth.uid() WHERE id=p_id;
  -- Only consented activity from this proven installation within the last 24h is linked.
  UPDATE public.myplug_analytics_events SET user_id=auth.uid()
   WHERE installation_id=p_id AND user_id IS NULL AND occurred_at>=now()-interval '24 hours';
  UPDATE public.myplug_recommendation_batches SET user_id=auth.uid()
   WHERE installation_id=p_id AND user_id IS NULL AND created_at>=now()-interval '24 hours';
 END IF;
 UPDATE public.myplug_analytics_installations SET last_seen_at=now() WHERE id=p_id;
END $$;
REVOKE ALL ON FUNCTION public.myplug_register_installation(uuid,text) FROM PUBLIC,anon,authenticated;

-- Public ingestion validates content and returns acknowledgments. Unpaid purchases remain retryable.
CREATE FUNCTION public.ingest_myplug_activity(p_events jsonb,p_installation uuid,p_secret text,p_consented boolean)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE e jsonb; props jsonb; name text; sid uuid; eid uuid; uid uuid:=auth.uid(); bid uuid;
 accepted jsonb:='[]'; retry jsonb:='[]'; rejected jsonb:='[]'; duplicates jsonb:='[]'; oi record; at_source text; at_batch uuid;
BEGIN
 IF jsonb_typeof(p_events) IS DISTINCT FROM 'array' OR jsonb_array_length(p_events)>25 THEN RAISE EXCEPTION 'Invalid event batch'; END IF;
 IF p_consented IS DISTINCT FROM true OR NOT public.myplug_account_allows_analytics(uid) THEN
  RETURN jsonb_build_object('accepted','[]'::jsonb,'rejected',coalesce((SELECT jsonb_agg(value->>'event_id') FROM jsonb_array_elements(p_events)),'[]'),'retry','[]'::jsonb);
 END IF;
 PERFORM public.myplug_register_installation(p_installation,p_secret);
 FOR e IN SELECT value FROM jsonb_array_elements(p_events) LOOP
  BEGIN
   eid:=(e->>'event_id')::uuid; sid:=(e->>'session_id')::uuid; name:=e->>'event_name'; props:=e->'properties';
   IF eid IS NULL OR sid IS NULL OR name IS NULL OR name='purchase_item' OR
    name NOT IN ('page_view','screen_view','session_start','navigation','search','chat_search','filter_applied','view_item','product_click','product_impression','add_to_wishlist','remove_from_wishlist','add_to_cart','remove_from_cart','begin_checkout','purchase','share','login','sign_up','recommendation_results','recommendation_impression','select_item') OR
    jsonb_typeof(props) IS DISTINCT FROM 'object' OR octet_length(props::text)>2048 OR
    e->>'platform' IS NULL OR e->>'platform' NOT IN ('web','android','ios') OR
    (e->>'occurred_at') IS NULL OR (e->>'occurred_at')::timestamptz NOT BETWEEN now()-interval '7 days' AND now()+interval '5 minutes' THEN
     rejected:=rejected||jsonb_build_array(e->>'event_id'); CONTINUE;
   END IF;
   IF EXISTS(SELECT 1 FROM jsonb_object_keys(props) k WHERE k NOT IN
    ('page_path','page_location','screen_name','search_term','search_category','result_count','results_found',
     'item_id','quantity','checkout_id','transaction_id','method','content_type','recommendation_id','recommendation_source','position')) OR
    EXISTS(SELECT 1 FROM jsonb_each(props) v WHERE jsonb_typeof(v.value) NOT IN ('string','number','boolean','null') OR length(v.value::text)>256) THEN
     rejected:=rejected||jsonb_build_array(eid); CONTINUE;
   END IF;
   -- Do not permit arbitrary provider URLs, messages or free-form metadata into telemetry.
   IF props ? 'page_location' THEN props:=props-'page_location'; END IF;
   IF props ? 'search_term' THEN
    props:=jsonb_set(props,'{search_term}',to_jsonb(CASE WHEN length(props->>'search_term')>80 OR props->>'search_term' ~* '(@|https?:|([0-9][[:space:]-]*){7,}|password|passcode|cvv|cvc|card.?number|pin[ :=_-]*[0-9]|token|secret|address|phone)' THEN '[redacted]' ELSE left(lower(props->>'search_term'),80) END));
   END IF;
   FOR at_source IN SELECT unnest(ARRAY['page_path','screen_name']) LOOP
    IF props ? at_source THEN props:=jsonb_set(props,ARRAY[at_source],to_jsonb(left(regexp_replace(split_part(split_part(props->>at_source,'?',1),'#',1),'[0-9a-f]{8}-[0-9a-f-]{27,}',':id','gi'),100))); END IF;
   END LOOP;
   IF props ? 'item_id' AND NOT EXISTS(SELECT 1 FROM public.products WHERE id::text=props->>'item_id') THEN
    rejected:=rejected||jsonb_build_array(eid); CONTINUE;
   END IF;
   bid:=nullif(props->>'recommendation_id','')::uuid;
   IF bid IS NOT NULL THEN
    SELECT b.sources->>(props->>'item_id') INTO at_source FROM public.myplug_recommendation_batches b
     WHERE b.id=bid AND b.created_at>=now()-interval '7 days' AND
      ((uid IS NOT NULL AND b.user_id=uid) OR (uid IS NULL AND b.user_id IS NULL AND b.installation_id=p_installation)) AND
      (props->>'item_id')::uuid=ANY(b.product_ids);
    IF at_source IS NULL THEN props:=props-'recommendation_id'-'recommendation_source'; bid:=NULL;
    ELSE props:=jsonb_set(props,'{recommendation_source}',to_jsonb(at_source)); END IF;
   ELSE props:=props-'recommendation_source'; END IF;
   IF name IN ('recommendation_impression','select_item') AND bid IS NULL THEN rejected:=rejected||jsonb_build_array(eid); CONTINUE; END IF;
   PERFORM pg_advisory_xact_lock(hashtextextended(p_installation::text,0));
   IF (SELECT count(*) FROM public.myplug_analytics_events WHERE installation_id=p_installation AND received_at>now()-interval '1 minute')>=240 THEN
    retry:=retry||jsonb_build_array(eid); CONTINUE;
   END IF;
   IF name IN ('purchase','begin_checkout') THEN
    IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.orders WHERE user_id=uid AND id::text=coalesce(props->>'transaction_id',props->>'checkout_id')) THEN
     rejected:=rejected||jsonb_build_array(eid); CONTINUE;
    END IF;
   END IF;
   IF name='purchase' THEN
    IF NOT EXISTS(SELECT 1 FROM public.orders WHERE id::text=props->>'transaction_id' AND payment_status='completed') THEN retry:=retry||jsonb_build_array(eid); CONTINUE; END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(props->>'transaction_id',1));
    IF EXISTS(SELECT 1 FROM public.myplug_analytics_events WHERE event_name='purchase' AND properties->>'transaction_id'=props->>'transaction_id') THEN
     IF EXISTS(SELECT 1 FROM public.myplug_analytics_events WHERE event_id=eid AND user_id=uid) THEN accepted:=accepted||jsonb_build_array(eid);
     ELSE duplicates:=duplicates||jsonb_build_array(eid); END IF;
     CONTINUE;
    END IF;
   END IF;
   INSERT INTO public.myplug_analytics_events(event_id,user_id,installation_id,session_id,platform,event_name,occurred_at,properties)
   VALUES(eid,uid,p_installation,sid,e->>'platform',name,(e->>'occurred_at')::timestamptz,props) ON CONFLICT DO NOTHING;
   IF name='begin_checkout' THEN
    FOR oi IN SELECT product_id FROM public.order_items WHERE order_id=(props->>'checkout_id')::uuid LOOP
     SELECT (a.properties->>'recommendation_id')::uuid,a.properties->>'recommendation_source' INTO at_batch,at_source
      FROM public.myplug_analytics_events a WHERE a.user_id=uid AND a.event_name='add_to_cart' AND a.properties->>'item_id'=oi.product_id::text
      AND a.occurred_at>=now()-interval '7 days' AND a.occurred_at<=(e->>'occurred_at')::timestamptz ORDER BY a.occurred_at DESC LIMIT 1;
     IF at_batch IS NOT NULL THEN INSERT INTO public.myplug_checkout_attribution VALUES((props->>'checkout_id')::uuid,oi.product_id,at_batch,at_source) ON CONFLICT DO NOTHING; END IF;
    END LOOP;
   END IF;
   IF name='purchase' THEN
    -- Purchased products/quantities come from server-owned order items, never the event payload.
    FOR oi IN SELECT * FROM public.order_items WHERE order_id=(props->>'transaction_id')::uuid LOOP
     SELECT batch_id,source INTO at_batch,at_source FROM public.myplug_checkout_attribution WHERE order_id=oi.order_id AND product_id=oi.product_id;
     INSERT INTO public.myplug_analytics_events(event_id,user_id,installation_id,session_id,platform,event_name,occurred_at,properties)
      VALUES(gen_random_uuid(),uid,p_installation,sid,e->>'platform','purchase_item',(e->>'occurred_at')::timestamptz,
       jsonb_strip_nulls(jsonb_build_object('transaction_id',oi.order_id,'item_id',oi.product_id,'quantity',oi.quantity,'recommendation_id',at_batch,'recommendation_source',at_source)));
    END LOOP;
   END IF;
   accepted:=accepted||jsonb_build_array(eid);
  EXCEPTION WHEN invalid_text_representation OR check_violation OR not_null_violation OR datetime_field_overflow OR invalid_datetime_format THEN
   rejected:=rejected||jsonb_build_array(e->>'event_id');
  END;
 END LOOP;
 RETURN jsonb_build_object('accepted',accepted,'retry',retry,'rejected',rejected,'duplicates',duplicates);
END $$;
REVOKE ALL ON FUNCTION public.ingest_myplug_activity(jsonb,uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ingest_myplug_activity(jsonb,uuid,text,boolean) TO anon,authenticated;

-- Guard the original transport for older releases. Its original purchase verification remains intact.
ALTER FUNCTION public.ingest_myplug_analytics(jsonb) RENAME TO ingest_myplug_analytics_v1;
REVOKE ALL ON FUNCTION public.ingest_myplug_analytics_v1(jsonb) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.ingest_myplug_analytics(p_events jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE cleaned jsonb:='[]'; e jsonb;
BEGIN
 IF jsonb_typeof(p_events) IS DISTINCT FROM 'array' OR jsonb_array_length(p_events)>25 THEN RAISE EXCEPTION 'Invalid event batch'; END IF;
 FOR e IN SELECT value FROM jsonb_array_elements(p_events) LOOP
  IF e->>'event_name' IS NULL OR e->>'event_name' NOT IN ('page_view','screen_view','search','chat_search','filter_applied','view_item','add_to_cart','remove_from_cart','begin_checkout','purchase','share','login','sign_up','recommendation_results','select_item') THEN CONTINUE; END IF;
  IF e->'properties'->>'search_term' ~* '(@|https?:|([0-9][[:space:]-]*){7,}|password|passcode|cvv|cvc|card.?number|pin[ :=_-]*[0-9]|token|secret|address|phone)' THEN
   e:=jsonb_set(e,'{properties,search_term}','"[redacted]"');
  END IF;
  cleaned:=cleaned||jsonb_build_array(e);
 END LOOP;
 IF public.myplug_account_allows_analytics(auth.uid()) THEN PERFORM public.ingest_myplug_analytics_v1(cleaned); END IF;
END $$;
REVOKE ALL ON FUNCTION public.ingest_myplug_analytics(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ingest_myplug_analytics(jsonb) TO anon,authenticated;

-- Legacy telemetry is private, consented, bounded, and cannot accept an impersonated user ID.
DO $$ DECLARE t text; p record;
BEGIN
 FOREACH t IN ARRAY ARRAY['user_product_interactions','shopper_events','recommendation_events','recommendation_sessions'] LOOP
  IF to_regclass('public.'||t) IS NULL THEN CONTINUE; END IF;
  EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY',t);
  FOR p IN SELECT policyname FROM pg_policies WHERE schemaname='public' AND tablename=t LOOP EXECUTE format('DROP POLICY %I ON public.%I',p.policyname,t); END LOOP;
  EXECUTE format('REVOKE ALL ON public.%I FROM anon,authenticated',t);
  EXECUTE format('GRANT SELECT ON public.%I TO authenticated',t);
  EXECUTE format('CREATE POLICY customer_own_read ON public.%I FOR SELECT TO authenticated USING(auth.uid()=user_id)',t);
 END LOOP;
 IF to_regclass('public.recommendation_sessions') IS NOT NULL THEN
  UPDATE public.recommendation_sessions SET query=NULL,intent='{}',ranking_metadata='{}';
 END IF;
 IF to_regclass('public.user_product_interactions') IS NOT NULL AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='user_product_interactions' AND column_name='interaction_data') THEN
  UPDATE public.user_product_interactions SET interaction_data=NULL;
 END IF;
 IF to_regclass('public.shopper_events') IS NOT NULL THEN
  UPDATE public.shopper_events e SET metadata=coalesce((SELECT jsonb_object_agg(key,value) FROM jsonb_each(CASE WHEN jsonb_typeof(e.metadata)='object' THEN e.metadata ELSE '{}' END) WHERE key IN ('position','price','count','quantity') AND jsonb_typeof(value)='number'),'{}');
 END IF;
 IF to_regclass('public.recommendation_events') IS NOT NULL AND EXISTS(SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name='recommendation_events' AND column_name='metadata') THEN
  UPDATE public.recommendation_events e SET metadata=coalesce((SELECT jsonb_object_agg(key,value) FROM jsonb_each(CASE WHEN jsonb_typeof(e.metadata)='object' THEN e.metadata ELSE '{}' END) WHERE key IN ('position','price','count','quantity') AND jsonb_typeof(value)='number'),'{}');
 END IF;
END $$;
CREATE OR REPLACE FUNCTION public.record_shopper_event(p_user_id uuid DEFAULT NULL,p_session_id uuid DEFAULT NULL,p_session_token text DEFAULT NULL,p_event_type text DEFAULT 'interaction',p_product_id uuid DEFAULT NULL,p_category_id text DEFAULT NULL,p_metadata jsonb DEFAULT '{}')
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); eid uuid; clean jsonb;
BEGIN
 -- Trusted application backends may specify an identity; browser JWTs never may.
 IF coalesce(nullif(current_setting('request.jwt.claim.role',true),''),nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'role')='service_role' THEN uid:=p_user_id; END IF;
 IF uid IS NULL THEN RETURN NULL; END IF;
 IF p_user_id IS NOT NULL AND p_user_id<>uid THEN RAISE EXCEPTION 'Customer identity denied' USING ERRCODE='42501'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.user_consent WHERE user_id=uid AND consent_type='analytics' AND consent_given=true) THEN RETURN NULL; END IF;
 IF p_session_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.conversations WHERE id=p_session_id AND user_id=uid) THEN RAISE EXCEPTION 'Conversation ownership denied' USING ERRCODE='42501'; END IF;
 IF p_event_type NOT IN ('product_impression','product_clicked','product_viewed','product_favorited','product_unfavorited','product_added_to_cart','product_removed_from_cart','product_compared','recommendation_shown','recommendation_clicked','recommendation_rejected') THEN RETURN NULL; END IF;
 SELECT coalesce(jsonb_object_agg(key,value),'{}') INTO clean FROM jsonb_each(p_metadata)
 WHERE key IN ('position','price','count','quantity') AND jsonb_typeof(value)='number';
 INSERT INTO public.shopper_events(user_id,session_id,event_type,product_id,category_id,metadata)
 VALUES(uid,p_session_id,p_event_type,p_product_id,left(p_category_id,80),clean) RETURNING id INTO eid;
 RETURN eid;
END $$;
REVOKE ALL ON FUNCTION public.record_shopper_event(uuid,uuid,text,text,uuid,text,jsonb) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.record_shopper_event(uuid,uuid,text,text,uuid,text,jsonb) TO authenticated,service_role;

-- A shared eligibility rule for all recommendation lanes. JSON extraction tolerates older optional columns.
CREATE FUNCTION public.myplug_product_eligible(p jsonb,v jsonb) RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT coalesce(p->>'is_active','false')='true' AND p->>'status'='approved' AND coalesce(p->>'banned','false')='false'
 AND coalesce((p->>'stock_quantity')::numeric,0)>0 AND coalesce((p->>'price')::numeric,0)>0
 AND coalesce(p->>'temp_offline_hidden','false')='false' AND coalesce(p->>'is_available','true')='true'
 AND v IS NOT NULL AND coalesce(v->>'vendor_account_status','active')='active'
 AND coalesce(v->>'status','approved')='approved' AND coalesce(v->>'is_temp_offline','false')='false'
 AND coalesce(v->>'is_suspended','false')='false';
$$;
REVOKE ALL ON FUNCTION public.myplug_product_eligible(jsonb,jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.myplug_public_product(p jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT jsonb_build_object('id',p->'id','vendor_id',p->'vendor_id','name',p->'name','price',p->'price',
 'currency',p->'currency','main_image',p->'main_image','images',p->'images','description',left(p->>'description',2000),
 'main_category',coalesce(p->'main_category',p->'category'),'category',p->'category','subcategory',p->'subcategory',
 'brand',p->'brand','rating',p->'rating','review_count',p->'review_count','stock_quantity',p->'stock_quantity',
 'attributes',p->'attributes','specifications',p->'specifications','tags',p->'tags','materials',p->'materials',
 'sku',p->'sku','source','vendor','is_active',true,'status','approved','banned',false);
$$;
REVOKE ALL ON FUNCTION public.myplug_public_product(jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.myplug_event_weight(p_name text) RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path='' AS $$
 SELECT CASE p_name WHEN 'search' THEN 2 WHEN 'view_item' THEN 2 WHEN 'product_click' THEN 1
 WHEN 'select_item' THEN 1 WHEN 'add_to_wishlist' THEN 5 WHEN 'remove_from_wishlist' THEN -5
 WHEN 'add_to_cart' THEN 6 WHEN 'remove_from_cart' THEN -4 WHEN 'purchase_item' THEN 9 ELSE 0 END::numeric;
$$;
REVOKE ALL ON FUNCTION public.myplug_event_weight(text) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.get_myplug_recommendations(p_platform text,p_installation uuid DEFAULT NULL,p_secret text DEFAULT NULL,p_consented boolean DEFAULT false,p_limit integer DEFAULT 12,p_category text DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE uid uuid:=auth.uid(); personal boolean:=p_consented AND public.myplug_account_allows_analytics(auth.uid());
 candidates jsonb; chosen jsonb:='[]'; ids uuid[]:='{}'; sources jsonb:='{}'; bid uuid;
 slot integer; lane text; r record; limit_n integer:=greatest(1,least(coalesce(p_limit,12),24));
BEGIN
 IF p_platform NOT IN ('web','android','ios') THEN RAISE EXCEPTION 'Invalid platform'; END IF;
 IF personal THEN PERFORM public.myplug_register_installation(p_installation,p_secret); END IF;
 WITH history AS (
  SELECT a.*,public.myplug_event_weight(a.event_name)*exp(-extract(epoch FROM (now()-a.occurred_at))/86400/14) weight
  FROM public.myplug_analytics_events a WHERE personal AND a.occurred_at>=now()-interval '90 days' AND
   ((uid IS NOT NULL AND a.user_id=uid) OR (uid IS NULL AND a.user_id IS NULL AND a.installation_id=p_installation))
 ), affinity AS (
  SELECT coalesce(to_jsonb(p)->>'main_category',to_jsonb(p)->>'category',a.properties->>'search_category') category,sum(a.weight) score
  FROM history a LEFT JOIN public.products p ON p.id::text=a.properties->>'item_id' GROUP BY 1
 ), trending AS (
  SELECT item_id,sum(least(score,15)) score FROM (
   SELECT a.properties->>'item_id' item_id,coalesce(a.user_id::text,a.installation_id::text,a.session_id::text) actor,
    sum(greatest(public.myplug_event_weight(a.event_name),0)*exp(-extract(epoch FROM (now()-a.occurred_at))/86400/3)) score
   FROM public.myplug_analytics_events a WHERE a.occurred_at>=now()-interval '14 days' GROUP BY 1,2
  ) t GROUP BY 1
 ), eligible AS (
  SELECT p.*,coalesce(to_jsonb(p)->>'main_category',to_jsonb(p)->>'category','Other') cat FROM public.products p
  JOIN public.profiles v ON v.id=p.vendor_id WHERE public.myplug_product_eligible(to_jsonb(p),to_jsonb(v))
   AND (p_category IS NULL OR coalesce(to_jsonb(p)->>'main_category',to_jsonb(p)->>'category')=p_category)
 ), scored AS (
  SELECT public.myplug_public_product(to_jsonb(p)) product,p.id,p.cat,p.vendor_id,
   greatest(0,coalesce((SELECT score FROM affinity WHERE category=p.cat),0))+
   greatest(0,coalesce((SELECT sum(weight) FROM history WHERE properties->>'item_id'=p.id::text),0))*0.25+
   coalesce((SELECT sum(h.weight)*3 FROM history h WHERE h.event_name='search' AND length(h.properties->>'search_term')>=3 AND h.properties->>'search_term'<>'[redacted]' AND
    (lower(p.name) LIKE '%'||replace(replace(h.properties->>'search_term','%',''), '_','')||'%' OR lower(p.cat)=h.properties->>'search_term')),0) personalized,
   coalesce(t.score,0) trending,
   exp(-greatest(0,extract(epoch FROM (now()-p.created_at)))/86400/14)*8 new_arrival,
   (('x'||substr(md5(p.id::text||coalesce(uid::text,p_installation::text,'guest')||current_date::text),1,7))::bit(28)::bigint::numeric/268435455)*4 /
    (1+(SELECT count(*) FROM history WHERE properties->>'item_id'=p.id::text)) discovery
  FROM eligible p LEFT JOIN trending t ON t.item_id=p.id::text
 ) SELECT coalesce(jsonb_agg(to_jsonb(s)),'[]') INTO candidates FROM scored s;
 FOR slot IN 1..limit_n LOOP
  lane:=CASE slot%5 WHEN 0 THEN 'discovery' WHEN 1 THEN 'personalized' WHEN 2 THEN 'trending' WHEN 3 THEN 'new_arrival' ELSE 'personalized' END;
  IF NOT personal AND lane='personalized' THEN lane:='discovery'; END IF;
  SELECT c.* INTO r FROM jsonb_to_recordset(candidates) AS c(product jsonb,id uuid,cat text,vendor_id uuid,personalized numeric,trending numeric,new_arrival numeric,discovery numeric)
   WHERE NOT c.id=ANY(ids)
   ORDER BY (CASE lane WHEN 'personalized' THEN c.personalized+c.trending*0.05+c.discovery WHEN 'trending' THEN c.trending+c.discovery*0.1 WHEN 'new_arrival' THEN c.new_arrival+c.discovery*0.1 ELSE c.discovery END) /
    (1+(SELECT count(*) FROM jsonb_array_elements(chosen) x WHERE x->>'category'=c.cat)*1.5+
       (SELECT count(*) FROM jsonb_array_elements(chosen) x WHERE x->>'vendor_id'=c.vendor_id::text)) DESC,c.id LIMIT 1;
  EXIT WHEN NOT FOUND;
  ids:=array_append(ids,r.id); sources:=sources||jsonb_build_object(r.id::text,lane);
  chosen:=chosen||jsonb_build_array(jsonb_build_object('product',r.product,'source',lane,'category',r.cat,'vendor_id',r.vendor_id));
 END LOOP;
 IF personal AND cardinality(ids)>0 THEN
  INSERT INTO public.myplug_recommendation_batches(user_id,installation_id,platform,product_ids,sources)
   VALUES(uid,p_installation,p_platform,ids,sources) RETURNING id INTO bid;
 END IF;
 RETURN jsonb_build_object('session_id',bid,'generated_at',now(),'personalized',personal,
  'items',(SELECT coalesce(jsonb_agg(jsonb_build_object('product',x->'product','source',x->>'source')),'[]') FROM jsonb_array_elements(chosen) x));
END $$;
REVOKE ALL ON FUNCTION public.get_myplug_recommendations(text,uuid,text,boolean,integer,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_myplug_recommendations(text,uuid,text,boolean,integer,text) TO anon,authenticated;

CREATE FUNCTION public.register_myplug_assistant_recommendations(p_product_ids uuid[],p_platform text,p_installation uuid,p_secret text,p_consented boolean)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE ids uuid[]; sources jsonb; bid uuid;
BEGIN
 IF p_consented IS DISTINCT FROM true OR NOT public.myplug_account_allows_analytics(auth.uid()) THEN RETURN NULL; END IF;
 IF p_platform NOT IN ('web','android','ios') OR coalesce(cardinality(p_product_ids),0)>24 THEN RAISE EXCEPTION 'Invalid recommendation batch'; END IF;
 PERFORM public.myplug_register_installation(p_installation,p_secret);
 SELECT array_agg(p.id),jsonb_object_agg(p.id::text,'assistant') INTO ids,sources FROM public.products p JOIN public.profiles v ON v.id=p.vendor_id
  WHERE p.id=ANY(p_product_ids) AND public.myplug_product_eligible(to_jsonb(p),to_jsonb(v));
 IF cardinality(ids)>0 THEN
  INSERT INTO public.myplug_recommendation_batches(user_id,installation_id,platform,product_ids,sources)
   VALUES(auth.uid(),p_installation,p_platform,ids,sources) RETURNING id INTO bid;
 END IF;
 RETURN bid;
END $$;
REVOKE ALL ON FUNCTION public.register_myplug_assistant_recommendations(uuid[],text,uuid,text,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.register_myplug_assistant_recommendations(uuid[],text,uuid,text,boolean) TO anon,authenticated;

-- Existing customer widgets can read their own recent products without granting raw telemetry access.
CREATE FUNCTION public.get_myplug_recent_products(p_kind text DEFAULT 'view_item',p_limit integer DEFAULT 10)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 IF p_kind NOT IN ('view_item','add_to_wishlist') THEN RAISE EXCEPTION 'Invalid activity kind'; END IF;
 WITH latest AS (
  SELECT DISTINCT ON (properties->>'item_id') properties->>'item_id' product_id,event_name,occurred_at
  FROM public.myplug_analytics_events WHERE user_id=auth.uid() AND occurred_at>=now()-interval '90 days'
   AND (event_name=p_kind OR (p_kind='add_to_wishlist' AND event_name='remove_from_wishlist'))
  ORDER BY properties->>'item_id',occurred_at DESC,event_id
 ), rows AS (
  SELECT public.myplug_public_product(to_jsonb(p)) product,l.occurred_at FROM latest l JOIN public.products p ON p.id::text=l.product_id
   JOIN public.profiles v ON v.id=p.vendor_id WHERE l.event_name=p_kind AND public.myplug_product_eligible(to_jsonb(p),to_jsonb(v))
  ORDER BY l.occurred_at DESC,p.id LIMIT greatest(1,least(coalesce(p_limit,10),50))
 ) SELECT coalesce(jsonb_agg(product ORDER BY occurred_at DESC),'[]') INTO result FROM rows;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.get_myplug_recent_products(text,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_myplug_recent_products(text,integer) TO authenticated;

CREATE FUNCTION public.myplug_vendor_product_intelligence() RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
 WITH owned AS (SELECT id,name FROM public.products WHERE vendor_id=auth.uid()),
 events AS (SELECT a.event_name,a.properties->>'item_id' item_id FROM public.myplug_analytics_events a
  JOIN owned p ON p.id::text=a.properties->>'item_id' WHERE a.occurred_at>=now()-interval '90 days'),
 totals AS (SELECT count(*) FILTER(WHERE event_name='view_item') views,count(*) FILTER(WHERE event_name='add_to_wishlist') likes,
  count(*) FILTER(WHERE event_name='add_to_cart') carts,count(*) FILTER(WHERE event_name='purchase_item') purchases FROM events)
 SELECT jsonb_build_object('total_views',views,'total_likes',likes,'total_cart_adds',carts,'total_purchases',purchases,
  'conversion_rate',CASE WHEN views>0 THEN purchases::numeric/views ELSE 0 END,
  'top_products',coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM (SELECT o.id,o.name,count(*) events FROM owned o JOIN events e ON e.item_id=o.id::text GROUP BY o.id,o.name ORDER BY count(*) DESC LIMIT 5) p),'[]')) INTO result FROM totals;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.myplug_vendor_product_intelligence() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.myplug_vendor_product_intelligence() TO authenticated;

CREATE FUNCTION public.admin_myplug_customer_intelligence(p_start timestamptz,p_end timestamptz,p_platform text DEFAULT 'all',p_customer uuid DEFAULT NULL,p_offset integer DEFAULT 0)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result jsonb;
BEGIN
 IF auth.uid() IS NULL OR coalesce(public.get_effective_admin_role(auth.uid()),'') NOT IN ('cto','main_admin','ceo','digital_marketing_manager') THEN RAISE EXCEPTION 'Customer intelligence access denied' USING ERRCODE='42501'; END IF;
 IF p_start IS NULL OR p_end IS NULL OR p_start>=p_end OR p_end-p_start>interval '366 days' OR p_platform NOT IN ('all','web','mobile','android','ios') OR p_offset NOT BETWEEN 0 AND 100000 THEN RAISE EXCEPTION 'Invalid report filters'; END IF;
 WITH selected AS MATERIALIZED (
  SELECT a.*,coalesce(a.user_id::text,a.installation_id::text,a.session_id::text) actor FROM public.myplug_analytics_events a
  WHERE a.occurred_at>=p_start AND a.occurred_at<p_end AND (p_customer IS NULL OR a.user_id=p_customer)
  AND (p_platform='all' OR a.platform=p_platform OR (p_platform='mobile' AND a.platform IN ('android','ios')))
 ), rolling AS (
  SELECT count(DISTINCT coalesce(a.user_id::text,a.installation_id::text,a.session_id::text)) FILTER(WHERE a.occurred_at>=p_end-interval '1 day') dau,
   count(DISTINCT coalesce(a.user_id::text,a.installation_id::text,a.session_id::text)) FILTER(WHERE a.occurred_at>=p_end-interval '7 days') wau,
   count(DISTINCT coalesce(a.user_id::text,a.installation_id::text,a.session_id::text)) mau
  FROM public.myplug_analytics_events a WHERE a.occurred_at>=p_end-interval '30 days' AND a.occurred_at<p_end
   AND (p_customer IS NULL OR a.user_id=p_customer)
   AND (p_platform='all' OR a.platform=p_platform OR (p_platform='mobile' AND a.platform IN ('android','ios')))
 ), customers AS (
  SELECT a.user_id,count(*) events,count(DISTINCT a.session_id) sessions,min(a.occurred_at) first_seen,max(a.occurred_at) last_seen,
   array_agg(DISTINCT a.platform) platforms,count(*) FILTER(WHERE a.event_name='search') searches,
   count(*) FILTER(WHERE a.event_name='purchase') purchases FROM selected a WHERE a.user_id IS NOT NULL GROUP BY a.user_id
 ), customer_rows AS (
  SELECT c.*,trim(coalesce(to_jsonb(p)->>'first_name','')||' '||coalesce(to_jsonb(p)->>'last_name','')) name
  FROM customers c LEFT JOIN public.profiles p ON p.id=c.user_id ORDER BY c.last_seen DESC,c.user_id LIMIT 50 OFFSET CASE WHEN p_customer IS NULL THEN p_offset ELSE 0 END
 ), product_rows AS (
  SELECT a.properties->>'item_id' product_id,max(p.name) name,
   count(*) FILTER(WHERE a.event_name='view_item') views,count(*) FILTER(WHERE a.event_name IN ('product_click','select_item')) clicks,
   count(*) FILTER(WHERE a.event_name='product_impression') impressions,
   count(*) FILTER(WHERE a.event_name='add_to_wishlist') wishlist_adds,count(*) FILTER(WHERE a.event_name='remove_from_wishlist') wishlist_removes,
   count(*) FILTER(WHERE a.event_name='add_to_cart') cart_adds,count(*) FILTER(WHERE a.event_name='remove_from_cart') cart_removes,
   count(*) FILTER(WHERE a.event_name='purchase_item') purchased_orders
  FROM selected a JOIN public.products p ON p.id::text=a.properties->>'item_id' GROUP BY 1
 ), interest_rows AS (
  SELECT a.user_id,coalesce(to_jsonb(p)->>'main_category',to_jsonb(p)->>'category',nullif(a.properties->>'search_category','All'),matched.category) category,
   sum(public.myplug_event_weight(a.event_name)*exp(-greatest(0,extract(epoch FROM (p_end-a.occurred_at)))/86400/14)) score,count(*) signals
  FROM selected a LEFT JOIN public.products p ON p.id::text=a.properties->>'item_id'
  LEFT JOIN LATERAL (SELECT coalesce(to_jsonb(s)->>'main_category',to_jsonb(s)->>'category') category FROM public.products s
   WHERE a.event_name='search' AND length(a.properties->>'search_term')>=3 AND a.properties->>'search_term'<>'[redacted]'
   AND lower(s.name) LIKE '%'||replace(replace(a.properties->>'search_term','%',''),'_','')||'%' ORDER BY s.id LIMIT 1) matched ON true
  WHERE a.user_id IS NOT NULL AND public.myplug_event_weight(a.event_name)<>0 GROUP BY 1,2
 ), searches AS (
  SELECT properties->>'search_term' term,count(*) searches,count(*) FILTER(WHERE properties->>'results_found'='false') zero_results
  FROM selected WHERE event_name='search' GROUP BY 1
 ), performance AS (
  SELECT properties->>'recommendation_source' source,
   count(*) FILTER(WHERE event_name='recommendation_impression') impressions,
   count(*) FILTER(WHERE event_name='select_item') clicks,
   count(*) FILTER(WHERE event_name='add_to_cart') cart_adds,
   count(*) FILTER(WHERE event_name='purchase_item') purchased_items,
   count(DISTINCT properties->>'transaction_id') FILTER(WHERE event_name='purchase_item') converted_orders
  FROM selected WHERE properties ? 'recommendation_id' GROUP BY 1
 ), recent_views AS (
  SELECT DISTINCT ON(a.properties->>'item_id') a.properties->>'item_id' product_id,p.name,a.platform,a.occurred_at
  FROM selected a JOIN public.products p ON p.id::text=a.properties->>'item_id' WHERE a.event_name='view_item'
  ORDER BY a.properties->>'item_id',a.occurred_at DESC
 ), counts AS (SELECT event_name,count(*) total FROM selected GROUP BY 1),
 timeline AS (
  SELECT a.event_id,a.occurred_at,a.platform,a.event_name,a.properties,p.name product_name FROM selected a
  LEFT JOIN public.products p ON p.id::text=a.properties->>'item_id' WHERE p_customer IS NOT NULL
  ORDER BY a.occurred_at DESC,a.event_id LIMIT 100 OFFSET p_offset
 ) SELECT jsonb_build_object(
  'events',coalesce((SELECT jsonb_object_agg(event_name,total) FROM counts),'{}'),
  'dau',(SELECT dau FROM rolling),'wau',(SELECT wau FROM rolling),'mau',(SELECT mau FROM rolling),
  'active_users',(SELECT count(DISTINCT actor) FROM selected),'sessions',(SELECT count(DISTINCT session_id) FROM selected),
  'customer_count',(SELECT count(*) FROM customers),'customers',coalesce((SELECT jsonb_agg(to_jsonb(c)) FROM customer_rows c),'[]'),
  'products',coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM (SELECT * FROM product_rows ORDER BY views DESC,product_id LIMIT 100) p),'[]'),
  'searches',coalesce((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM searches ORDER BY searches DESC,term LIMIT 100) s),'[]'),
  'interests',coalesce((SELECT jsonb_agg(to_jsonb(i)) FROM (SELECT * FROM interest_rows WHERE category IS NOT NULL AND category NOT IN ('','[redacted]') AND score>0 ORDER BY score DESC LIMIT 100) i),'[]'),
  'recommendations',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM performance r),'[]'),
  'platforms',coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM (SELECT platform,count(*) events,count(DISTINCT actor) active_users FROM selected GROUP BY platform) p),'[]'),
  'recent_views',coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT * FROM recent_views ORDER BY occurred_at DESC LIMIT 30) r),'[]'),
  'timeline',coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM timeline t),'[]'),
  'timeline_count',(SELECT count(*) FROM selected WHERE p_customer IS NOT NULL)
 ) INTO result;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.admin_myplug_customer_intelligence(timestamptz,timestamptz,text,uuid,integer) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.admin_myplug_customer_intelligence(timestamptz,timestamptz,text,uuid,integer) TO authenticated;

CREATE OR REPLACE FUNCTION public.purge_myplug_analytics() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 DELETE FROM public.myplug_analytics_events WHERE received_at<now()-interval '90 days';
 DELETE FROM public.myplug_recommendation_batches WHERE created_at<now()-interval '90 days';
 DELETE FROM public.myplug_analytics_installations WHERE last_seen_at<now()-interval '90 days';
END $$;
REVOKE ALL ON FUNCTION public.purge_myplug_analytics() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.purge_myplug_analytics() TO service_role;
COMMIT;
