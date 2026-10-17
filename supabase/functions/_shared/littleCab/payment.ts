import { getPesapalTransactionStatus } from '../../myplug-pay/providers/pesapal.ts';
import { settleVerifiedOrder } from './settlement.ts';
import { matchesPesapalAmount } from './paymentAmount.ts';

// Only a server-to-server provider response can unlock fulfillment.
export async function reconcilePayment(db: any, transaction: any) {
  const remote = await getPesapalTransactionStatus(transaction.reference_id);
  const raw = remote.raw as any;
  if (raw.merchant_reference !== transaction.id) throw new Error('Payment reference mismatch');
  if (transaction.status === 'success' && remote.status !== 'success') return transaction;
  if (remote.status === 'success') {
    let expected = { total_amount: transaction.amount, currency: transaction.currency };
    if (transaction.order_id) {
      const result = await db.from('orders').select('total_amount,currency').eq('id', transaction.order_id).single();
      if (result.error) throw result.error;
      expected = result.data;
    }
    if (raw.amount == null || !Number.isFinite(Number(raw.amount)) ||
        !matchesPesapalAmount(raw.amount, expected.total_amount, raw.currency) ||
        !matchesPesapalAmount(raw.amount, transaction.amount, raw.currency) ||
        !raw.currency || String(raw.currency).toUpperCase() !== String(expected.currency).toUpperCase() ||
        String(raw.currency).toUpperCase() !== String(transaction.currency).toUpperCase()) {
      throw new Error('Payment amount or currency mismatch');
    }
  }
  const result = await db.from('transactions').update({ status: remote.status,
    payment_channel: remote.payment_method ?? null, gateway_response: raw,
    updated_at: new Date().toISOString() }).eq('id', transaction.id).select('*').single();
  if (result.error) throw result.error;
  if (remote.status === 'success' && transaction.order_id) {
    const confirmed = await db.rpc('confirm_delivery_payment', {
      p_order_id: transaction.order_id, p_transaction_id: transaction.id });
    if (confirmed.error) throw confirmed.error;
  }
  await settleVerifiedOrder(db, result.data);
  return result.data;
}
