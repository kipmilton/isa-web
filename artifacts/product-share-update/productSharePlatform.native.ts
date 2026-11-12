import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { getProductSharePayload, saveShareImage, type ShareProduct } from './productShare';

export type PreparedStory = { file: File; uri?: string };
const SHARE_CACHE = 'myplug-story-shares';
const RETENTION = 24 * 60 * 60 * 1000;

async function cacheImage(file: File): Promise<string> {
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Image unavailable'));
    reader.readAsDataURL(file);
  });
  const saved = await Filesystem.writeFile({
    path: `${SHARE_CACHE}/myplug-${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`,
    data, directory: Directory.Cache, recursive: true,
  });
  if (!saved.uri.startsWith('file://')) throw new Error('Image attachment unavailable');
  return saved.uri;
}

export async function prepareStoryAttachment(file: File): Promise<PreparedStory> {
  if (!Capacitor.isNativePlatform()) return { file };
  // Keep recent images: recipient apps may read them after the share sheet closes.
  try {
    const { files } = await Filesystem.readdir({ path: SHARE_CACHE, directory: Directory.Cache });
    await Promise.all(files.filter(item => item.type === 'file' && /^myplug-[a-z0-9-]+\.jpg$/.test(item.name) && item.mtime < Date.now() - RETENTION)
      .map(item => Filesystem.deleteFile({ path: `${SHARE_CACHE}/${item.name}`, directory: Directory.Cache }).catch(() => {})));
  } catch { /* Cache does not exist yet. */ }
  return { file, uri: await cacheImage(file) };
}

export function shareStoryAttachment(product: ShareProduct, attachment: PreparedStory): Promise<void> {
  const payload = getProductSharePayload(product, attachment.file);
  if (Capacitor.isNativePlatform()) {
    if (!attachment.uri) return Promise.reject(new Error('IMAGE_SHARING_UNAVAILABLE'));
    return Share.share({ title: product.name, text: payload.text, files: [attachment.uri], dialogTitle: 'Choose WhatsApp, then My Status' }).then(() => {});
  }
  if (!navigator.share || !navigator.canShare?.({ files: payload.files })) return Promise.reject(new Error('IMAGE_SHARING_UNAVAILABLE'));
  return navigator.share(payload);
}

export async function downloadProductShareImage(file: File): Promise<void> {
  if (!Capacitor.isNativePlatform()) { saveShareImage(file); return; }
  await Share.share({ files: [await cacheImage(file)], dialogTitle: 'Save image' });
}
