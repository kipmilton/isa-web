// deno-lint-ignore-file no-explicit-any
import type { InitiateRequestBody, MyPlugPayResponse } from "../types.ts";
import { generateMyPlugTransactionId, hmacSha256Hex } from "../utils.ts";

const PESAPAL_BASE_URL = globalThis.Deno?.env.get('PESAPAL_BASE_URL') ?? 'https://pay.pesapal.com/v3/api';
const PESAPAL_CONSUMER_KEY = globalThis.Deno?.env.get('PESAPAL_CONSUMER_KEY') ?? '';
const PESAPAL_CONSUMER_SECRET = globalThis.Deno?.env.get('PESAPAL_CONSUMER_SECRET') ?? '';
const PESAPAL_CALLBACK_URL = globalThis.Deno?.env.get('PESAPAL_CALLBACK_URL') ?? '';
const PESAPAL_IPN_URL = globalThis.Deno?.env.get('PESAPAL_IPN_URL') ?? '';
const PESAPAL_IPN_ID = globalThis.Deno?.env.get('PESAPAL_IPN_ID') ?? '';
const PESAPAL_ALLOWED_CALLBACK_ORIGINS = globalThis.Deno?.env.get('PESAPAL_ALLOWED_CALLBACK_ORIGINS') ?? '';
const SUPABASE_URL = globalThis.Deno?.env.get('SUPABASE_URL') ?? '';

let cachedIpnId = PESAPAL_IPN_ID;

export interface VerifiedPesapalPayment {
  status: 'success' | 'failed' | 'pending';
  reference_id?: string;
  transaction_id?: string;
  payment_method?: string | null;
  gateway_response?: Record<string, unknown>;
}

function getDefaultWebhookUrl(): string {
  return PESAPAL_IPN_URL || (SUPABASE_URL ? `${SUPABASE_URL}/functions/v1/myplug-pay/webhook` : '');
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

function resolveCallbackUrl(requestedCallbackUrl?: string | null): string {
  if (isAllowedCallbackUrl(requestedCallbackUrl)) return requestedCallbackUrl as string;
  if (isAllowedCallbackUrl(PESAPAL_CALLBACK_URL)) return PESAPAL_CALLBACK_URL;
  return 'https://www.myplug.co.ke'; // Fallback to main website if all else fails
}

/**
 * Get Pesapal access token for API authentication
 */
async function getPesapalAccessToken(): Promise<string> {
  if (!PESAPAL_CONSUMER_KEY || !PESAPAL_CONSUMER_SECRET) {
    throw new Error('Pesapal credentials not configured');
  }

  const response = await fetch(`${PESAPAL_BASE_URL}/Auth/RequestToken`, {
      signal: AbortSignal.timeout(20000),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Accept': 'application/json',
    },
    body: JSON.stringify({
      consumer_key: PESAPAL_CONSUMER_KEY,
      consumer_secret: PESAPAL_CONSUMER_SECRET,
    })
  });

  if (!response.ok) {
    const errorText = await response.text().catch(() => 'Unknown error');
    throw new Error(`Failed to get Pesapal access token: ${response.status} - ${errorText}`);
  }

  const data = await response.json();
  return data.token || data.access_token || '';
}

