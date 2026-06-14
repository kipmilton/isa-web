ALTER TABLE public.customer_waitlist_surveys
  ADD COLUMN IF NOT EXISTS user_type text DEFAULT 'customer',
  ADD COLUMN IF NOT EXISTS vendor_products text,
  ADD COLUMN IF NOT EXISTS vendor_challenge text,
  ADD COLUMN IF NOT EXISTS vendor_expectation text,
  ADD COLUMN IF NOT EXISTS vendor_value_props text[],
  ADD COLUMN IF NOT EXISTS vendor_product_count text,
  ADD COLUMN IF NOT EXISTS vendor_prelaunch_upload text;
