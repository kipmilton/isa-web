-- Add category column to promotions table so each promo targets a specific product category
ALTER TABLE public.promotions
  ADD COLUMN IF NOT EXISTS category TEXT;

-- Backfill existing promotions that do not have a category set yet based on title
UPDATE public.promotions
SET category = CASE
  WHEN lower(title) LIKE '%electr%' OR lower(title) LIKE '%phone%' OR lower(title) LIKE '%gadget%' OR lower(title) LIKE '%audio%' THEN 'Electronics'
  WHEN lower(title) LIKE '%swim%' OR lower(title) LIKE '%bikini%' OR lower(title) LIKE '%beach%' THEN 'Swimwear'
  WHEN lower(title) LIKE '%beauty%' OR lower(title) LIKE '%skin%' OR lower(title) LIKE '%care%' THEN 'Beauty & Personal Care'
  WHEN lower(title) LIKE '%fashion%' OR lower(title) LIKE '%cloth%' OR lower(title) LIKE '%wear%' OR lower(title) LIKE '%shoe%' THEN 'Fashion'
  WHEN lower(title) LIKE '%home%' OR lower(title) LIKE '%living%' OR lower(title) LIKE '%decor%' THEN 'Home & Living'
  WHEN lower(title) LIKE '%baby%' OR lower(title) LIKE '%kid%' OR lower(title) LIKE '%toy%' THEN 'Baby & Kids'
  ELSE category
END
WHERE category IS NULL;
