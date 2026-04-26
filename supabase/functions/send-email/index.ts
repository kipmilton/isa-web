import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.8'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

type SendEmailPayload = {
  to?: string
  subject?: string
  templateName?: string
  variables?: Record<string, unknown>
  userId?: string
  dedupKey?: string
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    if (req.method !== 'POST') {
      return json({ error: 'Method not allowed' }, 405)
    }

    const payload = await req.json() as SendEmailPayload
    const authHeader = req.headers.get('Authorization') ?? ''
    const supabaseUrl = requiredEnv('SUPABASE_URL')
    const supabaseAnonKey = requiredEnv('SUPABASE_ANON_KEY')
    const supabaseServiceKey = requiredEnv('SUPABASE_SERVICE_ROLE_KEY')

    const serviceToken = authHeader.replace(/^Bearer\s+/i, '')
    const isServiceCaller = serviceToken === supabaseServiceKey
    let callerUserId = payload.userId || ''

    if (!isServiceCaller) {
      const authClient = createClient(supabaseUrl, supabaseAnonKey, {
        global: { headers: { Authorization: authHeader } },
      })
      const { data: userData, error: userError } = await authClient.auth.getUser()
      if (userError || !userData.user) {
        return json({ error: 'Authentication required' }, 401)
      }
      callerUserId = userData.user.id
    }

    const templateName = String(payload.templateName || 'generic_notification')
    if (!isAllowedTemplate(templateName)) {
      return json({ error: 'Unsupported email template' }, 400)
    }

    const serviceClient = createClient(supabaseUrl, supabaseServiceKey)
    const recipient = await resolveRecipient(serviceClient, payload, callerUserId)
    if (!recipient.email) {
      return json({ error: 'Recipient email not found' }, 400)
    }

    const subject = sanitizeHeader(payload.subject || subjectFor(templateName, payload.variables || {}))
    const variables = payload.variables || {}
    const html = renderTemplate(templateName, subject, variables)
    const text = renderText(templateName, subject, variables)

    await sendSmtpMail({
      to: recipient.email,
      subject,
      html,
      text,
      fromEmail: requiredEnv('ZOHO_FROM_EMAIL'),
      fromName: Deno.env.get('ZOHO_FROM_NAME') || 'MyPlug',
    })

    return json({ success: true })
  } catch (error) {
    console.error('send-email failed:', error)
    const message = error instanceof Error ? error.message : 'Unknown error'
    return json({ error: message }, 500)
  }
})

function requiredEnv(name: string): string {
  const value = Deno.env.get(name)
  if (!value) throw new Error(`${name} is not configured`)
  return value
}

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  })
}

function isAllowedTemplate(templateName: string) {
  return [
    'generic_notification',
    'order_update',
    'payment_success',
    'vendor_new_order',
    'new_message',
    'points_earned',
  ].includes(templateName)
}

async function resolveRecipient(serviceClient: any, payload: SendEmailPayload, callerUserId: string) {
  if (payload.userId) {
    const { data, error } = await serviceClient
      .from('profiles')
      .select('email')
      .eq('id', payload.userId)
      .limit(1)

    if (error) throw error
    const profile = Array.isArray(data) ? data[0] : data
    return { email: profile?.email as string | undefined }
  }

  if (!payload.to) return { email: undefined }

  const { data, error } = await serviceClient
    .from('profiles')
    .select('email')
    .eq('id', callerUserId)
    .maybeSingle()

  if (error) throw error
  const callerEmail = String(data?.email || '').toLowerCase()
  const requestedEmail = payload.to.toLowerCase()
  return { email: callerEmail === requestedEmail ? payload.to : undefined }
}

function subjectFor(templateName: string, variables: Record<string, unknown>) {
  const orderNumber = String(variables.order_number || variables.orderNumber || '')
  switch (templateName) {
    case 'order_update':
      return orderNumber ? `Order #${orderNumber} update` : 'Order update'
    case 'payment_success':
      return 'Payment successful'
    case 'vendor_new_order':
      return orderNumber ? `New order #${orderNumber}` : 'New order received'
    case 'new_message':
      return 'New message'
    case 'points_earned':
      return 'Points earned'
    default:
      return String(variables.title || 'MyPlug notification')
  }
}

