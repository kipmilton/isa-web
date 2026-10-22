// All recovery requests read an existing ride. A failed response never causes another booking.
export async function recoverCallback(db: any, event: any) {
  if (!event.booking_attempt_id) return null;
  const attempt = await db.from('delivery_booking_attempts').select('id,order_id,vendor_id').eq('id', event.booking_attempt_id).maybeSingle();
  if (attempt.error) throw attempt.error;
  if (!attempt.data) return null;
  const linked = await db.rpc('recover_little_cab_trip', {
    p_order_id: attempt.data.order_id, p_vendor_id: attempt.data.vendor_id,
    p_trip_id: event.trip_id, p_attempt_id: attempt.data.id,
  });
  if (linked.error) throw linked.error;
  const delivery = await db.from('deliveries').select('*').eq('id', linked.data).single();
  if (delivery.error) throw delivery.error;
  return delivery.data;
}