async function getPesapalIpnId(accessToken: string): Promise<string> {
  if (cachedIpnId) return cachedIpnId;

  const webhookUrl = getDefaultWebhookUrl();
  if (!webhookUrl) {
    throw new Error('PesaPal webhook URL is not configured');
  }

  const registeredResponse = await fetch(`${PESAPAL_BASE_URL}/URLSetup/GetIpnList`, {
      signal: AbortSignal.timeout(20000),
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
      return cachedIpnId;
    }
  }

  const response = await fetch(`${PESAPAL_BASE_URL}/URLSetup/RegisterIPN`, {
      signal: AbortSignal.timeout(20000),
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
  return cachedIpnId;
}

/**
 * Initiate Pesapal payment
 */
export async function initiateCardPayment(payload: InitiateRequestBody): Promise<MyPlugPayResponse> {
  const myplugId = generateMyPlugTransactionId();
  
  try {
    // Get access token
    const accessToken = await getPesapalAccessToken();
    const notificationId = await getPesapalIpnId(accessToken);
    
    // Prepare order data
    const orderData = {
      id: myplugId,
      currency: payload.currency || 'KES',
      amount: payload.amount,
      description: payload.description || `Payment for order ${payload.order_id || myplugId}`,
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
        zip_code: ''
      }
    };

    // Submit order to Pesapal
    const response = await fetch(`${PESAPAL_BASE_URL}/Transactions/SubmitOrderRequest`, {
      signal: AbortSignal.timeout(20000),
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Authorization': `Bearer ${accessToken}`
      },
      body: JSON.stringify(orderData)
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      const errorText = await response.text().catch(() => 'Unknown error');
      throw new Error(`Pesapal order submission failed: ${errorData.message || errorData.error || response.statusText || errorText}`);
    }

    const orderResponse = await response.json();
    const redirectUrl = orderResponse.redirect_url || orderResponse.payment_url || '';

    return {
      transaction_id: myplugId,
      provider: 'Pesapal',
      status: 'pending',
      amount: payload.amount,
      currency: payload.currency,
      redirect_url: redirectUrl,
      reference_id: orderResponse.order_tracking_id || orderResponse.order_id || myplugId,
      metadata: { 
        order_tracking_id: orderResponse.order_tracking_id || orderResponse.order_id,
        merchant_reference: orderResponse.merchant_reference,
        notification_id: notificationId,
        has_keys: Boolean(PESAPAL_CONSUMER_KEY && PESAPAL_CONSUMER_SECRET)
      }
    };
  } catch (error) {
    console.error('Pesapal payment initiation error:', error);
    // Return pending status even on error, let the webhook handle the actual status
    return {
      transaction_id: myplugId,
      provider: 'Pesapal',
      status: 'failed',
      amount: payload.amount,
      currency: payload.currency,
      metadata: { 
        error: error instanceof Error ? error.message : 'Unknown error',
        has_keys: Boolean(PESAPAL_CONSUMER_KEY && PESAPAL_CONSUMER_SECRET)
      }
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
      signal: AbortSignal.timeout(20000),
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
    : mapPesapalStatus(externalStatus);

  return {
    status,
    payment_method: normalizePesapalMethod(result.payment_method),
    confirmation_code: result.confirmation_code || null,
    raw: result,
  };
}

/**
 * Verify Pesapal payment from webhook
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
 * Map Pesapal status code to our status format
 */
function mapPesapalStatus(external: string | number | undefined | null): 'success' | 'failed' | 'pending' {
  const e = String(external || '').toLowerCase();
  
  if (e.includes('completed') || e === 'completed' || e === 'paid' || e === 'success' || e === '1') {
    return 'success';
  }
  if (
    e.includes('failed') ||
    e.includes('cancelled') ||
    e.includes('invalid') ||
    e.includes('reversed') ||
    e === 'declined' ||
    e === 'error' ||
    e === 'rejected' ||
    e === '2' || e === '3' || e === '0'
  ) {
    return 'failed';
  }
  
  return 'pending';
}


// Match the database payment_channel constraint; provider spelling varies.
export function normalizePesapalMethod(value?: string | null): string | null {
 const key=String(value || '').toLowerCase().replace(/[^a-z0-9]/g,'');
 if(key==='mpesa')return 'M-Pesa';
 if(key==='airtel'||key==='airtelmoney')return 'Airtel Money';
 if(['card','visa','mastercard','americanexpress'].includes(key))return 'Card';
 if(key==='bank'||key==='banktransfer')return 'Bank';
 if(key==='paypal')return 'PayPal';
 return null;
}
