import { securityGate } from "../_shared/security.ts";
import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';
import { normalizeGiftProfile } from './recommendations.ts';
import { createGiftAI } from './ai.ts';
import { findGifts } from './service.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
});

serve(async req => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  const security = await securityGate(req, createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!), 'gift-finder', corsHeaders);
  if (security.response) return security.response;
  let profile;
  try {
    const input = await req.json();
    if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Invalid gift profile');
    profile = normalizeGiftProfile(input);
  } catch {
    return json({ error: 'Please provide a valid recipient profile and budget range.' }, 400);
  }
  try {
    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    const result = await findGifts(supabase, profile, () => createGiftAI(supabase, key => Deno.env.get(key)));
    return json({ success: true, ...result, engineVersion: 'catalog-reviewed-v1', recipientAge: profile.age, occasion: profile.occasion });
  } catch (error) {
    console.error('gift-finder failed:', error instanceof Error ? error.message : 'Unknown error');
    // Never substitute arbitrary products and present them as AI recommendations.
    return json({ success: false, error: 'Gift recommendations are temporarily unavailable. Please try again.' }, 503);
  }
});
