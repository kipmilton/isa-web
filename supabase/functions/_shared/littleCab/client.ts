import { createClient } from 'npm:@supabase/supabase-js@2';
export const adminDb=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false}});
let tokenCache: {token:string;expiresAt:number}|null=null;
export class CourierError extends Error {
  constructor(public code: string, public httpStatus?: number, public tripId?: string) {
    super(code + (httpStatus === undefined ? '' : ' (HTTP ' + httpStatus + ')'));
    this.name = 'CourierError';
  }
}
export async function getLittleCabToken(): Promise<string> {
  const host=Deno.env.get('LITTLE_CAB_HOST'),user=Deno.env.get('LITTLE_CAB_USERNAME'),password=Deno.env.get('LITTLE_CAB_PASSWORD');
  if (!host?.startsWith('https://') || !user || !password) throw new CourierError('COURIER_CONFIGURATION');
  if(tokenCache && tokenCache.expiresAt>Date.now()+30000) return tokenCache.token;
  const response=await fetch(host.replace(/\/$/,'')+'/app/token',{headers:{Authorization:'Basic '+btoa(user+':'+password)},signal:AbortSignal.timeout(10000)});
  if(!response.ok) throw new CourierError('COURIER_AUTHENTICATION', response.status);
  const result=await response.json();
  if(typeof result.token!=='string' || !result.token) throw new CourierError('COURIER_TOKEN_FORMAT');
  tokenCache={token:result.token,expiresAt:Date.now()+55*60*1000};
  return result.token;
}
export interface LittleCabRequestOptions {method:'GET'|'POST'|'PUT'|'DELETE';path:string;body?:unknown;extraHeaders?:Record<string,string>;maxRetries?:number;token?:string;timeoutMs?:number;}
export async function callLittleCab<T=any>(opts:LittleCabRequestOptions):Promise<T> {
  // Never automatically replay a mutating request: a lost response may hide a successful booking.
  const attempts=opts.method==='GET' ? Math.max(1,Math.min(opts.maxRetries ?? 2,3)) : 1;
  for(let attempt=0;attempt<attempts;attempt++) {
    try {
      const token=opts.token || await getLittleCabToken();
      const response=await fetch(Deno.env.get('LITTLE_CAB_HOST')!.replace(/\/$/,'')+opts.path,{
        method:opts.method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+token,...opts.extraHeaders},
        body:opts.body ? JSON.stringify(opts.body) : undefined,signal:AbortSignal.timeout(opts.timeoutMs ?? 15000),
      });
      // Preserve documented error identifiers, not free text that may echo private input.
      let candidateTripId: string | undefined;
      let diagnostic: {error?: string; status?: string} | null=null;
      if(!response.ok) {
        try {
          const failure=await response.json();
          const ref=failure?.tripId || failure?.TripId;
          if(typeof ref==='string' && /^[A-Za-z0-9-]{10,150}$/.test(ref)) candidateTripId=ref;
          diagnostic={};
          if(typeof failure?.error==='string' && /^[A-Za-z]{1,64}Exception$/.test(failure.error)) diagnostic.error=failure.error;
          if(typeof failure?.reason?.Status==='string' && /^\d{3}$/.test(failure.reason.Status)) diagnostic.status=failure.reason.Status;
        } catch { /* HTML/empty gateway failures still retain their HTTP status. */ }
      }
      // Logs contain metadata only, never tokens, destinations, callback secrets or raw bodies.
      await adminDb.from('little_cab_api_logs').insert({endpoint:opts.path.split('?')[0],method:opts.method,http_status:response.status,retry_count:attempt,...(diagnostic ? {response:diagnostic} : {})});
      if(response.status===401) tokenCache=null;
      if(!response.ok) throw new CourierError('COURIER_HTTP_ERROR', response.status, candidateTripId);
      return await response.json();
    } catch(error) {
      // Retry reads only for transient failures or an expired cached token.
      // Credential/configuration errors and other 4xx responses require correction.
      if(error instanceof CourierError && (
        error.code === 'COURIER_CONFIGURATION' || error.code === 'COURIER_TOKEN_FORMAT' ||
        (error.httpStatus !== undefined && error.httpStatus < 500 &&
          error.httpStatus !== 429 && !(error.httpStatus === 401 && error.code === 'COURIER_HTTP_ERROR' && !opts.token))
      )) throw error;
      if(attempt===attempts-1) throw error;
      await new Promise(resolve=>setTimeout(resolve,500));
    }
  }
  throw new Error('Courier unavailable');
}
