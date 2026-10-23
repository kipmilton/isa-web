import { supabase } from '../lib/supabaseClient.ts';
import { sendEmail } from '../lib/email.ts';
const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]!));
Deno.serve(async req => {
  if (req.method !== 'POST') return new Response('POST required', { status: 405 });
  const secret = Deno.env.get('RETURN_EMAIL_WORKER_SECRET');
  if (!secret || req.headers.get('x-return-secret') !== secret) return new Response('Unauthorized', { status: 401 });
  const { data: jobs, error } = await supabase.rpc('claim_return_emails');
  if (error) return Response.json({ error: 'Cannot claim return emails' }, { status: 500 });
  for (const job of jobs || []) {
    let status = 'sent', errorCode: string | null = null, messageId: string | null = null;
    try {
      const { data: profile, error: profileError } = await supabase.from('profiles').select('email,first_name').eq('id', job.recipient_id).single();
      if (profileError) throw profileError;
      const { data: auth, error: authError } = profile.email ? { data: null, error: null } : await supabase.auth.admin.getUserById(job.recipient_id);
      if (authError) throw authError;
      const email = profile.email || auth?.user?.email;
      if (!email) { status = 'failed'; errorCode = 'Recipient has no email address'; }
      else {
        const n = job.payload;
        const { data: order, error: orderError } = await supabase.from('orders').select('order_number').eq('id', n.order_id).single();
        if (orderError) throw orderError;
        const { data: request, error: requestError } = await supabase.from('return_requests').select('user_id').eq('id', job.return_id).single();
        if (requestError || !request) throw requestError || Error('Return unavailable');
        const customer = request.user_id === job.recipient_id;
        const { data: refund, error: refundError } = n.status === 'completed'
          ? await supabase.from('return_wallet_entries').select('amount,currency').eq('return_id', job.return_id).maybeSingle()
          : { data: null, error: null };
        if (refundError) throw refundError;
        const states: Record<string, string> = {
          pending: 'A return request has been filed and is awaiting review. No refund or collection has been completed.',
          approved: customer
            ? 'MyPlug has reviewed your case and decided in your favour. Your return is approved, and collection is being arranged. Your LittleCab start code will appear in your return details and be emailed once booked; DHL returns use tracking instead. Any approved refund is credited after the vendor confirms receipt.'
            : 'MyPlug has approved the customer return. Prepare to receive and inspect the returned parcel. In Returns, confirm physical receipt to reveal the LittleCab end code; DHL returns use tracking and receipt confirmation. The approved refund is deducted from your vendor balance on receipt.',
          rejected: 'The item does not qualify for a return under this decision. Kindly contact support if you need help or wish to discuss the decision.',
          completed: refund
            ? (customer ? `${refund.currency} ${Number(refund.amount).toLocaleString('en-KE')} has been credited to your MyPlug wallet for this return.` : `The return resolution is complete. ${refund.currency} ${Number(refund.amount).toLocaleString('en-KE')} has been settled against your vendor balance for the customer refund.`)
            : 'The return resolution has been recorded as completed. Review the resolution notes and return tracking for any remaining collection steps.',
        };
        const key = `return-${job.return_id}-${job.event_status}-${job.recipient_id}`;
        const body = `${states[n.status] || n.status}\nOrder: ${order.order_number}\nReturn reference: ${job.return_id}\nRequested resolution: ${n.return_type}\nReason: ${n.reason}\nCustomer details: ${n.message || 'None'}\nReview / resolution notes: ${n.notes || 'Awaiting review'}`;
        const result = await sendEmail({ to: email, subject: `MyPlug return ${n.status} - Order ${order.order_number}`, templateName: 'generic_notification', userId: job.recipient_id, dedupKey: key,
          variables: { title: escape(`Return ${n.status}`), body: escape(body).replace(/\n/g, '<br>'), click_action: 'https://myplug.co.ke/app-support', dedup_key: key } });
        if ('messageId' in result) messageId = result.messageId || null;
      }
    } catch (e: any) {
      status = 'unknown'; errorCode = `Email delivery needs review (${e.code || 'send_error'}). Check email logs before retrying.`;
      console.error('Return email requires review', job.id, e.code || 'send_error');
    }
    const { error: updateError } = await supabase.from('return_notification_jobs').update({ status, error: errorCode, message_id: messageId, updated_at: new Date().toISOString() }).eq('id', job.id);
    if (updateError) return Response.json({ error: 'Email outcome could not be recorded' }, { status: 500 });
  }
  return Response.json({ processed: jobs?.length || 0 });
});
