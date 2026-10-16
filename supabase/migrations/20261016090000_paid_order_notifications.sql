-- Add a website-only queue. No triggers or changes to existing app tables/functions.
-- Only server-verified website payments enqueue work explicitly.
CREATE TABLE IF NOT EXISTS public.order_notification_jobs (
  order_id uuid PRIMARY KEY REFERENCES public.orders(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','processing','sent','failed')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  last_error text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.order_notification_jobs ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.order_notification_jobs FROM anon,authenticated;
GRANT SELECT ON public.order_notification_jobs TO authenticated;
GRANT ALL ON public.order_notification_jobs TO service_role;
CREATE POLICY order_notification_jobs_admin ON public.order_notification_jobs FOR SELECT TO authenticated
  USING(public.is_admin_actor(auth.uid()));

CREATE INDEX order_notification_jobs_pending ON public.order_notification_jobs(next_attempt_at) WHERE status='pending';

CREATE OR REPLACE FUNCTION public.claim_order_notification() RETURNS SETOF public.order_notification_jobs
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  UPDATE order_notification_jobs SET status=CASE WHEN attempts>=5 THEN 'failed' ELSE 'pending' END,
    last_error='Notification worker interrupted; retrying unsent recipients',updated_at=now()
    WHERE status='processing' AND updated_at<now()-interval '15 minutes';
  RETURN QUERY UPDATE order_notification_jobs SET status='processing',attempts=attempts+1,updated_at=now()
    WHERE order_id IN (SELECT order_id FROM order_notification_jobs
      WHERE status='pending' AND next_attempt_at<=now() ORDER BY next_attempt_at FOR UPDATE SKIP LOCKED LIMIT 1)
    RETURNING *;
END $$;
REVOKE ALL ON FUNCTION public.claim_order_notification() FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_order_notification() TO service_role;

CREATE OR REPLACE FUNCTION public.retry_order_notifications(p_order_id uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT COALESCE(public.is_admin_actor(auth.uid()),false) THEN RAISE EXCEPTION 'Admin access required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM orders WHERE id=p_order_id AND payment_status IN ('paid','completed')) THEN RAISE EXCEPTION 'Paid order required'; END IF;
  IF NOT EXISTS(SELECT 1 FROM transactions WHERE order_id=p_order_id AND status='success' AND metadata->>'checkout_source'='website') THEN RAISE EXCEPTION 'Verified website payment required'; END IF;
  INSERT INTO order_notification_jobs(order_id) VALUES(p_order_id)
  ON CONFLICT(order_id) DO UPDATE SET status='pending',attempts=0,next_attempt_at=now(),last_error=NULL,updated_at=now()
    WHERE order_notification_jobs.status IN ('failed','pending');
END $$;
REVOKE ALL ON FUNCTION public.retry_order_notifications(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.retry_order_notifications(uuid) TO authenticated;

-- A separate schedule avoids changing or delaying the live app's ride worker.
CREATE FUNCTION public.invoke_website_order_worker() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE project_url text; secret text;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM order_notification_jobs WHERE
      (status='pending' AND next_attempt_at<=now()) OR
      (status='processing' AND updated_at<now()-interval '15 minutes')) THEN RETURN; END IF;
  SELECT decrypted_secret INTO project_url FROM vault.decrypted_secrets WHERE name='delivery_project_url' LIMIT 1;
  SELECT decrypted_secret INTO secret FROM vault.decrypted_secrets WHERE name='little_cab_sync_secret' LIMIT 1;
  IF project_url IS NULL OR secret IS NULL THEN RAISE EXCEPTION 'Website notification worker configuration missing'; END IF;
  PERFORM net.http_post(url:=rtrim(project_url,'/')||'/functions/v1/website-order-worker',
    headers:=jsonb_build_object('Content-Type','application/json','x-sync-secret',secret),
    body:='{}'::jsonb,timeout_milliseconds:=140000);
END $$;
REVOKE ALL ON FUNCTION public.invoke_website_order_worker() FROM PUBLIC,anon,authenticated;
SELECT cron.schedule('myplug-website-order-notifications','* * * * *',$$SELECT public.invoke_website_order_worker()$$);
