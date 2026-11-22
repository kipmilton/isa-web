-- Record device, OS, browser, and app metadata per installation & link to user profiles in Customer Intelligence.
-- Shared migration for website (ISA-WEB05) and mobile app (ISA-APP01).
BEGIN;

ALTER TABLE public.myplug_analytics_installations
  ADD COLUMN IF NOT EXISTS platform text,
  ADD COLUMN IF NOT EXISTS device_type text,
  ADD COLUMN IF NOT EXISTS device_model text,
  ADD COLUMN IF NOT EXISTS os_name text,
  ADD COLUMN IF NOT EXISTS os_version text,
  ADD COLUMN IF NOT EXISTS browser_name text,
  ADD COLUMN IF NOT EXISTS browser_version text,
  ADD COLUMN IF NOT EXISTS app_version text,
  ADD COLUMN IF NOT EXISTS screen_resolution text,
  ADD COLUMN IF NOT EXISTS timezone text,
  ADD COLUMN IF NOT EXISTS language text;

CREATE INDEX IF NOT EXISTS myplug_analytics_installations_user_idx
  ON public.myplug_analytics_installations(user_id, last_seen_at DESC);

CREATE OR REPLACE FUNCTION public.myplug_update_installation_device(p_installation uuid, p_device jsonb)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_platform text;
BEGIN
  IF p_installation IS NULL OR p_device IS NULL OR jsonb_typeof(p_device) IS DISTINCT FROM 'object' THEN
    RETURN;
  END IF;

  v_platform := nullif(left(trim(coalesce(p_device->>'platform', '')), 20), '');
  IF v_platform IS NOT NULL AND v_platform NOT IN ('web', 'android', 'ios') THEN
    v_platform := NULL;
  END IF;

  UPDATE public.myplug_analytics_installations
  SET
    platform = COALESCE(v_platform, platform),
    device_type = COALESCE(nullif(left(trim(coalesce(p_device->>'device_type', '')), 40), ''), device_type),
    device_model = COALESCE(nullif(left(trim(coalesce(p_device->>'device_model', '')), 80), ''), device_model),
    os_name = COALESCE(nullif(left(trim(coalesce(p_device->>'os_name', '')), 60), ''), os_name),
    os_version = COALESCE(nullif(left(trim(coalesce(p_device->>'os_version', '')), 40), ''), os_version),
    browser_name = COALESCE(nullif(left(trim(coalesce(p_device->>'browser_name', '')), 60), ''), browser_name),
    browser_version = COALESCE(nullif(left(trim(coalesce(p_device->>'browser_version', '')), 40), ''), browser_version),
    app_version = COALESCE(nullif(left(trim(coalesce(p_device->>'app_version', '')), 40), ''), app_version),
    screen_resolution = COALESCE(nullif(left(trim(coalesce(p_device->>'screen_resolution', '')), 30), ''), screen_resolution),
    timezone = COALESCE(nullif(left(trim(coalesce(p_device->>'timezone', '')), 64), ''), timezone),
    language = COALESCE(nullif(left(trim(coalesce(p_device->>'language', '')), 24), ''), language),
    last_seen_at = now()
  WHERE id = p_installation;
END;
$$;
REVOKE ALL ON FUNCTION public.myplug_update_installation_device(uuid, jsonb) FROM PUBLIC, anon, authenticated;

