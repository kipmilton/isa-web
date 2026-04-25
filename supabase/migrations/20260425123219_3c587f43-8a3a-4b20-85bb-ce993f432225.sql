ALTER TABLE public.orders
DROP CONSTRAINT IF EXISTS orders_payment_method_check;

ALTER TABLE public.orders
ADD CONSTRAINT orders_payment_method_check
CHECK (
  payment_method IS NULL
  OR payment_method IN ('pesapal', 'mpesa', 'pay_after_pickup', 'pay_after_delivery')
);

ALTER TABLE public.orders
ALTER COLUMN payment_method SET DEFAULT 'pesapal';