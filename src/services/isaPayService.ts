// @ts-nocheck
import { supabase } from "../integrations/supabase/client.ts";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;

const getAccessTokenFromCookies = (): string | null => {
  try {
    if (typeof document === 'undefined') return null;
    const host = new URL(supabaseUrl).hostname;
    const projectRef = host.split('.')[0];
    const cookieName = `sb-${projectRef}-auth-token`;
    const match = document.cookie.match(new RegExp(`(?:^|; )${encodeURIComponent(cookieName)}=([^;]*)`));
    if (!match) return null;
    const decoded = decodeURIComponent(match[1]);
    const parsed = JSON.parse(decoded);
    return parsed?.access_token || parsed?.currentSession?.access_token || null;
  } catch (error) {
    console.warn('isaPayService cookie token parse failed:', error);
    return null;
  }
};

async function getAuthHeader(): Promise<HeadersInit> {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  try {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return headers;
  } catch (error) {
    console.warn('isaPayService auth check failed:', error);
    return headers;
  }
  const accessToken = getAccessTokenFromCookies();
  if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
  return headers;
}

export type IsaPayMethod = 'pesapal' | 'card_bank' | 'mpesa' | 'airtel' | 'paypal';

export async function initiateIsaPayment(params: { user_id: string; amount: number; currency: string; method: IsaPayMethod; phone_number?: string; order_id?: string; description?: string; }): Promise<any> {
  const headers = await getAuthHeader();
  const res = await fetch(`${supabaseUrl}/functions/v1/myplug-pay/initiate`, {
    method: 'POST',
    headers,
    body: JSON.stringify(params)
  });
  if (!res.ok) throw new Error(`MyPlug Pay initiate failed: ${res.status}`);
  return res.json();
}

export async function getIsaPaymentStatus(transactionId: string): Promise<any> {
  const headers = await getAuthHeader();
  const res = await fetch(`${supabaseUrl}/functions/v1/myplug-pay/status/${transactionId}`, { headers });
  if (!res.ok) throw new Error(`MyPlug Pay status failed: ${res.status}`);
  return res.json();
}


