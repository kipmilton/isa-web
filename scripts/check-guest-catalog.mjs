import { readFileSync } from 'node:fs';
const client = readFileSync('src/integrations/supabase/client.ts', 'utf8');
const url = client.match(/const SUPABASE_URL = "([^"]+)"/i)?.[1];
const key = client.match(/const SUPABASE_PUBLISHABLE_KEY = "([^"]+)"/i)?.[1];
if (!url || !key) throw Error('Missing public API configuration');
const response = await fetch(`${url}/rest/v1/products?select=*&status=eq.approved&is_active=eq.true&banned=eq.false&order=created_at.desc&limit=5`, {
  headers: { apikey: key, Authorization: `Bearer ${key}` },
});
const body = await response.json();
console.log(JSON.stringify({ status: response.status, products: Array.isArray(body) ? body.length : undefined, error: Array.isArray(body) ? undefined : body }));
if (!response.ok) process.exitCode = 1;
