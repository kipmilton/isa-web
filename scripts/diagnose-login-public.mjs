// Read-only anonymous request. Print status and generic error only, never API keys or data.
import fs from 'node:fs';
const source = fs.readFileSync('src/integrations/supabase/client.ts', 'utf8');
const url = source.match(/const SUPABASE_URL = "([^"]+)"/)[1];
const key = source.match(/const SUPABASE_PUBLISHABLE_KEY = "([^"]+)"/)[1];
for (const resource of ['legal_documents?select=id&limit=0', 'app_sounds?select=event_key&limit=0']) {
  const result = await fetch(url + '/rest/v1/' + resource, { headers: { apikey: key, Authorization: 'Bearer ' + key }, signal: AbortSignal.timeout(15000) });
  const body = await result.json();
  console.log(JSON.stringify({ resource: resource.split('?')[0], status: result.status, ...(result.ok ? {} : { code: body.code, message: body.message }) }));
}
