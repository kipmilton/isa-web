import {useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
export default function RefundWallet({userId}:{userId:string}){
 const [rows,setRows]=useState<any[]>([]),[error,setError]=useState('');
 useEffect(()=>{let active=true;const load=async()=>{const {data,error}=await (supabase as any).from('return_wallet_entries').select('return_id,amount,currency,created_at').eq('customer_id',userId).order('created_at',{ascending:false});if(active){setRows(data||[]);setError(error?'Unable to load cash refund balance':'');}};void load();const timer=setInterval(()=>void load(),30000);return()=>{active=false;clearInterval(timer);};},[userId]);
 return <section className="rounded-lg border p-4 space-y-2"><h2 className="text-lg font-semibold">MyPlug cash refunds</h2>{error?<p role="alert">{error}</p>:<><p className="text-2xl font-bold">KSh {rows.reduce((n,r)=>n+Number(r.amount),0).toLocaleString()}</p><p className="text-sm text-muted-foreground">Cash credited after vendors confirm returned items received, separate from loyalty points. Contact support to arrange payout; checkout spending is not available yet.</p>{rows.map(r=><p key={r.return_id} className="text-sm">KSh {Number(r.amount).toLocaleString()} · Return {r.return_id} · {new Date(r.created_at).toLocaleDateString()}</p>)}</>}</section>;
}
