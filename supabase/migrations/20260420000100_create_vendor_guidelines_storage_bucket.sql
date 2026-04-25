-- Create a dedicated public bucket for vendor guideline PDFs
INSERT INTO storage.buckets (id, name, public)
VALUES ('vendor-guidelines', 'vendor-guidelines', true)
ON CONFLICT (id) DO NOTHING;

-- Admins can upload guideline files
CREATE POLICY "Admins can upload vendor guideline files"
ON storage.objects
FOR INSERT
WITH CHECK (
  bucket_id = 'vendor-guidelines'
  AND public.check_admin_access(auth.uid())
);

-- Public read access for vendor guideline files
CREATE POLICY "Public can view vendor guideline files"
ON storage.objects
FOR SELECT
USING (bucket_id = 'vendor-guidelines');

-- Admins can update guideline files
CREATE POLICY "Admins can update vendor guideline files"
ON storage.objects
FOR UPDATE
USING (
  bucket_id = 'vendor-guidelines'
  AND public.check_admin_access(auth.uid())
);

-- Admins can delete guideline files
CREATE POLICY "Admins can delete vendor guideline files"
ON storage.objects
FOR DELETE
USING (
  bucket_id = 'vendor-guidelines'
  AND public.check_admin_access(auth.uid())
);
