// @ts-nocheck
import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "../ui/dialog";
import { useToast } from "../ui/use-toast";
import { supabase } from "@/integrations/supabase/client";

const getPaymentErrorMessage = (error: any) => {
  const context = error?.context;
  if (context && typeof context.json === 'function') {
    return context.json().catch(() => null).then((body: any) => body?.error || error?.message || 'Unable to initiate payment');
  }
  return Promise.resolve(error?.message || 'Unable to initiate payment');
};

const normalizeFunctionData = (data: any) => {
  if (typeof data !== 'string') return data;

  try {
    return JSON.parse(data);
  } catch {
    return data;
  }
};

interface PesaPalPaymentProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userId: string;
  amount: number;
  currency?: string;
  orderId?: string;
  subscriptionId?: string;
  description?: string;
  email?: string;
  phoneNumber?: string;
  firstName?: string;
  lastName?: string;
  onSuccess?: (tx: { transaction_id: string; provider: string }) => void;
  onFailure?: (tx?: { transaction_id?: string; provider: string }) => void;
}

export default function PesaPalPayment({
  open,
  onOpenChange,
  userId,
  amount,
  currency = 'KES',
  orderId,
  subscriptionId,
  description,
  email,
  phoneNumber,
  firstName,
  lastName,
  onSuccess,
  onFailure
}: PesaPalPaymentProps) {
  const [loading, setLoading] = useState(false);
  const [transactionId, setTransactionId] = useState<string | null>(null);
  const [iframeUrl, setIframeUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'pending' | 'success' | 'failed'>('idle');
  const generation = useRef(0);
  const polling = useRef(false);
  const completed = useRef(false);
  const [verificationDelayed, setVerificationDelayed] = useState(false);
  const [initiationError, setInitiationError] = useState('');
  const pollRef = useRef<number | null>(null);
  const { toast } = useToast();

  const initiatePayment = async () => {
    const request = generation.current;
    completed.current = false;
    setInitiationError('');
    setIframeUrl(null);
    setTransactionId(null);
    try {
      setLoading(true);
      setStatus('pending');
      
      // Per-platform callback URL — web sends its own page so mobile app users
      // (sharing the same backend) aren't redirected to the website.
      const webCallbackUrl = `${window.location.origin}/payment/callback`;

      const { data, error } = await supabase.functions.invoke('myplug-pay/initiate', {
        body: {
          user_id: userId,
          amount,
          currency,
          method: 'pesapal',
          order_id: (orderId && orderId.trim() !== '' && orderId !== '00000000-0000-0000-0000-000000000000') 
            ? orderId 
            : undefined,
          subscription_id: subscriptionId,
          description: description || `Payment for ${orderId ? 'order' : 'subscription'}`,
          email,
          phone_number: phoneNumber,
          first_name: firstName,
          last_name: lastName,
          callback_url: webCallbackUrl,
          platform: 'web'
        }
      });

      if (request !== generation.current) return;
      if (error) throw error;

      const paymentData = normalizeFunctionData(data);
      const paymentUrl = paymentData?.redirect_url || paymentData?.iframe_url;


      setTransactionId(paymentData?.transaction_id);
      if (paymentUrl && paymentData?.transaction_id) {
        setIframeUrl(paymentUrl);
        startPolling(paymentData.transaction_id);
      } else {
        throw new Error('We could not open the secure payment page. Please try again.');
      }
    } catch (e: any) {
      if (request !== generation.current) return;
      console.error('Payment initiation error:', e);
      const message = await getPaymentErrorMessage(e);
      if (request !== generation.current) return;
      setInitiationError(message);
      setStatus('failed');
      toast({ 
        title: 'Payment Failed', 
        description: message,
        variant: 'destructive' 
      });
      onFailure?.({ transaction_id: transactionId ?? undefined, provider: 'Pesapal', error: message } as any);
    } finally {
      if (request === generation.current) setLoading(false);
    }
  };

  const startPolling = (txId: string) => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
    }

    const request = generation.current;
    polling.current = false;
    pollRef.current = window.setInterval(async () => {
      if (polling.current || completed.current || request !== generation.current) return;
      polling.current = true;
      try {
        // Poll using Supabase client method
        const statusResp = await supabase.functions.invoke('myplug-pay/status', {
          body: { transaction_id: txId }
        });

        if (request !== generation.current || completed.current) return;
        if (statusResp.error) throw statusResp.error;

        const txData = normalizeFunctionData(statusResp.data);
        setVerificationDelayed(false);

        if (txData?.status === 'success') {
          completed.current = true;
          setStatus('success');
          stopPolling();
          toast({ 
            title: 'Payment Successful', 
            description: 'Your payment has been confirmed', 
            variant: 'default' 
          });
          onSuccess?.({ transaction_id: txId, provider: 'Pesapal' });
          onOpenChange(false);
        } else if (['failed', 'cancelled', 'declined'].includes(txData?.status)) {
          setStatus('failed');
          stopPolling();
          toast({ 
            title: 'Payment Failed', 
            description: 'Payment was not successful', 
            variant: 'destructive' 
          });
          onFailure?.({ transaction_id: txId, provider: 'Pesapal' });
        }
      } catch (err) {
        if (request === generation.current) setVerificationDelayed(true);
      } finally { if (request === generation.current) polling.current = false; }
    }, 3000);
  };

  const stopPolling = () => {
    if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
  };

  useEffect(() => {
    generation.current += 1;
    if (open) {
      if (transactionId && iframeUrl && status === 'pending') startPolling(transactionId);
      else if (status !== 'success') void initiatePayment();
    }
    return () => { generation.current += 1; stopPolling(); };
  }, [open, orderId, subscriptionId]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="h-[calc(100dvh-1rem)] w-[calc(100vw-1rem)] max-w-5xl overflow-hidden p-0 sm:h-[92dvh] [&>button]:z-20 [&>button]:rounded-full [&>button]:bg-white/90 [&>button]:shadow-sm">
        <DialogTitle className="sr-only">Secure payment</DialogTitle>
        <DialogDescription className="sr-only">Complete payment with Pesapal. Your order is confirmed only after verification.</DialogDescription>
        <div className="relative h-full min-h-0 bg-white dark:bg-slate-950">
          {verificationDelayed && <p role="status" className="absolute left-0 right-10 top-0 z-10 bg-amber-50 p-3 text-sm text-amber-900">Payment verification is delayed. We are checking again; please do not pay twice.</p>}
          {status === 'failed' && !iframeUrl && <div role="alert" className="flex h-full flex-col items-center justify-center gap-4 p-6 text-center"><p>Could not open payment. Your order is saved.</p><p className="max-w-md text-sm text-slate-600">{initiationError}</p><button className="rounded-lg bg-orange-600 px-5 py-3 text-white" onClick={() => initiatePayment()}>Try again</button></div>}
          {loading && !iframeUrl && (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p>Loading payment gateway...</p>
              </div>
            </div>
          )}

          {iframeUrl && (
            <iframe
              src={iframeUrl}
              className="h-full w-full border-0"
              title="Secure Payment"
              sandbox="allow-forms allow-scripts allow-same-origin allow-top-navigation"
            />
          )}

        </div>
      </DialogContent>
    </Dialog>
  );
}
