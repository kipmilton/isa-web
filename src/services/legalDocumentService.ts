// @ts-nocheck
import { supabase } from '@/integrations/supabase/client';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export type LegalDocType = 'terms' | 'privacy' | 'vendor_agreement';

export interface LegalDocument {
  id: string;
  doc_type: LegalDocType;
  version: string;
  title: string;
  file_path: string;
  is_active: boolean;
  published_at: string;
  created_at: string;
}

export interface LegalAcceptance {
  id: string;
  user_id: string;
  document_id: string | null;
  doc_type: LegalDocType;
  version: string | null;
  accepted_at: string;
  full_legal_name: string | null;
  signed_pdf_path: string | null;
}

const DOCS_BUCKET = 'legal-documents';
const SIGNED_BUCKET = 'signed-agreements';

export const LEGAL_DOC_LABELS: Record<LegalDocType, string> = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  vendor_agreement: 'Vendor Agreement',
};

/** Latest active document of a given type (null when legal hasn't uploaded one yet). */
export async function getActiveDocument(docType: LegalDocType): Promise<LegalDocument | null> {
  const { data, error } = await supabase
    .from('legal_documents')
    .select('*')
    .eq('doc_type', docType)
    .eq('is_active', true)
    .order('published_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.warn('getActiveDocument failed', error);
    return null;
  }
  return (data as LegalDocument) || null;
}

export async function listDocuments(): Promise<LegalDocument[]> {
  const { data, error } = await supabase
    .from('legal_documents')
    .select('*')
    .order('published_at', { ascending: false });
  if (error) throw error;
  return (data || []) as LegalDocument[];
}

/** Short-lived signed URL for viewing/downloading a stored PDF. */
export async function getDocumentUrl(filePath: string, bucket = DOCS_BUCKET): Promise<string | null> {
  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(filePath, 60 * 60);
  if (error) {
    console.warn('getDocumentUrl failed', error);
    return null;
  }
  return data?.signedUrl || null;
}

/** Admin: upload a new PDF version and make it the active one for its type. */
export async function uploadDocument(params: {
  file: File;
  docType: LegalDocType;
  version: string;
  title: string;
  userId: string;
}): Promise<LegalDocument> {
  const { file, docType, version, title, userId } = params;
  const path = `${docType}/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, '_')}`;

  const { error: upErr } = await supabase.storage
    .from(DOCS_BUCKET)
    .upload(path, file, { contentType: 'application/pdf', upsert: false });
  if (upErr) throw upErr;

  // Retire previous active versions of the same type
  await supabase
    .from('legal_documents')
    .update({ is_active: false })
    .eq('doc_type', docType)
    .eq('is_active', true);

  const { data, error } = await supabase
    .from('legal_documents')
    .insert({
      doc_type: docType,
      version,
      title,
      file_path: path,
      is_active: true,
      uploaded_by: userId,
    })
    .select()
    .single();
  if (error) throw error;
  return data as LegalDocument;
}

export async function setDocumentActive(id: string, docType: LegalDocType, isActive: boolean) {
  if (isActive) {
    await supabase
      .from('legal_documents')
      .update({ is_active: false })
      .eq('doc_type', docType)
      .eq('is_active', true);
  }
  const { error } = await supabase.from('legal_documents').update({ is_active: isActive }).eq('id', id);
  if (error) throw error;
}

/** Most recent acceptance a user recorded for a document type. */
export async function getLatestAcceptance(userId: string, docType: LegalDocType): Promise<LegalAcceptance | null> {
  const { data, error } = await supabase
    .from('legal_acceptances')
    .select('*')
    .eq('user_id', userId)
    .eq('doc_type', docType)
    .order('accepted_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.warn('getLatestAcceptance failed', error);
    return null;
  }
  return (data as LegalAcceptance) || null;
}

export async function recordAcceptance(params: {
  userId: string;
  docType: LegalDocType;
  document?: LegalDocument | null;
  fullLegalName?: string | null;
  signedPdfPath?: string | null;
}): Promise<LegalAcceptance | null> {
  const { userId, docType, document, fullLegalName, signedPdfPath } = params;
  const { data, error } = await supabase
    .from('legal_acceptances')
    .insert({
      user_id: userId,
      doc_type: docType,
      document_id: document?.id ?? null,
      version: document?.version ?? null,
      full_legal_name: fullLegalName ?? null,
      signed_pdf_path: signedPdfPath ?? null,
      user_agent: typeof navigator !== 'undefined' ? navigator.userAgent : null,
    })
    .select()
    .single();
  if (error) {
    console.warn('recordAcceptance failed', error);
    return null;
  }
  return data as LegalAcceptance;
}

/**
 * True when the user still has to accept the current active version of a type.
 * When legal hasn't uploaded a document yet, nothing is required.
 */
