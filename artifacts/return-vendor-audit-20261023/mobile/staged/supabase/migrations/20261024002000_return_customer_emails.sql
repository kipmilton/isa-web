-- Future return decisions and pickup codes only; do not resend historic cases.
CREATE TABLE public.return_email_jobs (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),return_id uuid NOT NULL REFERENCES public.return_requests(id),
 kind text NOT NULL CHECK(kind='pickup'),
 status text NOT NULL DEFAULT 'queued' CHECK(status IN ('queued','processing','sent','failed','skipped')),
 attempts integer NOT NULL DEFAULT 0,next_attempt_at timestamptz NOT NULL DEFAULT now(),
 last_error text,updated_at timestamptz NOT NULL DEFAULT now(),created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(return_id,kind)
);
ALTER TABLE public.return_email_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.return_email_jobs FROM PUBLIC,anon,authenticated;
GRANT ALL ON public.return_email_jobs TO service_role;
GRANT SELECT ON public.return_email_jobs TO authenticated;
CREATE POLICY return_email_admin ON public.return_email_jobs FOR SELECT TO authenticated USING(public.is_admin_actor(auth.uid()));

CREATE FUNCTION public.queue_return_customer_email() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NEW.courier_provider='little_cab' AND NEW.state='booked' AND NEW.received_at IS NULL AND NEW.trip_id IS NOT NULL AND NEW.start_code ~ '^[0-9]{4}$' THEN
   INSERT INTO public.return_email_jobs(return_id,kind) VALUES(NEW.return_id,'pickup') ON CONFLICT DO NOTHING;
  END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER return_pickup_email AFTER INSERT OR UPDATE ON public.return_collections FOR EACH ROW EXECUTE FUNCTION public.queue_return_customer_email();

CREATE FUNCTION public.claim_return_email() RETURNS SETOF public.return_email_jobs LANGUAGE sql SECURITY DEFINER SET search_path='' AS $$
 UPDATE public.return_email_jobs SET status='processing',attempts=attempts+1,updated_at=now()
 WHERE id=(SELECT id FROM public.return_email_jobs WHERE attempts<5 AND (
  (status IN ('queued','failed') AND next_attempt_at<=now()) OR (status='processing' AND updated_at<now()-interval '10 minutes'))
  ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1) RETURNING *;
$$;
REVOKE ALL ON FUNCTION public.claim_return_email() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_return_email() TO service_role;
-- Email delivery is independent of slow courier booking/status requests.
CREATE FUNCTION public.invoke_return_pickup_email_worker() RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE secret text; project_url text;
BEGIN
 SELECT decrypted_secret INTO secret FROM vault.decrypted_secrets WHERE name='little_cab_sync_secret' LIMIT 1;
 SELECT decrypted_secret INTO project_url FROM vault.decrypted_secrets WHERE name='delivery_project_url' LIMIT 1;
 IF secret IS NULL OR project_url IS NULL THEN RETURN; END IF;
 PERFORM net.http_post(url:=rtrim(project_url,'/')||'/functions/v1/return-email-worker',headers:=jsonb_build_object('Content-Type','application/json','x-sync-secret',secret),body:='{}'::jsonb,timeout_milliseconds:=140000);
END $$;
REVOKE ALL ON FUNCTION public.invoke_return_pickup_email_worker() FROM PUBLIC,anon,authenticated;
SELECT cron.schedule('myplug-return-pickup-emails','* * * * *',$$SELECT public.invoke_return_pickup_email_worker()$$);
NOTIFY pgrst,'reload schema';
