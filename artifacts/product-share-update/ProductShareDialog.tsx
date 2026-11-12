import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { useEffect, useState } from 'react';
import { Check, Copy, Download, Instagram, Link2, MessageCircle } from 'lucide-react';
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
  const [mode, setMode] = useState<'photo' | 'story'>('story');
  const [copied, setCopied] = useState('');
  const [preview, setPreview] = useState('');

  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    setPhoto(undefined); setStory(undefined); setPreparing(true); setCopied(''); setMode('story');
    void (async () => {
      try {
        const file = await loadProductPhoto(product, controller.signal);
        if (controller.signal.aborted) return;
        setPhoto(file);
        const card = await createProductStory(product, file);
        if (!controller.signal.aborted) setStory(card);
      } catch { /* Text sharing stays available. */ }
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
    try { await navigator.clipboard.writeText(value); setCopied(label); toast.success(`${label} copied`); return true; }
    catch { toast.error('Could not copy. Select and copy the caption below.'); return false; }
  };
  const downloadImage = async (file: File) => {
    if (!Capacitor.isNativePlatform()) { saveShareImage(file); return; }
    try {
      const bytes = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result).split(',')[1]);
        reader.onerror = () => reject(new Error('Image unavailable'));
        reader.readAsDataURL(file);
      });
      const saved = await Filesystem.writeFile({ path: `myplug-download-${Date.now()}.jpg`, data: bytes, directory: Directory.Cache });
      await Share.share({ files: [saved.uri], dialogTitle: 'Save image' });
    } catch (error) {
      if (!(error instanceof Error && /cancel|dismiss/i.test(error.message))) toast.error('Could not save image.');
    }
  };
  const shareInstagram = async () => {
    // Recipient apps may discard attachment text. Preserve it before opening the sheet.
    if (!await copy(details.caption, 'Caption')) return;
    setSharing(true);
    try {
      if (story && Capacitor.isNativePlatform()) {
        const bytes = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.onerror = () => reject(new Error('Image unavailable'));
          reader.readAsDataURL(story);
        });
        const path = `myplug-story-${Date.now()}.jpg`;
        const saved = await Filesystem.writeFile({ path, data: bytes, directory: Directory.Cache });
        await Share.share({ title: product.name, text: details.caption, files: [saved.uri] });
      } else if (story && navigator.canShare?.({ files: [story] }) && navigator.share) {
        await navigator.share(getProductSharePayload(product, story));
      } else {
        toast.info('Caption copied. Download the story image, then paste the caption in Instagram.');
      }
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) toast.error('Could not open sharing. Download the image and paste the copied caption.');
    } finally { setSharing(false); }
  };

  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="z-[90] w-[calc(100%-1rem)] max-w-xl max-h-[92dvh] overflow-y-auto rounded-2xl bg-white p-5">
      <DialogHeader>
        <DialogTitle>Share product</DialogTitle>
        <DialogDescription>Send a link or post a story.</DialogDescription>
      </DialogHeader>
      <div className="grid grid-cols-2 rounded-xl bg-orange-50 p-1" role="group" aria-label="Download format">
        {(['photo', 'story'] as const).map(value => <button key={value} type="button" aria-pressed={mode === value} onClick={() => setMode(value)} className={`rounded-lg p-2 text-sm ${mode === value ? 'bg-orange-500 text-white' : 'text-stone-600'}`}>{value === 'photo' ? 'Product photo' : 'Status / Story'}</button>)}
      </div>
      <div className={`mx-auto flex w-full items-center justify-center overflow-hidden rounded-xl border bg-stone-50 ${mode === 'story' ? 'aspect-[9/16] max-h-[360px]' : 'aspect-square max-h-[300px]'}`}>
        <img src={preview || details.image} alt={product.name} className="h-full w-full object-contain" />
      </div>
      <div className="rounded-xl bg-orange-50 p-3">
        <div className="mb-2 flex items-center justify-between"><span className="text-sm font-medium">Caption</span><button type="button" onClick={() => void copy(details.caption, 'Caption')} className="flex items-center gap-1 text-xs text-orange-700">{copied === 'Caption' ? <Check size={14} /> : <Copy size={14} />}Copy</button></div>
        <p className="whitespace-pre-wrap break-words text-xs text-stone-700 select-text">{details.caption}</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button asChild variant="outline" className="gap-2 border-orange-200 text-orange-700"><a href={`https://wa.me/?text=${encodeURIComponent(details.caption)}`} target="_blank" rel="noopener noreferrer"><MessageCircle size={17} />WhatsApp link</a></Button>
        <Button variant="outline" className="gap-2" disabled={preparing || sharing || !story} onClick={() => void shareInstagram()}><Instagram size={17} />Instagram</Button>
        <Button variant="outline" className="gap-2" disabled={!selectedFile} onClick={() => selectedFile && void downloadImage(selectedFile)}><Download size={16} />{preparing ? 'Preparing...' : 'Download image'}</Button>
        <Button variant="outline" className="gap-2" onClick={() => void copy(details.url, 'Link')}><Link2 size={16} />Copy link</Button>
      </div>
      <p className="text-xs text-stone-500">For stories, paste the copied caption below the image. On Instagram, add the product link as a link sticker.</p>
      {!preparing && !story && <p role="status" className="text-xs text-orange-800">Image unavailable. You can still share the link and caption.</p>}
    </DialogContent>
  </Dialog>;
}
