import { analytics } from "@/services/analyticsService";
import { useEffect, useRef, useState } from 'react';
import { Check, Download, ImageIcon, Instagram, Link2, Loader2, MessageCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { createProductStory, loadProductPhoto, productShareDetails, type ShareProduct } from '@/utils/productShare';
import { downloadProductShareImage, prepareStoryAttachment, shareStoryAttachment, type PreparedStory } from '@/utils/productSharePlatform';

interface Props { product: ShareProduct; open: boolean; onOpenChange: (open: boolean) => void }

export default function ProductShareDialog({ product, open, onOpenChange }: Props) {
  const details = productShareDetails(product);
  const [photo, setPhoto] = useState<File>();
  const [story, setStory] = useState<File>();
  const [attachment, setAttachment] = useState<PreparedStory>();
  const [preparing, setPreparing] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [mode, setMode] = useState<'link' | 'story'>('link');
  const [copied, setCopied] = useState('');
  const [preview, setPreview] = useState('');
  const [retry, setRetry] = useState(0);
  const busy = useRef(false);

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setPhoto(undefined); setStory(undefined); setAttachment(undefined); setPreparing(true); setCopied('');
    void (async () => {
      try {
        const file = await loadProductPhoto(product, controller.signal);
        if (controller.signal.aborted) return;
        setPhoto(file);
        const card = await createProductStory(product, file);
        if (controller.signal.aborted) return;
        setStory(card);
        const prepared = await prepareStoryAttachment(card);
        if (!controller.signal.aborted) setAttachment(prepared);
      } catch { /* Offer a retry or explicit download; never substitute text for a status image. */ }
      finally { if (!controller.signal.aborted) setPreparing(false); }
    })();
    return () => controller.abort();
  }, [open, product, retry]);

  useEffect(() => {
    if (open) { setMode('link'); setRetry(0); }
  }, [open, product.id]);

  const selectedFile = mode === 'story' ? story : photo;
  useEffect(() => {
    if (!selectedFile) { setPreview(''); return; }
    const url = URL.createObjectURL(selectedFile); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const copy = async (value: string, label: string, notify = true) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
      if (notify) analytics.trackShare(product.id, 'copy_link');
      if (notify) toast.success(`${label} copied`);
      return true;
    } catch {
      if (notify) toast.error('Could not copy the link. Please try again.');
      return false;
    }
  };

  const shareStory = async (target: 'status' | 'instagram') => {
    if (!attachment || busy.current) return;
    busy.current = true; setSharing(true);
    // Start sharing immediately while the click is active. Clipboard failure must not block the image.
    const linkCopied = copy(details.url, 'Link', false);
    try {
      const result = shareStoryAttachment(product, attachment);
      await result;
      analytics.trackShare(product.id, target);
      if (await linkCopied) toast.info(target === 'instagram' ? 'Product link copied. Add it with an Instagram link sticker.' : 'Product link copied. Paste it if WhatsApp leaves the caption empty.');
    } catch (error) {
      const value = error as { name?: string; message?: string };
      if (value.name !== 'AbortError' && !/cancel|dismiss/i.test(value.message || '')) {
        toast.error(value.message === 'IMAGE_SHARING_UNAVAILABLE'
          ? 'This browser cannot send images. Download the story, then add it to your Status.'
          : 'Could not share the image. Download the story and add it to your Status.');
      }
    } finally { busy.current = false; setSharing(false); }
  };

  const download = async () => {
    if (!selectedFile || busy.current) return;
    busy.current = true; setSharing(true);
    try { await downloadProductShareImage(selectedFile); }
    catch (error) {
      const value = error as { name?: string; message?: string };
      if (value.name !== 'AbortError' && !/cancel|dismiss/i.test(value.message || '')) toast.error('Could not download the image. Please try again.');
    } finally { busy.current = false; setSharing(false); }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="z-[90] flex w-[calc(100%-1.5rem)] max-w-lg max-h-[calc(100dvh-2rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] flex-col gap-0 overflow-hidden rounded-3xl border-stone-200 bg-white p-0 text-stone-900 shadow-2xl md:w-[calc(100%-1.5rem)] md:max-w-lg">
      <DialogHeader className="shrink-0 px-5 pb-4 pt-5 text-left">
        <DialogTitle className="pr-8 text-lg font-semibold tracking-tight">Share product</DialogTitle>
        <DialogDescription className="sr-only">Choose how to share this product.</DialogDescription>
      </DialogHeader>
      <div className="mx-5 mb-4 flex shrink-0 gap-1 rounded-xl bg-stone-100 p-1" role="group" aria-label="Sharing format">
        <button type="button" aria-pressed={mode === 'link'} onClick={() => setMode('link')} className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors ${mode === 'link' ? 'bg-white text-orange-700 shadow-sm' : 'text-stone-500'}`}><Link2 size={16} />Send link</button>
        <button type="button" aria-pressed={mode === 'story'} onClick={() => setMode('story')} className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors ${mode === 'story' ? 'bg-white text-orange-700 shadow-sm' : 'text-stone-500'}`}><ImageIcon size={16} />Post status</button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4">
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-stone-50">
          <div className="flex min-h-[160px] items-center justify-center bg-gradient-to-br from-orange-50 via-stone-50 to-orange-50/40 p-4">
            {mode === 'story' ? <div className="relative aspect-[9/16] w-[135px] shrink-0 overflow-hidden rounded-lg bg-white shadow-md sm:w-[152px]">
              {preview && story ? <img src={preview} alt={`${product.name} status preview`} className="absolute inset-0 h-full w-full object-contain" /> : <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-3 text-center text-xs text-stone-500">{preparing ? <><Loader2 size={20} className="animate-spin text-orange-500" />Preparing story...</> : <><ImageIcon size={24} />Story unavailable</>}</div>}
            </div> : <img src={preview || details.image} alt={product.name} className="block h-[150px] w-full object-contain sm:h-[180px]" />}
          </div>
        </div>
        {!preparing && !attachment && <p role="status" className="mt-3 text-xs text-orange-800">Story could not be prepared. <button type="button" onClick={() => setRetry(value => value + 1)} className="font-semibold underline">Try again</button></p>}
      </div>
      <div className="shrink-0 space-y-3 border-t border-stone-100 bg-white px-5 pb-5 pt-4">
        <div className="grid grid-cols-2 gap-2">
          {mode === 'link' ? <Button asChild className="h-11 gap-2 rounded-xl bg-orange-500 text-white hover:bg-orange-600"><a onClick={() => analytics.trackShare(product.id, 'whatsapp_link')} href={`https://wa.me/?text=${encodeURIComponent(details.caption)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} />WhatsApp link</a></Button> : <Button className="h-11 gap-2 rounded-xl bg-orange-500 text-white hover:bg-orange-600" disabled={!attachment || sharing} onClick={() => void shareStory('status')}>{preparing ? <Loader2 size={17} className="animate-spin" /> : <MessageCircle size={17} />}{preparing ? 'Preparing...' : 'Share to Status'}</Button>}
          <Button variant="outline" className="h-11 gap-2 rounded-xl border-stone-200" disabled={!attachment || sharing} onClick={() => void shareStory('instagram')}><Instagram size={17} />Instagram</Button>
          <Button variant="outline" className="h-11 gap-2 rounded-xl border-stone-200 text-stone-600" disabled={!selectedFile || sharing} onClick={() => void download()}><Download size={16} />Download image</Button>
          <Button variant="outline" className="h-11 gap-2 rounded-xl border-stone-200 text-stone-600" onClick={() => void copy(details.url, 'Link')}>{copied === 'Link' ? <Check size={16} /> : <Link2 size={16} />}Copy link</Button>
        </div>

      </div>
    </DialogContent>
  </Dialog>;
}
