// Identity and quotas are verified on the server; client IDs/IP headers are not authority.
export async function securityGate(req: Request, db: any, scope: string, headers: Record<string, string>, serviceOnly = false) {
  const deny = (error: string, status: number) => ({ user: null, response: new Response(JSON.stringify({ error }), {
    status, headers: { ...headers, 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...(status === 429 ? { 'Retry-After': '60' } : {}) },
  }) });
  if (req.method !== 'POST') return deny('POST required', 405);
  const token = (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (serviceOnly) {
    if (!serviceKey || token !== serviceKey) return deny('Server authorization required', 401);
    return { user: null, response: null };
  }
  if (!token) return deny('Sign in required', 401);
  const { data, error } = await db.auth.getUser(token);
  if (error || !data?.user) return deny('Sign in required', 401);
  const quota = await db.rpc('consume_security_budget', { p_scope: scope, p_subject: data.user.id });
  // Missing/unavailable rate-limit infrastructure fails closed.
  if (quota.error) {
    console.error('securityGate budget RPC failed:', quota.error.message || quota.error);
    return deny('Temporarily unavailable', 503);
  }
  if (quota.data !== true) return deny('Too many requests', 429);
  return { user: data.user, response: null };
}
