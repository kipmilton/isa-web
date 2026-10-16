// @ts-nocheck
import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './types';

const SUPABASE_URL = "https://cwaeldxeuqxzcohnflun.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3YWVsZHhldXF4emNvaG5mbHVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA4NTQyNjYsImV4cCI6MjA2NjQzMDI2Nn0.Mq1BIhsvpT78f5TNqXaejRSnERehVfo9teJ_lk-UllY";

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

type SameSiteValue = 'Lax' | 'Strict' | 'None';

const cookieDefaults: {
  path: string;
  sameSite: SameSiteValue;
  secure: boolean;
} = {
  path: '/',
  sameSite: 'Lax',
  secure: true,
};

const readCookie = (name: string): string | null => {
  if (typeof document === 'undefined') return null;
  const cookies = document.cookie ? document.cookie.split('; ') : [];
  const direct = cookies.find((cookie) => cookie.startsWith(`${encodeURIComponent(name)}=`));
  if (direct) return decodeURIComponent(direct.slice(direct.indexOf('=') + 1));

  // Supabase SSR stores oversized values as numbered cookie chunks. The PKCE
  // verifier is small, but using the same chunk handling keeps every auth key
  // readable through this custom cookie adapter.
  const chunks: string[] = [];
  for (let index = 0; ; index += 1) {
    const chunkName = `${encodeURIComponent(name)}.${index}`;
    const chunk = cookies.find((cookie) => cookie.startsWith(`${chunkName}=`));
    if (!chunk) break;
    chunks.push(decodeURIComponent(chunk.slice(chunk.indexOf('=') + 1)));
  }
  return chunks.length ? chunks.join('') : null;
};

const writeCookie = (name: string, value: string, options?: Partial<typeof cookieDefaults> & { maxAge?: number }) => {
  if (typeof document === 'undefined') return;
  const opts = { ...cookieDefaults, ...options };
  const cookieNames = document.cookie.split(';').map((cookie) => cookie.trim().split('=')[0]);
  const baseName = encodeURIComponent(name);
  const existingNames = cookieNames.filter((cookieName) => cookieName === baseName || new RegExp(`^${baseName}\\.\\d+$`).test(cookieName));
  const encoded = encodeURIComponent(value);
  const chunks: string[] = [];
  for (let offset = 0; offset < encoded.length; offset += 3000) chunks.push(encoded.slice(offset, offset + 3000));

  const write = (cookieName: string, cookieValue: string, maxAge = opts.maxAge) => {
    const parts = [
      `${cookieName}=${cookieValue}`,
      `Path=${opts.path ?? '/'}`,
      `SameSite=${opts.sameSite ?? 'Lax'}`,
    ];
    if (typeof maxAge === 'number') parts.push(`Max-Age=${maxAge}`);
    if (opts.secure) parts.push('Secure');
    document.cookie = parts.join('; ');
  };

  // Remove stale direct/numbered values before writing the current value.
  existingNames.forEach((cookieName) => write(cookieName, '', 0));
  if (chunks.length <= 1) {
    write(baseName, chunks[0] || '');
  } else {
    chunks.forEach((chunk, index) => write(`${baseName}.${index}`, chunk));
  }
};

// create a wrapper around fetch that always requests JSON.
// PostgREST will return 406 when the Accept header doesn't include
// application/json (default browsers/SSR often send text/html).  The
// wrapper handles both string URLs *and* Request objects.
const jsonFetch: typeof fetch = async (input, init) => {
  // If the caller passed a Request object we need to clone it and
  // inject/override the header on the copy.  `fetch(request, init)`
  // uses the headers from the Request first and then merges `init`,
  // so modifying `init` alone isn't sufficient.
  if (input instanceof Request) {
    const headers = new Headers(input.headers);
    headers.set('Accept', 'application/json');
    const req = new Request(input, { headers });
    return fetch(req, init);
  }

  const updated: RequestInit = {
    ...init,
    headers: {
      ...(init?.headers as Record<string, any> || {}),
      Accept: 'application/json'
    }
  };
  return fetch(input, updated);
};

export const supabase = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  fetch: jsonFetch,
  cookies: {
    get(name) {
      try {
        return readCookie(name);
      } catch (e) {
        console.warn('cookies.get failed, returning null:', e);
        return null;
      }
    },
    set(name, value, options) {
      try {
        const sameSiteValue = String(options?.sameSite || '').toLowerCase();
        let safeSameSite: 'Lax' | 'Strict' | 'None' = cookieDefaults.sameSite;
        if (sameSiteValue === 'strict') safeSameSite = 'Strict';
        else if (sameSiteValue === 'none') safeSameSite = 'None';
        else if (sameSiteValue === 'lax') safeSameSite = 'Lax';
        
        writeCookie(name, value, {
          maxAge: typeof options?.maxAge === 'number' ? options.maxAge : undefined,
          path: options?.path ?? cookieDefaults.path,
          sameSite: safeSameSite,
          secure: typeof options?.secure === 'boolean' ? options.secure : cookieDefaults.secure,
        });
      } catch (e) {
        console.warn('cookies.set failed, skipping:', e);
      }
    },
    remove(name, options) {
      try {
        const sameSiteValue = String(options?.sameSite || '').toLowerCase();
        let safeSameSite: 'Lax' | 'Strict' | 'None' = cookieDefaults.sameSite;
        if (sameSiteValue === 'strict') safeSameSite = 'Strict';
        else if (sameSiteValue === 'none') safeSameSite = 'None';
        else if (sameSiteValue === 'lax') safeSameSite = 'Lax';
        
        writeCookie(name, '', {
          maxAge: 0,
          path: options?.path ?? cookieDefaults.path,
          sameSite: safeSameSite,
          secure: typeof options?.secure === 'boolean' ? options.secure : cookieDefaults.secure,
        });
      } catch (e) {
        console.warn('cookies.remove failed, skipping:', e);
      }
    },
  },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});
