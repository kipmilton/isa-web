
-- =============================================
-- 1. CRITICAL: Fix admin_roles public exposure
-- =============================================
DROP POLICY IF EXISTS "Users can view admin roles" ON public.admin_roles;
CREATE POLICY "Users can view own admin role" ON public.admin_roles
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());

-- =============================================
-- 2. CRITICAL: Fix profiles exposure via product_reviews
-- =============================================
DROP POLICY IF EXISTS "Users can view profiles that have reviews" ON public.profiles;
DROP POLICY IF EXISTS "Profiles are viewable by review authors" ON public.profiles;

-- =============================================
-- 3. CRITICAL: Enable RLS on unprotected tables
-- =============================================
ALTER TABLE IF EXISTS public.email_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Only service role can access email logs" ON public.email_logs;
CREATE POLICY "Only service role can access email logs" ON public.email_logs
  FOR ALL USING (auth.role() = 'service_role');

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='user_devices') THEN
    ALTER TABLE public.user_devices ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can manage own devices" ON public.user_devices;
    CREATE POLICY "Users can manage own devices" ON public.user_devices
      FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
  END IF;
END $$;

ALTER TABLE IF EXISTS public.disputes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own disputes" ON public.disputes;
CREATE POLICY "Users can view own disputes" ON public.disputes
  FOR SELECT TO authenticated USING (user_id = auth.uid() OR vendor_id = auth.uid());
DROP POLICY IF EXISTS "Users can create disputes" ON public.disputes;
CREATE POLICY "Users can create disputes" ON public.disputes
  FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "Admins can manage disputes" ON public.disputes;
CREATE POLICY "Admins can manage disputes" ON public.disputes
  FOR ALL TO authenticated USING (public.is_admin_actor(auth.uid()));

ALTER TABLE IF EXISTS public.notification_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view own notification logs" ON public.notification_logs;
CREATE POLICY "Users can view own notification logs" ON public.notification_logs
  FOR SELECT TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "Service role can manage notification logs" ON public.notification_logs;
CREATE POLICY "Service role can manage notification logs" ON public.notification_logs
  FOR ALL USING (auth.role() = 'service_role');

DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='warranty_claims') THEN
    ALTER TABLE public.warranty_claims ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can view own warranty claims" ON public.warranty_claims;
    CREATE POLICY "Users can view own warranty claims" ON public.warranty_claims
      FOR SELECT TO authenticated USING (user_id = auth.uid());
    DROP POLICY IF EXISTS "Admins can manage warranty claims" ON public.warranty_claims;
    CREATE POLICY "Admins can manage warranty claims" ON public.warranty_claims
      FOR ALL TO authenticated USING (public.is_admin_actor(auth.uid()));
  END IF;
END $$;

ALTER TABLE IF EXISTS public.cart_sessions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can manage own cart sessions" ON public.cart_sessions;
CREATE POLICY "Users can manage own cart sessions" ON public.cart_sessions
  FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- =============================================
-- 4. CRITICAL: Fix privilege escalation on user_points
-- =============================================
DROP POLICY IF EXISTS "System can update user points" ON public.user_points;
CREATE POLICY "Service role can update user points" ON public.user_points
  FOR UPDATE USING (auth.role() = 'service_role');

-- =============================================
-- 5. CRITICAL: Fix privilege escalation on points_transactions
-- =============================================
DROP POLICY IF EXISTS "System can insert transactions" ON public.points_transactions;
CREATE POLICY "Service role can insert transactions" ON public.points_transactions
  FOR INSERT WITH CHECK (auth.role() = 'service_role');

-- =============================================
-- 6. Fix delivery_orders overly permissive policies
-- =============================================
DROP POLICY IF EXISTS "Users can view delivery orders" ON public.delivery_orders;
DROP POLICY IF EXISTS "Users can update delivery orders" ON public.delivery_orders;
DROP POLICY IF EXISTS "Users can insert delivery orders" ON public.delivery_orders;

-- =============================================
-- 7. Fix user_violations privilege escalation
-- =============================================
DROP POLICY IF EXISTS "System can manage violations" ON public.user_violations;
CREATE POLICY "Service role can manage violations" ON public.user_violations
  FOR ALL USING (auth.role() = 'service_role');

