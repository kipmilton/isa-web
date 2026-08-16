// @ts-nocheck
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Loader2, Download, X } from 'lucide-react';
import {
  getActiveDocument,
  getDocumentUrl,
  LEGAL_DOC_LABELS,
  LegalDocType,
} from '@/services/legalDocumentService';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  docType: LegalDocType;
  /** Rendered when legal hasn't uploaded a PDF for this type yet. */
  fallback?: React.ReactNode;
}

/**
 * Read-only viewer for the PDF uploaded by legal. Rendered as its own dialog so
 * it stacks on top of the signup popup without closing it.
 */
const LegalDocumentDialog = ({ open, onOpenChange, docType, fallback }: Props) => {
  const [loading, setLoading] = useState(true);
  const [url, setUrl] = useState<string | null>(null);
  const [title, setTitle] = useState(LEGAL_DOC_LABELS[docType]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      const doc = await getActiveDocument(docType);
      const signed = doc ? await getDocumentUrl(doc.file_path) : null;
      if (cancelled) return;
      if (doc) setTitle(`${doc.title} · v${doc.version}`);
      setUrl(signed);
      setLoading(false);
    })();
    return () => { cancelled = true; };
  }, [open, docType]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-4xl p-0 gap-0">
        <DialogHeader className="flex flex-row items-center justify-between border-b px-6 py-4 space-y-0">
          <DialogTitle className="text-base">{title}</DialogTitle>
          <div className="flex items-center gap-2">
            {url && (
              <Button asChild variant="outline" size="sm">
                <a href={url} target="_blank" rel="noopener noreferrer">
                  <Download className="mr-1.5 h-4 w-4" /> Download
                </a>
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
              <X className="mr-1.5 h-4 w-4" /> Close
            </Button>
          </div>
        </DialogHeader>

        <div className="h-[70vh] bg-muted/30">
          {loading ? (
            <div className="flex h-full items-center justify-center text-muted-foreground">
              <Loader2 className="mr-2 h-5 w-5 animate-spin" /> Loading document…
            </div>
          ) : url ? (
            <iframe
              src={`${url}#toolbar=1&navpanes=0&scrollbar=1&view=FitH`}
              title={title}
              className="h-full w-full"
            />
          ) : (
            <div className="h-full overflow-y-auto p-6 text-sm leading-relaxed">
              {fallback || (
                <p className="text-muted-foreground">
                  This document has not been published yet. Please check back shortly.
                </p>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default LegalDocumentDialog;
