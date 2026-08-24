-- Ensure storage buckets exist for public uploads (trending posts, product media, guidelines)
INSERT INTO storage.buckets (id, name, public)
VALUES 
  ('product-images', 'product-images', true),
  ('myplug-uploads', 'myplug-uploads', true)
ON CONFLICT (id) DO UPDATE SET public = true;

-- Create public read policy on storage.objects for product-images & myplug-uploads
DROP POLICY IF EXISTS "Public Read Access for Uploads" ON storage.objects;
CREATE POLICY "Public Read Access for Uploads"
ON storage.objects FOR SELECT
USING (bucket_id IN ('product-images', 'myplug-uploads'));

-- Create authenticated & admin insert policy on storage.objects
DROP POLICY IF EXISTS "Authenticated Upload Access" ON storage.objects;
CREATE POLICY "Authenticated Upload Access"
ON storage.objects FOR INSERT
WITH CHECK (
  bucket_id IN ('product-images', 'myplug-uploads') 
  AND auth.role() = 'authenticated'
);
