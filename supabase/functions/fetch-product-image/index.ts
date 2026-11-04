import { securityGate } from "../_shared/security.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const maxBytes = 10 * 1024 * 1024;
// Explicit hosts prevent this authenticated endpoint becoming an arbitrary network proxy.
const allowedHosts = new Set((Deno.env.get('IMPORT_IMAGE_ALLOWED_HOSTS') || 'tawaridigital.co.ke,www.tawaridigital.co.ke')
  .split(',').map(host => host.trim().toLowerCase()).filter(Boolean));
const imageTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif']);

function checkUrl(value: string): URL {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') || !allowedHosts.has(url.hostname)) {
    throw new Error('Image host is not allowed. Add its hostname to IMPORT_IMAGE_ALLOWED_HOSTS in Supabase Edge Function secrets.');
  }
  return url;
}

Deno.serve(async req => {
  const json = (error: string, status: number) => new Response(JSON.stringify({ error }), {
    status, headers: { ...cors, 'Content-Type': 'application/json' },
  });
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (req.method !== 'POST') return json('Method not allowed', 405);

  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json('Please sign in again.', 401);
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: { user }, error } = await client.auth.getUser(token);
  if (error || !user) return json('Please sign in again.', 401);

  const security = await securityGate(req, client, 'fetch-product-image', cors);
  if (security.response) return security.response;

  try {
    const body = await req.json();
    let url = checkUrl(body.url);
    const signal = AbortSignal.timeout(20000);
    for (let redirects = 0; redirects <= 3; redirects++) {
      const response = await fetch(url, { redirect: 'manual', signal, headers: { Accept: 'image/*' } });
      if ([301, 302, 303, 307, 308].includes(response.status)) {
        await response.body?.cancel();
        const location = response.headers.get('location');
        if (!location) throw new Error('Image server returned an invalid redirect.');
        url = checkUrl(new URL(location, url).href);
        continue;
      }
      const contentType = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!response.ok || !imageTypes.has(contentType)) {
        await response.body?.cancel();
        throw new Error('Image server did not return a supported image.');
      }
      if (Number(response.headers.get('content-length')) > maxBytes) {
        await response.body?.cancel();
        throw new Error('Image exceeds the 10 MB limit.');
      }
      const reader = response.body?.getReader();
      if (!reader) throw new Error('Image is empty.');
      const chunks: Uint8Array[] = [];
      let size = 0;
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > maxBytes) {
          await reader.cancel();
          throw new Error('Image exceeds the 10 MB limit.');
        }
        chunks.push(value);
      }
      if (!size) throw new Error('Image is empty.');
      const bytes = new Uint8Array(size);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
      }
      return new Response(bytes, {
        headers: { ...cors, 'Content-Type': contentType, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' },
      });
    }
    throw new Error('Image server returned too many redirects.');
  } catch (err) {
    return json(err instanceof Error ? err.message : 'Unable to download image.', 400);
  }
});
