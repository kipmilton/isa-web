import { buildOfficialUrl, extractProductImageUrl, normalizeAppAssetUrl } from '@/lib/appConfig';
import { getProductPath, slugify } from './productUrl';

export interface ShareProduct {
  id: string;
  name: string;
  description?: string;
  price?: number;
  currency?: string;
  main_category?: string;
  category?: string;
  subcategory?: string;
  sub_subcategory?: string;
  main_image?: string;
  images?: string[];
}

export function productShareDetails(product: ShareProduct) {
  const url = buildOfficialUrl(getProductPath(product));
  const description = (product.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const summary = description.length > 180 ? `${description.slice(0, 177)}...` : description;
  const price = typeof product.price === 'number' && Number.isFinite(product.price)
    ? new Intl.NumberFormat('en-KE', { style: 'currency', currency: /^[A-Z]{3}$/.test(product.currency || '') ? product.currency : 'KES', currencyDisplay: 'code', maximumFractionDigits: 0 }).format(product.price)
    : '';
  const caption = [product.name, price, summary, `Order at MyPlug here:\n${url}`].filter(Boolean).join('\n\n');
  return { url, summary, price, caption, image: normalizeAppAssetUrl(extractProductImageUrl(product as unknown as Record<string, unknown>)), filename: `myplug-${slugify(product.name) || 'product'}` };
}

export async function loadProductPhoto(product: ShareProduct, signal: AbortSignal): Promise<File> {
  const details = productShareDetails(product);
  const response = await fetch(details.image, { signal, mode: 'cors', credentials: 'omit' });
  if (!response.ok) throw new Error('Photo unavailable');
  const blob = await response.blob();
  if (!['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(blob.type) || blob.size > 20 * 1024 * 1024) throw new Error('Photo format unavailable');
  // Normalize to JPEG for wider support in social apps and image editors.
  const bitmap = await createImageBitmap(blob);
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Image preparation unavailable');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const jpeg = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Photo preparation failed')), 'image/jpeg', 0.92));
    return new File([jpeg], `${details.filename}.jpg`, { type: 'image/jpeg' });
  } finally { bitmap.close(); }
}

export async function createProductStory(product: ShareProduct, photo: File): Promise<File> {
  const details = productShareDetails(product);
  const bitmap = await createImageBitmap(photo);
  try {
    const canvas = document.createElement('canvas'); canvas.width = 1080; canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Story preparation unavailable');
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 1080, 1920);
    ctx.fillStyle = '#f97316'; ctx.fillRect(0, 0, 1080, 210);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 30px sans-serif'; ctx.fillText('MyPlug - Shop Through Chat', 48, 126);
    ctx.font = '26px sans-serif'; ctx.textAlign = 'right'; ctx.fillText('Shop on myplug.co.ke', 1032, 126); ctx.textAlign = 'left';
    ctx.fillStyle = '#fff'; ctx.fillRect(56, 260, 968, 968);
    const scale = Math.min(880 / bitmap.width, 880 / bitmap.height);
    const width = bitmap.width * scale, height = bitmap.height * scale;
    ctx.drawImage(bitmap, (1080 - width) / 2, 304 + (880 - height) / 2, width, height);
    const wrap = (text: string, y: number, maxLines: number, lineHeight: number) => {
      const words = text.split(/\s+/); let line = '', lines = 0;
      for (let i = 0; i < words.length; i++) {
        const next = `${line} ${words[i]}`.trim();
        if (ctx.measureText(next).width > 920 && line) {
          if (++lines === maxLines) { ctx.fillText(`${line.slice(0, -3)}...`, 80, y, 920); return; }
          ctx.fillText(line, 80, y, 920); y += lineHeight; line = words[i];
        } else line = next;
      }
      if (line) ctx.fillText(line, 80, y, 920);
    };
    ctx.fillStyle = '#292524'; ctx.font = 'bold 54px sans-serif'; wrap(product.name, 1320, 2, 66);
    ctx.fillStyle = '#ea580c'; ctx.font = 'bold 44px sans-serif'; ctx.fillText(details.price, 80, 1480, 920);
    ctx.fillStyle = '#53645b'; ctx.font = '30px sans-serif'; wrap(details.summary, 1550, 3, 42);
    ctx.fillStyle = '#f97316'; ctx.fillRect(56, 1740, 968, 120);
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
    ctx.font = 'bold 36px sans-serif'; ctx.fillText('Download MyPlug', 540, 1788, 880);
    ctx.font = '28px sans-serif'; ctx.fillText('on the App Store or Google Play', 540, 1830, 880);
    ctx.textAlign = 'left';
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Story preparation failed')), 'image/jpeg', 0.92));
    return new File([blob], `${details.filename}-story.jpg`, { type: 'image/jpeg' });
  } finally { bitmap.close(); }
}

export function saveShareImage(file: File) {
  const url = URL.createObjectURL(file);
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = file.name;
  document.body.appendChild(anchor); anchor.click(); anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

export function getProductSharePayload(product: ShareProduct, file?: File): ShareData {
  const details = productShareDetails(product);
  // Product details are on the image. Offer the product link as its editable caption.
  // Receiving apps decide whether to prefill their caption field.
  return { title: product.name, text: file ? details.url : details.caption, ...(file ? { files: [file] } : {}) };
}
