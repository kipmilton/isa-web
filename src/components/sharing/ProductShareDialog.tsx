import { useEffect, useState } from 'react';
import { Check, Copy, Download, Instagram, Link2, Loader2, MessageCircle, Share2, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { createProductStory, getProductSharePayload, loadProductPhoto, productShareDetails, saveShareImage, type ShareProduct } from '@/utils/productShare';

interface Props { product: ShareProduct; open: boolean; onOpenChange: (open: boolean) => void }

export default function ProductShareDialog({ product, open, onOpenChange }: Props) {
  const details = productShareDetails(product);
  const [photo, setPhoto] = useState<File>();
  const [story, setStory] = useState<File>();
  const [preparing, setPreparing] = useState(true);
  const [sharing, setSharing] = useState(false);
  const [mode, setMode] = useState<'photo' | 'story'>('photo');
  const [copied, setCopied] = useState('');
  const [preview, setPreview] = useState('');

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setPhoto(undefined); setStory(undefined); setPreparing(true); setCopied(''); setMode('photo');
    void (async () => {
      try {
        const file = await loadProductPhoto(product, controller.signal);
        if (controller.signal.aborted) return;
        setPhoto(file);
        const card = await createProductStory(product, file);
        if (!controller.signal.aborted) setStory(card);
      } catch { /* Keep link and caption sharing available if image preparation fails. */ }
      finally { if (!controller.signal.aborted) setPreparing(false); }
    })();
    return () => controller.abort();
  }, [open, product]);

  const selectedFile = mode === 'story' ? story : photo;
  useEffect(() => {
    if (!selectedFile) { setPreview(''); return; }
    const url = URL.createObjectURL(selectedFile); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [selectedFile]);

  const copy = async (value: string, label: string) => {
    try { await navigator.clipboard.writeText(value); setCopied(label); toast.success(`${label} copied`); }
    catch { toast.error('Could not copy. Select and copy the caption below.'); }
  };
  const nativeSupported = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
  const canShareImage = !!selectedFile && nativeSupported && !!navigator.canShare?.({ files: [selectedFile] });
  const share = async () => {
    if (!nativeSupported) return;
    setSharing(true);
    try {
      // Files are prepared before this click to retain the browser's user activation.
      await navigator.share(getProductSharePayload(product, canShareImage ? selectedFile : undefined));
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) toast.error('Sharing did not open. Try WhatsApp, or save the image and copy the caption.');
    } finally { setSharing(false); }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="w-[calc(100%-1rem)] max-w-3xl max-h-[92dvh] overflow-hidden rounded-3xl p-0 gap-0 flex flex-col bg-stone-50">
      <DialogHeader className="shrink-0 border-b border-stone-200 bg-white px-5 py-5 sm:px-7">
        <span className="mb-1 text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-700">A good find deserves company</span>
        <DialogTitle className="text-2xl tracking-tight text-stone-900">Share your find</DialogTitle>
        <DialogDescription>Send the photo, price and product details to someone who’ll love it.</DialogDescription>
      </DialogHeader>
      <div className="min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6">
        <div className="grid gap-5 sm:grid-cols-[0.9fr_1.1fr]">
          <div className="min-w-0 space-y-3">
            <div className="grid grid-cols-2 rounded-xl bg-stone-200/70 p-1" role="group" aria-label="Image format">
              <button type="button" aria-pressed={mode === 'photo'} onClick={() => setMode('photo')} className={`rounded-lg px-2 py-2 text-xs font-semibold ${mode === 'photo' ? 'bg-white shadow-sm text-stone-900' : 'text-stone-600'}`}>Product photo</button>
              <button type="button" aria-pressed={mode === 'story'} onClick={() => setMode('story')} className={`rounded-lg px-2 py-2 text-xs font-semibold ${mode === 'story' ? 'bg-white shadow-sm text-stone-900' : 'text-stone-600'}`}>Status / Story</button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
              <div className={`relative flex items-center justify-center bg-white ${mode === 'story' ? 'aspect-[9/16] max-h-[390px]' : 'aspect-square'}`}>
                <img src={preview || details.image} alt={mode === 'story' ? `${product.name} story with price` : product.name} className="h-full w-full object-contain" onError={event => { event.currentTarget.onerror = null; event.currentTarget.src = '/placeholder.svg'; }} />
                {mode === 'photo' && details.price && <span className="absolute bottom-3 left-3 rounded-full bg-emerald-950 px-4 py-2 text-sm font-bold text-white shadow">{details.price}</span>}
              </div>
              <div className="border-t border-stone-100 px-4 py-3"><p className="truncate text-sm font-semibold text-stone-900">{product.name}</p><p className="mt-1 text-[11px] text-stone-500">MYPLUG · FINDS WORTH SHARING</p></div>
            </div>
            <p className="text-xs leading-relaxed text-stone-500">{mode === 'photo' ? 'The price, description and link are included in the caption.' : 'A portrait card with the photo and price, ready for your Status or Story.'}</p>
          </div>
          <div className="min-w-0 space-y-4">
            <div className="rounded-2xl border border-stone-200 bg-white p-4">
              <div className="mb-2 flex items-center justify-between gap-2"><h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">Your caption</h3><button type="button" onClick={() => copy(details.caption, 'Caption')} className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">{copied === 'Caption' ? <Check size={13} /> : <Copy size={13} />} Copy</button></div>
              <p className="text-sm font-semibold text-stone-900">{product.name}</p>
              {details.price && <p className="mt-1 text-lg font-bold text-emerald-800">{details.price}</p>}
              {details.summary && <p className="mt-2 text-xs leading-relaxed text-stone-600">{details.summary}</p>}
              <p className="mt-3 text-xs text-stone-500">Order at MyPlug here:</p>
              <a href={details.url} className="mt-1 block break-all text-xs text-emerald-700 underline underline-offset-2">{details.url}</a>
            </div>
            {nativeSupported && <Button disabled={sharing || preparing} onClick={share} className="h-auto min-h-12 w-full gap-2 rounded-xl bg-emerald-900 px-3 py-3 text-white hover:bg-emerald-800 whitespace-normal">{preparing || sharing ? <Loader2 className="h-4 w-4 shrink-0 animate-spin" /> : <Share2 className="h-4 w-4 shrink-0" />}{preparing ? 'Preparing your image…' : canShareImage ? 'Share image + caption' : 'Share caption + link'}</Button>}
            <div className="grid grid-cols-2 gap-2">
              <Button asChild variant="outline" className="h-12 gap-2 rounded-xl border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100"><a href={`https://wa.me/?text=${encodeURIComponent(details.caption)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} />WhatsApp link</a></Button>
              <Button variant="outline" className="h-12 gap-2 rounded-xl bg-white" disabled={!selectedFile || sharing} onClick={() => { if (canShareImage) void share(); else if (selectedFile) { saveShareImage(selectedFile); toast.info('Image saved. Copy the caption and add the product link in Instagram.'); } }}><Instagram size={17} />Instagram</Button>
              <Button variant="outline" className="h-11 gap-2 rounded-xl bg-white" disabled={!selectedFile} onClick={() => selectedFile && saveShareImage(selectedFile)}><Download size={16} />Save image</Button>
              <Button variant="outline" className="h-11 gap-2 rounded-xl bg-white" onClick={() => copy(details.url, 'Link')}>{copied === 'Link' ? <Check size={16} /> : <Link2 size={16} />}Copy link</Button>
            </div>
            <div className="rounded-xl bg-emerald-950/[0.04] p-3 text-xs leading-relaxed text-stone-600">
              <p className="flex items-center gap-1.5 font-semibold text-stone-800"><Smartphone size={14} />Posting to Status or Stories?</p>
              <p className="mt-1">Choose Status / Story, save or share the image, then paste the product link into your caption or a link sticker. Available apps and caption support depend on your device.</p>
            </div>
            {!preparing && !photo && <p role="status" className="text-xs text-amber-800">We couldn’t prepare this photo for sharing. You can still share the product link and caption.</p>}
            {!nativeSupported && <p className="text-xs text-stone-500">Save the image and copy the caption to share from this browser.</p>}
          </div>
        </div>
      </div>
    </DialogContent>
  </Dialog>;
}
