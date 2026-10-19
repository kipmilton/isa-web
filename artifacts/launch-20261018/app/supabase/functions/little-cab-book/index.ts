import { authenticated,corsHeaders,json } from '../_shared/littleCab/http.ts';
Deno.serve(async req=>{
 if(req.method==='OPTIONS') return new Response('ok',{headers:corsHeaders});
 if(req.method!=='POST') return json({error:'Method not allowed'},405);
 try {
   const {client}=await authenticated(req);
   const {orderId,action='accept'}=await req.json();
   const {data,error}=await client.rpc('vendor_order_action',{p_order_id:orderId,p_action:action});
   if(error) return json({error:error.message},400);
   // The committed database queue is authoritative; cron continues even if the app closes.
   return json(data);
 } catch {return json({error:'Unable to process vendor action'},401);}
});
