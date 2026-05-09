// deno-lint-ignore-file no-explicit-any
import type { InitiateRequestBody, IsaPayResponse } from "../types.ts";
import { generateIsaTransactionId } from "../utils.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const PESAPAL_BASE_URL = Deno.env.get('PESAPAL_BASE_URL') ?? 'https://pay.pesapal.com/v3/api';
const PESAPAL_CONSUMER_KEY = Deno.env.get('PESAPAL_CONSUMER_KEY') ?? '';
const PESAPAL_CONSUMER_SECRET = Deno.env.get('PESAPAL_CONSUMER_SECRET') ?? '';
const PESAPAL_CALLBACK_URL = Deno.env.get('PESAPAL_CALLBACK_URL') ?? '';
const PESAPAL_IPN_URL = Deno.env.get('PESAPAL_IPN_URL') ?? '';
const PESAPAL_IPN_ID = Deno.env.get('PESAPAL_IPN_ID') ?? '';
const PESAPAL_ALLOWED_CALLBACK_ORIGINS = Deno.env.get('PESAPAL_ALLOWED_CALLBACK_ORIGINS') ?? '';
const SUPABASE_URL = Deno.env.get('SUPABASE_URL') ?? '';
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

// In-memory cache; persisted to app_settings.pesapal_ipn_id for warm restarts.
let cachedIpnId = PESAPAL_IPN_ID;

const adminClient = SUPABASE_URL && SUPABASE_SERVICE_ROLE_KEY
  ? createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } })
  : null;

async function loadCachedIpnFromDb(): Promise<string> {
  if (!adminClient) return '';
  try {
    const { data } = await adminClient.from('app_settings').select('value').eq('key', 'pesapal_ipn_id').maybeSingle();
    return (data?.value as string) || '';
  } catch (_) { return ''; }
}

async function persistIpnToDb(ipnId: string): Promise<void> {
  if (!adminClient || !ipnId) return;
  try {
    await adminClient.from('app_settings').upsert({ key: 'pesapal_ipn_id', value: ipnId }, { onConflict: 'key' });
  } catch (e) { console.warn('Failed to persist IPN id:', e); }
}

export interface VerifiedPesapalPayment {
  status: 'success' | 'failed' | 'pending';
  reference_id?: string;
  transaction_id?: string;
  payment_method?: string | null;
  gateway_response?: Record<string, unknown>;
}

function parsePesapalErrorBody(raw: string): any {
  try {
    return JSON.parse(raw);
  } catch {
    return { message: raw };
  }
}

function buildPesapalFailure(isaId: string, payload: InitiateRequestBody, rawError: any, httpStatus?: number): IsaPayResponse {
  const code = String(rawError?.error?.code || rawError?.code || '').toLowerCase();
  const message = rawError?.error?.message || rawError?.message || 'PesaPal could not start this payment';
  const isAmountLimit = code === 'amount_exceeds_default_limit' || String(message).toLowerCase().includes('amount exceeds limit');
  const isMissingUrl = code === 'missing_payment_url' || String(message).toLowerCase().includes('payment url');

  return {
    transaction_id: isaId,
    provider: 'Pesapal',
    status: 'failed',
    amount: payload.amount,
    currency: payload.currency,
    metadata: {
      error: message,
      error_code: code || 'pesapal_initiation_failed',
      http_status: httpStatus ?? rawError?.status ?? null,
      user_message: isAmountLimit
        ? 'This order amount is above the current PesaPal account transaction limit. Please contact MyPlug support or split the order into smaller payments.'
        : isMissingUrl
          ? 'PesaPal accepted the request but did not return a checkout link. Please confirm the merchant callback/IPN setup in PesaPal, then try again.'
        : 'PesaPal could not start this payment. Please try again or contact support if it continues.',
      raw_error: rawError,
    },
  };
}

function getDefaultCallbackUrl(): string {
  return SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/myplug-pay/callback` : '';
}

function getOriginFromUrl(url?: string | null): string {
  if (!url) return '';

  try {
    return new URL(url).origin;
  } catch {
    return '';
  }
}

function getAllowedCallbackOrigins(): Set<string> {
  const origins = [
    'https://www.myplug.co.ke',
    'https://myplug.co.ke',
    getOriginFromUrl(PESAPAL_CALLBACK_URL),
    getOriginFromUrl(getDefaultCallbackUrl()),
    ...PESAPAL_ALLOWED_CALLBACK_ORIGINS.split(','),
  ]
    .map(origin => {
      const trimmed = origin.trim();
      return getOriginFromUrl(trimmed) || trimmed;
    })
    .filter(Boolean);

  return new Set(origins);
}

function isAllowedCallbackUrl(callbackUrl?: string | null): boolean {
  if (!callbackUrl) return false;

  try {
    const parsed = new URL(callbackUrl);
    if (parsed.protocol !== 'https:') return false;
    return getAllowedCallbackOrigins().has(parsed.origin);
  } catch {
    return false;
  }
}

/**
 * Resolve the URL we tell PesaPal to redirect to after checkout.
 * We prefer our own edge `/callback` endpoint (always publicly reachable
 * and PesaPal-whitelisted because it lives on the supabase domain). It
 * then 302-redirects the customer to the original frontend return URL
 * stored on the transaction. This avoids origin-whitelisting issues for
 * preview / staging / mobile builds.
 */
function resolveCallbackUrl(_requestedCallbackUrl?: string | null): string {
  const fallback = getDefaultCallbackUrl();
  if (fallback) return fallback;
  if (isAllowedCallbackUrl(PESAPAL_CALLBACK_URL)) return PESAPAL_CALLBACK_URL;
  throw new Error('Server callback URL is not configured');
}

function getDefaultWebhookUrl(): string {
  return PESAPAL_IPN_URL || (SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/myplug-pay/webhook` : '');
}

