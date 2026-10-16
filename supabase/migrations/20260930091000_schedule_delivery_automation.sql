-- Scheduled recovery is required even when the accepting app closes immediately.
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS supabase_vault;
CREATE FUNCTION public.invoke_delivery_automation(p_function text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE project_url text; secret text;
BEGIN
 IF p_function NOT IN ('little-cab-worker','little-cab-sync') THEN RAISE EXCEPTION 'Invalid worker'; END IF;
 SELECT decrypted_secret INTO project_url FROM vault.decrypted_secrets WHERE name='delivery_project_url' LIMIT 1;
 SELECT decrypted_secret INTO secret FROM vault.decrypted_secrets WHERE name='little_cab_sync_secret' LIMIT 1;
 IF project_url IS NULL OR secret IS NULL THEN RETURN; END IF;
 PERFORM net.http_post(url:=rtrim(project_url,'/')||'/functions/v1/'||p_function,
   headers:=jsonb_build_object('Content-Type','application/json','x-sync-secret',secret),body:='{}'::jsonb,timeout_milliseconds:=140000);
END $$;
REVOKE ALL ON FUNCTION public.invoke_delivery_automation(text) FROM PUBLIC,anon,authenticated;
CREATE FUNCTION public.wake_delivery_worker() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF NEW.booking_state='queued' AND OLD.booking_state IS DISTINCT FROM NEW.booking_state THEN
   PERFORM public.invoke_delivery_automation('little-cab-worker');
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER wake_delivery_worker AFTER UPDATE OF booking_state ON public.vendor_fulfillments FOR EACH ROW EXECUTE FUNCTION public.wake_delivery_worker();
SELECT cron.schedule('myplug-delivery-worker','* * * * *',$$SELECT public.invoke_delivery_automation('little-cab-worker')$$);
SELECT cron.schedule('myplug-delivery-sync','* * * * *',$$SELECT public.invoke_delivery_automation('little-cab-sync')$$);
