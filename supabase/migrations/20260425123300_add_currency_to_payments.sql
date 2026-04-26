-- Add currency column to payments table
-- This fixes the schema cache error when placing orders

ALTER TABLE public.payments
ADD COLUMN IF NOT EXISTS currency TEXT NOT NULL DEFAULT 'KES';

-- Add check constraint to ensure valid currency codes
ALTER TABLE public.payments
ADD CONSTRAINT payments_currency_check
CHECK (currency IN ('KES', 'USD', 'EUR', 'GBP', 'TZS', 'UGX'));