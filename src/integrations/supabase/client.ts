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
  const match = document.cookie.match(new RegExp(`(?:^|; )${encodeURIComponent(name)}=([^;]*)`));
  return match ? decodeURIComponent(match[1]) : null;
};

const writeCookie = (name: string, value: string, options?: Partial<typeof cookieDefaults> & { maxAge?: number }) => {
  if (typeof document === 'undefined') return;
  const opts = { ...cookieDefaults, ...options };
  const parts = [
    `${encodeURIComponent(name)}=${encodeURIComponent(value)}`,
    `Path=${opts.path ?? '/'}`,
    `SameSite=${opts.sameSite ?? 'Lax'}`,
  ];
  if (typeof opts.maxAge === 'number') {
    parts.push(`Max-Age=${opts.maxAge}`);
  }
  if (opts.secure) {
    parts.push('Secure');
  }
  document.cookie = parts.join('; ');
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
