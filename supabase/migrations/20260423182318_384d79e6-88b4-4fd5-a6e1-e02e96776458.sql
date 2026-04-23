-- Make fulfillment_method and billing_address optional on orders
ALTER TABLE public.orders ALTER COLUMN fulfillment_method DROP NOT NULL;
ALTER TABLE public.orders ALTER COLUMN billing_address DROP NOT NULL;
ALTER TABLE public.orders ALTER COLUMN fulfillment_method SET DEFAULT 'delivery';