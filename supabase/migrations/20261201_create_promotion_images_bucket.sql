-- Create dedicated public bucket for promotion banner images
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'promotion-images',
  'promotion-images',
  TRUE,
  10485760,
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = TRUE;

-- Allow anyone (website + mobile app) to view promotion banner images
DROP POLICY IF EXISTS "Public read promotion images" ON storage.objects;
CREATE POLICY "Public read promotion images"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'promotion-images');

-- Allow active admins (including marketing manager, CEO, CTO) to upload/update/delete promotion images
DROP POLICY IF EXISTS "Admins can upload promotion images" ON storage.objects;
CREATE POLICY "Admins can upload promotion images"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'promotion-images'
    AND EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "Admins can update promotion images" ON storage.objects;
CREATE POLICY "Admins can update promotion images"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'promotion-images'
    AND EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );

DROP POLICY IF EXISTS "Admins can delete promotion images" ON storage.objects;
CREATE POLICY "Admins can delete promotion images"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'promotion-images'
    AND EXISTS (
      SELECT 1 FROM public.admin_roles ar
      WHERE ar.user_id = auth.uid() AND ar.is_active = TRUE
    )
  );
