-- Close client-side vendor plan escalation and make promo preview amounts non-authoritative.
BEGIN;

DROP POLICY IF EXISTS "Vendors can create their own subscriptions" ON public.vendor_subscriptions;
DROP POLICY IF EXISTS "Vendors can update their own subscriptions" ON public.vendor_subscriptions;
DROP POLICY IF EXISTS "Vendors can manage their own subscriptions" ON public.vendor_subscriptions;
DO $$
DECLARE p record;
BEGIN
  -- Remove every non-admin write policy, including older broadly named policies.
  FOR p IN SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'vendor_subscriptions'
      AND cmd IN ('INSERT', 'UPDATE', 'DELETE', 'ALL')
      AND policyname NOT ILIKE '%admin%'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.vendor_subscriptions', p.policyname);
  END LOOP;
END $$;

REVOKE INSERT, UPDATE, DELETE ON public.vendor_subscriptions FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.vendor_subscriptions TO authenticated;
ALTER TABLE public.vendor_subscriptions ADD COLUMN IF NOT EXISTS transaction_id text;
ALTER TABLE public.vendor_subscriptions ADD COLUMN IF NOT EXISTS billing_cycle text;
ALTER TABLE public.vendor_subscriptions ADD COLUMN IF NOT EXISTS payment_method text;

-- Paid entitlements come only from verified Pesapal transactions recorded by myplug-pay.
CREATE OR REPLACE FUNCTION public.activate_vendor_subscription_from_payment(p_transaction_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_tx public.transactions;
  v_plan text;
  v_price numeric;
  v_cycle text;
  v_expires timestamptz;
  v_sub public.vendor_subscriptions;
  v_sub_id uuid;
  v_has_price_kes boolean;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'Authentication required'; END IF;
  SELECT * INTO v_tx FROM public.transactions WHERE id = p_transaction_id AND user_id = v_uid FOR UPDATE;
  IF v_tx.id IS NULL OR v_tx.status <> 'success' OR upper(v_tx.currency) <> 'KES'
     OR lower(v_tx.provider) <> 'pesapal'
     OR coalesce(v_tx.metadata->>'purpose', '') <> 'vendor_subscription' THEN
    RAISE EXCEPTION 'Payment is not verified for a vendor subscription';
  END IF;

  v_plan := v_tx.metadata->>'subscription_plan_type';
  v_price := CASE v_plan WHEN 'premium_weekly' THEN 199 WHEN 'premium_monthly' THEN 699
                         WHEN 'premium_yearly' THEN 8999 WHEN 'pro' THEN 9999 ELSE NULL END;
  v_cycle := CASE v_plan WHEN 'premium_weekly' THEN 'weekly' WHEN 'premium_monthly' THEN 'monthly'
                         WHEN 'premium_yearly' THEN 'yearly' WHEN 'pro' THEN 'monthly' ELSE NULL END;
  IF v_price IS NULL OR v_tx.amount <> v_price THEN RAISE EXCEPTION 'Payment amount does not match the plan'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = v_uid AND p.user_type = 'vendor'
                 AND p.status = 'approved' AND p.vendor_account_status = 'active') THEN
    RAISE EXCEPTION 'An approved vendor account is required';
  END IF;

  IF EXISTS (SELECT 1 FROM public.vendor_subscriptions s WHERE s.transaction_id = p_transaction_id::text) THEN
    SELECT * INTO v_sub FROM public.vendor_subscriptions WHERE transaction_id = p_transaction_id::text LIMIT 1;
    RETURN jsonb_build_object('id', v_sub.id, 'plan_type', v_sub.plan_type, 'expires_at', v_sub.expires_at);
  END IF;

  UPDATE public.vendor_subscriptions SET status = 'cancelled', updated_at = now()
   WHERE vendor_id = v_uid AND status = 'active';
  v_expires := CASE v_cycle WHEN 'weekly' THEN now() + interval '7 days'
                            WHEN 'monthly' THEN now() + interval '1 month'
                            WHEN 'yearly' THEN now() + interval '1 year' END;
  SELECT EXISTS (SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'vendor_subscriptions' AND column_name = 'price_kes')
    INTO v_has_price_kes;
  IF v_has_price_kes THEN
    INSERT INTO public.vendor_subscriptions(vendor_id, plan_type, billing_cycle, price_kes, status,
        started_at, expires_at, auto_renew, payment_method, transaction_id)
    VALUES (v_uid, v_plan, v_cycle, v_price, 'active', now(), v_expires, false, 'pesapal', p_transaction_id::text)
    RETURNING id INTO v_sub_id;
  ELSE
    INSERT INTO public.vendor_subscriptions(vendor_id, plan_type, billing_cycle, monthly_fee_usd,
        amount_paid, status, started_at, expires_at, auto_renew, transaction_id)
    VALUES (v_uid, v_plan, v_cycle, v_price / 100.0, v_price, 'active', now(), v_expires, false, p_transaction_id::text)
    RETURNING id INTO v_sub_id;
  END IF;
  SELECT * INTO v_sub FROM public.vendor_subscriptions WHERE id = v_sub_id;
  RETURN jsonb_build_object('id', v_sub.id, 'plan_type', v_sub.plan_type, 'expires_at', v_sub.expires_at);
