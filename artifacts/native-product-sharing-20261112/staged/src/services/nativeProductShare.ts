import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { buildOfficialUrl, extractProductImageUrl, normalizeAppAssetUrl } from '@/lib/appConfig';
import { getProductPath } from '@/utils/productUrl';

export interface ShareableProduct {
  id: string;
  name: string;
  price?: number;
  currency?: string;
  description?: string;
  main_image?: string;
  images?: string[];
  category?: string;
  main_category?: string;
  subcategory?: string;
  sub_subcategory?: string;
}

const CACHE_FOLDER = 'myplug-product-shares';
const MAX_BYTES = 12 * 1024 * 1024;
const RETENTION_MS = 24 * 60 * 60 * 1000;

export function buildProductShareData(product: ShareableProduct) {
  const url = buildOfficialUrl(getProductPath(product));
  const plain = (product.description || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  const description = plain.length > 320 ? `${plain.slice(0, 317)}…` : plain;
  const price = typeof product.price === 'number' && Number.isFinite(product.price)
    ? new Intl.NumberFormat('en-KE', { style: 'currency', currency: /^[A-Z]{3}$/.test(product.currency || '') ? product.currency : 'KES', currencyDisplay: 'code', maximumFractionDigits: 0 }).format(product.price)
    : '';
  const image = extractProductImageUrl(product as unknown as Record<string, unknown>);
  return { url, image: image ? normalizeAppAssetUrl(image) : undefined,
    text: [product.name, price, description, `Order at MyPlug here:\n${url}`].filter(Boolean).join('\n\n') };
}

export function isShareCancelled(error: unknown): boolean {
  const value = error as { name?: string; message?: string };
  return value?.name === 'AbortError' || /cancel(?:led|ed)?|dismiss/i.test(value?.message || '');
}

// Identify actual image bytes, rather than trusting a URL extension or an HTML error response.
export function imageExtension(data: string): string {
  const header = atob(data.slice(0, 32));
  if (header.startsWith('\xff\xd8\xff')) return 'jpg';
  if (header.startsWith('\x89PNG\r\n\x1a\n')) return 'png';
  if (header.startsWith('GIF87a') || header.startsWith('GIF89a')) return 'gif';
  if (header.startsWith('RIFF') && header.slice(8, 12) === 'WEBP') return 'webp';
  throw new Error('Unsupported product photo');
}

type NativeDependencies = { filesystem: typeof Filesystem; share: typeof Share; now: () => number; random: () => string };
type Result = { status: 'shared' | 'cancelled' | 'busy'; imageIncluded: boolean; imageUnavailable: boolean };

export function createNativeProductSharer(deps: NativeDependencies) {
  let busy = false;
  const remove = async (path: string) => {
    try { await deps.filesystem.deleteFile({ path, directory: Directory.Cache }); } catch { /* Already absent or temporarily in use. */ }
  };
  const cleanOldShares = async () => {
    try {
      const { files } = await deps.filesystem.readdir({ path: CACHE_FOLDER, directory: Directory.Cache });
      for (const file of files) {
        if (file.type === 'file' && /^myplug-[a-z0-9-]+\.(?:tmp|jpg|png|gif|webp)$/.test(file.name) && file.mtime < deps.now() - RETENTION_MS) {
          await remove(`${CACHE_FOLDER}/${file.name}`);
        }
      }
    } catch { /* No share cache yet. */ }
  };
  return async (product: ShareableProduct): Promise<Result> => {
    if (busy) return { status: 'busy', imageIncluded: false, imageUnavailable: false };
    busy = true;
    let uri: string | undefined;
    let imageUnavailable = false;
    try {
      const data = buildProductShareData(product);
      if (data.image) {
        const filename = `myplug-${deps.now()}-${deps.random().replace(/[^a-z0-9-]/gi, '').toLowerCase()}`;
        const temporary = `${CACHE_FOLDER}/${filename}.tmp`;
        let finalPath: string | undefined;
        try {
          await cleanOldShares();
          try { await deps.filesystem.mkdir({ path: CACHE_FOLDER, directory: Directory.Cache, recursive: true }); }
          catch { await deps.filesystem.readdir({ path: CACHE_FOLDER, directory: Directory.Cache }); }
          // Use the installed Filesystem plugin's native downloader to avoid WebView CORS restrictions.
          await deps.filesystem.downloadFile({ url: data.image, path: temporary, directory: Directory.Cache, connectTimeout: 15000, readTimeout: 15000 });
          const file = await deps.filesystem.stat({ path: temporary, directory: Directory.Cache });
          if (file.size <= 0 || file.size > MAX_BYTES) throw new Error('Product photo size unavailable');
          const { data: bytes } = await deps.filesystem.readFile({ path: temporary, directory: Directory.Cache });
          if (typeof bytes !== 'string') throw new Error('Product photo unavailable');
          const extension = imageExtension(bytes);
          finalPath = `${CACHE_FOLDER}/${filename}.${extension}`;
          await deps.filesystem.rename({ from: temporary, to: finalPath, directory: Directory.Cache, toDirectory: Directory.Cache });
          uri = (await deps.filesystem.getUri({ path: finalPath, directory: Directory.Cache })).uri;
          if (!uri.startsWith('file://')) throw new Error('Product photo cache unavailable');
        } catch {
          imageUnavailable = true; uri = undefined;
          await remove(temporary);
          if (finalPath) await remove(finalPath);
        }
      } else imageUnavailable = true;

      const options = { title: product.name, text: data.text, dialogTitle: 'Share your MyPlug find' };
      try {
        // The link is already in the caption: a separate URL can become a second attachment on iOS.
        await deps.share.share({ ...options, ...(uri ? { files: [uri] } : {}) });
      } catch (error) {
        if (isShareCancelled(error)) return { status: 'cancelled', imageIncluded: !!uri, imageUnavailable };
        if (!uri) throw error;
        // A platform that rejects the attachment can still share the complete caption.
        imageUnavailable = true; uri = undefined;
        try { await deps.share.share(options); }
        catch (fallbackError) {
          if (isShareCancelled(fallbackError)) return { status: 'cancelled', imageIncluded: false, imageUnavailable };
          throw fallbackError;
        }
      }
      // Keep the successful cached file for recipient apps that read it after the sheet closes.
      // Only files older than 24 hours are removed on subsequent shares.
      return { status: 'shared', imageIncluded: !!uri, imageUnavailable };
    } finally { busy = false; }
  };
}

export const shareNativeProduct = createNativeProductSharer({ filesystem: Filesystem, share: Share, now: Date.now, random: () => Math.random().toString(36).slice(2, 12) });
