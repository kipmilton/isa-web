// Used after provider verification, including when the webhook arrives late.
export async function settleVerifiedOrder(db: any, transaction: any) {
  if (!transaction.order_id) return;
  if (transaction.status === 'failed') {
    const orderFailure = await db.from('orders').update({ payment_status: 'failed' }).eq('id', transaction.order_id).in('payment_status', ['pending', 'unpaid', 'failed']);
    if (orderFailure.error) throw orderFailure.error;
    const paymentFailure = await db.from('payments').update({ status: 'failed' }).eq('order_id', transaction.order_id).in('status', ['pending', 'unpaid', 'failed']);
    if (paymentFailure.error) throw paymentFailure.error;
    return;
  }
  if (transaction.status !== 'success') return;
  const read = await db.from('orders').select('*').eq('id', transaction.order_id).single();
  if (read.error) throw read.error;
  const order = read.data;
  const updated = await db.from('orders').update({ payment_status: 'completed', updated_at: new Date().toISOString() })
    .eq('id', order.id);
  if (updated.error) throw updated.error;
  // Conditional update cannot overwrite an acceptance/delivery transition in flight.
  const promoted = await db.from('orders').update({ status: 'paid' }).eq('id', order.id).in('status', ['pending', 'failed']);
  if (promoted.error) throw promoted.error;
  const payment = await db.from('payments').update({ status: 'succeeded', transaction_id: transaction.id }).eq('order_id', order.id);
  if (payment.error) throw payment.error;
  const queued = await db.from('order_notification_jobs').upsert({ order_id: order.id }, { onConflict: 'order_id', ignoreDuplicates: true });
  if (queued.error) throw queued.error;
}