DROP FUNCTION IF EXISTS public.ingest_myplug_activity(jsonb, uuid, text, boolean);
CREATE OR REPLACE FUNCTION public.ingest_myplug_activity(
  p_events jsonb,
  p_installation uuid,
  p_secret text,
  p_consented boolean,
  p_device jsonb DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  e jsonb; props jsonb; name text; sid uuid; eid uuid; uid uuid := auth.uid(); bid uuid;
  accepted jsonb := '[]'; retry jsonb := '[]'; rejected jsonb := '[]'; duplicates jsonb := '[]';
  oi record; at_source text; at_batch uuid;
BEGIN
  IF jsonb_typeof(p_events) IS DISTINCT FROM 'array' OR jsonb_array_length(p_events) > 25 THEN
    RAISE EXCEPTION 'Invalid event batch';
  END IF;
  IF p_consented IS DISTINCT FROM true OR NOT public.myplug_account_allows_analytics(uid) THEN
    RETURN jsonb_build_object(
      'accepted', '[]'::jsonb,
      'rejected', coalesce((SELECT jsonb_agg(value->>'event_id') FROM jsonb_array_elements(p_events)), '[]'),
      'retry', '[]'::jsonb
    );
  END IF;

  PERFORM public.myplug_register_installation(p_installation, p_secret);
  IF p_device IS NOT NULL THEN
    PERFORM public.myplug_update_installation_device(p_installation, p_device);
  END IF;

  FOR e IN SELECT value FROM jsonb_array_elements(p_events) LOOP
    BEGIN
      eid := (e->>'event_id')::uuid; sid := (e->>'session_id')::uuid; name := e->>'event_name'; props := e->'properties';
      IF eid IS NULL OR sid IS NULL OR name IS NULL OR name = 'purchase_item' OR
        name NOT IN ('page_view','screen_view','session_start','navigation','search','chat_search','filter_applied','view_item','product_click','product_impression','add_to_wishlist','remove_from_wishlist','add_to_cart','remove_from_cart','begin_checkout','purchase','share','login','sign_up','recommendation_results','recommendation_impression','select_item') OR
        jsonb_typeof(props) IS DISTINCT FROM 'object' OR octet_length(props::text) > 2048 OR
        e->>'platform' IS NULL OR e->>'platform' NOT IN ('web','android','ios') OR
        (e->>'occurred_at') IS NULL OR (e->>'occurred_at')::timestamptz NOT BETWEEN now() - interval '7 days' AND now() + interval '5 minutes' THEN
        rejected := rejected || jsonb_build_array(e->>'event_id'); CONTINUE;
      END IF;
      IF EXISTS(SELECT 1 FROM jsonb_object_keys(props) k WHERE k NOT IN
        ('page_path','page_location','screen_name','search_term','search_category','result_count','results_found',
         'item_id','quantity','checkout_id','transaction_id','method','content_type','recommendation_id','recommendation_source','position')) OR
        EXISTS(SELECT 1 FROM jsonb_each(props) v WHERE jsonb_typeof(v.value) NOT IN ('string','number','boolean','null') OR length(v.value::text) > 256) THEN
        rejected := rejected || jsonb_build_array(eid); CONTINUE;
      END IF;
      IF props ? 'page_location' THEN props := props - 'page_location'; END IF;
      IF props ? 'search_term' THEN
        props := jsonb_set(props, '{search_term}', to_jsonb(CASE WHEN length(props->>'search_term') > 80 OR props->>'search_term' ~* '(@|https?:|([0-9][[:space:]-]*){7,}|password|passcode|cvv|cvc|card.?number|pin[ :=_-]*[0-9]|token|secret|address|phone)' THEN '[redacted]' ELSE left(lower(props->>'search_term'), 80) END));
      END IF;
      FOR at_source IN SELECT unnest(ARRAY['page_path','screen_name']) LOOP
        IF props ? at_source THEN
          props := jsonb_set(props, ARRAY[at_source], to_jsonb(left(regexp_replace(split_part(split_part(props->>at_source,'?',1),'#',1),'[0-9a-f]{8}-[0-9a-f-]{27,}',':id','gi'),100)));
        END IF;
      END LOOP;
      IF props ? 'item_id' AND NOT EXISTS(SELECT 1 FROM public.products WHERE id::text = props->>'item_id') THEN
        rejected := rejected || jsonb_build_array(eid); CONTINUE;
      END IF;
      bid := nullif(props->>'recommendation_id','')::uuid;
      IF bid IS NOT NULL THEN
        SELECT b.sources->>(props->>'item_id') INTO at_source FROM public.myplug_recommendation_batches b
         WHERE b.id = bid AND b.created_at >= now() - interval '7 days' AND
          ((uid IS NOT NULL AND b.user_id = uid) OR (uid IS NULL AND b.user_id IS NULL AND b.installation_id = p_installation)) AND
          (props->>'item_id')::uuid = ANY(b.product_ids);
        IF at_source IS NULL THEN props := props - 'recommendation_id' - 'recommendation_source'; bid := NULL;
        ELSE props := jsonb_set(props, '{recommendation_source}', to_jsonb(at_source)); END IF;
      ELSE props := props - 'recommendation_source'; END IF;
      IF name IN ('recommendation_impression','select_item') AND bid IS NULL THEN
        rejected := rejected || jsonb_build_array(eid); CONTINUE;
      END IF;
      PERFORM pg_advisory_xact_lock(hashtextextended(p_installation::text, 0));
      IF (SELECT count(*) FROM public.myplug_analytics_events WHERE installation_id = p_installation AND received_at > now() - interval '1 minute') >= 240 THEN
        retry := retry || jsonb_build_array(eid); CONTINUE;
      END IF;
      IF name IN ('purchase','begin_checkout') THEN
        IF uid IS NULL OR NOT EXISTS(SELECT 1 FROM public.orders WHERE user_id = uid AND id::text = coalesce(props->>'transaction_id', props->>'checkout_id')) THEN
          rejected := rejected || jsonb_build_array(eid); CONTINUE;
        END IF;
      END IF;
      IF name = 'purchase' THEN
        IF NOT EXISTS(SELECT 1 FROM public.orders WHERE id::text = props->>'transaction_id' AND payment_status = 'completed') THEN
          retry := retry || jsonb_build_array(eid); CONTINUE;
        END IF;
        PERFORM pg_advisory_xact_lock(hashtextextended(props->>'transaction_id', 1));
        IF EXISTS(SELECT 1 FROM public.myplug_analytics_events WHERE event_name = 'purchase' AND properties->>'transaction_id' = props->>'transaction_id') THEN
          IF EXISTS(SELECT 1 FROM public.myplug_analytics_events WHERE event_id = eid AND user_id = uid) THEN
            accepted := accepted || jsonb_build_array(eid);
          ELSE
            duplicates := duplicates || jsonb_build_array(eid);
          END IF;
          CONTINUE;
        END IF;
      END IF;
      INSERT INTO public.myplug_analytics_events(event_id,user_id,installation_id,session_id,platform,event_name,occurred_at,properties)
      VALUES(eid,uid,p_installation,sid,e->>'platform',name,(e->>'occurred_at')::timestamptz,props) ON CONFLICT DO NOTHING;
      IF name = 'begin_checkout' THEN
        FOR oi IN SELECT product_id FROM public.order_items WHERE order_id = (props->>'checkout_id')::uuid LOOP
          SELECT (a.properties->>'recommendation_id')::uuid, a.properties->>'recommendation_source' INTO at_batch, at_source
           FROM public.myplug_analytics_events a WHERE a.user_id = uid AND a.event_name = 'add_to_cart' AND a.properties->>'item_id' = oi.product_id::text
           AND a.occurred_at >= now() - interval '7 days' AND a.occurred_at <= (e->>'occurred_at')::timestamptz ORDER BY a.occurred_at DESC LIMIT 1;
          IF at_batch IS NOT NULL THEN
            INSERT INTO public.myplug_checkout_attribution VALUES((props->>'checkout_id')::uuid, oi.product_id, at_batch, at_source) ON CONFLICT DO NOTHING;
          END IF;
        END LOOP;
      END IF;
      IF name = 'purchase' THEN
        FOR oi IN SELECT * FROM public.order_items WHERE order_id = (props->>'transaction_id')::uuid LOOP
          SELECT batch_id, source INTO at_batch, at_source FROM public.myplug_checkout_attribution WHERE order_id = oi.order_id AND product_id = oi.product_id;
          INSERT INTO public.myplug_analytics_events(event_id,user_id,installation_id,session_id,platform,event_name,occurred_at,properties)
          VALUES(gen_random_uuid(),uid,p_installation,sid,e->>'platform','purchase_item',(e->>'occurred_at')::timestamptz,
            jsonb_strip_nulls(jsonb_build_object('transaction_id',oi.order_id,'item_id',oi.product_id,'quantity',oi.quantity,'recommendation_id',at_batch,'recommendation_source',at_source)));
        END LOOP;
      END IF;
      accepted := accepted || jsonb_build_array(eid);
    EXCEPTION WHEN invalid_text_representation OR check_violation OR not_null_violation OR datetime_field_overflow OR invalid_datetime_format THEN
      rejected := rejected || jsonb_build_array(e->>'event_id');
    END;
  END LOOP;
  RETURN jsonb_build_object('accepted', accepted, 'retry', retry, 'rejected', rejected, 'duplicates', duplicates);
END;
$$;
REVOKE ALL ON FUNCTION public.ingest_myplug_activity(jsonb, uuid, text, boolean, jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ingest_myplug_activity(jsonb, uuid, text, boolean, jsonb) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.admin_myplug_customer_intelligence(
  p_start timestamptz,
  p_end timestamptz,
  p_platform text DEFAULT 'all',
  p_customer uuid DEFAULT NULL,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  result jsonb;
BEGIN
  IF auth.uid() IS NULL OR coalesce(public.get_effective_admin_role(auth.uid()), '') NOT IN ('cto','main_admin','ceo','digital_marketing_manager') THEN
    RAISE EXCEPTION 'Customer intelligence access denied' USING ERRCODE = '42501';
  END IF;
  IF p_start IS NULL OR p_end IS NULL OR p_start >= p_end OR p_end - p_start > interval '366 days'
     OR p_platform NOT IN ('all','web','mobile','android','ios') OR p_offset NOT BETWEEN 0 AND 100000 THEN
    RAISE EXCEPTION 'Invalid report filters';
  END IF;

  WITH selected AS MATERIALIZED (
    SELECT a.*, coalesce(a.user_id::text, a.installation_id::text, a.session_id::text) actor
    FROM public.myplug_analytics_events a
    WHERE a.occurred_at >= p_start AND a.occurred_at < p_end
      AND (p_customer IS NULL OR a.user_id = p_customer)
      AND (p_platform = 'all' OR a.platform = p_platform OR (p_platform = 'mobile' AND a.platform IN ('android','ios')))
  ), rolling AS (
    SELECT
      count(DISTINCT coalesce(a.user_id::text, a.installation_id::text, a.session_id::text)) FILTER (WHERE a.occurred_at >= p_end - interval '1 day') dau,
      count(DISTINCT coalesce(a.user_id::text, a.installation_id::text, a.session_id::text)) FILTER (WHERE a.occurred_at >= p_end - interval '7 days') wau,
      count(DISTINCT coalesce(a.user_id::text, a.installation_id::text, a.session_id::text)) mau
    FROM public.myplug_analytics_events a
    WHERE a.occurred_at >= p_end - interval '30 days' AND a.occurred_at < p_end
      AND (p_customer IS NULL OR a.user_id = p_customer)
      AND (p_platform = 'all' OR a.platform = p_platform OR (p_platform = 'mobile' AND a.platform IN ('android','ios')))
  ), customers AS (
    SELECT
      a.user_id,
      count(*) events,
      count(DISTINCT a.session_id) sessions,
      min(a.occurred_at) first_seen,
      max(a.occurred_at) last_seen,
      array_agg(DISTINCT a.platform) platforms,
      count(*) FILTER (WHERE a.event_name = 'search') searches,
      count(*) FILTER (WHERE a.event_name = 'purchase') purchases
    FROM selected a
    WHERE a.user_id IS NOT NULL
    GROUP BY a.user_id
  ), customer_rows AS (
    SELECT
      c.*,
      trim(coalesce(to_jsonb(p)->>'first_name', '') || ' ' || coalesce(to_jsonb(p)->>'last_name', '')) name,
      to_jsonb(p)->>'email' email,
      to_jsonb(p)->>'phone_number' phone_number,
      (
        SELECT jsonb_build_object(
          'platform', i.platform,
          'device_type', i.device_type,
          'device_model', i.device_model,
          'os_name', i.os_name,
          'os_version', i.os_version,
          'browser_name', i.browser_name,
          'browser_version', i.browser_version,
          'app_version', i.app_version,
          'screen_resolution', i.screen_resolution,
          'timezone', i.timezone,
          'language', i.language,
          'last_seen_at', i.last_seen_at
        )
        FROM public.myplug_analytics_installations i
        WHERE i.user_id = c.user_id
        ORDER BY i.last_seen_at DESC
        LIMIT 1
      ) latest_device,
      coalesce((
        SELECT jsonb_agg(jsonb_build_object(
          'id', i.id,
          'platform', i.platform,
          'device_type', i.device_type,
          'device_model', i.device_model,
          'os_name', i.os_name,
          'os_version', i.os_version,
          'browser_name', i.browser_name,
          'browser_version', i.browser_version,
          'app_version', i.app_version,
          'screen_resolution', i.screen_resolution,
          'timezone', i.timezone,
          'language', i.language,
          'first_seen_at', i.created_at,
          'last_seen_at', i.last_seen_at
        ) ORDER BY i.last_seen_at DESC)
        FROM public.myplug_analytics_installations i
        WHERE i.user_id = c.user_id
      ), '[]'::jsonb) devices
    FROM customers c
    LEFT JOIN public.profiles p ON p.id = c.user_id
    ORDER BY c.last_seen DESC, c.user_id
    LIMIT 50 OFFSET CASE WHEN p_customer IS NULL THEN p_offset ELSE 0 END
  ), product_rows AS (
    SELECT
      a.properties->>'item_id' product_id,
      max(p.name) name,
      count(*) FILTER (WHERE a.event_name = 'view_item') views,
      count(*) FILTER (WHERE a.event_name IN ('product_click','select_item')) clicks,
      count(*) FILTER (WHERE a.event_name = 'product_impression') impressions,
      count(*) FILTER (WHERE a.event_name = 'add_to_wishlist') wishlist_adds,
      count(*) FILTER (WHERE a.event_name = 'remove_from_wishlist') wishlist_removes,
      count(*) FILTER (WHERE a.event_name = 'add_to_cart') cart_adds,
      count(*) FILTER (WHERE a.event_name = 'remove_from_cart') cart_removes,
      count(*) FILTER (WHERE a.event_name = 'purchase_item') purchased_orders
    FROM selected a
    JOIN public.products p ON p.id::text = a.properties->>'item_id'
    GROUP BY 1
  ), interest_rows AS (
    SELECT
      a.user_id,
      coalesce(to_jsonb(p)->>'main_category', to_jsonb(p)->>'category', nullif(a.properties->>'search_category', 'All'), matched.category) category,
      sum(public.myplug_event_weight(a.event_name) * exp(-greatest(0, extract(epoch FROM (p_end - a.occurred_at))) / 86400 / 14)) score,
      count(*) signals
    FROM selected a
    LEFT JOIN public.products p ON p.id::text = a.properties->>'item_id'
    LEFT JOIN LATERAL (
      SELECT coalesce(to_jsonb(s)->>'main_category', to_jsonb(s)->>'category') category
      FROM public.products s
      WHERE a.event_name = 'search' AND length(a.properties->>'search_term') >= 3 AND a.properties->>'search_term' <> '[redacted]'
        AND lower(s.name) LIKE '%' || replace(replace(a.properties->>'search_term','%',''),'_','') || '%'
      ORDER BY s.id LIMIT 1
    ) matched ON true
    WHERE a.user_id IS NOT NULL AND public.myplug_event_weight(a.event_name) <> 0
    GROUP BY 1, 2
  ), searches AS (
    SELECT properties->>'search_term' term, count(*) searches, count(*) FILTER (WHERE properties->>'results_found' = 'false') zero_results
    FROM selected WHERE event_name = 'search' GROUP BY 1
  ), performance AS (
    SELECT
      properties->>'recommendation_source' source,
      count(*) FILTER (WHERE event_name = 'recommendation_impression') impressions,
      count(*) FILTER (WHERE event_name = 'select_item') clicks,
      count(*) FILTER (WHERE event_name = 'add_to_cart') cart_adds,
      count(*) FILTER (WHERE event_name = 'purchase_item') purchased_items,
      count(DISTINCT properties->>'transaction_id') FILTER (WHERE event_name = 'purchase_item') converted_orders
    FROM selected WHERE properties ? 'recommendation_id' GROUP BY 1
  ), recent_views AS (
    SELECT DISTINCT ON (a.properties->>'item_id') a.properties->>'item_id' product_id, p.name, a.platform, a.occurred_at
    FROM selected a JOIN public.products p ON p.id::text = a.properties->>'item_id'
    WHERE a.event_name = 'view_item'
    ORDER BY a.properties->>'item_id', a.occurred_at DESC
  ), counts AS (
    SELECT event_name, count(*) total FROM selected GROUP BY 1
  ), timeline AS (
    SELECT a.event_id, a.occurred_at, a.platform, a.event_name, a.properties, p.name product_name
    FROM selected a
    LEFT JOIN public.products p ON p.id::text = a.properties->>'item_id'
    WHERE p_customer IS NOT NULL
    ORDER BY a.occurred_at DESC, a.event_id
    LIMIT 100 OFFSET p_offset
  )
  SELECT jsonb_build_object(
    'events', coalesce((SELECT jsonb_object_agg(event_name, total) FROM counts), '{}'),
    'dau', (SELECT dau FROM rolling),
    'wau', (SELECT wau FROM rolling),
    'mau', (SELECT mau FROM rolling),
    'active_users', (SELECT count(DISTINCT actor) FROM selected),
    'sessions', (SELECT count(DISTINCT session_id) FROM selected),
    'customer_count', (SELECT count(*) FROM customers),
    'opted_out_users', (SELECT count(DISTINCT user_id) FROM public.user_consent WHERE consent_type = 'analytics' AND consent_given = false),
    'customers', coalesce((SELECT jsonb_agg(to_jsonb(c)) FROM customer_rows c), '[]'),
    'products', coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM (SELECT * FROM product_rows ORDER BY views DESC, product_id LIMIT 100) p), '[]'),
    'searches', coalesce((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT * FROM searches ORDER BY searches DESC, term LIMIT 100) s), '[]'),
    'interests', coalesce((SELECT jsonb_agg(to_jsonb(i)) FROM (SELECT * FROM interest_rows WHERE category IS NOT NULL AND category NOT IN ('','[redacted]') AND score > 0 ORDER BY score DESC LIMIT 100) i), '[]'),
    'recommendations', coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM performance r), '[]'),
    'platforms', coalesce((SELECT jsonb_agg(to_jsonb(p)) FROM (SELECT platform, count(*) events, count(DISTINCT actor) active_users FROM selected GROUP BY platform) p), '[]'),
    'recent_views', coalesce((SELECT jsonb_agg(to_jsonb(r)) FROM (SELECT * FROM recent_views ORDER BY occurred_at DESC LIMIT 30) r), '[]'),
    'timeline', coalesce((SELECT jsonb_agg(to_jsonb(t)) FROM timeline t), '[]'),
    'timeline_count', (SELECT count(*) FROM selected WHERE p_customer IS NOT NULL)
  ) INTO result;

  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.admin_myplug_customer_intelligence(timestamptz, timestamptz, text, uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_myplug_customer_intelligence(timestamptz, timestamptz, text, uuid, integer) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
