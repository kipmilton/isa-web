import { createClient } from 'npm:@supabase/supabase-js@2';
import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';

const buildHeaders = (req: Request) => {
  const headers = new Headers(corsHeaders);
  const origin = req.headers.get('origin') || req.headers.get('Origin') || '*';
  headers.set('Access-Control-Allow-Origin', origin);
  headers.set('Access-Control-Allow-Headers', 'authorization, x-client-info, apikey, content-type');
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  headers.set('Vary', 'Origin');
  return headers;
};

Deno.serve(async (req) => {
  const responseHeaders = buildHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', {
      status: 200,
      headers: responseHeaders,
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
    return new Response(
      JSON.stringify({ error: 'Missing Supabase configuration' }),
      {
        status: 500,
        headers: { ...Object.fromEntries(responseHeaders.entries()), 'Content-Type': 'application/json' }
      }
    );
  }

  const authHeader = req.headers.get('Authorization') || '';
  if (!authHeader.startsWith('Bearer ')) {
    return new Response(
      JSON.stringify({ error: 'Missing bearer token' }),
      {
        status: 401,
        headers: { ...Object.fromEntries(responseHeaders.entries()), 'Content-Type': 'application/json' }
      }
    );
  }

  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false }
  });

  const token = authHeader.replace('Bearer ', '');
  const { data: authData, error: authError } = await authClient.auth.getUser(token);

  if (authError || !authData.user) {
    return new Response(
      JSON.stringify({ error: 'Unauthorized' }),
      {
        status: 401,
        headers: { ...Object.fromEntries(responseHeaders.entries()), 'Content-Type': 'application/json' }
      }
    );
  }

  const adminClient = createClient(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false }
  });

  const { data: adminRoles, error: adminRolesError } = await adminClient
    .from('admin_roles')
    .select('user_id, is_active')
    .eq('user_id', authData.user.id)
    .eq('is_active', true);

  if (adminRolesError || !adminRoles?.length) {
    return new Response(
      JSON.stringify({ error: 'Forbidden' }),
      { status: 403, headers: { ...Object.fromEntries(responseHeaders.entries()), 'Content-Type': 'application/json' } }
    );
  }

  const [{ data: profilesData, error: profilesError }, { data: surveysData, error: surveysError }] = await Promise.all([
    adminClient
      .from('profiles')
      .select('id, email, first_name, last_name, phone_number, brand_name, county, location, user_type, access_status, created_at')
      .order('created_at', { ascending: false })
      .limit(300),
    adminClient
      .from('customer_waitlist_surveys')
      .select('*')
      .eq('completed', true)
      .order('created_at', { ascending: false })
  ]);

  if (profilesError || surveysError) {
    return new Response(
      JSON.stringify({
        error: profilesError?.message || surveysError?.message || 'Failed to fetch waitlist data'
      }),
      {
        status: 500,
        headers: { ...Object.fromEntries(responseHeaders.entries()), 'Content-Type': 'application/json' }
      }
    );
  }

  const surveyUserIds = (surveysData || [])
    .map((row: any) => row.user_id)
    .filter(Boolean);

  let profileMap: Record<string, any> = {};
  if (surveyUserIds.length > 0) {
    const { data: surveyProfiles } = await adminClient
      .from('profiles')
      .select('id, email, first_name, last_name, phone_number, brand_name, county, location, user_type, access_status')
      .in('id', surveyUserIds);

    profileMap = Object.fromEntries((surveyProfiles || []).map((p: any) => [p.id, p]));
  }

  const normalizedRecent = (profilesData || []).map((profile: any) => ({
    ...profile,
    id: profile.id,
    user_id: profile.id,
    created_at: profile.created_at || new Date().toISOString(),
    completed: false,
    categories: [],
    expected_solution: null,
    fulfillment_preference: null,
    exciting_feature: null,
    additional_thoughts: null,
    source_platform: 'web'
  }));

  const normalizedSurveys = (surveysData || []).map((survey: any) => ({
    ...survey,
    ...(profileMap[survey.user_id] || {}),
    id: survey.id,
    user_id: survey.user_id,
    county: profileMap[survey.user_id]?.county || profileMap[survey.user_id]?.location || null,
    source_platform: survey.source || 'web'
  }));

  return new Response(
    JSON.stringify({
      recentSignups: normalizedRecent,
      surveys: normalizedSurveys
    }),
    { headers: { ...Object.fromEntries(responseHeaders.entries()), 'Content-Type': 'application/json' } }
  );
});
