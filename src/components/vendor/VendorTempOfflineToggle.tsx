import React, { useState, useEffect } from 'react';
import { Power, AlertTriangle, CheckCircle2, Loader2, PauseCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';
import { VendorTempOfflineService } from '@/services/vendorTempOfflineService';

interface VendorTempOfflineToggleProps {
  vendorId: string;
  variant?: 'pill' | 'card' | 'banner';
  className?: string;
  onStatusChange?: (isOffline: boolean) => void;
}

export default function VendorTempOfflineToggle({
  vendorId,
  variant = 'pill',
  className = '',
  onStatusChange
}: VendorTempOfflineToggleProps) {
  const [isOffline, setIsOffline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    let active = true;
    const fetchStatus = async () => {
      if (!vendorId) return;
      const status = await VendorTempOfflineService.getTempOfflineStatus(vendorId);
      if (active) {
        setIsOffline(status);
        setLoading(false);
      }
    };

    fetchStatus();

    const handleExternalChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && detail.vendorId === vendorId) {
        setIsOffline(detail.isOffline);
        onStatusChange?.(detail.isOffline);
      }
    };

    window.addEventListener('myplug:vendor-offline-changed', handleExternalChange);
    return () => {
      active = false;
      window.removeEventListener('myplug:vendor-offline-changed', handleExternalChange);
    };
  }, [vendorId, onStatusChange]);

  const handleToggleClick = () => {
    if (updating || loading) return;
    if (!isOffline) {
      // Opening confirmation dialog before going offline
      setConfirmOpen(true);
    } else {
      // Direct return to online
      void applyStatusChange(false);
    }
  };

  const applyStatusChange = async (targetOffline: boolean) => {
    setUpdating(true);
    try {
      const result = await VendorTempOfflineService.setTempOfflineStatus(vendorId, targetOffline);
      setIsOffline(targetOffline);
      onStatusChange?.(targetOffline);
      setConfirmOpen(false);

      if (targetOffline) {
        toast({
          title: "Store is Now Temp Offline",
          description: `Your store is paused and ${result.affectedProducts} product(s) are temporarily hidden from customers.`,
          variant: "destructive",
        });
      } else {
        toast({
          title: "Store is Back Online! 🎉",
          description: `Your products are now live and visible to customers again.`,
        });
      }
    } catch (err: any) {
      toast({
        title: "Could not update status",
        description: err.message || "Please check your network connection and try again.",
        variant: "destructive"
      });
    } finally {
      setUpdating(false);
    }
  };

  if (loading) {
    return (
      <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs bg-slate-100 text-slate-500 animate-pulse ${className}`}>
        <Loader2 className="w-3.5 h-3.5 animate-spin" />
        <span>Checking store status...</span>
      </div>
    );
  }

  // Banner variant for top of dashboard when offline
  if (variant === 'banner') {
    if (!isOffline) return null;
    return (
      <div className={`rounded-2xl border border-amber-300/80 bg-amber-50/95 dark:bg-amber-950/40 dark:border-amber-900/60 p-3.5 sm:p-4 text-amber-950 dark:text-amber-200 shadow-sm ${className}`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <PauseCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-bold">Store is Currently Temp Offline</p>
              <p className="text-xs text-amber-800 dark:text-amber-300 mt-0.5 leading-relaxed">
                All your products are temporarily hidden from search and customer browsing. Customers cannot check out your items until you switch back online.
              </p>
            </div>
          </div>
          <Button
            size="sm"
            disabled={updating}
            onClick={() => void applyStatusChange(false)}
            className="rounded-full bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs px-4 shrink-0 shadow-sm"
          >
            {updating ? <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" /> : <Power className="w-3.5 h-3.5 mr-1.5" />}
            Turn Store Back Online
          </Button>
        </div>
      </div>
    );
  }

  // Card variant
  if (variant === 'card') {
    return (
      <>
        <div className={`rounded-2xl border p-4 transition-all ${isOffline ? 'border-amber-300 bg-amber-50/70 dark:bg-amber-950/20 dark:border-amber-900/60' : 'border-slate-200 bg-white dark:bg-[#1F1911] dark:border-[#3A2F20]'} ${className}`}>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${isOffline ? 'bg-amber-100 text-amber-600 dark:bg-amber-900/40 dark:text-amber-400' : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400'}`}>
                {isOffline ? <PauseCircle className="h-5 w-5" /> : <Power className="h-5 w-5" />}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm text-foreground">
                    Store Mode: {isOffline ? 'Temp Offline' : 'Online'}
                  </span>
                  <span className={`inline-block h-2 w-2 rounded-full ${isOffline ? 'bg-amber-500 animate-pulse' : 'bg-emerald-500'}`} />
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {isOffline ? 'Products are hidden from buyers' : 'Products are visible and purchasable'}
                </p>
              </div>
            </div>

            <Button
              size="sm"
              variant={isOffline ? 'default' : 'outline'}
              disabled={updating}
              onClick={handleToggleClick}
              className={`rounded-full font-semibold text-xs px-4 ${isOffline ? 'bg-emerald-600 hover:bg-emerald-700 text-white' : 'border-amber-300 text-amber-700 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-400'}`}
            >
              {updating ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
              ) : isOffline ? (
                <Power className="w-3.5 h-3.5 mr-1.5" />
              ) : (
                <PauseCircle className="w-3.5 h-3.5 mr-1.5" />
              )}
              {isOffline ? 'Go Online' : 'Temp Offline'}
            </Button>
          </div>
        </div>

        {/* Warning Modal */}
        <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <DialogContent className="rounded-3xl max-w-sm sm:max-w-md p-6">
            <DialogHeader>
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 mb-2">
                <AlertTriangle className="h-6 w-6" />
              </div>
              <DialogTitle className="text-center text-lg font-bold">
                Turn On Temp Offline Mode?
              </DialogTitle>
              <DialogDescription className="text-center text-xs sm:text-sm text-muted-foreground pt-1">
                Are you taking a break or stepping away from your shop?
              </DialogDescription>
            </DialogHeader>

            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 space-y-2 leading-relaxed">
              <p className="font-semibold text-amber-900 dark:text-amber-100">While Temp Offline is active:</p>
              <p>• All your products will be <strong>temporarily hidden</strong> from customer searches, shop categories, and chat recommendations.</p>
              <p>• Customers will not be able to view or check out your products.</p>
              <p>• Any already placed pending orders must still be fulfilled.</p>
              <p>• You can turn your store back online anytime with one click.</p>
            </div>

            <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => setConfirmOpen(false)}
                disabled={updating}
                className="w-full sm:w-auto rounded-full order-2 sm:order-1"
              >
                Keep Store Online
              </Button>
              <Button
                disabled={updating}
                onClick={() => void applyStatusChange(true)}
                className="w-full sm:w-auto rounded-full bg-amber-600 hover:bg-amber-700 text-white font-semibold order-1 sm:order-2"
              >
                {updating ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
                Yes, Turn Store Offline
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    );
  }

  // Default compact pill variant (for headers and topbars)
  return (
    <>
      <button
        type="button"
        disabled={updating}
        onClick={handleToggleClick}
        title={isOffline ? "Your store is offline. Tap to go online." : "Store is online. Tap to toggle temp offline mode."}
        className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all shadow-sm ${
          isOffline
            ? 'bg-amber-50 text-amber-800 border-amber-300 hover:bg-amber-100 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
            : 'bg-emerald-50 text-emerald-800 border-emerald-300 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
        } ${className}`}
      >
        <span className="relative flex h-2 w-2">
          <span
            className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${
              isOffline ? 'bg-amber-400' : 'bg-emerald-400'
            }`}
          />
          <span
            className={`relative inline-flex rounded-full h-2 w-2 ${
              isOffline ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
          />
        </span>
        <span>{isOffline ? 'Temp Offline' : 'Store Online'}</span>
        {updating && <Loader2 className="w-3 h-3 animate-spin ml-0.5" />}
      </button>

      {/* Warning Confirmation Modal */}
      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent className="rounded-3xl max-w-sm sm:max-w-md p-6">
          <DialogHeader>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400 mb-2">
              <AlertTriangle className="h-6 w-6" />
            </div>
            <DialogTitle className="text-center text-lg font-bold">
              Turn On Temp Offline Mode?
            </DialogTitle>
            <DialogDescription className="text-center text-xs sm:text-sm text-muted-foreground pt-1">
              Are you taking a break or stepping away from your shop?
            </DialogDescription>
          </DialogHeader>

          <div className="rounded-2xl border border-amber-200/80 bg-amber-50/60 p-3.5 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 space-y-2 leading-relaxed">
            <p className="font-semibold text-amber-900 dark:text-amber-100">While Temp Offline is active:</p>
            <p>• All your products will be <strong>temporarily hidden</strong> from customer searches, shop categories, and chat recommendations.</p>
            <p>• Customers will not be able to view or check out your products.</p>
            <p>• Any already placed pending orders must still be fulfilled.</p>
            <p>• You can turn your store back online anytime with one click.</p>
          </div>

          <DialogFooter className="flex flex-col sm:flex-row gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => setConfirmOpen(false)}
              disabled={updating}
              className="w-full sm:w-auto rounded-full order-2 sm:order-1"
            >
              Keep Store Online
            </Button>
            <Button
              disabled={updating}
              onClick={() => void applyStatusChange(true)}
              className="w-full sm:w-auto rounded-full bg-amber-600 hover:bg-amber-700 text-white font-semibold order-1 sm:order-2"
            >
              {updating ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : null}
              Yes, Turn Store Offline
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
