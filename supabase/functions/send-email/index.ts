import { securityGate } from "../_shared/security.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { sendEmail } from "../lib/email.ts";
import { supabase } from "../lib/supabaseClient.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  const security = await securityGate(req, null, 'send-email', corsHeaders, true);
  if (security.response) return security.response;

  try {
    const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const isService = !!token && token === serviceKey;

    let actorId: string | null = null;

    if (!isService) {
      if (!token) {
        return new Response(JSON.stringify({ error: 'Unauthorized: Session or service token required' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const { data: authData, error: authError } = await supabase.auth.getUser(token);
      if (authError || !authData?.user) {
        return new Response(JSON.stringify({ error: 'Unauthorized: Invalid token' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      actorId = authData.user.id;
    }

    const body = await req.json();

    // Support Supabase Database Webhook on public.profiles INSERT (covers mobile app + website signups)
    if (isService && body?.type === 'INSERT' && body?.table === 'profiles' && body?.record) {
      const record = body.record;
      const recipient = typeof record.email === 'string' ? record.email.trim().toLowerCase() : '';
      if ((record.user_type || 'customer') !== 'customer' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(recipient)) {
        return new Response(JSON.stringify({ skipped: true, reason: 'not_customer_or_invalid_email' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      const dedupKey = `customer-welcome-${record.id}`;
      const result = await sendEmail({
        to: recipient,
        subject: 'Welcome to MyPlug: 5% off all your orders this December',
        templateName: 'customer_welcome',
        variables: {
          first_name: typeof record.first_name === 'string' && record.first_name.trim() ? record.first_name.trim() : 'there',
          dedup_key: dedupKey,
        },
        userId: record.id,
        dedupKey,
      });
      return new Response(JSON.stringify(result), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { to, subject, templateName, variables, userId, dedupKey } = body;
    if (!to || !subject || !templateName) {
      return new Response(JSON.stringify({ error: 'missing_fields' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Basic email validation
    if (typeof to !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      return new Response(JSON.stringify({ error: 'invalid_recipient_email' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const result = await sendEmail({ to, subject, templateName, variables, userId: userId || actorId, dedupKey });
    return new Response(JSON.stringify(result), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e) {
    console.error('Send email error:', e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : 'Unknown error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
