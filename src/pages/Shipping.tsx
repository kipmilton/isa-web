import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import CustomerShipments from '@/components/delivery/CustomerShipments';
export default function Shipping() {
  const [userId,setUserId]=useState<string>();
  const [loading,setLoading]=useState(true);
  const navigate=useNavigate();
  useEffect(()=>{let active=true;supabase.auth.getUser().then(({data:{user}})=>{if(active){setUserId(user?.id);setLoading(false);}}).catch(()=>{if(active)setLoading(false);});return()=>{active=false;};},[]);
  return <main className="min-h-screen bg-slate-50 px-4 py-6 dark:bg-background"><div className="mx-auto max-w-3xl space-y-6"><header className="flex items-center gap-3"><button type="button" aria-label="Back" onClick={()=>navigate(-1)} className="rounded-full border p-2"><ArrowLeft className="h-4 w-4" /></button><h1 className="text-xl font-bold">My Shipping</h1></header>{loading ? <p>Loading deliveries…</p> : userId ? <CustomerShipments userId={userId} /> : <p>Please sign in to view your deliveries.</p>}</div></main>;
}
