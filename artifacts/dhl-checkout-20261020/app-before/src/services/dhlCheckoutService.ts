import { supabase } from '@/integrations/supabase/client';
import type {ShippingDestination} from '@/types/delivery';
export async function getDhlCheckoutQuote(destination:ShippingDestination,items:{product_id:string;quantity:number}[]) {
 const {data,error}=await supabase.functions.invoke('dhl-quote',{body:{destination,items}});
 if(error || !data || data.payable!==true)return null;
 if(!Array.isArray(data.parcels) || !data.parcels.length)throw Error('DHL quote unavailable');
 let total=0;const ids:string[]=[];
 for(const parcel of data.parcels){
  const rate=[...(parcel.rates || [])].sort((a,b)=>a.fee-b.fee)[0];
  if(!parcel.estimateId || !rate || rate.sandbox!==false || rate.currency!=='KES' || !Number.isFinite(rate.fee) || rate.fee<0)throw Error('DHL quote unavailable');
  total+=rate.fee;ids.push(parcel.estimateId);
 }
 return {total,ids};
}