function assertPesapalConfig() {
  if (!PESAPAL_CONSUMER_KEY || !PESAPAL_CONSUMER_SECRET) {
    throw new Error('PesaPal credentials are not configured');
  }
}

/**
 * Get Pesapal access token for API authentication
 */
async function getPesapalAccessToken(): Promise<string> {
  try {
    assertPesapalConfig();
    const response = await fetch(`${PESAPAL_BASE_URL}/Auth/RequestToken`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        consumer_key: PESAPAL_CONSUMER_KEY,
        consumer_secret: PESAPAL_CONSUMER_SECRET,
      }),
    });

    if (!response.ok) {
      throw new Error(`Failed to get access token: ${response.statusText}`);
    }

    const data = await response.json();
    return data.token || data.access_token || '';
  } catch (error) {
    console.error('Error getting Pesapal access token:', error);
    throw error;
  }
}

async function getPesapalIpnId(accessToken: string): Promise<string> {
  if (cachedIpnId) return cachedIpnId;

  // Try DB cache first (survives cold starts)
  const dbIpn = await loadCachedIpnFromDb();
  if (dbIpn) {
    cachedIpnId = dbIpn;
    return cachedIpnId;
  }

  const webhookUrl = getDefaultWebhookUrl();
  if (!webhookUrl) {
    throw new Error('PesaPal webhook URL is not configured');
  }

  const registeredResponse = await fetch(`${PESAPAL_BASE_URL}/URLSetup/GetIpnList`, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (registeredResponse.ok) {
    const registeredIpns = await registeredResponse.json();
    const existingIpn = (Array.isArray(registeredIpns) ? registeredIpns : [])
      .find((item: any) => String(item.url || '').trim() === webhookUrl);
    const existingIpnId = existingIpn?.ipn_id || existingIpn?.notification_id;
    if (existingIpnId) {
      cachedIpnId = existingIpnId;
      await persistIpnToDb(cachedIpnId);
      return cachedIpnId;
    }
  }

  const response = await fetch(`${PESAPAL_BASE_URL}/URLSetup/RegisterIPN`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      url: webhookUrl,
      ipn_notification_type: 'POST',
    }),
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`PesaPal IPN registration failed: ${response.statusText} - ${errorText}`);
  }

  const data = await response.json();
  cachedIpnId = data.ipn_id || data.notification_id || '';
  if (!cachedIpnId) throw new Error('PesaPal did not return an IPN ID');
  await persistIpnToDb(cachedIpnId);
  return cachedIpnId;
}

/**
 * Initiate a card/bank payment through Pesapal
 */
