
CREATE POLICY "Authenticated users can read legal documents"
ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'legal-documents');

CREATE POLICY "Admins can upload legal documents"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (bucket_id = 'legal-documents' AND public.is_admin_user(auth.uid()));

CREATE POLICY "Admins can update legal documents"
ON storage.objects FOR UPDATE TO authenticated
USING (bucket_id = 'legal-documents' AND public.is_admin_user(auth.uid()));

CREATE POLICY "Admins can delete legal documents"
ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'legal-documents' AND public.is_admin_user(auth.uid()));

CREATE POLICY "Users can read their own signed agreements"
ON storage.objects FOR SELECT TO authenticated
USING (
  bucket_id = 'signed-agreements'
  AND ((storage.foldername(name))[1] = auth.uid()::text OR public.is_admin_user(auth.uid()))
);

CREATE POLICY "Users can upload their own signed agreements"
ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'signed-agreements'
  AND (storage.foldername(name))[1] = auth.uid()::text
);
