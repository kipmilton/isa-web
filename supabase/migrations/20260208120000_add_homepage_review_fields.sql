-- Add reviewer display fields for homepage reviews
ALTER TABLE public.homepage_reviews
ADD COLUMN IF NOT EXISTS reviewer_name text,
ADD COLUMN IF NOT EXISTS reviewer_occupation text,
ADD COLUMN IF NOT EXISTS reviewer_type text CHECK (reviewer_type IN ('customer', 'vendor'));
