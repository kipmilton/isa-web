import { reconcilePayment } from '../_shared/littleCab/payment.ts';
// deno-lint-ignore-file no-explicit-any
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { routeRequest } from "./utils.ts";
import { getPesapalTransactionStatus, initiateCardPayment, verifyCardPayment } from "./providers/pesapal.ts";
import type { InitiateRequestBody, MyPlugPayResponse } from "./types.ts";
import { rateLimit } from "./middleware.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SUPABASE_URL = globalThis.Deno?.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = globalThis.Deno?.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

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

async function paymentUser(req: Request) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return null;
  const { data, error } = await supabase.auth.getUser(token);
  return error ? null : data.user;
}

async function handleInitiate(req: Request): Promise<Response> {
  const user = await paymentUser(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
  const payload = (await req.json()) as InitiateRequestBody;
  if (payload.user_id !== user.id) return Response.json({ error: 'Forbidden' }, { status: 403, headers: corsHeaders });
  if (payload.order_id) {
    const { data: order, error } = await supabase.from('orders').select('user_id,total_amount,currency,status,payment_status').eq('id', payload.order_id).single();
    if (error || !order || order.user_id !== user.id) return Response.json({ error: 'Order not found' }, { status: 404, headers: corsHeaders });
    if (isPaidPaymentStatus(order.payment_status) || ['cancelled','refunded'].includes(order.status)) return Response.json({ error: 'Order cannot be paid again' }, { status: 409, headers: corsHeaders });
    if (!amountsMatch(payload.amount, order.total_amount) || !currenciesMatch(payload.currency, order.currency)) return Response.json({ error: 'Order total changed' }, { status: 409, headers: corsHeaders });
  }
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  const rl = rateLimit(ip, 30, 60_000);
  if (!(rl as any).allowed) {
    return new Response(JSON.stringify({ error: 'Too Many Requests' }), { 
      status: 429,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }

  if (!payload || !payload.user_id || !payload.amount || !payload.currency) {
    return Response.json({ error: "Invalid request - missing required fields" }, { 
      status: 400,
      headers: corsHeaders
    });
  }

  try {
    // Use PesaPal for all payments
    const result: MyPlugPayResponse = await initiateCardPayment(payload);

    // Store transaction in database
    const { error } = await supabase.from('transactions').insert({
      id: result.transaction_id,
      user_id: payload.user_id,
      amount: payload.amount,
      currency: payload.currency,
      provider: 'PesaPal',
      status: result.status,
      reference_id: result.reference_id ?? null,
      redirect_url: result.redirect_url ?? null,
      metadata: result.metadata ?? null,
      order_id: payload.order_id ?? null
    } as any);

    if (error) {
      console.error('Failed to record transaction:', JSON.stringify(error, null, 2));
      return Response.json({ error: 'Failed to record transaction', details: error }, { 
        status: 500,
        headers: corsHeaders
      });
    }

    return Response.json({
      transaction_id: result.transaction_id,
      status: result.status,
      iframe_url: result.redirect_url,
      order_tracking_id: result.reference_id
    }, {
      headers: corsHeaders
    });
  } catch (error: any) {
    console.error('Payment initiation error:', error);
    return Response.json({ 
      error: error?.message || 'Payment initiation failed' 
    }, { 
      status: 500,
      headers: corsHeaders
    });
  }
}

async function handleStatus(req: Request, transactionId: string): Promise<Response> {
  const user = await paymentUser(req);
  if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401, headers: corsHeaders });
  try {
    const { data, error } = await supabase
      .from('transactions')
      .select('*')
      .eq('id', transactionId)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.error('Transaction lookup error:', error);
      return Response.json({ error: 'Lookup failed' }, { 
        status: 500,
        headers: corsHeaders
      });
    }

    if (!data) {
      return Response.json({ error: 'Transaction not found' }, { 
        status: 404,
        headers: corsHeaders
      });
    }

    let currentData = data;

    if (data.provider === 'PesaPal' && ['pending', 'success'].includes(data.status) && data.reference_id) {
      try {
        currentData = await reconcilePayment(supabase, data);
      } catch (syncError) {
        console.error('Pesapal status reconciliation failed');
        return Response.json({ error: 'Payment verification pending; retry shortly' }, { status: 503, headers: corsHeaders });
      }
    }

    return Response.json({
      transaction_id: currentData.id,
      provider: currentData.provider,
      status: currentData.status,
      amount: Number(currentData.amount),
      currency: currentData.currency,
      iframe_url: currentData.redirect_url ?? undefined
    }, {
      headers: corsHeaders
    });
  } catch (error: any) {
    console.error('Status check error:', error);
    return Response.json({ error: 'Status check failed' }, { 
      status: 500,
      headers: corsHeaders
    });
  }
}

