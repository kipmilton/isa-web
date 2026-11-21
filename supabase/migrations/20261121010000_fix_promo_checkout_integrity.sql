-- Fix checkout total integrity with promo codes and harden promo discount tampering protection.
-- Shared migration for website (ISA-WEB05) and mobile app (ISA-APP01).
BEGIN;

-- 1. Harden apply_promo_code_to_order so client-edited item prices/totals/delivery fees are rejected
--    and subtotal, delivery, discount, and total are always computed authoritatively from catalog & quotes.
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
  v_delivery numeric;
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

  -- Lock order items and verify every item matches live approved catalog prices & stock (blocks price inflation).
  PERFORM id FROM public.order_items WHERE order_id = v_order.id ORDER BY id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = v_order.id) OR EXISTS (
    SELECT 1
    FROM public.order_items i
    LEFT JOIN public.products p ON p.id = i.product_id
    WHERE i.order_id = v_order.id
      AND (
        p.id IS NULL
        OR i.quantity IS NULL
        OR i.quantity < 1
        OR i.unit_price IS NULL
        OR i.unit_price <= 0
        OR p.price IS NULL
        OR p.price <= 0
        OR p.vendor_id IS DISTINCT FROM i.vendor_id
        OR round(p.price, 2) IS DISTINCT FROM round(i.unit_price, 2)
        OR round(i.total_price, 2) IS DISTINCT FROM round(p.price * i.quantity, 2)
        OR p.status IS DISTINCT FROM 'approved'
        OR p.is_active IS DISTINCT FROM true
        OR coalesce(p.banned, false)
        OR coalesce(p.currency, 'KES') <> 'KES'
        OR p.stock_quantity IS NULL
        OR p.stock_quantity < (
          SELECT sum(j.quantity)
          FROM public.order_items j
          WHERE j.order_id = v_order.id AND j.product_id = p.id
        )
      )
  ) THEN
    RAISE EXCEPTION 'Products changed or invalid item pricing. Refresh your cart before applying a promo code.';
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

  -- Recompute subtotal strictly from live catalog prices, never client-supplied values.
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

  -- Recompute delivery strictly from trusted server-created delivery_estimates.
  IF v_order.fulfillment_method = 'pickup' THEN
    v_delivery := 0;
  ELSE
    SELECT round(coalesce(sum(e.fee_kes), 0)::numeric, 2)
    INTO v_delivery
    FROM public.delivery_estimates e
    WHERE e.order_id = v_order.id;
  END IF;

  v_discount := round((v_subtotal * (v_promo.discount_percent / 100.0))::numeric, 2);
  IF v_promo.max_discount_kes IS NOT NULL AND v_discount > v_promo.max_discount_kes THEN
    v_discount := round(v_promo.max_discount_kes::numeric, 2);
  END IF;
  v_discount := greatest(0, least(v_discount, greatest(0, round((v_subtotal - 1)::numeric, 2))));
  v_total := round((v_subtotal - v_discount + v_delivery)::numeric, 2);

  UPDATE public.orders
  SET promo_code = v_promo.code,
      discount_amount = v_discount,
      subtotal = v_subtotal,
      delivery_fee = v_delivery,
      shipping_amount = v_delivery,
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

-- 2. Update assert_checkout_totals to support server-verified promo discounts
--    while rejecting forged promo_code or tampered discount_amount values.
CREATE OR REPLACE FUNCTION public.assert_checkout_totals(p_order_id uuid, p_current_catalog boolean DEFAULT false)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  o public.orders;
  subtotal numeric;
  delivery numeric;
  expected_discount numeric := 0;
  v_promo_code text;
  v_promo public.promo_codes;
  v_redemption public.promo_code_redemptions;
  vendors integer;
  quotes integer;
