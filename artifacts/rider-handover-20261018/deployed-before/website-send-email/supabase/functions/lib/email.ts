import { supabase } from './supabaseClient.ts';
import { renderTemplate } from './templateRenderer.ts';
import { getTemplate } from './templates.ts';
import nodemailer from "npm:nodemailer@6.9.16";

export async function sendEmail({ to, subject, templateName, variables = {}, userId, dedupKey }: {
  to: string;
  subject: string;
  templateName: string;
  variables?: Record<string, any>;
  userId?: string | null;
  dedupKey?: string | null;
}) {
  variables = { ...variables, ...(dedupKey ? { dedup_key: dedupKey } : {}) };
  // idempotency check
  if (dedupKey) {
    const { data: existing } = await supabase
      .from('email_logs')
      .select('id')
      .eq('template', templateName)
      .eq('variables->>dedup_key', dedupKey)
      .limit(1);
    if (existing && existing.length) return { skipped: true };
  }

  const tplRaw = getTemplate(templateName);
  const bodyHtml = renderTemplate(tplRaw, variables);

  const baseHtml = getTemplate('base');
  const html = renderTemplate(baseHtml, { ...variables, body_html: bodyHtml });

  const host = Deno.env.get('SMTP_HOST') || Deno.env.get('TRUEHOST_SMTP_HOST') || Deno.env.get('ZOHO_SMTP_HOST') || 'mail.myplug.co.ke';
  const port = Number(Deno.env.get('SMTP_PORT') || Deno.env.get('TRUEHOST_SMTP_PORT') || Deno.env.get('ZOHO_SMTP_PORT') || 465);
  const user = Deno.env.get('SMTP_USER') || Deno.env.get('TRUEHOST_SMTP_USER') || Deno.env.get('ZOHO_SMTP_USER') || 'orders@myplug.co.ke';
  const pass = Deno.env.get('SMTP_PASS') || Deno.env.get('TRUEHOST_SMTP_PASS') || Deno.env.get('ZOHO_SMTP_PASS');
  const fromAddress = Deno.env.get('SMTP_FROM') || Deno.env.get('TRUEHOST_FROM') || Deno.env.get('ZOHO_FROM') || (user ? `MyPlug Orders <${user}>` : 'MyPlug Orders <orders@myplug.co.ke>');

  if (!user || !pass) throw new Error('SMTP_USER/SMTP_PASS (or TRUEHOST/ZOHO SMTP secrets) required');

  const transporter = nodemailer.createTransport({
    host,
    port,
    connectionTimeout: 15000,
    greetingTimeout: 15000,
    socketTimeout: 30000,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
    tls: {
      rejectUnauthorized: false // Avoid certificate mismatches on custom mail subdomains
    }
  });

  const info = await transporter.sendMail({
    from: fromAddress,
    to,
    subject,
    html,
  });

  // log email in email_logs table
  await supabase.from('email_logs').insert({
    user_id: userId,
    to_address: to,
    subject,
    template: templateName,
    variables,
    message_id: info?.messageId || null,
  });

  return { ok: true, messageId: info?.messageId };
}
