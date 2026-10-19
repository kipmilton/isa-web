import { createClient } from 'npm:@supabase/supabase-js@2';
export const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS'};
export function json(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...corsHeaders,'Content-Type':'application/json'}});}
export async function authenticated(req:Request) {
  const authorization=req.headers.get('Authorization') || '';
  const client=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_ANON_KEY')!,{global:{headers:{Authorization:authorization}}});
  const {data,error}=await client.auth.getUser(authorization.replace(/^Bearer /,''));
  if(error || !data.user) throw new Error('Unauthorized');
  return {client,user:data.user};
}
export function requireSecret(req:Request,name:string,header:string):boolean {
  const expected=Deno.env.get(name),provided=req.headers.get(header) || new URL(req.url).searchParams.get('secret');
  return !!expected && provided===expected;
}
