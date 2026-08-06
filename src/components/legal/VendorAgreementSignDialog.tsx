// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Download, FileText, CheckCircle2, AlertCircle } from 'lucide-react';
import {
  getActiveDocument,
  getDocumentUrl,
  signVendorAgreement,
  LegalDocument,
} from '@/services/legalDocumentService';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  email?: string | null;
  /** Optional prefill for the typed legal name. */
  fullNameHint?: string;
  /** Called after the signed copy has been generated and stored. */
  onSigned: (signedPath: string) => void;
}

/**
 * Vendor Agreement signing flow: open the PDF, confirm it was reviewed, type a
 * full legal name, tick acceptance, then generate a signed PDF copy.
 */
const VendorAgreementSignDialog = ({ open, onOpenChange, userId, email, fullNameHint, onSigned }: Props) => {
  const [doc, setDoc] = useState<LegalDocument | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [reviewed, setReviewed] = useState(false);
  const [opened, setOpened] = useState(false);
  const [legalName, setLegalName] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [signing, setSigning] = useState(false);
  const [error, setError] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    if (fullNameHint) setLegalName((prev) => prev || fullNameHint);
    let cancelled = false;
    (async () => {
      setLoading(true);
      const d = await getActiveDocument('vendor_agreement');
      const u = d ? await getDocumentUrl(d.file_path) : null;
      if (cancelled) return;
      setDoc(d);
      setUrl(u);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [open]);

  const canSign = reviewed && accepted && legalName.trim().length >= 3 && !!doc;

  const handleSign = async () => {
    if (!canSign) return;
    setSigning(true);
    setError('');
    try {
      const { path } = await signVendorAgreement({
        userId,
        document: doc,
        fullLegalName: legalName.trim(),
        email,
      });
      onSigned(path);
      onOpenChange(false);
    } catch (e: any) {
      console.error(e);
      setError(e?.message || 'Could not sign the agreement. Please try again.');
    } finally {
      setSigning(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl p-0 gap-0">
        <DialogHeader className="border-b px-6 py-4">
          <DialogTitle className="flex items-center gap-2 text-base">
            <FileText className="h-5 w-5 text-orange-500" />
            {doc ? `${doc.title} · v${doc.version}` : 'Vendor Agreement'}
          </DialogTitle>
        </DialogHeader>

        <div className="max-h-[75vh] overflow-y-auto" ref={scrollRef}>
          <div className="h-[45vh] border-b bg-muted/30">
            {loading ? (
              <div className="flex h-full items-center justify-center text-muted-foreground">
                <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading agreement…
              </div>
            ) : url ? (
              <iframe
                src={url}
                title="Vendor Agreement"
                className="h-full w-full"
                onLoad={() => setOpened(true)}
              />
            ) : (
              <div className="flex h-full items-center justify-center px-6 text-center text-sm text-muted-foreground">
                The Vendor Agreement has not been published yet. Please contact support@myplug.co.ke.
              </div>
            )}
          </div>

          <div className="space-y-5 p-6">
            {url && (
              <Button asChild variant="outline" size="sm">
                <a href={url} target="_blank" rel="noopener noreferrer" onClick={() => setOpened(true)}>
                  <Download className="mr-1.5 h-4 w-4" /> Open / download the full agreement
                </a>
              </Button>
            )}

            <div className="flex items-start gap-2">
              <Checkbox
                id="agreement-reviewed"
                checked={reviewed}
                disabled={!url}
                onCheckedChange={(c) => setReviewed(!!c)}
              />
              <label htmlFor="agreement-reviewed" className="text-sm text-gray-700">
                I have scrolled through and reviewed the Vendor Agreement in full.
              </label>
            </div>

            <div className="space-y-1.5">
              <Label className="text-sm font-medium text-gray-700">Your full legal name</Label>
              <Input
                value={legalName}
                onChange={(e) => setLegalName(e.target.value)}
                placeholder="As it appears on your ID"
                disabled={!reviewed}
              />
              <p className="text-xs text-gray-400">
                Typing your name here counts as your electronic signature.
              </p>
            </div>

            <div className="flex items-start gap-2">
              <Checkbox
                id="agreement-accepted"
                checked={accepted}
                disabled={!reviewed || legalName.trim().length < 3}
                onCheckedChange={(c) => setAccepted(!!c)}
              />
              <label htmlFor="agreement-accepted" className="text-sm text-gray-700">
                I confirm that I am authorised to sign and I accept the terms of this Vendor Agreement.
              </label>
            </div>

            {error && (
              <div className="flex items-center gap-1.5 text-sm text-red-600">
                <AlertCircle className="h-4 w-4" /> {error}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 border-t pt-4">
              <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={signing}>
                Cancel
              </Button>
              <Button
                className="bg-orange-500 hover:bg-orange-600"
                disabled={!canSign || signing}
                onClick={handleSign}
              >
                {signing
                  ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Signing…</>
                  : <><CheckCircle2 className="mr-2 h-4 w-4" /> Sign &amp; Submit</>}
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default VendorAgreementSignDialog;