async function handleWebhook(req: Request): Promise<Response> {
  try {
    const body = await req.json();
    console.log('Webhook received:', body);

    // Verify webhook using PesaPal verification
    const verified = await verifyCardPayment(req, body);
    
    if (!verified) {
      console.error('Webhook verification failed');
      return Response.json({ error: 'Invalid signature or verification failed' }, { 
        status: 401,
        headers: corsHeaders
      });
    }

    const txId = verified.transaction_id ?? body.order_merchant_reference ?? body.id;
    const referenceId = verified.reference_id ?? body.order_tracking_id ?? body.reference_id ?? null;
    if (!txId && !referenceId) {
      console.error('Missing transaction ID/reference ID in webhook');
      return Response.json({ error: 'Missing transaction id' }, { 
        status: 400,
        headers: corsHeaders
      });
    }

    let txQuery = supabase.from('transactions').select('*');
    if (txId) {
      txQuery = txQuery.eq('id', txId);
    } else {
      txQuery = txQuery.eq('reference_id', referenceId);
    }

    const { data: existingTx, error: fetchTxError } = await txQuery.maybeSingle();
    if (fetchTxError) {
      console.error('Failed to fetch transaction:', fetchTxError);
      return Response.json({ error: 'Transaction lookup failed' }, {
        status: 500,
        headers: corsHeaders
      });
    }

    if (!existingTx) {
      console.error('Transaction not found for webhook');
      return Response.json({ error: 'Transaction not found' }, {
        status: 404,
        headers: corsHeaders
      });
    }

    if (!referenceId || referenceId !== existingTx.reference_id || verified.gateway_response?.merchant_reference !== existingTx.id) {
      return Response.json({ error: 'Payment reference mismatch' }, { status: 409, headers: corsHeaders });
    }
    if (existingTx.status === 'success' && verified.status !== 'success') return Response.json({ ok: true }, { headers: corsHeaders });
    const transactionId = existingTx.id;
    const wasAlreadySuccessful = existingTx.status === 'success';

    let orderRow: any = null;
    if (existingTx.order_id) {
      const { data, error: orderFetchError } = await supabase
        .from('orders')
        .select('id, status, payment_status, total_amount, currency')
        .eq('id', existingTx.order_id)
        .maybeSingle();

      if (orderFetchError) {
        console.error('Failed to fetch order:', orderFetchError);
        return Response.json({ error: 'Order lookup failed' }, {
          status: 500,
          headers: corsHeaders
        });
      }

      orderRow = data;
    }

    if (verified.status === 'success') {
      const remoteAmount = (verified.gateway_response as any)?.amount;
      const expectedAmount = orderRow?.total_amount ?? existingTx.amount;
      if (!amountsMatch(remoteAmount, expectedAmount)) {
        console.error('Payment amount mismatch:', { expectedAmount, remoteAmount, transactionId });
        return Response.json({ error: 'Payment amount mismatch' }, {
          status: 409,
          headers: corsHeaders
        });
      }

      const remoteCurrency = (verified.gateway_response as any)?.currency;
      const expectedCurrency = orderRow?.currency ?? existingTx.currency;
      if (!currenciesMatch(remoteCurrency, expectedCurrency)) {
        console.error('Payment currency mismatch:', { expectedCurrency, remoteCurrency, transactionId });
        return Response.json({ error: 'Payment currency mismatch' }, {
          status: 409,
          headers: corsHeaders
        });
      }
    }

    if (verified.status === 'success' && wasAlreadySuccessful && isPaidPaymentStatus(orderRow?.payment_status)) {
      if (existingTx.order_id) { const { error: fulfillmentError } = await supabase.rpc('confirm_delivery_payment', { p_order_id: existingTx.order_id, p_transaction_id: transactionId });
        if (fulfillmentError) return Response.json({ error: 'Payment confirmed; fulfillment initialization pending. Retry verification.' }, { status: 503, headers: corsHeaders }); }
      console.log('Verified payment already processed');
      return Response.json({ ok: true, status: verified.status, already_processed: true }, {
        headers: corsHeaders
      });
    }

    // Update transaction status
    const { error: updateError } = await supabase
      .from('transactions')
      .update({
        status: verified.status,
        reference_id: referenceId ?? existingTx.reference_id ?? null,
        payment_channel: verified.payment_method ?? existingTx.payment_channel ?? null,
        gateway_response: {
          ...(body ?? {}),
          ...(verified.gateway_response ?? {}),
        },
        updated_at: new Date().toISOString()
      } as any)
      .eq('id', transactionId);

    if (updateError) {
      console.error('Failed to update transaction:', updateError);
      return Response.json({ error: 'Update failed', code: updateError.code }, { 
        status: 500,
        headers: corsHeaders
      });
    }

    // If payment successful, update related order
    if (verified.status === 'success') {
      if (existingTx.order_id) {
        // Read current order so we can pass old/new to status handler
        const { data: oldOrder } = await supabase
          .from('orders')
          .select('*')
          .eq('id', existingTx.order_id)
          .maybeSingle();

        await supabase
          .from('orders')
          .update({
            status: ['pending', 'paid', 'awaiting_vendor_acceptance'].includes(oldOrder?.status) ? 'paid' : oldOrder?.status,
            payment_status: 'completed',
            updated_at: new Date().toISOString()
          })
          .eq('id', existingTx.order_id);

        await supabase
          .from('payments')
          .update({
            status: 'succeeded',
            transaction_id: transactionId
          })
          .eq('order_id', existingTx.order_id);

        const { error: fulfillmentError } = await supabase.rpc('confirm_delivery_payment', { p_order_id: existingTx.order_id, p_transaction_id: transactionId });
        if (fulfillmentError) return Response.json({ error: 'Payment confirmed; fulfillment initialization pending. Retry verification.' }, { status: 503, headers: corsHeaders });

        // Trigger customer + vendor email/push notifications
        if (oldOrder && !wasAlreadySuccessful) {
          try {
            await supabase.functions.invoke('order-status-handler', {
              body: {
                old: oldOrder,
                new: { ...oldOrder, status: 'paid', payment_status: 'completed' }
              }
            });
          } catch (notifyErr) {
            console.error('Failed to invoke order-status-handler:', notifyErr);
          }
        }
      }
    }

    // If payment failed, update order
    if (verified.status === 'failed') {
      if (existingTx.order_id) {
        await supabase
          .from('orders')
          .update({
            payment_status: 'failed',
            updated_at: new Date().toISOString()
          })
          .eq('id', existingTx.order_id);

        await supabase
          .from('payments')
          .update({ status: 'failed' })
          .eq('order_id', existingTx.order_id);
      }
    }

    console.log(`Transaction ${transactionId} updated to status: ${verified.status}`);
    return Response.json({ ok: true, status: verified.status }, {
      headers: corsHeaders
    });
  } catch (error: any) {
    console.error('Webhook processing error:', error);
    return Response.json({ error: 'Webhook processing failed' }, { 
      status: 500,
      headers: corsHeaders
    });
  }
}

serve(async (req: Request) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const routed = routeRequest(req.url, req.method);
    
    if (!routed) {
      return new Response(JSON.stringify({ error: 'Not Found' }), { 
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    if (routed.name === 'initiate' && req.method === 'POST') {
      return handleInitiate(req);
    }
    
    if (routed.name === 'status' && req.method === 'GET') {
      return handleStatus(req, routed.params.transaction_id);
    }
    
    if (routed.name === 'webhook' && req.method === 'POST') {
      return handleWebhook(req);
    }

    return new Response(JSON.stringify({ error: 'Method Not Allowed' }), { 
      status: 405,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (error: any) {
    console.error('Request handling error:', error);
    return new Response(JSON.stringify({ error: 'Internal Server Error' }), { 
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