export async function needsAcceptance(userId: string, docType: LegalDocType) {
  const doc = await getActiveDocument(docType);
  if (!doc) return { required: false, document: null as LegalDocument | null, acceptance: null };
  const acceptance = await getLatestAcceptance(userId, docType);
  const required = !acceptance || acceptance.document_id !== doc.id;
  return { required, document: doc, acceptance };
}

/**
 * Builds the counter-signed PDF: original agreement + a signature page with the
 * vendor's typed legal name and the acceptance timestamp, then stores it.
 */
export async function signVendorAgreement(params: {
  userId: string;
  document: LegalDocument;
  fullLegalName: string;
  email?: string | null;
}): Promise<{ path: string; acceptance: LegalAcceptance | null }> {
  const { userId, document, fullLegalName, email } = params;

  const sourceUrl = await getDocumentUrl(document.file_path);
  if (!sourceUrl) throw new Error('Could not load the agreement document.');
  const bytes = await (await fetch(sourceUrl)).arrayBuffer();

  const pdf = await PDFDocument.load(bytes);
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);

  const page = pdf.addPage();
  const { width, height } = page.getSize();
  const acceptedAt = new Date();
  const orange = rgb(0.98, 0.45, 0.09);
  let y = height - 80;

  page.drawText('MyPlug Vendor Agreement', { x: 60, y, size: 20, font: bold, color: orange });
  y -= 26;
  page.drawText('Electronic signature record', { x: 60, y, size: 12, font, color: rgb(0.35, 0.35, 0.35) });
  y -= 30;
  page.drawLine({ start: { x: 60, y }, end: { x: width - 60, y }, thickness: 1, color: rgb(0.9, 0.9, 0.9) });
  y -= 40;

  const rows: [string, string][] = [
    ['Document', `${document.title} (v${document.version})`],
    ['Signed by', fullLegalName],
    ['Account email', email || '—'],
    ['Vendor account ID', userId],
    ['Accepted on', acceptedAt.toLocaleString('en-KE', { timeZone: 'Africa/Nairobi' }) + ' (EAT)'],
    ['Timestamp (UTC)', acceptedAt.toISOString()],
  ];
  for (const [label, value] of rows) {
    page.drawText(label, { x: 60, y, size: 11, font: bold, color: rgb(0.25, 0.25, 0.25) });
    page.drawText(String(value), { x: 200, y, size: 11, font, color: rgb(0.1, 0.1, 0.1) });
    y -= 24;
  }

  y -= 20;
  page.drawText(
    'By typing their full legal name and confirming acceptance, the signatory agreed to be',
    { x: 60, y, size: 10, font, color: rgb(0.4, 0.4, 0.4) },
  );
  y -= 14;
  page.drawText(
    'bound by the terms of the agreement reproduced in the preceding pages.',
    { x: 60, y, size: 10, font, color: rgb(0.4, 0.4, 0.4) },
  );

  const out = await pdf.save();
  const path = `${userId}/vendor-agreement-${document.version}-${Date.now()}.pdf`;
  const { error: upErr } = await supabase.storage
    .from(SIGNED_BUCKET)
    .upload(path, new Blob([out], { type: 'application/pdf' }), {
      contentType: 'application/pdf',
      upsert: true,
    });
  if (upErr) throw upErr;

  const acceptance = await recordAcceptance({
    userId,
    docType: 'vendor_agreement',
    document,
    fullLegalName,
    signedPdfPath: path,
  });

  return { path, acceptance };
}

export async function getSignedAgreementUrl(path: string) {
  return getDocumentUrl(path, SIGNED_BUCKET);
}

export function formatAcceptedOn(iso?: string | null) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-KE', {
    timeZone: 'Africa/Nairobi',
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

/** Admin: every signed vendor agreement with the vendor's brand and email. */
export async function listSignedVendorAgreements() {
  const { data, error } = await supabase
    .from('legal_acceptances')
    .select('id, user_id, version, accepted_at, full_legal_name, signed_pdf_path')
    .eq('doc_type', 'vendor_agreement')
    .not('signed_pdf_path', 'is', null)
    .order('accepted_at', { ascending: false });
  if (error) throw error;
  const rows = data || [];
  const ids = [...new Set(rows.map((r: any) => r.user_id))];
  let profiles: Record<string, any> = {};
  if (ids.length) {
    const { data: profs } = await supabase
      .from('profiles')
      .select('id, email, brand_name, business_name, full_name')
      .in('id', ids);
    for (const p of profs || []) profiles[(p as any).id] = p;
  }
  return rows.map((r: any) => ({
    ...r,
    brand: profiles[r.user_id]?.brand_name || profiles[r.user_id]?.business_name || profiles[r.user_id]?.full_name || '—',
    email: profiles[r.user_id]?.email || '—',
  }));
}
