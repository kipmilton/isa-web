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

  const isStandaloneHtml = /^\s*<!DOCTYPE\s+html/i.test(tplRaw);
  const html = isStandaloneHtml
    ? bodyHtml
    : renderTemplate(getTemplate('base'), { ...variables, body_html: bodyHtml });

  const recipientDomain = to.trim().toLowerCase().split('@').pop();
  let messageId: string | null = null;

  if (recipientDomain === 'gmail.com') {
    const host = Deno.env.get('SMTP_HOST') || Deno.env.get('TRUEHOST_SMTP_HOST') || Deno.env.get('ZOHO_SMTP_HOST') || 'mail.myplug.co.ke';
    const port = Number(Deno.env.get('SMTP_PORT') || Deno.env.get('TRUEHOST_SMTP_PORT') || Deno.env.get('ZOHO_SMTP_PORT') || 465);
    const user = Deno.env.get('SMTP_USER') || Deno.env.get('TRUEHOST_SMTP_USER') || Deno.env.get('ZOHO_SMTP_USER') || 'orders@myplug.co.ke';
    const pass = Deno.env.get('SMTP_PASS') || Deno.env.get('TRUEHOST_SMTP_PASS') || Deno.env.get('ZOHO_SMTP_PASS');
    const fromAddress = ['customer_welcome', 'vendor_welcome', 'vendor_approved'].includes(templateName)
      ? `MyPlug App <${user}>`
      : (Deno.env.get('SMTP_FROM') || Deno.env.get('TRUEHOST_FROM') || Deno.env.get('ZOHO_FROM') || `MyPlug Orders <${user}>`);
    if (!user || !pass) throw new Error('SMTP_USER/SMTP_PASS (or TRUEHOST/ZOHO SMTP secrets) required for Gmail recipients');

    const transporter = nodemailer.createTransport({
      host, port, connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
      secure: port === 465, auth: { user, pass }, tls: { rejectUnauthorized: true },
    });
    const info = await transporter.sendMail({ from: fromAddress, to, subject, html });
    messageId = info?.messageId || null;
  } else {
    const apiKey = Deno.env.get('RESEND_API_KEY');
    const fromAddress = Deno.env.get('RESEND_FROM');
    if (!apiKey || !fromAddress) throw new Error('RESEND_API_KEY and RESEND_FROM are required for non-Gmail recipients');

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: AbortSignal.timeout(20000),
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: fromAddress,
        to: [to],
        subject,
        html,
        ...(Deno.env.get('RESEND_REPLY_TO') ? { reply_to: Deno.env.get('RESEND_REPLY_TO') } : {}),
      }),
    });
    if (!response.ok) throw new Error(`Resend email request failed (${response.status})`);
    const result = await response.json();
    messageId = typeof result?.id === 'string' ? result.id : null;
  }

  // log email in email_logs table
  await supabase.from('email_logs').insert({
    user_id: userId,
    to_address: to,
    subject,
    template: templateName,
    variables,
    message_id: messageId,
  });

  // Notify vendor manager on every new vendor order
  const VENDOR_MANAGER_EMAIL = 'myplugafrica@gmail.com';
  if (templateName === 'vendor_new_order' && to.trim().toLowerCase() !== VENDOR_MANAGER_EMAIL) {
    try {
      const orderNumber = String(variables?.order_number || '').trim();
      const vendorName = String(variables?.vendor_name || 'Vendor').trim();
      let customerName = String(variables?.customer_name || '').trim();
      if (!customerName && orderNumber) {
        const { data: orderRow } = await supabase
          .from('orders')
          .select('customer_name, customer_email, user_id')
          .eq('order_number', orderNumber)
          .maybeSingle();
        if (orderRow?.customer_name) {
          customerName = String(orderRow.customer_name).trim();
        } else if (orderRow?.user_id) {
          const { data: custProfile } = await supabase
            .from('profiles')
            .select('first_name, last_name, email')
            .eq('id', orderRow.user_id)
            .maybeSingle();
          customerName = `${custProfile?.first_name || ''} ${custProfile?.last_name || ''}`.trim()
            || custProfile?.email
            || orderRow?.customer_email
            || '';
        } else if (orderRow?.customer_email) {
          customerName = String(orderRow.customer_email).trim();
        }
      }
      if (!customerName) customerName = 'a customer';

      const managerDedupKey = `vendor-manager-${dedupKey || `${orderNumber}-${to.trim().toLowerCase()}`}`;
      await sendEmail({
        to: VENDOR_MANAGER_EMAIL,
        subject: `New Order #${orderNumber} from ${customerName} to ${vendorName}`,
        templateName: 'vendor_manager_new_order',
        variables: {
          ...variables,
          customer_name: customerName,
          vendor_name: vendorName,
          vendor_email: to.trim().toLowerCase(),
          dedup_key: managerDedupKey,
        },
        userId,
        dedupKey: managerDedupKey,
      });
    } catch (mgrErr) {
      console.error('Failed to send vendor manager order alert:', mgrErr);
    }
  }

  return { ok: true, messageId, provider: recipientDomain === 'gmail.com' ? 'smtp' : 'resend' };
}
