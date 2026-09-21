import { supabase } from './supabaseClient.ts';

// Use npm: specifier for firebase-admin in Deno
import admin from "npm:firebase-admin@13.5.0";

function initFirebase() {
  if (admin.apps.length) return admin.app();
  const key = Deno.env.get('FIREBASE_SERVICE_ACCOUNT');
  if (!key) throw new Error('FIREBASE_SERVICE_ACCOUNT env var required (base64 or JSON)');
  let serviceAccount;
  try {
    if (key.trim().startsWith('{')) serviceAccount = JSON.parse(key);
    else serviceAccount = JSON.parse(atob(key));
  } catch (_e) {
    throw new Error('Invalid FIREBASE_SERVICE_ACCOUNT format');
  }
  return admin.initializeApp({ credential: admin.credential.cert(serviceAccount) });
}

export async function sendPushToUser({ userId, title, body, data = {}, type = 'transactional', dedupKey = null }: {
  userId: string;
  title: string;
  body: string;
  data?: Record<string, string>;
  type?: 'transactional' | 'marketing' | 'system';
  dedupKey?: string | null;
}) {
  const app = initFirebase();
  const messaging = app.messaging();

  const { data: devices } = await supabase
    .from('user_devices')
    .select('id,push_token,device_type,is_active')
    .eq('user_id', userId)
    .eq('is_active', true);

  if (!devices || devices.length === 0) return { ok: false, reason: 'no_devices' };

  if (dedupKey) {
    const { data: existing } = await supabase
      .from('notification_logs')
      .select('id')
      .eq('dedup_key', dedupKey)
      .limit(1);
    if (existing && existing.length) return { skipped: true };
  }

  const tokens = devices.map((d: any) => d.push_token).filter(Boolean);
  if (tokens.length === 0) return { ok: false, reason: 'no_tokens' };

  const message = {
    notification: { title, body },
    data: Object.assign({ type }, data),
    android: { priority: 'high' as const, collapseKey: data.order_id ?? undefined },
    apns: { payload: { aps: { sound: 'default' } } },
  };

  const response = await messaging.sendEachForMulticast({ tokens, ...message } as any);

  await supabase.from('notification_logs').insert({
    user_id: userId,
    type,
    title,
    body,
    data: data as any,
    dedup_key: dedupKey,
  });

  const invalidTokens: string[] = [];
  response.responses.forEach((r: any, idx: number) => {
    if (!r.success) {
      const err = r.error;
      const token = tokens[idx];
      if (err?.code === 'messaging/registration-token-not-registered' || err?.code === 'messaging/invalid-registration-token') {
        invalidTokens.push(token);
      }
    }
  });

  if (invalidTokens.length) {
    await supabase.from('user_devices').update({ is_active: false }).in('push_token', invalidTokens);
  }

  return { ok: true, successCount: response.successCount, failureCount: response.failureCount };
}
