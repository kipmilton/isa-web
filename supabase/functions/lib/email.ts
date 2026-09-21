import { supabase } from './supabaseClient.ts';
import { renderTemplate } from './templateRenderer.ts';
import { SmtpClient } from "https://deno.land/x/smtp@v0.7.0/mod.ts";

async function loadTemplate(name: string): Promise<string> {
  const dir = new URL('../emailTemplates/', import.meta.url).pathname;
  try {
    return await Deno.readTextFile(`${dir}${name}`);
  } catch {
    return '{{ body_html }}';
  }
}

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

  const tplRaw = await loadTemplate(`${templateName}.html`);
  const bodyHtml = renderTemplate(tplRaw, variables);

  const baseHtml = await loadTemplate('base.html');
  const html = renderTemplate(baseHtml, { ...variables, body_html: bodyHtml });

  const host = Deno.env.get('SMTP_HOST') || Deno.env.get('TRUEHOST_SMTP_HOST') || Deno.env.get('ZOHO_SMTP_HOST') || 'mail.myplug.co.ke';
  const port = Number(Deno.env.get('SMTP_PORT') || Deno.env.get('TRUEHOST_SMTP_PORT') || Deno.env.get('ZOHO_SMTP_PORT') || 465);
  const user = Deno.env.get('SMTP_USER') || Deno.env.get('TRUEHOST_SMTP_USER') || Deno.env.get('ZOHO_SMTP_USER') || 'orders@myplug.co.ke';
  const pass = Deno.env.get('SMTP_PASS') || Deno.env.get('TRUEHOST_SMTP_PASS') || Deno.env.get('ZOHO_SMTP_PASS');
  const fromAddress = Deno.env.get('SMTP_FROM') || Deno.env.get('TRUEHOST_FROM') || Deno.env.get('ZOHO_FROM') || (user ? `MyPlug Orders <${user}>` : 'MyPlug Orders <orders@myplug.co.ke>');

  if (!user || !pass) throw new Error('SMTP_USER/SMTP_PASS (or TRUEHOST/ZOHO SMTP secrets) required');

  const client = new SmtpClient();

  if (port === 465) {
    await client.connectTLS({ hostname: host, port });
  } else {
    await client.connect({ hostname: host, port });
  }

  await client.send({
    from: fromAddress!,
    to,
    subject,
    content: '',
    html,
  });

  await client.close();

  // log email
  await supabase.from('email_logs').insert({
    user_id: userId,
    to_address: to,
    subject,
    template: templateName,
    variables,
    message_id: null,
  });

  return { ok: true };
}