BEGIN
  SELECT * INTO o FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF o.id IS NULL OR o.currency IS DISTINCT FROM 'KES' OR o.total_amount IS NULL OR o.total_amount <= 0 OR o.total_amount::text IN ('NaN', 'Infinity', '-Infinity') THEN
    RAISE EXCEPTION 'Invalid checkout order';
  END IF;

  PERFORM id FROM public.order_items WHERE order_id = o.id ORDER BY id FOR UPDATE;
  IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = o.id) OR EXISTS (
    SELECT 1 FROM public.order_items i
    WHERE i.order_id = o.id
      AND (
        i.quantity IS NULL OR i.quantity < 1 OR i.unit_price IS NULL OR i.unit_price <= 0
        OR i.unit_price::text IN ('NaN', 'Infinity', '-Infinity')
        OR round(i.total_price, 2) IS DISTINCT FROM round(i.unit_price * i.quantity, 2)
        OR i.vendor_id IS NULL
      )
  ) THEN
    RAISE EXCEPTION 'Invalid order items';
  END IF;

  IF p_current_catalog AND EXISTS (
    SELECT 1 FROM public.order_items i
    LEFT JOIN public.products p ON p.id = i.product_id
    WHERE i.order_id = o.id
      AND (
        p.id IS NULL
        OR p.vendor_id IS DISTINCT FROM i.vendor_id
        OR round(p.price, 2) IS DISTINCT FROM round(i.unit_price, 2)
        OR p.status IS DISTINCT FROM 'approved'
        OR p.is_active IS DISTINCT FROM true
        OR coalesce(p.banned, false)
        OR coalesce(p.currency, 'KES') <> 'KES'
        OR p.stock_quantity IS NULL
        OR p.stock_quantity < (SELECT sum(j.quantity) FROM public.order_items j WHERE j.order_id = o.id AND j.product_id = p.id)
      )
  ) THEN
    RAISE EXCEPTION 'Products changed. Refresh cart before payment';
  END IF;

  SELECT round(sum(total_price)::numeric, 2), count(DISTINCT vendor_id)
  INTO subtotal, vendors
  FROM public.order_items
  WHERE order_id = o.id;

  SELECT count(*), round(coalesce(sum(fee_kes), 0)::numeric, 2)
  INTO quotes, delivery
  FROM public.delivery_estimates
  WHERE order_id = o.id;

  IF o.fulfillment_method = 'pickup' THEN
    IF quotes <> 0 THEN
      RAISE EXCEPTION 'Pickup cannot contain courier quotes';
    END IF;
    delivery := 0;
  ELSE
    IF quotes <> vendors
       OR (SELECT count(DISTINCT vendor_id) FROM public.delivery_estimates WHERE order_id = o.id) <> vendors
       OR EXISTS (
         SELECT 1 FROM public.delivery_estimates e
         WHERE e.order_id = o.id
           AND (
             e.customer_id IS DISTINCT FROM o.user_id
             OR e.currency IS DISTINCT FROM 'KES'
             OR e.fee_kes IS NULL OR e.fee_kes < 0
             OR e.fee_kes::text IN ('NaN', 'Infinity', '-Infinity')
             OR e.courier_provider NOT IN ('little_cab', 'dhl', 'fargo')
             OR NOT EXISTS (SELECT 1 FROM public.order_items i WHERE i.order_id = o.id AND i.vendor_id = e.vendor_id)
           )
       ) THEN
      RAISE EXCEPTION 'One trusted delivery quote is required per vendor';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.delivery_estimates e
      WHERE e.order_id = o.id AND e.courier_provider IN ('dhl', 'fargo') AND (
        e.shipping_destination IS DISTINCT FROM o.delivery_destination
        OR (
          SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.product_id, 'qty', x.qty) ORDER BY x.product_id), '[]')
          FROM (SELECT i.product_id::text product_id, sum(i.quantity) qty FROM public.order_items i WHERE i.order_id = o.id AND i.vendor_id = e.vendor_id GROUP BY i.product_id) x
        ) IS DISTINCT FROM (
          SELECT coalesce(jsonb_agg(jsonb_build_object('id', x.product_id, 'qty', x.qty) ORDER BY x.product_id), '[]')
          FROM (SELECT q#>>'{product,id}' product_id, sum((q->>'quantity')::integer) qty FROM jsonb_array_elements(e.dhl_quote->'items') q GROUP BY q#>>'{product,id}') x
        )
        OR (p_current_catalog AND coalesce((e.dhl_quote->>'expiresAt')::timestamptz, 'epoch') <= now())
      )
    ) THEN
      RAISE EXCEPTION 'Shipping quote no longer matches checkout';
    END IF;

    IF EXISTS (
      SELECT 1 FROM public.delivery_estimates e
      WHERE e.order_id = o.id AND e.courier_provider = 'little_cab' AND (
        o.delivery_location_lat IS NULL OR o.delivery_location_lng IS NULL
        OR e.dropoff_lat IS NULL OR e.dropoff_lng IS NULL
        OR abs(e.dropoff_lat - o.delivery_location_lat) >= 0.00001
        OR abs(e.dropoff_lng - o.delivery_location_lng) >= 0.00001
      )
    ) THEN
      RAISE EXCEPTION 'Rider quote location changed';
    END IF;
  END IF;

  -- Server-authoritative promo discount verification:
  -- Clients have no write access to promo_code_redemptions, so forged discounts on orders are always blocked.
  v_promo_code := upper(trim(coalesce(o.promo_code, '')));
  IF v_promo_code = '' THEN
    IF round(coalesce(o.discount_amount, 0)::numeric, 2) <> 0 THEN
      RAISE EXCEPTION 'Discount requires a valid server-applied promo code';
    END IF;
    expected_discount := 0;
  ELSE
    SELECT * INTO v_promo FROM public.promo_codes WHERE code = v_promo_code LIMIT 1;
    IF v_promo.id IS NULL
       OR v_promo.discount_percent IS NULL
       OR v_promo.discount_percent <= 0
       OR v_promo.discount_percent > 50 THEN
      RAISE EXCEPTION 'Invalid promo code on order';
    END IF;

    IF p_current_catalog AND (NOT v_promo.is_active OR now() < v_promo.starts_at OR now() > v_promo.expires_at) THEN
      RAISE EXCEPTION 'Promo code is inactive or expired';
    END IF;

    SELECT * INTO v_redemption
    FROM public.promo_code_redemptions
    WHERE order_id = o.id
    LIMIT 1;

    IF v_redemption.id IS NULL
       OR v_redemption.promo_code_id IS DISTINCT FROM v_promo.id
       OR v_redemption.user_id IS DISTINCT FROM o.user_id
       OR upper(trim(coalesce(v_redemption.code, ''))) IS DISTINCT FROM v_promo.code THEN
      RAISE EXCEPTION 'Promo code was not server-verified for this order';
    END IF;

    expected_discount := round((subtotal * (v_promo.discount_percent / 100.0))::numeric, 2);
    IF v_promo.max_discount_kes IS NOT NULL AND expected_discount > v_promo.max_discount_kes THEN
      expected_discount := round(v_promo.max_discount_kes::numeric, 2);
    END IF;
    expected_discount := greatest(0, least(expected_discount, greatest(0, round((subtotal - 1)::numeric, 2))));

    IF round(coalesce(o.discount_amount, 0)::numeric, 2) IS DISTINCT FROM expected_discount
       OR round(coalesce(v_redemption.discount_amount, 0)::numeric, 2) IS DISTINCT FROM expected_discount THEN
      RAISE EXCEPTION 'Order discount does not match verified promo code';
    END IF;
  END IF;

  IF round(o.subtotal::numeric, 2) IS DISTINCT FROM round(subtotal::numeric, 2)
     OR round(o.delivery_fee::numeric, 2) IS DISTINCT FROM round(delivery::numeric, 2)
     OR round(coalesce(o.shipping_amount, o.delivery_fee)::numeric, 2) IS DISTINCT FROM round(delivery::numeric, 2)
     OR round(o.total_amount::numeric, 2) IS DISTINCT FROM round((subtotal - expected_discount + delivery)::numeric, 2)
     OR coalesce(o.tax_amount, 0) <> 0 THEN
    RAISE EXCEPTION 'Checkout total must equal product subtotal minus verified discount plus delivery';
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.assert_checkout_totals(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.assert_checkout_totals(uuid, boolean) TO service_role;

-- 3. Also freeze promo_code and discount_amount once payment is initiated or verified.
CREATE OR REPLACE FUNCTION public.freeze_checkout_in_payment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  ids uuid[];
  oid uuid;
  frozen_cols text[] := ARRAY[
    'subtotal', 'total_amount', 'delivery_fee', 'shipping_amount', 'tax_amount',
    'promo_code', 'discount_amount', 'currency', 'user_id', 'fulfillment_method',
    'delivery_zone', 'delivery_destination', 'delivery_location_lat', 'delivery_location_lng',
    'shipping_address', 'billing_address', 'recipient_name', 'customer_phone',
    'delivery_location_address', 'customer_address_id', 'delivery_estimate_id', 'delivery_instructions'
  ];
BEGIN
  IF TG_TABLE_NAME = 'orders' THEN
    IF (SELECT jsonb_object_agg(k, to_jsonb(NEW)->k) FROM unnest(frozen_cols) k)
       IS NOT DISTINCT FROM
       (SELECT jsonb_object_agg(k, to_jsonb(OLD)->k) FROM unnest(frozen_cols) k) THEN
      RETURN NEW;
    END IF;
    ids := ARRAY[OLD.id];
  ELSE
    IF TG_OP = 'INSERT' THEN
      ids := ARRAY[NEW.order_id];
    ELSIF TG_OP = 'DELETE' THEN
      ids := ARRAY[OLD.order_id];
    ELSE
      ids := ARRAY[OLD.order_id, NEW.order_id];
    END IF;
  END IF;

  FOR oid IN SELECT DISTINCT unnest(ids) ORDER BY 1 LOOP
    PERFORM id FROM public.orders WHERE id = oid FOR UPDATE;
    IF EXISTS (SELECT 1 FROM public.transactions WHERE order_id = oid)
       OR EXISTS (SELECT 1 FROM public.delivery_payment_confirmations WHERE order_id = oid) THEN
      RAISE EXCEPTION 'Checkout is locked while payment is pending or verified';
    END IF;
  END LOOP;

  RETURN COALESCE(NEW, OLD);
END $$;

NOTIFY pgrst, 'reload schema';
COMMIT;
