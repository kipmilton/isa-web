import { supabase } from '@/integrations/supabase/client';

/** Download external product images through our authenticated server, not browser CORS. */
export async function downloadProductImage(url: string): Promise<Blob> {
  const parsed = new URL(url, window.location.origin);
  const storageOrigin = new URL(import.meta.env.VITE_SUPABASE_URL || 'https://cwaeldxeuqxzcohnflun.supabase.co').origin;
  if (['blob:', 'data:'].includes(parsed.protocol) || parsed.origin === window.location.origin || parsed.origin === storageOrigin) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Unable to download image');
    return response.blob();
  }

  const { data: { session }, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !session) throw new Error('Please sign in again to download product images.');
  // functions-js decodes image/* responses as text in the installed version.
  // Read the response ourselves to preserve the original binary image bytes.
  const response = await fetch(`${storageOrigin}/functions/v1/fetch-product-image`, {
    method: 'POST',
    body: JSON.stringify({ url: parsed.href }),
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      'Content-Type': 'application/json',
    },
  });
  if (!response.ok) {
    let message = 'Could not download this image. Check that fetch-product-image is deployed and the image host is allowed.';
    try {
      const details = await response.json();
      if (details?.error) message = details.error;
    } catch { /* Retain the actionable fallback. */ }
    throw new Error(message);
  }
  const data = await response.blob();
  if (!data.type.startsWith('image/') || data.size === 0) {
    throw new Error('The image source did not return a valid image.');
  }
  return data;
}
