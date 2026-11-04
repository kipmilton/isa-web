BEGIN;
CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;
CREATE TABLE private.api_security_budgets (
 scope text NOT NULL, subject text NOT NULL, window_start timestamptz NOT NULL,
 window_seconds integer NOT NULL, requests integer NOT NULL,
 PRIMARY KEY(scope,subject,window_start,window_seconds)
);
CREATE INDEX api_security_budgets_expiry ON private.api_security_budgets(window_start);
REVOKE ALL ON private.api_security_budgets FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.consume_security_budget(p_scope text,p_subject uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE seconds integer; v_subject text; maximum integer; used integer; start_at timestamptz;
BEGIN
 IF p_subject IS NULL OR p_scope NOT IN ('ai-query','myplug-chat','gpt-shopping','gift-finder','dhl-quote','fargo-quote','little-cab','myplug-pay','download-product-images','fetch-product-image','device-tokens') THEN
  RAISE EXCEPTION 'Invalid security budget';
 END IF;
 -- Atomic counters work across isolates. Global caps also limit account rotation.
 -- Fixed windows allow a burst across boundaries; upstream WAF remains required.
 DELETE FROM private.api_security_budgets WHERE window_start < now()-interval '2 hours';
 FOREACH seconds IN ARRAY ARRAY[60,3600] LOOP
  start_at:=to_timestamp(floor(extract(epoch FROM now())/seconds)*seconds);
  FOREACH v_subject IN ARRAY ARRAY['global',p_subject::text] LOOP
   maximum:=CASE WHEN v_subject='global' THEN CASE WHEN seconds=60 THEN 600 ELSE 6000 END
                 ELSE CASE WHEN seconds=60 THEN 30 ELSE 300 END END;
   INSERT INTO private.api_security_budgets AS b VALUES(p_scope,v_subject,start_at,seconds,1)
   ON CONFLICT(scope,subject,window_start,window_seconds)
   DO UPDATE SET requests=b.requests+1 WHERE b.requests<maximum
   RETURNING requests INTO used;
   IF NOT FOUND THEN RETURN false; END IF;
  END LOOP;
 END LOOP;
 RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.consume_security_budget(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.consume_security_budget(text,uuid) TO service_role;
COMMIT;
