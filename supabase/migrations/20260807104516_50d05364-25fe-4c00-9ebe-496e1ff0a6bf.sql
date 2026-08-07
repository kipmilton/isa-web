CREATE POLICY "Public can read legal documents"
ON storage.objects FOR SELECT
TO anon
USING (bucket_id = 'legal-documents');