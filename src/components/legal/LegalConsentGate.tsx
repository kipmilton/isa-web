// @ts-nocheck
import { useEffect, useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, ShieldCheck } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import LegalDocumentDialog from './LegalDocumentDialog';
import {
  needsAcceptance,
  recordAcceptance,
  formatAcceptedOn,
  LegalDocument,
} from '@/services/legalDocumentService';

export const PENDING_LEGAL_KEY = 'myplug_pending_legal_acceptance';

/**
 * Watches the signed-in user and makes sure they have accepted the newest
 * Terms of Service and Privacy Policy published by legal. If they ticked the
 * box during signup we record it silently; otherwise we prompt once.
 */
const LegalConsentGate = () => {
  const [userId, setUserId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ terms?: LegalDocument; privacy?: LegalDocument } | null>(null);
  const [checked, setChecked] = useState(false);
  const [saving, setSaving] = useState(false);
  const [viewing, setViewing] = useState<'terms' | 'privacy' | null>(null);
  const [acceptedAt, setAcceptedAt] = useState<string | null>(null);

  useEffect(() => {
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      setUserId(session?.user?.id ?? null);
    });
    supabase.auth.getSession().then(({ data }) => setUserId(data.session?.user?.id ?? null));
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) { setPending(null); return; }
    let cancelled = false;
    (async () => {
      const [terms, privacy] = await Promise.all([
        needsAcceptance(userId, 'terms'),
        needsAcceptance(userId, 'privacy'),
      ]);
      if (cancelled) return;

      const outstanding: any = {};
      if (terms.required) outstanding.terms = terms.document;
      if (privacy.required) outstanding.privacy = privacy.document;
      if (!Object.keys(outstanding).length) return;

      // Consent was already given via the signup checkbox — just record it.
      let signupConsent = false;
      try { signupConsent = localStorage.getItem(PENDING_LEGAL_KEY) === 'true'; } catch { /* ignore */ }
      if (signupConsent) {
        await persist(outstanding);
        try { localStorage.removeItem(PENDING_LEGAL_KEY); } catch { /* ignore */ }
        return;
      }
      setPending(outstanding);
    })();
    return () => { cancelled = true; };
  }, [userId]);

  const persist = async (docs: any) => {
    const now = new Date().toISOString();
    await Promise.all(
      Object.entries(docs).map(([docType, document]: any) =>
        recordAcceptance({ userId, docType, document }),
      ),
    );
    setAcceptedAt(now);
  };

  const handleAccept = async () => {
    if (!pending || !checked) return;
    setSaving(true);
    try {
      await persist(pending);
      setPending(null);
    } finally {
      setSaving(false);
    }
  };

  if (!pending) return null;

  const both = pending.terms && pending.privacy;

  return (
    <>
      <Dialog open onOpenChange={() => { /* must be acknowledged */ }}>
        <DialogContent className="max-w-md" hideClose>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-orange-500" />
              We've updated our {both ? 'legal terms' : pending.terms ? 'Terms of Service' : 'Privacy Policy'}
            </DialogTitle>
          </DialogHeader>

          <p className="text-sm text-muted-foreground">
            Please review and accept the latest documents to keep using MyPlug.
          </p>

          <div className="flex items-start gap-2 pt-2">
            <Checkbox id="legal-gate" checked={checked} onCheckedChange={(c) => setChecked(!!c)} />
            <label htmlFor="legal-gate" className="text-sm text-gray-700">
              I have read and agree to the{' '}
              {pending.terms && (
                <button type="button" className="text-orange-600 hover:underline" onClick={() => setViewing('terms')}>
                  Terms of Service
                </button>
              )}
              {both && ' and '}
              {pending.privacy && (
                <button type="button" className="text-orange-600 hover:underline" onClick={() => setViewing('privacy')}>
                  Privacy Policy
                </button>
              )}
              .
            </label>
          </div>

          {acceptedAt && (
            <p className="text-xs text-emerald-600">Accepted on {formatAcceptedOn(acceptedAt)}</p>
          )}

          <Button
            className="mt-2 w-full bg-orange-500 hover:bg-orange-600"
            disabled={!checked || saving}
            onClick={handleAccept}
          >
            {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…</> : 'Agree and continue'}
          </Button>
        </DialogContent>
      </Dialog>

      <LegalDocumentDialog
        open={!!viewing}
        onOpenChange={(o) => { if (!o) setViewing(null); }}
        docType={viewing || 'terms'}
      />
    </>
  );
};

export default LegalConsentGate;
