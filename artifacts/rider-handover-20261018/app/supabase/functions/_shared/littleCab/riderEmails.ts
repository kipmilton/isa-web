export async function processRiderEmail(db: any) {
  const claimed = await db.rpc('claim_delivery_rider_email');
  if (claimed.error) throw claimed.error;
  const job = claimed.data?.[0];
  if (!job) return;
  let missingDetails = false;
  try {
    const { data: delivery, error } = await db.from('deliveries').select('*').eq('id', job.delivery_id).single();
    if (error) throw error;
    if (['delivered','cancelled','delivery_failed'].includes(delivery.status)) {
      await db.from('delivery_rider_email_jobs').update({ status: 'skipped', last_error: 'Trip already finished; notification skipped.', updated_at: new Date().toISOString() }).eq('id', job.id).eq('status', 'processing');
      return;
    }
    const { data: order } = await db.from('orders').select('order_number,user_id,customer_email').eq('id', delivery.order_id).single();
    const vendor = job.kind === 'vendor_assigned';
    const userId = vendor ? delivery.vendor_id : order.user_id;
    const { data: person } = await db.from('profiles').select('email').eq('id', userId).single();
    const { data: handover } = await db.from('delivery_handover').select('start_code').eq('delivery_id', delivery.id).single();
    const to = person?.email || (!vendor ? order.customer_email : null);
    if (!delivery.driver_name || !delivery.driver_phone || (vendor && !handover?.start_code)) { missingDetails = true; throw new Error('Rider email details incomplete'); }
    if (!to) throw new Error('Recipient email unavailable');
    const escape = (value: unknown) => String(value || '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]!));
    const sent = await db.functions.invoke('website-send-email', { body: {
      to, userId, subject: vendor ? `Rider assigned — ${order.order_number}` : `Your order is on its way — ${order.order_number}`,
      templateName: vendor ? 'vendor_rider_assigned' : 'customer_rider_on_way',
      dedupKey: `rider:${job.delivery_id}:${delivery.little_cab_trip_id || delivery.courier_reference}:${job.kind}`,
      variables: { order_number: escape(order.order_number), rider_name: escape(delivery.driver_name), rider_phone: escape(delivery.driver_phone), vehicle_reg: escape(delivery.vehicle_reg),
        ...(vendor ? { start_code: escape(handover.start_code) } : {}) },
    } });
    if (sent.error || sent.data?.error) throw new Error('Email submission failed');
    const saved = await db.from('delivery_rider_email_jobs').update({ status: 'sent', last_error: null, updated_at: new Date().toISOString() }).eq('id', job.id).eq('status', 'processing');
    if (saved.error) throw saved.error;
  } catch {
    await db.from('delivery_rider_email_jobs').update({ status: 'failed', last_error: missingDetails ? 'Rider details incomplete. Add rider name and phone, then retry this email.' : 'Rider email could not be submitted. Check SMTP and email logs before retrying.', updated_at: new Date().toISOString() }).eq('id', job.id).eq('status', 'processing');
  }
}
