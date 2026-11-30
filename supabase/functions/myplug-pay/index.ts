import { securityGate } from "../_shared/security.ts";
// deno-lint-ignore-file no-explicit-any
import { requireConfirmedDhlQuote } from './checkoutValidation.ts';
import { initiateWebsiteCheckout, reconcileWebsiteCheckout, authorizeWebsiteTransaction } from './websiteCheckout.ts';
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { STATUS_CODE } from "https://deno.land/std@0.224.0/http/status.ts";
import { routeRequest } from "./utils.ts";
import { getPesapalTransactionStatus, initiateCardPayment, verifyCardPayment } from "./providers/pesapal.ts";
import type { InitiateRequestBody, IsaPayResponse } from "./types.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { rateLimit } from "./middleware.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
});

// CORS headers for cross-origin requests
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function normalizePaymentChannel(channel?: string | null): string | null {
  const value = String(channel || '').trim().toLowerCase();
  if (!value) return null;
  if (value.includes('mpesa') || value.includes('m-pesa')) return 'M-Pesa';
  if (value.includes('airtel')) return 'Airtel Money';
  if (value.includes('bank')) return 'Bank';
  if (value.includes('card') || value.includes('visa') || value.includes('mastercard') || value.includes('credit') || value.includes('debit')) return 'Card';
  return null;
}

function isPesapalProvider(provider?: string | null): boolean {
  return String(provider || '').toLowerCase() === 'pesapal';
}

function isPaidPaymentStatus(status?: string | null): boolean {
  const value = String(status || '').trim().toLowerCase();
  return value === 'completed' || value === 'paid' || value === 'success' || value === 'succeeded';
}

function amountsMatch(actual?: number | string | null, expected?: number | string | null): boolean {
  const actualNumber = Number(actual);
  const expectedNumber = Number(expected);
  if (!Number.isFinite(actualNumber) || !Number.isFinite(expectedNumber)) return false;
  return Math.abs(actualNumber - expectedNumber) < 0.01;
}

function currenciesMatch(actual?: string | null, expected?: string | null): boolean {
  const actualValue = String(actual || '').trim().toUpperCase();
  const expectedValue = String(expected || '').trim().toUpperCase();
  if (!actualValue || !expectedValue) return false;
  return actualValue === expectedValue;
}

