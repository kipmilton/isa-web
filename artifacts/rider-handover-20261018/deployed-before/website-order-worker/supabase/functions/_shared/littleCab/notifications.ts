export async function processOrderNotification(db: any) {
  const claimed = await db.rpc('claim_order_notification');
  if (claimed.error) throw claimed.error;
  const job = claimed.data?.[0];
  if (!job) return;
  let errorMessage: string | null = null;
  try {
    const result = await db.functions.invoke('website-order-notifications', {
      body: { old: { status: 'pending' }, new: { id: job.order_id, status: 'paid' } },
    });
    if (result.error || result.data?.error) throw result.error || new Error(result.data.error);
  } catch {
    errorMessage = 'Customer/vendor notification failed. Check email configuration and retry.';
  }
  const updated = await db.from('order_notification_jobs').update({
    status: !errorMessage ? 'sent' : job.attempts >= 5 ? 'failed' : 'pending',
    last_error: errorMessage,
    next_attempt_at: new Date(Date.now() + Math.min(job.attempts, 5) * 60_000).toISOString(),
    updated_at: new Date().toISOString(),
  }).eq('order_id', job.order_id).eq('status', 'processing').eq('attempts', job.attempts);
  if (updated.error) throw updated.error;
}
