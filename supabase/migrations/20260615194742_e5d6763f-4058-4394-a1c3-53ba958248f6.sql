
ALTER TABLE public.customer_waitlist_surveys
  ADD COLUMN IF NOT EXISTS vendor_brand_name text,
  ADD COLUMN IF NOT EXISTS vendor_phone text,
  ADD COLUMN IF NOT EXISTS vendor_county text,
  ADD COLUMN IF NOT EXISTS source text DEFAULT 'web';

-- Wipe legacy constituency/ward data from profiles (keep columns to avoid breaking reads)
UPDATE public.profiles SET constituency = NULL WHERE constituency IS NOT NULL;
UPDATE public.profiles SET ward = NULL WHERE ward IS NOT NULL;
