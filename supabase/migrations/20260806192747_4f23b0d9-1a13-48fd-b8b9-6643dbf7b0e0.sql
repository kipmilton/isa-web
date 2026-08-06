
CREATE TABLE public.legal_documents (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('terms','privacy','vendor_agreement')),
  version TEXT NOT NULL,
  title TEXT NOT NULL,
  file_path TEXT NOT NULL,
  file_url TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  published_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  uploaded_by UUID,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

GRANT SELECT ON public.legal_documents TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.legal_documents TO authenticated;
GRANT ALL ON public.legal_documents TO service_role;

ALTER TABLE public.legal_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Anyone can view active legal documents"
ON public.legal_documents FOR SELECT
USING (is_active = true OR public.is_admin_user(auth.uid()));

CREATE POLICY "Admins can insert legal documents"
ON public.legal_documents FOR INSERT TO authenticated
WITH CHECK (public.is_admin_user(auth.uid()));

CREATE POLICY "Admins can update legal documents"
ON public.legal_documents FOR UPDATE TO authenticated
USING (public.is_admin_user(auth.uid()));

CREATE POLICY "Admins can delete legal documents"
ON public.legal_documents FOR DELETE TO authenticated
USING (public.is_admin_user(auth.uid()));

CREATE TABLE public.legal_acceptances (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL,
  document_id UUID REFERENCES public.legal_documents(id) ON DELETE SET NULL,
  doc_type TEXT NOT NULL CHECK (doc_type IN ('terms','privacy','vendor_agreement')),
  version TEXT,
  accepted_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  full_legal_name TEXT,
  signed_pdf_path TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

CREATE INDEX idx_legal_acceptances_user ON public.legal_acceptances(user_id, doc_type);

GRANT SELECT, INSERT, UPDATE ON public.legal_acceptances TO authenticated;
GRANT ALL ON public.legal_acceptances TO service_role;

ALTER TABLE public.legal_acceptances ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own acceptances"
ON public.legal_acceptances FOR SELECT TO authenticated
USING (auth.uid() = user_id OR public.is_admin_user(auth.uid()));

CREATE POLICY "Users can record their own acceptances"
ON public.legal_acceptances FOR INSERT TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update their own acceptances"
ON public.legal_acceptances FOR UPDATE TO authenticated
USING (auth.uid() = user_id);

CREATE TRIGGER update_legal_documents_updated_at
BEFORE UPDATE ON public.legal_documents
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_legal_acceptances_updated_at
BEFORE UPDATE ON public.legal_acceptances
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