END;
$$;

REVOKE ALL ON FUNCTION public.activate_vendor_subscription_from_payment(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.activate_vendor_subscription_from_payment(uuid) TO authenticated;

-- Keep the old signature for deployed clients, but never calculate or disclose a discount
-- from p_subtotal. The trusted apply_promo_code_to_order function remains authoritative.
CREATE OR REPLACE FUNCTION public.validate_promo_code(p_code text, p_subtotal numeric)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_promo public.promo_codes;
  v_total_uses integer;
  v_user_uses integer;
BEGIN
  IF v_uid IS NULL THEN RETURN jsonb_build_object('valid', false, 'message', 'Please sign in to apply a promo code.'); END IF;
  IF v_code = '' THEN RETURN jsonb_build_object('valid', false, 'message', 'Enter a promo code.'); END IF;
  SELECT * INTO v_promo FROM public.promo_codes WHERE code = v_code LIMIT 1;
  IF v_promo.id IS NULL OR NOT v_promo.is_active THEN RETURN jsonb_build_object('valid', false, 'message', 'Invalid or inactive promo code.'); END IF;
  IF now() < v_promo.starts_at THEN RETURN jsonb_build_object('valid', false, 'message', 'This promo code is not active yet.'); END IF;
  IF now() > v_promo.expires_at THEN RETURN jsonb_build_object('valid', false, 'message', 'This promo code has expired.'); END IF;
  IF v_promo.max_total_uses IS NOT NULL THEN
    SELECT count(*) INTO v_total_uses FROM public.promo_code_redemptions r JOIN public.orders o ON o.id = r.order_id
    WHERE r.promo_code_id = v_promo.id AND o.status NOT IN ('cancelled', 'refunded', 'vendor_rejected');
    IF v_total_uses >= v_promo.max_total_uses THEN RETURN jsonb_build_object('valid', false, 'message', 'This promo code has reached its redemption limit.'); END IF;
  END IF;
  IF v_promo.max_uses_per_user IS NOT NULL THEN
    SELECT count(*) INTO v_user_uses FROM public.promo_code_redemptions r JOIN public.orders o ON o.id = r.order_id
    WHERE r.promo_code_id = v_promo.id AND r.user_id = v_uid AND o.status NOT IN ('cancelled', 'refunded', 'vendor_rejected');
    IF v_user_uses >= v_promo.max_uses_per_user THEN RETURN jsonb_build_object('valid', false, 'message', 'You have already used this promo code.'); END IF;
  END IF;
  RETURN jsonb_build_object('valid', true, 'code', v_promo.code, 'discount_percent', v_promo.discount_percent,
    'discount_amount', 0, 'max_discount_kes', v_promo.max_discount_kes,
    'message', format('%s%% promo applied. Final savings are confirmed at checkout.', trim(trailing '0' from trim(trailing '.' from v_promo.discount_percent::text))));
END;
$$;

REVOKE ALL ON FUNCTION public.validate_promo_code(text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_promo_code(text, numeric) TO authenticated;
COMMIT;
