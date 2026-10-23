-- One-time measurements explicitly approved for the existing catalogue.
-- New products must supply their own measurements; no defaults are installed.
LOCK TABLE public.products IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE public.product_shipping_backup_20261023 AS
SELECT id, weight_kg, length_cm, width_cm, height_cm, now() AS backed_up_at
FROM public.products;
ALTER TABLE public.product_shipping_backup_20261023 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.product_shipping_backup_20261023 FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.product_shipping_backup_20261023 TO service_role;

UPDATE public.products
SET weight_kg = 0.9, length_cm = 30, width_cm = 10, height_cm = 45
WHERE id IN (SELECT id FROM public.product_shipping_backup_20261023);

ALTER TABLE public.products
  ALTER COLUMN weight_kg DROP DEFAULT,
  ALTER COLUMN length_cm DROP DEFAULT,
  ALTER COLUMN width_cm DROP DEFAULT,
  ALTER COLUMN height_cm DROP DEFAULT,
  ALTER COLUMN weight_kg SET NOT NULL,
  ALTER COLUMN length_cm SET NOT NULL,
  ALTER COLUMN width_cm SET NOT NULL,
  ALTER COLUMN height_cm SET NOT NULL,
  ADD CONSTRAINT products_positive_finite_shipping_measurements CHECK (
    weight_kg > 0 AND weight_kg::text NOT IN ('NaN', 'Infinity', '-Infinity') AND
    length_cm > 0 AND length_cm::text NOT IN ('NaN', 'Infinity', '-Infinity') AND
    width_cm > 0 AND width_cm::text NOT IN ('NaN', 'Infinity', '-Infinity') AND
    height_cm > 0 AND height_cm::text NOT IN ('NaN', 'Infinity', '-Infinity')
  );