-- =============================================
-- 8. Fix trending_posts - only admins should manage
-- =============================================
DROP POLICY IF EXISTS "Authenticated users can insert trending posts" ON public.trending_posts;
DROP POLICY IF EXISTS "Authenticated users can update trending posts" ON public.trending_posts;
DROP POLICY IF EXISTS "Authenticated users can delete trending posts" ON public.trending_posts;
CREATE POLICY "Admins can insert trending posts" ON public.trending_posts
  FOR INSERT TO authenticated WITH CHECK (public.is_admin_actor(auth.uid()));
CREATE POLICY "Admins can update trending posts" ON public.trending_posts
  FOR UPDATE TO authenticated USING (public.is_admin_actor(auth.uid()));
CREATE POLICY "Admins can delete trending posts" ON public.trending_posts
  FOR DELETE TO authenticated USING (public.is_admin_actor(auth.uid()));

-- =============================================
-- 9. Fix mutable search_path on key functions
-- =============================================
CREATE OR REPLACE FUNCTION public.ensure_single_default_address()
  RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN
  IF NEW.is_default = true THEN
    UPDATE public.customer_addresses SET is_default = false WHERE user_id = NEW.user_id AND id != NEW.id;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.update_support_tickets_updated_at()
  RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN NEW.updated_at = now(); RETURN NEW; END;
$function$;

CREATE OR REPLACE FUNCTION public.update_chat_sessions_timestamp()
  RETURNS trigger LANGUAGE plpgsql SET search_path = ''
AS $function$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$function$;

