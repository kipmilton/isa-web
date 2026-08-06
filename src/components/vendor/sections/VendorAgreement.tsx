// @ts-nocheck
import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loader2, FileText, Download, PenLine, CheckCircle2 } from 'lucide-react';
import VendorAgreementSignDialog from '@/components/legal/VendorAgreementSignDialog';
import {
  getActiveDocument,
  getLatestAcceptance,
  getSignedAgreementUrl,
  getDocumentUrl,
  formatAcceptedOn,
} from '@/services/legalDocumentService';

const VendorAgreement = ({ userId, email }: { userId: string; email?: string | null }) => {
  const [loading, setLoading] = useState(true);
  const [doc, setDoc] = useState<any>(null);
  const [acceptance, setAcceptance] = useState<any>(null);
  const [signOpen, setSignOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    const [d, a] = await Promise.all([
      getActiveDocument('vendor_agreement'),
      getLatestAcceptance(userId, 'vendor_agreement'),
    ]);
    setDoc(d);
    setAcceptance(a);
    setLoading(false);
  };

  useEffect(() => { load(); }, [userId]);

  const downloadSigned = async () => {
    if (!acceptance?.signed_pdf_path) return;
    const url = await getSignedAgreementUrl(acceptance.signed_pdf_path);
    if (url) window.open(url, '_blank', 'noopener');
  };

  const viewCurrent = async () => {
    if (!doc) return;
    const url = await getDocumentUrl(doc.file_path);
    if (url) window.open(url, '_blank', 'noopener');
  };

  const outdated = doc && acceptance && acceptance.document_id !== doc.id;
  const unsigned = doc && !acceptance;

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading agreement…
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold">Vendor Agreement</h2>
        <p className="text-sm text-muted-foreground">
          View the current agreement and download your signed copy.
        </p>
      </div>

      {acceptance && (
        <Card className="border-emerald-100">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CheckCircle2 className="h-5 w-5 text-emerald-600" /> Your signed agreement
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="text-sm text-gray-700">
              Signed by <strong>{acceptance.full_legal_name || '—'}</strong>
              {acceptance.version && <> · version {acceptance.version}</>}
            </div>
            <p className="text-xs text-muted-foreground">
              Accepted on {formatAcceptedOn(acceptance.accepted_at)}
            </p>
            {acceptance.signed_pdf_path && (
              <Button variant="outline" size="sm" onClick={downloadSigned}>
                <Download className="mr-1.5 h-4 w-4" /> Download signed copy
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <FileText className="h-5 w-5 text-orange-500" /> Current agreement
            {outdated && <Badge className="bg-amber-100 text-amber-700">New version</Badge>}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {!doc ? (
            <p className="text-sm text-muted-foreground">No agreement has been published yet.</p>
          ) : (
            <>
              <div className="text-sm text-gray-700">{doc.title} · v{doc.version}</div>
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={viewCurrent}>
                  <Download className="mr-1.5 h-4 w-4" /> View agreement
                </Button>
                {(unsigned || outdated) && (
                  <Button size="sm" className="bg-orange-500 hover:bg-orange-600" onClick={() => setSignOpen(true)}>
                    <PenLine className="mr-1.5 h-4 w-4" /> Review &amp; sign
                  </Button>
                )}
              </div>
              {(unsigned || outdated) && (
                <p className="text-xs text-amber-600">
                  {outdated
                    ? 'A newer version of the Vendor Agreement is available. Please review and sign it.'
                    : 'You have not signed the Vendor Agreement yet.'}
                </p>
              )}
            </>
          )}
        </CardContent>
      </Card>

      <VendorAgreementSignDialog
        open={signOpen}
        onOpenChange={setSignOpen}
        userId={userId}
        email={email}
        onSigned={() => load()}
      />
    </div>
  );
};

export default VendorAgreement;