// Helper function to add CORS headers to responses
function corsResponse(body: any, options: ResponseInit = {}): Response {
  const hasContentType = Object.keys(options.headers || {})
    .some((key) => key.toLowerCase() === 'content-type');

  return new Response(body, {
    ...options,
    headers: {
      ...corsHeaders,
      ...(body !== null && body !== undefined && !hasContentType ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers,
    },
  });
}

function getProviderFailureMessage(result: IsaPayResponse): string {
  const metadata = (result.metadata || {}) as Record<string, any>;
  return metadata.user_message || metadata.error || 'Unable to open the secure payment page. Please try again.';
}

function getProviderFailureStatus(result: IsaPayResponse): number {
  const code = String(((result.metadata || {}) as Record<string, any>).error_code || '').toLowerCase();
  if (code === 'amount_exceeds_default_limit' || code === 'missing_payment_url') return 400;
  return 502;
}

const NIL_UUID = '00000000-0000-0000-0000-000000000000';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeOrderId(orderId?: string | null): string | null {
  const value = String(orderId || '').trim();
  if (!value || value === NIL_UUID || !UUID_RE.test(value)) return null;
  return value;
}

// Handle preflight OPTIONS requests
function handleOptions(): Response {
  return corsResponse(null, { status: 200 });
}

async function reconcileTransactionStatus(params: {
  transactionId?: string | null;
  referenceId?: string | null;
  status: 'success' | 'failed' | 'pending';
  paymentChannel?: string | null;
  gatewayResponse?: Record<string, unknown> | null;
}) {
  const { transactionId, referenceId, status, paymentChannel, gatewayResponse } = params;

  let txQuery = supabase.from('transactions').select('*');
  if (transactionId) {
    txQuery = txQuery.eq('id', transactionId);
  } else if (referenceId) {
    txQuery = txQuery.eq('reference_id', referenceId);
  } else {
    throw new Error('Missing transaction identifier');
  }

  const { data: existingTx, error: fetchError } = await txQuery.maybeSingle();
  if (fetchError) throw fetchError;
  if (!existingTx) throw new Error('Transaction not found');

  // New website orders opt in explicitly; the installed app keeps its existing path.
  if (existingTx.metadata?.checkout_source === 'website') {
    return reconcileWebsiteCheckout(supabase, existingTx, params);
  }

  const derivedOrderId =
    (existingTx as any).order_id ||
    ((existingTx.metadata as Record<string, unknown> | null)?.order_id as string | undefined) ||
    null;
  // App and website orders share the same trusted fulfillment gate. Repeated
  // success callbacks must also repair missing confirmation/settlement records.
  if (derivedOrderId) {
    return reconcileWebsiteCheckout(supabase, { ...existingTx, order_id: derivedOrderId }, params);
  }
  const normalizedPaymentMethod = isPesapalProvider((existingTx as any).provider)
    ? 'pesapal'
    : String((existingTx as any).provider || '').toLowerCase();
  const paymentStatus = status === 'success' ? 'completed' : status === 'failed' ? 'failed' : 'pending';

  let orderRow: {
    id: string;
    user_id: string | null;
    order_number: string | null;
    status: string | null;
    payment_status: string | null;
    payment_method: string | null;
    total_amount: number | null;
    currency: string | null;
  } | null = null;

  if (derivedOrderId) {
    const { data, error: orderFetchError } = await supabase
      .from('orders')
      .select('id, user_id, order_number, status, payment_status, payment_method, total_amount, currency')
      .eq('id', derivedOrderId)
      .maybeSingle();

    if (orderFetchError) throw orderFetchError;
    orderRow = data;
  }

  if (status === 'success' && isPesapalProvider((existingTx as any).provider)) {
    const remoteAmount = (gatewayResponse as any)?.amount;
    const expectedAmount = orderRow?.total_amount ?? (existingTx as any).amount;
    if (!amountsMatch(remoteAmount, expectedAmount)) {
      throw new Error(`Payment amount mismatch: expected ${expectedAmount}, got ${remoteAmount ?? 'missing'}`);
    }

    const remoteCurrency = (gatewayResponse as any)?.currency;
    const expectedCurrency = orderRow?.currency ?? (existingTx as any).currency;
    if (!currenciesMatch(remoteCurrency, expectedCurrency)) {
      throw new Error(`Payment currency mismatch: expected ${expectedCurrency || 'missing'}, got ${remoteCurrency || 'missing'}`);
    }
  }

  if (status === 'success' && existingTx.status === 'success' && isPaidPaymentStatus(orderRow?.payment_status)) {
    return {
      ...existingTx,
      order_id: derivedOrderId,
      payment_status: orderRow?.payment_status || paymentStatus,
      payment_method: orderRow?.payment_method || normalizedPaymentMethod,
      already_processed: true,
    };
  }

  const mergedMetadata: Record<string, unknown> = {
    ...((existingTx.metadata as Record<string, unknown> | null) || {}),
    ...(gatewayResponse || {}),
    last_synced_at: new Date().toISOString(),
  };

  const { data: updatedTx, error: updateTxError } = await supabase
    .from('transactions')
    .update({
      status,
      reference_id: referenceId || existingTx.reference_id || null,
      external_reference: referenceId || (existingTx as any).external_reference || null,
      payment_channel: normalizePaymentChannel(paymentChannel) || (existingTx as any).payment_channel || null,
      gateway_response: gatewayResponse || (existingTx as any).gateway_response || null,
      metadata: mergedMetadata,
    } as any)
    .eq('id', existingTx.id)
    .select('*')
    .single();

  if (updateTxError) throw updateTxError;

  if (derivedOrderId && orderRow) {
    const nextOrderStatus = status === 'failed'
      ? (orderRow?.status || 'pending')
      : (orderRow?.status || 'pending');

    const { error: orderUpdateError } = await supabase
      .from('orders')
      .update({
        status: nextOrderStatus,
        payment_status: paymentStatus,
        payment_method: orderRow?.payment_method || normalizedPaymentMethod,
      } as any)
      .eq('id', derivedOrderId);

    if (orderUpdateError) throw orderUpdateError;

    const { error: paymentUpdateError } = await supabase
      .from('payments')
      .update({
        status: paymentStatus,
        payment_method: normalizedPaymentMethod,
        transaction_id: existingTx.id,
      } as any)
      .eq('order_id', derivedOrderId);

    if (paymentUpdateError) throw paymentUpdateError;

    if (existingTx.status !== status) {
      const note =
        status === 'success'
          ? 'Payment confirmed via Pesapal'
          : status === 'failed'
            ? 'Payment failed via Pesapal'
            : 'Payment status check completed';

      await supabase
        .from('order_status_history')
        .insert({
          order_id: derivedOrderId,
          status: nextOrderStatus,
          notes: note,
        } as any);

      if (status === 'success' && orderRow?.user_id && orderRow?.order_number) {
        await sendOrderPaymentNotifications({
          orderId: derivedOrderId,
          userId: orderRow.user_id,
          orderNumber: orderRow.order_number,
          amount: Number(orderRow.total_amount || updatedTx.amount || 0),
          provider: 'PesaPal',
        });
      }
    }
  }

  return {
    ...updatedTx,
    order_id: derivedOrderId,
    payment_status: paymentStatus,
    payment_method: normalizedPaymentMethod,
  };
}

async function sendOrderPaymentNotifications(params: {
  orderId: string;
  userId: string;
  orderNumber: string;
  amount: number;
  provider: string;
}) {
  try {
    await supabase.functions.invoke('send-email', {
      body: {
        userId: params.userId,
        subject: 'Payment successful',
        templateName: 'payment_success',
        dedupKey: `payment_success_${params.orderId}`,
        variables: {
          amount: params.amount,
          method: params.provider,
          order_number: params.orderNumber,
          click_action: '/my-orders',
        },
      },
    });
  } catch (error) {
    console.error('Customer payment email failed:', error);
  }

  try {
    const { data: items, error } = await supabase
      .from('order_items')
      .select('vendor_id, total_price')
      .eq('order_id', params.orderId);
    if (error) throw error;

    const vendorTotals = new Map<string, number>();
    for (const item of items || []) {
      const vendorId = (item as any).vendor_id;
      if (vendorId) vendorTotals.set(vendorId, (vendorTotals.get(vendorId) || 0) + Number((item as any).total_price || 0));
    }

    for (const [vendorId, total] of vendorTotals) {
      await supabase.functions.invoke('send-email', {
        body: {
          userId: vendorId,
          subject: `New paid order #${params.orderNumber}`,
          templateName: 'vendor_new_order',
          dedupKey: `vendor_paid_order_${params.orderId}_${vendorId}`,
          variables: {
            order_number: params.orderNumber,
            total,
            click_action: '/vendor-dashboard?section=orders',
          },
        },
      });
    }
  } catch (error) {
    console.error('Vendor paid order email failed:', error);
  }
}

async function handleInitiate(req: Request): Promise<Response> {
  try {
    const payload = (await req.json()) as InitiateRequestBody;

    if (payload.platform === 'web' && payload.order_id) {
      return initiateWebsiteCheckout(supabase, req, payload, corsHeaders);
    }

    // rate-limit by IP
    const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
    const rl = rateLimit(ip, 30, 60_000);
    if (!rl.allowed) return corsResponse(JSON.stringify({ error: 'Too Many Requests' }), { status: 429, headers: { 'Retry-After': String(Math.ceil((rl as any).retryAfter / 1000)) } });

    // basic validation
    if (!payload || !payload.user_id || !payload.amount || !payload.currency) {
      return corsResponse(JSON.stringify({ error: "Invalid request" }), { status: 400 });
    }

    // Subscription checkout uses a server-selected plan price and an intent marker
    // consumed only after the payment status endpoint verifies Pesapal's response.
    if (payload.subscription_plan_type) {
      const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
      const { data: authData } = token ? await supabase.auth.getUser(token) : { data: { user: null } } as any;
      const vendor = authData?.user;
      if (!vendor || vendor.id !== payload.user_id) return corsResponse(JSON.stringify({ error: 'Unauthorized' }), { status: 401 });
      const priceByPlan: Record<string, number> = { premium_weekly: 199, premium_monthly: 699, premium_yearly: 8999, pro: 9999 };
      const planPrice = priceByPlan[payload.subscription_plan_type];
      if (!planPrice || payload.currency.toUpperCase() !== 'KES') return corsResponse(JSON.stringify({ error: 'Invalid subscription plan' }), { status: 400 });
      const { data: profile } = await supabase.from('profiles').select('user_type,status,vendor_account_status').eq('id', vendor.id).maybeSingle();
      if (!profile || profile.user_type !== 'vendor' || profile.status !== 'approved' || profile.vendor_account_status !== 'active') {
        return corsResponse(JSON.stringify({ error: 'An approved vendor account is required' }), { status: 403 });
      }
      const result: IsaPayResponse = await initiateCardPayment({
        ...payload, amount: planPrice, currency: 'KES', method: 'pesapal',
        description: `MyPlug ${payload.subscription_plan_type} vendor subscription`,
      });
      if (result.status === 'failed' || !result.redirect_url) return corsResponse(JSON.stringify({ error: getProviderFailureMessage(result) }), { status: getProviderFailureStatus(result) });
      const { error: txError } = await supabase.from('transactions').insert({
        id: result.transaction_id, user_id: vendor.id, amount: planPrice, currency: 'KES',
        provider: result.provider, status: 'pending', reference_id: result.reference_id ?? null,
        redirect_url: result.redirect_url ?? null,
        metadata: { ...(result.metadata ?? {}), purpose: 'vendor_subscription', subscription_plan_type: payload.subscription_plan_type, user_id: vendor.id },
      } as any);
      if (txError) { console.error('Failed to record vendor subscription payment:', txError); return corsResponse(JSON.stringify({ error: 'Failed to record payment request' }), { status: 500 }); }
      return corsResponse(JSON.stringify({ ...result, status: 'pending' }));
    }

    const safeOrderId = normalizeOrderId(payload.order_id);
    if (!safeOrderId) return corsResponse(JSON.stringify({error:'A valid order is required'}),{status:400});

    // Authorize caller and enforce order amount integrity
    const authHeader = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    let authenticatedUser: any = null;
    if (authHeader) {
      const { data: authData } = await supabase.auth.getUser(authHeader);
      authenticatedUser = authData?.user || null;
    }

    if (!authenticatedUser || authenticatedUser.id !== payload.user_id) {
      return corsResponse(JSON.stringify({ error: "Unauthorized: User ID mismatch" }), { status: 401 });
    }

    const security = await securityGate(req, supabase, 'myplug-pay', corsHeaders);
    if (security.response) return security.response;
    if (safeOrderId) {
      const { data: orderRow, error: orderErr } = await supabase
        .from('orders')
        .select('*')
        .eq('id', safeOrderId)
        .maybeSingle();

      if (orderErr || !orderRow) {
        return corsResponse(JSON.stringify({ error: "Order not found" }), { status: 404 });
      }

      if (authenticatedUser && orderRow.user_id !== authenticatedUser.id) {
        return corsResponse(JSON.stringify({ error: "Unauthorized: You do not own this order" }), { status: 403 });
      }

      if (['paid', 'completed'].includes(orderRow.payment_status) || ['cancelled','refunded','vendor_rejected'].includes(orderRow.status)) {
        return corsResponse(JSON.stringify({ error: "Order has already been paid" }), { status: 409 });
      }

      if (!amountsMatch(payload.amount, orderRow.total_amount)) {
        return corsResponse(JSON.stringify({ 
          error: "Payment amount does not match order total",
          expected: Number(orderRow.total_amount),
          received: Number(payload.amount)
        }), { status: 400 });
      }

      if (!currenciesMatch(payload.currency, orderRow.currency)) {
        return corsResponse(JSON.stringify({ error: "Currency mismatch" }), { status: 400 });
      }

      // Enforce authoritative database values
      payload.amount = Number(orderRow.total_amount);
      payload.currency = orderRow.currency;
      payload.user_id = orderRow.user_id;

      try { await requireConfirmedDhlQuote(supabase, safeOrderId); }
      catch (error) { return corsResponse(JSON.stringify({ error: (error as Error).message }), { status: 409 }); }
    }
    const result: IsaPayResponse = await initiateCardPayment({
      ...payload,
      method: 'pesapal',
    });

    if (result.status === 'failed' || !result.redirect_url) {
      console.error('Payment provider initiation failed:', result.metadata || result);
      return corsResponse(JSON.stringify({
        error: getProviderFailureMessage(result),
        code: (result.metadata as any)?.error_code || 'payment_provider_failed',
      }), { status: getProviderFailureStatus(result) });
    }

    // Capture the customer's frontend return URL so /callback can redirect them back
    const customerReturnUrl = String(payload.callback_url || '').trim() || null;

    const insertPayload = {
      id: result.transaction_id,
      order_id: safeOrderId,
      user_id: payload.user_id,
      amount: payload.amount,
      currency: payload.currency,
      provider: result.provider,
      status: result.status,
      reference_id: result.reference_id ?? null,
      redirect_url: result.redirect_url ?? null,
      metadata: {
        ...(result.metadata ?? {}),
        user_id: payload.user_id,
        order_id: safeOrderId,
        requested_order_id: payload.order_id || null,
        customer_return_url: customerReturnUrl,
        email: payload.email ?? null,
        first_name: payload.first_name ?? null,
        last_name: payload.last_name ?? null,
      },
    };
    // Never log payment/customer metadata.

    // store transaction using the actual database schema
    const { error } = await supabase.from('transactions').insert(insertPayload as any);

    if (error) {
      console.error('Failed to record transaction:', error);
      return corsResponse(JSON.stringify({ error: 'Failed to record transaction' }), { status: 500 });
    }

    return corsResponse(JSON.stringify(result));
  } catch (error) {
    console.error('Payment initiation failed:', error);
    const message = error instanceof Error ? error.message : 'Unable to initiate payment';
    return corsResponse(JSON.stringify({ error: message }), { status: 500 });
  }
}

async function handleStatus(_req: Request, transactionId: string): Promise<Response> {
  const { data, error } = await supabase.from('transactions').select('*').eq('id', transactionId).maybeSingle();
  if (error) return corsResponse(JSON.stringify({ error: 'Lookup failed' }), { status: 500 });
  if (!data) return corsResponse(JSON.stringify({ error: 'Not found' }), { status: 404 });
  if (!await authorizeWebsiteTransaction(supabase, _req, data.user_id)) return corsResponse(JSON.stringify({error:'Unauthorized'}),{status:401});

  if (data.metadata?.checkout_source === 'website') {
    try {
      const remote = await getPesapalTransactionStatus(data.reference_id);
      const current = await reconcileWebsiteCheckout(supabase, data, {
        referenceId: data.reference_id, status: remote.status,
        paymentChannel: remote.payment_method, gatewayResponse: remote.raw,
      });
      return corsResponse(JSON.stringify({ transaction_id: current.id, status: current.status,
        order_id: current.order_id, amount: Number(current.amount), currency: current.currency,
        redirect_url: current.redirect_url, iframe_url: current.redirect_url, provider: current.provider }));
    } catch {
      return corsResponse(JSON.stringify({ error: 'Payment verification pending. Please retry.' }), { status: 503 });
    }
  }

  let currentData = data;

  if (isPesapalProvider(data.provider) && ['pending', 'success'].includes(data.status) && data.reference_id) {
    try {
      const remoteStatus = await getPesapalTransactionStatus(data.reference_id);
      currentData = await reconcileTransactionStatus({
        transactionId: data.id,
        referenceId: data.reference_id,
        status: remoteStatus.status,
        paymentChannel: remoteStatus.payment_method ?? null,
        gatewayResponse: remoteStatus.raw as Record<string, unknown>,
      });
    } catch (syncError) {
      console.error('Pesapal status sync failed:', syncError);
      return corsResponse(JSON.stringify({error:'Payment verification pending. Please retry.'}),{status:503});
    }
  }

  return corsResponse(JSON.stringify({
    transaction_id: currentData.id,
    provider: currentData.provider,
    status: currentData.status,
    amount: Number(currentData.amount),
    currency: currentData.currency,
    redirect_url: currentData.redirect_url ?? undefined,
    order_id: (currentData as any).order_id ?? (currentData.metadata as any)?.order_id ?? null,
    payment_method: (currentData as any).payment_method ?? null,
  }));
}

async function handleWebhook(req: Request): Promise<Response> {
  // PesaPal IPN can arrive as GET (querystring) or POST (json or form)
  let body: Record<string, any> = {};
  if (req.method === 'GET') {
    const u = new URL(req.url);
    u.searchParams.forEach((v, k) => { body[k] = v; });
  } else {
    const contentType = req.headers.get('content-type') || '';
    try {
      if (contentType.includes('application/json')) {
        body = await req.json();
      } else {
        const text = await req.text();
        try { body = JSON.parse(text); } catch {
          const params = new URLSearchParams(text);
          params.forEach((v, k) => { body[k] = v; });
        }
      }
    } catch (_) { body = {}; }
  }
  let verified: {
    status: 'success' | 'failed' | 'pending';
    reference_id?: string;
    transaction_id?: string;
    payment_method?: string | null;
    gateway_response?: Record<string, unknown>;
  } | null = null;
  verified = await verifyCardPayment(req, body);

  if (!verified) return corsResponse(JSON.stringify({ error: 'Invalid signature' }), { status: 401 });

  const txId = verified.transaction_id ?? body.transaction_id;
  const referenceId = verified.reference_id ?? body.order_tracking_id ?? body.reference_id ?? null;

  if (!txId && !referenceId) {
    return corsResponse(JSON.stringify({ error: 'Missing transaction id' }), { status: 400 });
  }

  try {
    let nextStatus = verified.status;
    let paymentChannel = verified.payment_method ?? body.payment_method ?? body.payment_channel ?? body.channel ?? null;
    let gatewayResponse: Record<string, unknown> = {
      ...(body ?? {}),
      ...(verified.gateway_response ?? {}),
    };

    if (referenceId && !verified.gateway_response) {
      const remoteStatus = await getPesapalTransactionStatus(referenceId);
      nextStatus = remoteStatus.status;
      paymentChannel = remoteStatus.payment_method ?? paymentChannel;
      gatewayResponse = {
        ...gatewayResponse,
        ...remoteStatus.raw,
      };
    }

    const data = await reconcileTransactionStatus({
      transactionId: txId ?? null,
      referenceId,
      status: nextStatus,
      paymentChannel,
      gatewayResponse,
    });

    return corsResponse(JSON.stringify({ ok: true, data }));
  } catch (syncError) {
    console.error('Webhook sync failed:', syncError);
    const message = syncError instanceof Error ? syncError.message : '';
    if (message.includes('Payment amount mismatch') || message.includes('Payment currency mismatch') || message.includes('Payment amount or currency mismatch')) {
      return corsResponse(JSON.stringify({ error: message }), { status: 409 });
    }
    return corsResponse(JSON.stringify({ error: 'Webhook sync failed' }), { status: 500 });
  }
}

const DEFAULT_CUSTOMER_RETURN_URL = 'https://www.myplug.co.ke/payment/callback';

/**
 * Customer-facing redirect endpoint. PesaPal returns the user here after
 * checkout (lives on the supabase domain so it doesn't depend on whichever
 * frontend origin opened the gateway). We look up the originating
 * transaction by merchant reference and 302-redirect the customer to the
 * frontend return URL they provided when initiating.
 */
async function handleCallback(req: Request): Promise<Response> {
  const u = new URL(req.url);
  const merchantRef = u.searchParams.get('OrderMerchantReference') || u.searchParams.get('merchant_reference') || '';
  const trackingId = u.searchParams.get('OrderTrackingId') || u.searchParams.get('order_tracking_id') || '';

  // Best-effort early reconciliation so the user lands on a confirmed status
  if (trackingId) {
    try {
      const remoteStatus = await getPesapalTransactionStatus(trackingId);
      await reconcileTransactionStatus({
        transactionId: merchantRef || null,
        referenceId: trackingId,
        status: remoteStatus.status,
        paymentChannel: remoteStatus.payment_method ?? null,
        gatewayResponse: remoteStatus.raw as Record<string, unknown>,
      });
    } catch (e) {
      console.warn('Callback eager reconcile failed:', e);
    }
  }

  let returnUrl = DEFAULT_CUSTOMER_RETURN_URL;
  if (merchantRef) {
    const { data } = await supabase.from('transactions').select('metadata').eq('id', merchantRef).maybeSingle();
    const stored = (data?.metadata as any)?.customer_return_url;
    if (stored && typeof stored === 'string') returnUrl = stored;
  }

  const target = new URL(returnUrl);
  if (merchantRef) target.searchParams.set('OrderMerchantReference', merchantRef);
  if (trackingId) target.searchParams.set('OrderTrackingId', trackingId);

  return new Response(null, { status: 302, headers: { ...corsHeaders, Location: target.toString() } });
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return handleOptions();
  }

  const routed = routeRequest(req.url, req.method);
  if (!routed) return corsResponse(JSON.stringify({ error: 'Not Found' }), { status: STATUS_CODE.NotFound });

  if (routed.name === 'initiate' && req.method === 'POST') return handleInitiate(req);
  if (routed.name === 'status') {
    // Support both GET /status/:id and POST /status with body
    let txId = routed.params.transaction_id;
    if (!txId && req.method === 'POST') {
      try {
        const body = await req.json();
        txId = body.transaction_id;
      } catch { /* ignore */ }
    }
    if (!txId) return corsResponse(JSON.stringify({ error: 'Missing transaction_id' }), { status: 400 });
    return handleStatus(req, txId);
  }
  if (routed.name === 'webhook') return handleWebhook(req);
  if (routed.name === 'callback') return handleCallback(req);

  return corsResponse(JSON.stringify({ error: 'Method Not Allowed' }), { status: STATUS_CODE.MethodNotAllowed });
});
