import { getProductSharePayload, saveShareImage, type ShareProduct } from './productShare';

export type PreparedStory = { file: File; uri?: string };

export async function prepareStoryAttachment(file: File): Promise<PreparedStory> {
  return { file };
}

// This function must reach navigator.share during the click, before any awaited work.
export function shareStoryAttachment(product: ShareProduct, attachment: PreparedStory): Promise<void> {
  const payload = getProductSharePayload(product, attachment.file);
  if (!navigator.share || !navigator.canShare?.({ files: payload.files })) {
    return Promise.reject(new Error('IMAGE_SHARING_UNAVAILABLE'));
  }
  return navigator.share(payload);
}

export async function downloadProductShareImage(file: File): Promise<void> {
  saveShareImage(file);
}