export async function initiateCardPayment(payload: InitiateRequestBody): Promise<IsaPayResponse> {
  const isaId = generateIsaTransactionId();

  try {
    // Get access token
    const accessToken = await getPesapalAccessToken();
    const notificationId = await getPesapalIpnId(accessToken);

    // Prepare payment request
    const paymentData = {
      id: isaId,
      currency: payload.currency || 'KES',
      amount: payload.amount,
      description: payload.description || `Payment for order ${payload.order_id || isaId}`,
      callback_url: resolveCallbackUrl(payload.callback_url),
      notification_id: notificationId,
      billing_address: {
        email_address: payload.email || '',
        phone_number: payload.phone_number || '',
        country_code: 'KE',
        first_name: payload.first_name || '',
        middle_name: '',
        last_name: payload.last_name || '',
        line_1: '',
        line_2: '',
        city: '',
        state: '',
        postal_code: '',
        zip_code: '',
      },
    };

    // Submit payment order
    const response = await fetch(`${PESAPAL_BASE_URL}/Transactions/SubmitOrderRequest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
      },
      body: JSON.stringify(paymentData),
    });

    const responseText = await response.text();
    const result = parsePesapalErrorBody(responseText);

    if (!response.ok || result?.error || String(result?.status || '').startsWith('5')) {
      console.error('Pesapal SubmitOrderRequest response:', JSON.stringify(result));
      return buildPesapalFailure(isaId, payload, result, response.status);
    }

    const redirectUrl =
      result.redirect_url ||
      result.payment_url ||
      result.redirect_url_web ||
      result.url ||
      result.redirectUrl ||
      '';

    if (!redirectUrl) {
      console.error('Pesapal SubmitOrderRequest missing redirect URL:', JSON.stringify(result));
      return buildPesapalFailure(isaId, payload, {
        code: 'missing_payment_url',
        message: 'PesaPal did not return a payment URL',
        response: result,
      }, response.status);
    }

    return {
      transaction_id: isaId,
      provider: 'Pesapal',
      status: 'pending',
      amount: payload.amount,
      currency: payload.currency,
      redirect_url: redirectUrl,
      reference_id: result.order_tracking_id || result.order_id || isaId,
      metadata: {
        pesapal_order_id: result.order_tracking_id || result.order_id,
        consumer_key: Boolean(PESAPAL_CONSUMER_KEY),
        notification_id: notificationId,
      },
    };
  } catch (error) {
    console.error('Error initiating Pesapal payment:', error);
    // Return a response with error status
    return {
      transaction_id: isaId,
      provider: 'Pesapal',
      status: 'failed',
      amount: payload.amount,
      currency: payload.currency,
      metadata: { error: error instanceof Error ? error.message : 'Unknown error' },
    };
  }
}

export interface PesapalStatusResponse {
  payment_method?: string | null;
  amount?: number;
  created_date?: string;
  confirmation_code?: string | null;
  payment_status_description?: string | null;
  description?: string | null;
  message?: string | null;
  payment_account?: string | null;
  call_back_url?: string | null;
  status_code?: number | string | null;
  merchant_reference?: string | null;
  currency?: string | null;
  payment_status_code?: string | null;
  status?: string | number | null;
  error?: {
    error_type?: string | null;
    code?: string | null;
    message?: string | null;
    call_back_url?: string | null;
  } | null;
}

export async function getPesapalTransactionStatus(orderTrackingId: string): Promise<{
  status: 'success' | 'failed' | 'pending';
  payment_method?: string | null;
  confirmation_code?: string | null;
  raw: PesapalStatusResponse;
}> {
  const accessToken = await getPesapalAccessToken();
  const url = `${PESAPAL_BASE_URL}/Transactions/GetTransactionStatus?orderTrackingId=${encodeURIComponent(orderTrackingId)}`;
  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
      'Authorization': `Bearer ${accessToken}`,
    },
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Pesapal status lookup failed: ${response.statusText} - ${errorText}`);
  }

  const result = await response.json() as PesapalStatusResponse;
  const externalStatus = result.payment_status_description || result.description || String(result.status_code || '');
  const errorCode = String(result.error?.code || '').toLowerCase();
  const errorMessage = String(result.error?.message || result.message || '').toLowerCase();

  const status = errorCode === 'payment_details_not_found' || errorMessage.includes('pending payment')
    ? 'pending'
    : mapExternalStatus(externalStatus);

  return {
    status,
    payment_method: result.payment_method || null,
    confirmation_code: result.confirmation_code || null,
    raw: result,
  };
}

/**
 * Verify Pesapal payment webhook/callback
 */
export async function verifyCardPayment(_req: Request, body: any): Promise<VerifiedPesapalPayment | null> {
  try {
    const orderTrackingId = body.OrderTrackingId || body.order_tracking_id || body.orderTrackingId;
    if (!orderTrackingId) {
      console.error('PesaPal webhook missing order tracking ID');
      return null;
    }

    const verified = await getPesapalTransactionStatus(orderTrackingId);

    return {
      status: verified.status,
      reference_id: orderTrackingId,
      transaction_id: verified.raw.merchant_reference || body.transaction_id || body.id,
      payment_method: verified.payment_method,
      gateway_response: verified.raw as Record<string, unknown>,
    };
  } catch (error) {
    console.error('Error verifying PesaPal payment:', error);
    return null;
  }
}

/**
 * Map Pesapal payment status to internal status
 */
function mapExternalStatus(external: string): 'success' | 'failed' | 'pending' {
  const e = (external || '').toLowerCase();
  
  // Pesapal status values
  if (e.includes('completed') || e.includes('paid') || e === '1' || e === 'success') {
    return 'success';
  }
  if (
    e.includes('failed') ||
    e.includes('cancelled') ||
    e.includes('invalid') ||
    e.includes('reversed') ||
    e === '2' ||
    e === '3' ||
    e === 'declined' ||
    e === 'error' ||
    e === 'rejected'
  ) {
    return 'failed';
  }
  
  // Default to pending for: pending, processing, etc.
  return 'pending';
}

