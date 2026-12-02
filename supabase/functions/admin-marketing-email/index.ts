import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const escapeHtml = (s: string) => s.replace(/[&<>"']/g, c => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[c]!));
Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return json({ error: 'POST required' }, 405);
  const url = Deno.env.get('SUPABASE_URL'), anon = Deno.env.get('SUPABASE_ANON_KEY'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !service) return json({ error: 'Missing Supabase configuration' }, 500);
  const token = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
  if (!token) return json({ error: 'Sign in required' }, 401);
  const auth = createClient(url, anon, { auth: { persistSession: false } });
  const { data: authData, error: authError } = await auth.auth.getUser(token);
  if (authError || !authData.user) return json({ error: 'Unauthorized' }, 401);
  const db = createClient(url, service, { auth: { persistSession: false } });
  const { data: roles, error: roleError } = await db.from('admin_roles').select('role,is_active,is_suspended').eq('user_id', authData.user.id).eq('is_active', true);
  if (roleError || !roles?.some((r: any) => r.is_suspended !== true)) return json({ error: 'Admin access required' }, 403);
  let body: any;
  try { body = await req.json(); } catch { return json({ error: 'Invalid JSON' }, 400); }
  if (body?.consentConfirmed !== true) return json({ error: 'Confirm recipients have opted in before sending.' }, 400);
  const { subject, mode, message } = body;
  if (typeof subject !== 'string' || !subject.trim() || subject.length > 180) return json({ error: 'Subject is required (maximum 180 characters).' }, 400);
  if (!['text', 'html'].includes(mode) || typeof message !== 'string' || !message.trim() || message.length > 200000) return json({ error: 'Choose a format and provide a message (maximum 200,000 characters).' }, 400);
  if (!Array.isArray(body.recipients) || body.recipients.length < 1 || body.recipients.length > 50) return json({ error: 'Send to between 1 and 50 recipients per campaign.' }, 400);
  const recipients = [...new Set(body.recipients.map((x: unknown) => typeof x === 'string' ? x.trim().toLowerCase() : '').filter(Boolean))];
  if (recipients.length !== body.recipients.length || recipients.some((x: string) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x))) return json({ error: 'Recipient list contains duplicates or invalid email addresses.' }, 400);
  const html = mode === 'html' ? message : `<div style="font-family:Arial,sans-serif;white-space:pre-wrap;line-height:1.6">${escapeHtml(message)}</div>`;
  const { data: profileRows, error: profileError } = await db.from('profiles').select('email,first_name').in('email', recipients);
  if (profileError) console.error('Could not load recipient first names:', profileError.message);
  const firstNames = new Map((profileRows || []).map((profile: any) => [String(profile.email || '').toLowerCase(), String(profile.first_name || '').trim()]));
  const failures: { email: string; error: string }[] = []; let sent = 0;
  for (const to of recipients) {
    const firstName = firstNames.get(to) || 'there';
    const personalizedSubject = subject.trim().replace(/\{\{\s*first_name\s*\}\}/gi, firstName);
    const personalizedHtml = html.replace(/\{\{\s*first_name\s*\}\}/gi, escapeHtml(firstName));
    const provider = to.split('@').pop() === 'gmail.com' ? 'smtp' : 'resend';
    try {
      let messageId: string | null = null;
      if (provider === 'smtp') {
        const host = Deno.env.get('SMTP_HOST') || Deno.env.get('TRUEHOST_SMTP_HOST') || Deno.env.get('ZOHO_SMTP_HOST') || 'mail.myplug.co.ke';
        const port = Number(Deno.env.get('SMTP_PORT') || Deno.env.get('TRUEHOST_SMTP_PORT') || Deno.env.get('ZOHO_SMTP_PORT') || 465);
        const user = Deno.env.get('SMTP_USER') || Deno.env.get('TRUEHOST_SMTP_USER') || Deno.env.get('ZOHO_SMTP_USER') || 'orders@myplug.co.ke';
        const pass = Deno.env.get('SMTP_PASS') || Deno.env.get('TRUEHOST_SMTP_PASS') || Deno.env.get('ZOHO_SMTP_PASS');
        if (!user || !pass) throw new Error('SMTP credentials are missing.');
        const transport = nodemailer.createTransport({ host, port, secure: port === 465, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000, auth: { user, pass }, tls: { rejectUnauthorized: true } });
        const info = await transport.sendMail({ from: Deno.env.get('SMTP_FROM') || Deno.env.get('TRUEHOST_FROM') || Deno.env.get('ZOHO_FROM') || `MyPlug Orders <${user}>`, to, subject: personalizedSubject, html: personalizedHtml }); messageId = info?.messageId || null;
      } else {
        const apiKey = Deno.env.get('RESEND_API_KEY'), from = Deno.env.get('RESEND_FROM');
        if (!apiKey || !from) throw new Error('Resend is not configured (RESEND_API_KEY/RESEND_FROM).');
        const response = await fetch('https://api.resend.com/emails', { method: 'POST', signal: AbortSignal.timeout(20000), headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ from, to: [to], subject: personalizedSubject, html: personalizedHtml, ...(Deno.env.get('RESEND_REPLY_TO') ? { reply_to: Deno.env.get('RESEND_REPLY_TO') } : {}) }) });
        if (!response.ok) throw new Error(`Resend returned ${response.status}.`);
        const result = await response.json(); messageId = typeof result?.id === 'string' ? result.id : null;
      }
      await db.from('email_logs').insert({ user_id: authData.user.id, to_address: to, subject: personalizedSubject, template: 'marketing_campaign', variables: { mode, provider }, message_id: messageId }); sent++;
    } catch (e) { failures.push({ email: to, error: e instanceof Error ? e.message : 'Send failed.' }); }
  }
  return json({ sent, failed: failures.length, failures });
});
