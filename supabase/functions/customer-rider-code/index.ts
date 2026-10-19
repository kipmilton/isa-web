import { adminDb, callLittleCab } from '../_shared/littleCab/client.ts';
import { applyStatus } from '../_shared/littleCab/automation.ts';
const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization,apikey,x-client-info,content-type', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' };
const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers });
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return reply({});
  if (req.method !== 'POST') return reply({ error: 'Method not allowed' }, 405);
  try {
    const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
    if (!token) return reply({ error: 'Sign in to continue' }, 401);
    const { data: { user }, error: authError } = await adminDb.auth.getUser(token);
    if (authError || !user) return reply({ error: 'Sign in to continue' }, 401);
    const body = await req.json();
    if (!/^[0-9a-f-]{36}$/i.test(body.deliveryId || '')) return reply({ error: 'Invalid delivery' }, 400);
    const { data: delivery, error } = await adminDb.from('deliveries').select('*').eq('id', body.deliveryId).eq('customer_id', user.id).maybeSingle();
    if (error || !delivery) return reply({ error: 'Delivery unavailable' }, 404);
    if (!['confirm', 'refresh', 'review'].includes(body.action)) return reply({ error: 'Invalid action' }, 400);
    if (body.action === 'confirm') {
      if (body.confirmed !== true) return reply({ error: 'Confirm that your order is correct and in good condition' }, 400);
      const result = await adminDb.rpc('customer_confirm_delivery', { p_delivery_id: delivery.id, p_customer_id: user.id, p_confirm: true });
      if (result.error) return reply({ error: result.error.message }, 400);
      return reply(result.data);
    }
    const { data: handover } = await adminDb.from('delivery_handover').select('*').eq('delivery_id', delivery.id).maybeSingle();
    if (!handover?.customer_confirmed_at) return reply({ error: 'Confirm receipt first' }, 403);
    if (body.action === 'review') {
      if (!Number.isInteger(body.rating) || body.rating < 1 || body.rating > 5 || typeof body.review !== 'string' || body.review.length > 1000) return reply({ error: 'Choose 1–5 stars and keep the review under 1,000 characters' }, 400);
      const saved = await adminDb.from('delivery_handover').update({ rating: body.rating, review: body.review.trim() }).eq('delivery_id', delivery.id);
      if (saved.error) throw saved.error;
      return reply({ saved: true });
    }
    if (delivery.little_cab_trip_id) {
      // Atomically rate limit refreshes. Reading a status never books another ride.
      const claimed = await adminDb.from('delivery_handover').update({ last_refresh_at: new Date().toISOString() }).eq('delivery_id', delivery.id)
        .or(`last_refresh_at.is.null,last_refresh_at.lt.${new Date(Date.now() - 10000).toISOString()}`).select('delivery_id');
      if (claimed.error) throw claimed.error;
      if (claimed.data?.length) {
        try {
          const payload = await callLittleCab({ method: 'GET', path: '/service/ride/' + encodeURIComponent(delivery.little_cab_trip_id) + '/status' });
          await applyStatus(delivery, payload, 'sync');
        } catch { return reply({ error: 'Could not refresh the code. Try again or call 0782009417.' }, 503); }
      }
    }
    const latest = await adminDb.from('delivery_handover').select('end_code,codes_at').eq('delivery_id', delivery.id).single();
    if (latest.error || !latest.data.end_code) return reply({ error: 'Code unavailable. Call 0782009417.' }, 404);
    return reply({ code: latest.data.end_code, updated_at: latest.data.codes_at, confirmed: true });
  } catch { return reply({ error: 'Could not complete this action. Please try again.' }, 500); }
});
