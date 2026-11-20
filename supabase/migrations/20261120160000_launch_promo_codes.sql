-- Launch Promo Codes & Server-Validated Discounts (MYPLUG5)
-- Shared migration for website (ISA-WEB05) and mobile app (ISA-APP01).
BEGIN;

CREATE TABLE IF NOT EXISTS public.promo_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (code = upper(trim(code)) AND length(code) BETWEEN 2 AND 32),
  campaign_slug text,
  description text,
  discount_percent numeric(5,2) NOT NULL CHECK (discount_percent > 0 AND discount_percent <= 50),
  max_discount_kes numeric(10,2) CHECK (max_discount_kes IS NULL OR max_discount_kes > 0),
  max_uses_per_user integer CHECK (max_uses_per_user IS NULL OR max_uses_per_user > 0),
  max_total_uses integer CHECK (max_total_uses IS NULL OR max_total_uses > 0),
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '30 days'),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.promo_codes ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.promo_codes FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.promo_codes TO authenticated;

DROP POLICY IF EXISTS promo_codes_admin_all ON public.promo_codes;
CREATE POLICY promo_codes_admin_all ON public.promo_codes
  FOR ALL TO authenticated
  USING (public.get_effective_admin_role(auth.uid()) IN ('cto', 'main_admin', 'ceo', 'digital_marketing_manager'))
  WITH CHECK (public.get_effective_admin_role(auth.uid()) IN ('cto', 'main_admin', 'ceo', 'digital_marketing_manager'));

CREATE TABLE IF NOT EXISTS public.promo_code_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  promo_code_id uuid NOT NULL REFERENCES public.promo_codes(id) ON DELETE CASCADE,
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  code text NOT NULL,
  discount_amount numeric(10,2) NOT NULL CHECK (discount_amount >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_promo_redemptions_code_user
  ON public.promo_code_redemptions (promo_code_id, user_id);
CREATE INDEX IF NOT EXISTS idx_promo_redemptions_created
  ON public.promo_code_redemptions (created_at DESC);

ALTER TABLE public.promo_code_redemptions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.promo_code_redemptions FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.promo_code_redemptions TO authenticated;

DROP POLICY IF EXISTS promo_redemptions_own_read ON public.promo_code_redemptions;
CREATE POLICY promo_redemptions_own_read ON public.promo_code_redemptions
  FOR SELECT TO authenticated
  USING (
    auth.uid() = user_id
    OR public.get_effective_admin_role(auth.uid()) IN ('cto', 'main_admin', 'ceo', 'digital_marketing_manager')
  );

ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS promo_code text;
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS discount_amount numeric(10,2) DEFAULT 0;

-- Seed the 1-month launch promo code (5% off every order during launch).
INSERT INTO public.promo_codes (
  code, campaign_slug, description, discount_percent,
  max_discount_kes, max_uses_per_user, max_total_uses,
  starts_at, expires_at, is_active
) VALUES (
  'MYPLUG5', 'launch', 'MyPlug Launch Campaign — 5% off every order', 5.00,
  NULL, NULL, NULL,
  now(), now() + interval '30 days', true
) ON CONFLICT (code) DO NOTHING;

-- Public read-only status check for /promo/ticket and /promo/launch landing screens.
CREATE OR REPLACE FUNCTION public.get_launch_campaign_status(p_slug text DEFAULT 'launch')
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_promo public.promo_codes;
  v_active boolean := false;
BEGIN
  SELECT * INTO v_promo
  FROM public.promo_codes
  WHERE (campaign_slug = coalesce(nullif(trim(p_slug), ''), 'launch') OR code = 'MYPLUG5')
  ORDER BY (campaign_slug = p_slug) DESC, is_active DESC, expires_at DESC
  LIMIT 1;

  IF v_promo.id IS NOT NULL THEN
    v_active := v_promo.is_active AND now() >= v_promo.starts_at AND now() <= v_promo.expires_at;
    IF v_active AND v_promo.max_total_uses IS NOT NULL THEN
      IF (
        SELECT count(*)
        FROM public.promo_code_redemptions r
        JOIN public.orders o ON o.id = r.order_id
        WHERE r.promo_code_id = v_promo.id
          AND o.status NOT IN ('cancelled', 'refunded', 'vendor_rejected')
      ) >= v_promo.max_total_uses THEN
        v_active := false;
      END IF;
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'active', v_active,
    'code', coalesce(v_promo.code, 'MYPLUG5'),
    'discount_percent', coalesce(v_promo.discount_percent, 5),
    'expires_at', v_promo.expires_at
  );
