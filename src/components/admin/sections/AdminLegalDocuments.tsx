// @ts-nocheck
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, Upload, FileText, ExternalLink, Download } from 'lucide-react';
import {
  listDocuments,
  uploadDocument,
  setDocumentActive,
  getDocumentUrl,
  formatAcceptedOn,
  LEGAL_DOC_LABELS,
  listSignedVendorAgreements,
  getSignedAgreementUrl,
} from '@/services/legalDocumentService';

const AdminLegalDocuments = () => {
  const { toast } = useToast();
  const [docs, setDocs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [docType, setDocType] = useState('terms');
  const [version, setVersion] = useState('');
  const [title, setTitle] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [signed, setSigned] = useState<any[]>([]);
  const [signedLoading, setSignedLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try { setDocs(await listDocuments()); }
    catch (e: any) { toast({ title: 'Could not load documents', description: e.message, variant: 'destructive' }); }
    finally { setLoading(false); }
  };

  const loadSigned = async () => {
    setSignedLoading(true);
    try { setSigned(await listSignedVendorAgreements()); }
    catch (e: any) { toast({ title: 'Could not load signed agreements', description: e.message, variant: 'destructive' }); }
    finally { setSignedLoading(false); }
  };

  const downloadSigned = async (path: string) => {
    const url = await getSignedAgreementUrl(path);
    if (url) window.open(url, '_blank', 'noopener');
    else toast({ title: 'Could not open the signed agreement', variant: 'destructive' });
  };

  useEffect(() => { load(); loadSigned(); }, []);

  const handleUpload = async () => {
    if (!file || !version.trim() || !title.trim()) {
      toast({ title: 'Missing details', description: 'Add a title, version and PDF file.', variant: 'destructive' });
      return;
    }
    if (file.type !== 'application/pdf') {
      toast({ title: 'PDF only', description: 'Please upload the document as a PDF.', variant: 'destructive' });
      return;
    }
    setUploading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      await uploadDocument({ file, docType, version: version.trim(), title: title.trim(), userId: user.id });
      toast({ title: 'Published', description: `${LEGAL_DOC_LABELS[docType]} v${version} is now live.` });
      setFile(null); setVersion(''); setTitle('');
      load();
    } catch (e: any) {
      toast({ title: 'Upload failed', description: e.message, variant: 'destructive' });
    } finally { setUploading(false); }
  };

  const view = async (path: string) => {
    const url = await getDocumentUrl(path);
    if (url) window.open(url, '_blank', 'noopener');
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Legal Documents</h2>
        <p className="text-sm text-muted-foreground">
          Publish the Terms of Service, Privacy Policy and Vendor Agreement PDFs. Publishing a new
          version prompts users to accept it again.
        </p>
      </div>

      <Card>
        <CardHeader><CardTitle className="text-lg">Upload a new version</CardTitle></CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Document type</Label>
            <Select value={docType} onValueChange={setDocType}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="terms">Terms of Service</SelectItem>
                <SelectItem value="privacy">Privacy Policy</SelectItem>
                <SelectItem value="vendor_agreement">Vendor Agreement</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Version</Label>
            <Input value={version} onChange={(e) => setVersion(e.target.value)} placeholder="e.g. 2.0" />
          </div>
          <div className="space-y-1.5">
            <Label>Title</Label>
            <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="MyPlug Terms of Service" />
          </div>
          <div className="space-y-1.5">
            <Label>PDF file</Label>
            <Input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          </div>
          <div className="md:col-span-2">
            <Button onClick={handleUpload} disabled={uploading} className="bg-orange-500 hover:bg-orange-600">
              {uploading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Publishing…</> : <><Upload className="mr-2 h-4 w-4" /> Publish document</>}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="text-lg">Published documents</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
          ) : docs.length === 0 ? (
            <p className="text-sm text-muted-foreground">No documents uploaded yet.</p>
          ) : (
            <div className="divide-y">
              {docs.map((d) => (
                <div key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="flex items-start gap-3">
                    <FileText className="mt-0.5 h-5 w-5 text-orange-500" />
                    <div>
                      <div className="flex items-center gap-2 font-medium">
                        {d.title}
                        <Badge variant="outline">v{d.version}</Badge>
                        {d.is_active && <Badge className="bg-emerald-100 text-emerald-700">Active</Badge>}
                      </div>
                      <p className="text-xs text-muted-foreground">
                        {LEGAL_DOC_LABELS[d.doc_type]} · published {formatAcceptedOn(d.published_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => view(d.file_path)}>
                      <ExternalLink className="mr-1.5 h-4 w-4" /> View
                    </Button>
                    {!d.is_active && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={async () => { await setDocumentActive(d.id, d.doc_type, true); load(); }}
                      >
                        Make active
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Signed vendor agreements</CardTitle>
        </CardHeader>
        <CardContent>
          {signedLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Loading…</div>
          ) : signed.length === 0 ? (
            <p className="text-sm text-muted-foreground">No vendor has signed the agreement yet.</p>
          ) : (
            <div className="divide-y">
              {signed.map((s) => (
                <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div>
                    <div className="flex items-center gap-2 font-medium">
                      {s.brand}
                      {s.version && <Badge variant="outline">v{s.version}</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {s.email} · signed as {s.full_legal_name || '—'} · {formatAcceptedOn(s.accepted_at)}
                    </p>
                  </div>
                  <Button variant="outline" size="sm" onClick={() => downloadSigned(s.signed_pdf_path)}>
                    <Download className="mr-1.5 h-4 w-4" /> Download
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};

export default AdminLegalDocuments;
