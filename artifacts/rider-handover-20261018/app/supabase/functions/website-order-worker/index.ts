import { adminDb } from '../_shared/littleCab/client.ts';
import { processOrderNotification } from '../_shared/littleCab/notifications.ts';
import { processRiderEmail } from '../_shared/littleCab/riderEmails.ts';
import { json, requireSecret } from '../_shared/littleCab/http.ts';
Deno.serve(async req => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!requireSecret(req, 'LITTLE_CAB_SYNC_SECRET', 'x-sync-secret')) return json({ error: 'Unauthorized' }, 401);
  try {
    await processRiderEmail(adminDb);
    await processOrderNotification(adminDb);
    return json({ ok: true });
  } catch { return json({ error: 'Notification worker failed' }, 500); }
});