CREATE OR REPLACE FUNCTION public.update_conversation_timestamp()
  RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  UPDATE public.chat_conversations SET updated_at = now() WHERE id = NEW.conversation_id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_session_message_count(session_id uuid)
  RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  UPDATE public.chat_sessions SET message_count = message_count + 1, updated_at = NOW() WHERE id = session_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.increment_user_chat_count(user_id uuid)
  RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  UPDATE public.user_profiles SET total_chats = total_chats + 1, last_chat_at = NOW() WHERE id = user_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.calculate_vendor_earnings()
  RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF NEW.status = 'delivered' AND OLD.status != 'delivered' THEN
    INSERT INTO public.vendor_earnings (vendor_id, order_id, amount, commission_rate, net_amount, status, available_date)
    SELECT p.vendor_id, NEW.id, oi.total_price, COALESCE(p.commission_percentage, 10.0),
      oi.total_price * (1 - COALESCE(p.commission_percentage, 10.0) / 100.0), 'available', NOW() + INTERVAL '48 hours'
    FROM public.order_items oi JOIN public.products p ON oi.product_id = p.id WHERE oi.order_id = NEW.id
    ON CONFLICT (order_id, vendor_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_order_return()
  RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.vendor_earnings SET status = 'on_hold', updated_at = NOW() WHERE order_id = NEW.order_id AND status IN ('pending', 'available');
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status = 'rejected' AND OLD.status != 'rejected' THEN
    UPDATE public.vendor_earnings SET status = 'available', updated_at = NOW() WHERE order_id = NEW.order_id AND status = 'on_hold';
  END IF;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_notification_read(notification_id uuid)
  RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  UPDATE public.user_notifications SET is_read = true, read_at = NOW() WHERE id = notification_id AND user_id = auth.uid();
  RETURN FOUND;
END;
$function$;

CREATE OR REPLACE FUNCTION public.mark_all_notifications_read()
  RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE updated_count INTEGER;
BEGIN
  UPDATE public.user_notifications SET is_read = true, read_at = NOW() WHERE user_id = auth.uid() AND is_read = false;
  GET DIAGNOSTICS updated_count = ROW_COUNT;
  RETURN updated_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.is_user_suspended(user_uuid uuid)
  RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  RETURN EXISTS (SELECT 1 FROM public.user_violations WHERE user_id = user_uuid AND is_suspended = true);
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_violation_count(user_uuid uuid, violation_type_param text)
  RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  RETURN COALESCE((SELECT violation_count FROM public.user_violations WHERE user_id = user_uuid AND violation_type = violation_type_param), 0);
END;
$function$;

CREATE OR REPLACE FUNCTION public.cleanup_old_security_records()
  RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_deleted_count INTEGER := 0;
BEGIN
  DELETE FROM public.rate_limit_attempts WHERE last_attempt_at < NOW() - INTERVAL '24 hours';
  GET DIAGNOSTICS v_deleted_count = ROW_COUNT;
  DELETE FROM public.security_events WHERE created_at < NOW() - INTERVAL '30 days';
  RETURN v_deleted_count;
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_audit_event(
  p_user_id uuid, p_action varchar, p_action_type varchar, p_resource_type varchar,
  p_resource_id uuid DEFAULT NULL, p_old_values jsonb DEFAULT NULL, p_new_values jsonb DEFAULT NULL, p_details text DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_log_id UUID;
BEGIN
  INSERT INTO public.audit_logs (user_id, action, action_type, resource_type, resource_id, old_values, new_values, details, ip_address, user_agent)
  VALUES (p_user_id, p_action, p_action_type, p_resource_type, p_resource_id, p_old_values, p_new_values, p_details,
    current_setting('request.headers')::json->>'x-forwarded-for', current_setting('request.headers')::json->>'user-agent')
  RETURNING id INTO v_log_id;
  RETURN v_log_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.check_rate_limit(
  p_action varchar, p_identifier varchar, p_max_attempts integer DEFAULT 10, p_window_minutes integer DEFAULT 60
) RETURNS TABLE(is_allowed boolean, remaining_attempts integer, blocked_until timestamptz)
  LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE
  v_attempt_record public.rate_limit_attempts%ROWTYPE;
  v_window_start TIMESTAMPTZ;
  v_remaining_attempts INTEGER;
  v_is_allowed BOOLEAN := true;
  v_blocked_until TIMESTAMPTZ := NULL;
BEGIN
  v_window_start := NOW() - INTERVAL '1 minute' * p_window_minutes;
  SELECT * INTO v_attempt_record FROM public.rate_limit_attempts WHERE action = p_action AND identifier = p_identifier;
  IF v_attempt_record IS NULL THEN
    INSERT INTO public.rate_limit_attempts (action, identifier, attempt_count, first_attempt_at, last_attempt_at) VALUES (p_action, p_identifier, 1, NOW(), NOW());
    v_remaining_attempts := p_max_attempts - 1;
  ELSE
    IF v_attempt_record.is_blocked AND v_attempt_record.blocked_until > NOW() THEN
      v_is_allowed := false; v_blocked_until := v_attempt_record.blocked_until; v_remaining_attempts := 0;
    ELSIF v_attempt_record.last_attempt_at < v_window_start THEN
      UPDATE public.rate_limit_attempts SET attempt_count = 1, first_attempt_at = NOW(), last_attempt_at = NOW(), is_blocked = false, blocked_until = NULL WHERE id = v_attempt_record.id;
      v_remaining_attempts := p_max_attempts - 1;
    ELSIF v_attempt_record.attempt_count >= p_max_attempts THEN
      v_is_allowed := false; v_remaining_attempts := 0;
      UPDATE public.rate_limit_attempts SET is_blocked = true, blocked_until = NOW() + INTERVAL '1 hour' WHERE id = v_attempt_record.id;
      v_blocked_until := NOW() + INTERVAL '1 hour';
    ELSE
      UPDATE public.rate_limit_attempts SET attempt_count = attempt_count + 1, last_attempt_at = NOW() WHERE id = v_attempt_record.id;
      v_remaining_attempts := p_max_attempts - v_attempt_record.attempt_count - 1;
    END IF;
  END IF;
  RETURN QUERY SELECT v_is_allowed, v_remaining_attempts, v_blocked_until;
END;
$function$;

CREATE OR REPLACE FUNCTION public.log_security_event(
  p_event_type varchar, p_action varchar, p_identifier varchar,
  p_user_agent text DEFAULT NULL, p_ip_address inet DEFAULT NULL,
  p_success boolean DEFAULT false, p_error_message text DEFAULT NULL, p_metadata jsonb DEFAULT NULL
) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_event_id UUID;
BEGIN
  INSERT INTO public.security_events (event_type, action, identifier, user_agent, ip_address, success, error_message, metadata)
  VALUES (p_event_type, p_action, p_identifier, p_user_agent, p_ip_address, p_success, p_error_message, p_metadata)
  RETURNING id INTO v_event_id;
  RETURN v_event_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.get_user_data_export(p_user_id uuid)
  RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_user_data JSONB; v_profile JSONB; v_orders JSONB; v_consent JSONB;
BEGIN
  SELECT jsonb_build_object('id', id, 'email', email, 'first_name', first_name, 'last_name', last_name,
    'phone_number', phone_number, 'date_of_birth', date_of_birth, 'gender', gender,
    'county', county, 'constituency', constituency, 'ward', ward, 'location', location,
    'created_at', created_at, 'updated_at', updated_at) INTO v_profile FROM public.profiles WHERE id = p_user_id;
  SELECT jsonb_agg(jsonb_build_object('id', id, 'order_no', order_no, 'total_price', total_price, 'status', status, 'created_at', created_at, 'updated_at', updated_at))
    INTO v_orders FROM public.orders WHERE user_id = p_user_id;
  SELECT jsonb_agg(jsonb_build_object('consent_type', consent_type, 'consent_given', consent_given, 'consent_date', consent_date))
    INTO v_consent FROM public.user_consent WHERE user_id = p_user_id;
  v_user_data := jsonb_build_object('export_date', NOW(), 'profile', v_profile, 'orders', COALESCE(v_orders, '[]'::jsonb), 'consent_records', COALESCE(v_consent, '[]'::jsonb));
  RETURN v_user_data;
END;
$function$;

CREATE OR REPLACE FUNCTION public.anonymize_user_data(p_user_id uuid)
  RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
BEGIN
  UPDATE public.profiles SET first_name = 'Deleted User', last_name = '', phone_number = NULL,
    date_of_birth = NULL, gender = NULL, is_anonymized = TRUE, email = CONCAT('deleted_', p_user_id, '@anonymized.local')
  WHERE id = p_user_id;
  UPDATE public.orders SET user_id = NULL, delivery_address = NULL WHERE user_id = p_user_id;
  PERFORM public.log_audit_event(p_user_id, 'Account anonymized', 'UPDATE', 'account', p_user_id, NULL, jsonb_build_object('status', 'anonymized'), 'User data anonymized per deletion request');
END;
$function$;

CREATE OR REPLACE FUNCTION public.delete_user_account(p_user_id uuid, p_reason text DEFAULT NULL)
  RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = ''
AS $function$
DECLARE v_result JSONB; v_order_count INTEGER;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM auth.users WHERE id = p_user_id) THEN
    RETURN jsonb_build_object('success', FALSE, 'message', 'User not found', 'error_code', 'USER_NOT_FOUND');
  END IF;
  SELECT COUNT(*) INTO v_order_count FROM public.orders WHERE user_id = p_user_id;
  PERFORM public.anonymize_user_data(p_user_id);
  UPDATE public.profiles SET deletion_completed_at = NOW(), data_retention_until = NOW() + INTERVAL '7 years' WHERE id = p_user_id;
  UPDATE public.account_deletion_requests SET status = 'completed', completed_at = NOW() WHERE user_id = p_user_id AND status = 'confirmed';
  PERFORM public.log_audit_event(p_user_id, 'Account deleted permanently', 'DELETE', 'account', p_user_id, NULL,
    jsonb_build_object('status', 'deleted_with_anonymized_orders', 'orders_count', v_order_count, 'reason', COALESCE(p_reason, 'User requested deletion')), 'Account permanently deleted');
  v_result := jsonb_build_object('success', TRUE, 'message', 'Account deletion completed successfully',
    'data_retained', jsonb_build_object('anonymized_orders', v_order_count, 'retention_period', '7 years', 'retention_until', NOW() + INTERVAL '7 years'));
  RETURN v_result;
END;
$function$;
