import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './types';

const SUPABASE_URL = "https://cwaeldxeuqxzcohnflun.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImN3YWVsZHhldXF4emNvaG5mbHVuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTA4NTQyNjYsImV4cCI6MjA2NjQzMDI2Nn0.Mq1BIhsvpT78f5TNqXaejRSnERehVfo9teJ_lk-UllY";

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

const cookieDefaults = {
  path: '/',
  sameSite: 'Lax' as const,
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

export const supabase = createBrowserClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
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
        writeCookie(name, value, {
          maxAge: typeof options?.maxAge === 'number' ? options.maxAge : undefined,
          path: options?.path ?? cookieDefaults.path,
          sameSite: (options?.sameSite as 'Lax' | 'Strict' | 'None' | undefined) ?? cookieDefaults.sameSite,
          secure: typeof options?.secure === 'boolean' ? options.secure : cookieDefaults.secure,
        });
      } catch (e) {
        console.warn('cookies.set failed, skipping:', e);
      }
    },
    remove(name, options) {
      try {
        writeCookie(name, '', {
          maxAge: 0,
          path: options?.path ?? cookieDefaults.path,
          sameSite: (options?.sameSite as 'Lax' | 'Strict' | 'None' | undefined) ?? cookieDefaults.sameSite,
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