END $$;

REVOKE ALL ON FUNCTION public.get_launch_campaign_status(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_launch_campaign_status(text) TO anon, authenticated;

-- Preview validation for checkout UI (does not mutate orders).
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
  v_discount numeric;
BEGIN
  IF v_uid IS NULL THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Please sign in to apply a promo code.');
  END IF;
  IF v_code = '' THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Enter a promo code.');
  END IF;
  IF p_subtotal IS NULL OR p_subtotal <= 0 THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Your cart is empty.');
  END IF;

  SELECT * INTO v_promo FROM public.promo_codes WHERE code = v_code LIMIT 1;
  IF v_promo.id IS NULL OR NOT v_promo.is_active THEN
    RETURN jsonb_build_object('valid', false, 'message', 'Invalid or inactive promo code.');
  END IF;
  IF now() < v_promo.starts_at THEN
    RETURN jsonb_build_object('valid', false, 'message', 'This promo code is not active yet.');
  END IF;
  IF now() > v_promo.expires_at THEN
    RETURN jsonb_build_object('valid', false, 'message', 'This promo code has expired.');
  END IF;

  IF v_promo.max_total_uses IS NOT NULL THEN
    SELECT count(*) INTO v_total_uses
    FROM public.promo_code_redemptions r
    JOIN public.orders o ON o.id = r.order_id
    WHERE r.promo_code_id = v_promo.id
      AND o.status NOT IN ('cancelled', 'refunded', 'vendor_rejected');
    IF v_total_uses >= v_promo.max_total_uses THEN
      RETURN jsonb_build_object('valid', false, 'message', 'This promo code has reached its redemption limit.');
    END IF;
  END IF;

  IF v_promo.max_uses_per_user IS NOT NULL THEN
    SELECT count(*) INTO v_user_uses
    FROM public.promo_code_redemptions r
    JOIN public.orders o ON o.id = r.order_id
    WHERE r.promo_code_id = v_promo.id
      AND r.user_id = v_uid
      AND o.status NOT IN ('cancelled', 'refunded', 'vendor_rejected');
    IF v_user_uses >= v_promo.max_uses_per_user THEN
      RETURN jsonb_build_object('valid', false, 'message', 'You have already used this promo code.');
    END IF;
  END IF;

  v_discount := round((p_subtotal * (v_promo.discount_percent / 100.0))::numeric, 2);
  IF v_promo.max_discount_kes IS NOT NULL AND v_discount > v_promo.max_discount_kes THEN
    v_discount := v_promo.max_discount_kes;
  END IF;
  v_discount := greatest(0, least(v_discount, greatest(0, round((p_subtotal - 1)::numeric, 2))));

  RETURN jsonb_build_object(
    'valid', true,
    'code', v_promo.code,
    'discount_percent', v_promo.discount_percent,
    'discount_amount', v_discount,
    'max_discount_kes', v_promo.max_discount_kes,
    'message', format('%s%% off applied!', trim(trailing '0' from trim(trailing '.' from v_promo.discount_percent::text)))
  );
END $$;

REVOKE ALL ON FUNCTION public.validate_promo_code(text, numeric) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.validate_promo_code(text, numeric) TO authenticated;

-- Authoritative server-side application of a promo code to a pending unpaid order.
CREATE OR REPLACE FUNCTION public.apply_promo_code_to_order(p_order_id uuid, p_code text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_code text := upper(trim(coalesce(p_code, '')));
  v_order public.orders;
  v_promo public.promo_codes;
  v_subtotal numeric;
  v_discount numeric;
  v_total numeric;
  v_total_uses integer;
  v_user_uses integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF v_code = '' THEN
    RAISE EXCEPTION 'Promo code is required';
  END IF;

  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id AND user_id = v_uid FOR UPDATE;
  IF v_order.id IS NULL THEN
    RAISE EXCEPTION 'Order not found';
  END IF;
  IF v_order.status <> 'pending' OR coalesce(v_order.payment_status, 'pending') <> 'pending' THEN
    RAISE EXCEPTION 'Promo code can only be applied to a pending unpaid order';
  END IF;
  IF upper(coalesce(v_order.currency, 'KES')) <> 'KES' THEN
    RAISE EXCEPTION 'Promo codes are only supported for KES orders';
  END IF;
  IF EXISTS (SELECT 1 FROM public.transactions WHERE order_id = v_order.id)
     OR EXISTS (SELECT 1 FROM public.payments WHERE order_id = v_order.id) THEN
    RAISE EXCEPTION 'Apply promo code before initiating payment';
  END IF;

  SELECT * INTO v_promo FROM public.promo_codes WHERE code = v_code FOR UPDATE;
  IF v_promo.id IS NULL OR NOT v_promo.is_active THEN
    RAISE EXCEPTION 'Invalid or inactive promo code';
  END IF;
  IF now() < v_promo.starts_at OR now() > v_promo.expires_at THEN
    RAISE EXCEPTION 'This promo code has expired';
  END IF;

  IF v_promo.max_total_uses IS NOT NULL THEN
    SELECT count(*) INTO v_total_uses
    FROM public.promo_code_redemptions r
    JOIN public.orders o ON o.id = r.order_id
    WHERE r.promo_code_id = v_promo.id
      AND r.order_id <> v_order.id
      AND o.status NOT IN ('cancelled', 'refunded', 'vendor_rejected');
    IF v_total_uses >= v_promo.max_total_uses THEN
      RAISE EXCEPTION 'This promo code has reached its redemption limit';
    END IF;
  END IF;

  IF v_promo.max_uses_per_user IS NOT NULL THEN
    SELECT count(*) INTO v_user_uses
    FROM public.promo_code_redemptions r
    JOIN public.orders o ON o.id = r.order_id
    WHERE r.promo_code_id = v_promo.id
      AND r.user_id = v_uid
      AND r.order_id <> v_order.id
      AND o.status NOT IN ('cancelled', 'refunded', 'vendor_rejected');
    IF v_user_uses >= v_promo.max_uses_per_user THEN
      RAISE EXCEPTION 'You have already used this promo code';
    END IF;
  END IF;

  -- Recompute subtotal directly from trusted catalog prices, never client-supplied values.
  SELECT round(coalesce(sum(p.price * i.quantity), 0)::numeric, 2)
  INTO v_subtotal
  FROM public.order_items i
  JOIN public.products p ON p.id = i.product_id
  WHERE i.order_id = v_order.id
    AND p.status = 'approved'
    AND p.is_active = true
    AND coalesce(p.banned, false) = false;

  IF v_subtotal IS NULL OR v_subtotal <= 0 THEN
    RAISE EXCEPTION 'Order has no valid items';
  END IF;

  v_discount := round((v_subtotal * (v_promo.discount_percent / 100.0))::numeric, 2);
  IF v_promo.max_discount_kes IS NOT NULL AND v_discount > v_promo.max_discount_kes THEN
    v_discount := v_promo.max_discount_kes;
  END IF;
  v_discount := greatest(0, least(v_discount, greatest(0, round((v_subtotal - 1)::numeric, 2))));
  v_total := round((v_subtotal - v_discount + coalesce(v_order.delivery_fee, 0))::numeric, 2);

  UPDATE public.orders
  SET promo_code = v_promo.code,
      discount_amount = v_discount,
      subtotal = v_subtotal,
      total_amount = v_total
  WHERE id = v_order.id;

  INSERT INTO public.promo_code_redemptions (promo_code_id, order_id, user_id, code, discount_amount)
  VALUES (v_promo.id, v_order.id, v_uid, v_promo.code, v_discount)
  ON CONFLICT (order_id) DO UPDATE
    SET promo_code_id = EXCLUDED.promo_code_id,
        code = EXCLUDED.code,
        discount_amount = EXCLUDED.discount_amount;

  RETURN jsonb_build_object(
    'promo_code', v_promo.code,
    'discount_percent', v_promo.discount_percent,
    'discount_amount', v_discount,
    'total_amount', v_total
  );
END $$;

REVOKE ALL ON FUNCTION public.apply_promo_code_to_order(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.apply_promo_code_to_order(uuid, text) TO authenticated;

NOTIFY pgrst, 'reload schema';
COMMIT;