function renderTemplate(templateName: string, subject: string, variables: Record<string, unknown>) {
  const title = escapeHtml(String(variables.title || subject))
  const body = escapeHtml(bodyFor(templateName, variables)).replace(/\n/g, '<br />')
  const actionUrl = safePath(String(variables.click_action || variables.action_url || ''))
  const button = actionUrl ? `<a href="https://myplug.co.ke${actionUrl}" style="display:inline-block;background:#111827;color:#ffffff;text-decoration:none;padding:12px 18px;border-radius:8px;font-weight:700;margin-top:18px">View details</a>` : ''

  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;background:#ffffff;font-family:Arial,Helvetica,sans-serif;color:#111827">
  <div style="max-width:600px;margin:0 auto;padding:28px 20px">
    <div style="font-size:22px;font-weight:800;margin-bottom:24px;color:#111827">MyPlug</div>
    <div style="border:1px solid #e5e7eb;border-radius:10px;padding:24px;background:#ffffff">
      <h1 style="font-size:22px;line-height:1.3;margin:0 0 14px;color:#111827">${title}</h1>
      <p style="font-size:15px;line-height:1.6;margin:0;color:#374151">${body}</p>
      ${button}
    </div>
    <p style="font-size:12px;line-height:1.5;margin:18px 0 0;color:#6b7280">This is an automated service email from MyPlug Technologies Limited.</p>
  </div>
</body></html>`
}

function renderText(templateName: string, subject: string, variables: Record<string, unknown>) {
  return `MyPlug\n\n${subject}\n\n${bodyFor(templateName, variables)}\n\nThis is an automated service email from MyPlug Technologies Limited.`
}

function bodyFor(templateName: string, variables: Record<string, unknown>) {
  const body = String(variables.body || '')
  const orderNumber = String(variables.order_number || variables.orderNumber || '')
  const status = String(variables.status || '')
  const total = String(variables.total || '')
  const amount = String(variables.amount || '')
  const method = String(variables.method || '')

  switch (templateName) {
    case 'order_update':
      return orderNumber && status ? `Your order #${orderNumber} has been ${status.toLowerCase()}.` : body || 'Your order has been updated.'
    case 'payment_success':
      return amount && method ? `Your ${method} payment of ${amount} KES was successful.` : body || 'Your payment was successful.'
    case 'vendor_new_order':
      return orderNumber && total ? `You have a new order #${orderNumber} worth ${total} KES. Please review it in your vendor dashboard.` : body || 'You have a new order. Please review it in your vendor dashboard.'
    case 'new_message':
    case 'points_earned':
    case 'generic_notification':
    default:
      return body || 'You have a new notification from MyPlug.'
  }
}

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;')
}

function sanitizeHeader(value: string) {
  return value.replace(/[\r\n]/g, ' ').slice(0, 180)
}

function safePath(value: string) {
  if (!value || !value.startsWith('/')) return ''
  if (value.startsWith('//')) return ''
  return value
}

async function sendSmtpMail(message: { to: string; subject: string; html: string; text: string; fromEmail: string; fromName: string }) {
  const host = requiredEnv('ZOHO_SMTP_HOST')
  const port = Number(requiredEnv('ZOHO_SMTP_PORT'))
  const user = requiredEnv('ZOHO_SMTP_USER')
  const pass = requiredEnv('ZOHO_SMTP_PASS')
  const secure = port === 465

  let conn: Deno.Conn = secure
    ? await Deno.connectTls({ hostname: host, port })
    : await Deno.connect({ hostname: host, port })

  try {
    await expect(conn, [220])
    await command(conn, `EHLO myplug.co.ke`, [250])

    if (!secure) {
      const tcpConn = conn as Deno.TcpConn
      await command(tcpConn, 'STARTTLS', [220])
      conn = await Deno.startTls(tcpConn, { hostname: host })
      await command(conn, `EHLO myplug.co.ke`, [250])
    }

    await command(conn, 'AUTH LOGIN', [334])
    await command(conn, btoa(user), [334])
    await command(conn, btoa(pass), [235])
    await command(conn, `MAIL FROM:<${message.fromEmail}>`, [250])
    await command(conn, `RCPT TO:<${message.to}>`, [250, 251])
    await command(conn, 'DATA', [354])
    await write(conn, buildMime(message))
    await expect(conn, [250])
    await command(conn, 'QUIT', [221])
  } finally {
    try { conn.close() } catch (_) { /* noop */ }
  }
}

function buildMime(message: { to: string; subject: string; html: string; text: string; fromEmail: string; fromName: string }) {
  const boundary = `myplug-${crypto.randomUUID()}`
  const from = `${sanitizeHeader(message.fromName)} <${message.fromEmail}>`
  return [
    `From: ${from}`,
    `To: <${message.to}>`,
    `Subject: ${message.subject}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/plain; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    message.text,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: 8bit',
    '',
    message.html,
    '',
    `--${boundary}--`,
    '.',
    '',
  ].join('\r\n')
}

async function command(conn: Deno.Conn, line: string, expected: number[]) {
  await write(conn, `${line}\r\n`)
  await expect(conn, expected)
}

async function write(conn: Deno.Conn, data: string) {
  await conn.write(encoder.encode(data))
}

async function expect(conn: Deno.Conn, expected: number[]) {
  const response = await readResponse(conn)
  const code = Number(response.slice(0, 3))
  if (!expected.includes(code)) {
    throw new Error(`SMTP command failed: ${response}`)
  }
  return response
}

async function readResponse(conn: Deno.Conn) {
  const chunks: string[] = []
  const buffer = new Uint8Array(4096)

  while (true) {
    const n = await conn.read(buffer)
    if (n === null) throw new Error('SMTP connection closed')
    const text = decoder.decode(buffer.subarray(0, n))
    chunks.push(text)
    const response = chunks.join('')
    const lines = response.split(/\r?\n/).filter(Boolean)
    const last = lines[lines.length - 1]
    if (/^\d{3}\s/.test(last)) return response.trim()
  }
}
