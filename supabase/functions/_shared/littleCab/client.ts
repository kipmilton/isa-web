// Centralized Little Cab HTTP client.
// - Handles Basic-auth token retrieval + in-memory caching
// - Wraps every call with exponential-backoff retry (max 3)
// - Logs every request/response to public.little_cab_api_logs
// - Never runs on the frontend.

import { createClient } from "npm:@supabase/supabase-js@2";

const HOST = Deno.env.get("LITTLE_CAB_HOST") ?? "";
const USERNAME = Deno.env.get("LITTLE_CAB_USERNAME") ?? "";
const PASSWORD = Deno.env.get("LITTLE_CAB_PASSWORD") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SERVICE_ROLE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

const admin = createClient(SUPABASE_URL, SERVICE_ROLE, {
  auth: { persistSession: false },
});

interface TokenCache {
  token: string;
  expiresAt: number; // epoch ms
}
let tokenCache: TokenCache | null = null;

async function logCall(
  endpoint: string,
  method: string,
  request: unknown,
  response: unknown,
  httpStatus: number | null,
  latencyMs: number,
  retryCount: number,
  error: string | null,
) {
  try {
    await admin.from("little_cab_api_logs").insert({
      endpoint,
      method,
      request: request ?? null,
      response: response ?? null,
      http_status: httpStatus,
      latency_ms: latencyMs,
      retry_count: retryCount,
      error,
    });
  } catch (_) {
    // logging must never break the primary flow
  }
}

async function fetchToken(): Promise<string> {
  if (tokenCache && tokenCache.expiresAt > Date.now() + 30_000) {
    return tokenCache.token;
  }
  const url = `${HOST}/app/token`;
  const basic = btoa(`${USERNAME}:${PASSWORD}`);
  const started = Date.now();
  const res = await fetch(url, {
    method: "GET",
    headers: { Authorization: `Basic ${basic}` },
  });
  const bodyText = await res.text();
  let body: any = null;
  try { body = JSON.parse(bodyText); } catch { body = bodyText; }
  await logCall("/app/token", "GET", null, body, res.status, Date.now() - started, 0, res.ok ? null : "auth_failed");

  if (!res.ok || !body?.token) {
    throw new Error(`Little Cab auth failed: ${res.status} ${bodyText}`);
  }
  // expiresIn is like "1h"; be conservative and default 55m
  const ttlMs = 55 * 60 * 1000;
  tokenCache = { token: body.token, expiresAt: Date.now() + ttlMs };
  return tokenCache.token;
}

export interface LittleCabRequestOptions {
  method: "GET" | "POST" | "PUT" | "DELETE";
  path: string; // begins with '/'
  body?: unknown;
  extraHeaders?: Record<string, string>;
  maxRetries?: number;
}

export async function callLittleCab<T = any>(opts: LittleCabRequestOptions): Promise<T> {
  const { method, path, body, extraHeaders = {}, maxRetries = 3 } = opts;
  const url = `${HOST}${path}`;

  let lastError: unknown = null;
  for (let attempt = 0; attempt < maxRetries; attempt++) {
    const token = await fetchToken();
    const started = Date.now();
    try {
      const res = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...extraHeaders,
        },
        body: body ? JSON.stringify(body) : undefined,
      });
      const text = await res.text();
      let json: any = null;
      try { json = text ? JSON.parse(text) : null; } catch { json = text; }

      await logCall(path, method, body ?? null, json, res.status, Date.now() - started, attempt, res.ok ? null : `http_${res.status}`);

      if (res.status === 401 && attempt === 0) {
        // token stale — force refresh and retry
        tokenCache = null;
        continue;
      }
      if (!res.ok) {
        lastError = new Error(`Little Cab ${method} ${path} failed: ${res.status} ${text}`);
        // retry only for transient
        if (res.status >= 500 || res.status === 429) {
          await backoff(attempt);
          continue;
        }
        throw lastError;
      }
      return json as T;
    } catch (e) {
      lastError = e;
      await logCall(path, method, body ?? null, null, null, Date.now() - started, attempt, String((e as Error).message ?? e));
      await backoff(attempt);
    }
  }
  throw lastError ?? new Error(`Little Cab ${method} ${path} failed after retries`);
}

function backoff(attempt: number) {
  const ms = Math.min(1000 * Math.pow(2, attempt), 8000);
  return new Promise((r) => setTimeout(r, ms));
}

export const adminDb = admin;
