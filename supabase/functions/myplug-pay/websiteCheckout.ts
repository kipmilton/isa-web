import { loadOrderPromo, validateCheckout } from './checkoutValidation.ts';
import { initiateCardPayment } from './providers/pesapal.ts';
import { settleVerifiedOrder } from '../_shared/littleCab/settlement.ts';
import { matchesPesapalAmount } from '../_shared/littleCab/paymentAmount.ts';
import { rateLimit } from './middleware.ts';
import { resolveWebsiteCallback } from './websiteCallback.ts';

export async function authorizeWebsiteTransaction(db: any, req: Request, userId: string) {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return false;
  const { data, error } = await db.auth.getUser(token);
  return !error && data.user?.id === userId;
}

export async function initiateWebsiteCheckout(db: any, req: Request, payload: any, headers: Record<string, string>) {
  const reply = (body: any, status = 200) => Response.json(body, { status, headers });
  if (!await authorizeWebsiteTransaction(db, req, payload.user_id)) return reply({ error: 'Unauthorized' }, 401);
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!rateLimit(ip, 30, 60_000).allowed) return reply({ error: 'Too Many Requests' }, 429);
  const orderResult = await db.from('orders').select('*').eq('id', payload.order_id).single();
  const order = orderResult.data;
  if (orderResult.error || !order || order.user_id !== payload.user_id) return reply({ error: 'Order not found' }, 404);
  if (['paid', 'completed'].includes(order.payment_status) || ['cancelled', 'refunded', 'vendor_rejected'].includes(order.status)) {
    return reply({ error: 'Order cannot be paid again' }, 409);
  }
  if (!Number.isFinite(Number(payload.amount)) || Math.abs(Number(payload.amount) - Number(order.total_amount)) >= 0.01 ||
      String(payload.currency).toUpperCase() !== String(order.currency).toUpperCase()) return reply({ error: 'Order total changed' }, 409);
  try {
    const items = await db.from('order_items').select('*').eq('order_id', order.id);
    if (items.error) throw items.error;
    const [products, quotes, promo] = await Promise.all([
      db.from('products').select('id,price,currency,status,is_active,banned,stock_quantity,vendor_id').in('id', (items.data || []).map((item: any) => item.product_id)),
      db.from('delivery_estimates').select('*').eq('order_id', order.id),
      loadOrderPromo(db, order.promo_code),
    ]);
    if (products.error || quotes.error) throw products.error || quotes.error;
    validateCheckout(order, items.data || [], products.data || [], quotes.data || [], promo);
  } catch (error: any) { return reply({ error: error.message || 'Please refresh your cart before payment.' }, 409); }
  let callback: string;
  try {
    callback = resolveWebsiteCallback(payload.callback_url);
  } catch { return reply({ error: 'Invalid checkout return URL' }, 400); }
  const existing = await db.from('transactions').select('*').eq('order_id', order.id).eq('user_id', payload.user_id)
    .eq('status', 'pending').order('created_at', { ascending: false }).limit(1).maybeSingle();
  if (existing.error) {
    console.error('websiteCheckout existing tx check failed:', existing.error.message || existing.error);
    return reply({ error: 'Could not check existing payment' }, 503);
  }
  if (existing.data?.metadata?.checkout_source === 'website' && existing.data.redirect_url &&
      Number(existing.data.amount) === Number(order.total_amount) && existing.data.currency === order.currency) {
    return reply({ transaction_id: existing.data.id, status: 'pending', iframe_url: existing.data.redirect_url,
      redirect_url: existing.data.redirect_url, order_tracking_id: existing.data.reference_id });
  }
  const result = await initiateCardPayment({ ...payload, amount:Number(order.total_amount),currency:order.currency,user_id:order.user_id,method: 'pesapal' });
  if (result.status === 'failed' || !result.redirect_url) return reply({ error: result.metadata?.user_message || 'Unable to open secure payment. Please try again.' }, 502);
  const inserted = await db.from('transactions').insert({ id: result.transaction_id, order_id: order.id,
    user_id: payload.user_id, amount: order.total_amount, currency: order.currency, provider: result.provider,
    status: result.status, reference_id: result.reference_id, redirect_url: result.redirect_url,
    metadata: { ...result.metadata, checkout_source: 'website', customer_return_url: callback, order_id: order.id } });
  if (inserted.error) {
    console.error('websiteCheckout transaction insert failed:', inserted.error.message || inserted.error);
    return reply({ error: 'Could not record payment. Please try again.' }, 503);
  }
  return reply({ ...result, iframe_url: result.redirect_url, order_tracking_id: result.reference_id });
}

export function normalizePesapalMethod(value?: string | null) {
  const channel = String(value || '').toLowerCase();
  return /mpesa|m-pesa/.test(channel) ? 'M-Pesa' : /airtel/.test(channel) ? 'Airtel Money' : /bank/.test(channel) ? 'Bank' : /card|visa|mastercard|credit|debit/.test(channel) ? 'Card' : null;
}

export async function reconcileWebsiteCheckout(db: any, transaction: any, verified: any) {
  const raw = verified.gatewayResponse;
  if (!raw || raw.merchant_reference !== transaction.id || verified.referenceId !== transaction.reference_id) throw Error('Payment reference mismatch');
  if (transaction.status === 'success' && verified.status !== 'success') return transaction;
  if (verified.status === 'success') {
    const order = await db.from('orders').select('total_amount,currency,user_id').eq('id', transaction.order_id).single();
    if (order.error) throw order.error;
    if (order.data.user_id !== transaction.user_id || raw.amount == null || !Number.isFinite(Number(raw.amount)) ||
        !matchesPesapalAmount(raw.amount, order.data.total_amount, raw.currency) ||
        !matchesPesapalAmount(raw.amount, transaction.amount, raw.currency) || !raw.currency ||
        String(raw.currency).toUpperCase() !== String(order.data.currency).toUpperCase() ||
        String(raw.currency).toUpperCase() !== String(transaction.currency).toUpperCase()) {
      throw Error(`Payment amount or currency mismatch: order ${order.data.total_amount} ${order.data.currency}, transaction ${transaction.amount} ${transaction.currency}, provider ${raw.amount ?? 'missing'} ${raw.currency || 'missing'}`);
    }
  }
  const paymentChannel = normalizePesapalMethod(verified.paymentChannel);
  const updated = await db.from('transactions').update({ status: verified.status, payment_channel: paymentChannel,
    gateway_response: raw, updated_at: new Date().toISOString() }).eq('id', transaction.id).select('*').single();
  if (updated.error) throw updated.error;
  if (verified.status === 'success') {
    const confirmed = await db.rpc('confirm_delivery_payment', { p_order_id: transaction.order_id, p_transaction_id: transaction.id });
    if (confirmed.error) throw confirmed.error;
  }
  await settleVerifiedOrder(db, updated.data);
  return updated.data;
}
