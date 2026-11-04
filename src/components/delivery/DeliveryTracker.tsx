// Poll only the ownership-checked customer projection. Raw delivery realtime
// rows contain rider/provider data and are restricted after the privacy rollout.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, Truck, User } from "lucide-react";
const STEPS=[{key:'awaiting_dispatch',label:'Awaiting dispatch'},{key:'driver_assigned',label:'Driver assigned'},{key:'driver_arrived',label:'Driver at pickup'},{key:'in_transit',label:'On the way'},{key:'delivered',label:'Delivered'}];
interface Delivery { id:string;status:string;driver_name?:string|null;vehicle_reg?:string|null;courier_provider?:string; }
export default function DeliveryTracker({orderId}:{orderId:string}) {
 const [deliveries,setDeliveries]=useState<Delivery[]>([]),[error,setError]=useState(false);
 useEffect(()=>{
  let active=true,pending=false;
  setDeliveries([]);setError(false);
  const load=async()=>{
   if(pending)return;pending=true;
   try {
    const result=await (supabase as any).from('customer_deliveries_safe').select('id,status,driver_name,vehicle_reg,courier_provider').eq('order_id',orderId).order('created_at',{ascending:true});
    if(result.error)throw result.error;
    if(active){setDeliveries(result.data || []);setError(false);}
   }catch{if(active)setError(true);}finally{pending=false;}
  };
  void load();const timer=window.setInterval(()=>void load(),15000);
  window.addEventListener('focus',load);window.addEventListener('myplug:delivery-updated',load);
  return()=>{active=false;window.clearInterval(timer);window.removeEventListener('focus',load);window.removeEventListener('myplug:delivery-updated',load);};
 },[orderId]);
 return <section className="space-y-3">
  {error && <p role="status" className="text-sm text-muted-foreground">Unable to refresh delivery progress. Retrying shortly.</p>}
  {deliveries.map((delivery,index)=>{
   const status=delivery.status==='picked_up'?'in_transit':delivery.status==='driver_en_route'?'driver_assigned':delivery.status;
   const failed=['delivery_failed','cancelled','delivery_cancelled'].includes(status),currentIndex=STEPS.findIndex(s=>s.key===status);
   const label=(s:typeof STEPS[number])=>delivery.courier_provider==='dhl'?(s.key==='awaiting_dispatch'?'Awaiting courier booking':s.key==='driver_assigned'?'Courier booked':s.label):s.label;
   return <div key={delivery.id} className="mt-4 rounded-lg border bg-muted/30 p-4">
    <div className="mb-3 flex items-center justify-between"><div className="flex items-center gap-2 font-medium"><Truck className="h-4 w-4 text-primary" />Delivery{deliveries.length>1?` - Parcel ${index+1}`:''}</div><Badge variant={failed?'destructive':'secondary'}>{(currentIndex>=0?label(STEPS[currentIndex]):status).replace(/_/g,' ')}</Badge></div>
    {!failed && <ol className="space-y-2">{STEPS.map((step,i)=><li key={step.key} className="flex items-center gap-2 text-sm">{currentIndex>=i?<CheckCircle2 className="h-4 w-4 text-primary" />:<Circle className="h-4 w-4 text-muted-foreground" />}<span className={currentIndex>=i?'text-foreground':'text-muted-foreground'}>{label(step)}</span></li>)}</ol>}
    {delivery.driver_name && <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground"><User className="h-4 w-4" /><span>{delivery.driver_name}{delivery.vehicle_reg?` - ${delivery.vehicle_reg}`:''}</span></div>}
   </div>;
  })}
 </section>;
}
