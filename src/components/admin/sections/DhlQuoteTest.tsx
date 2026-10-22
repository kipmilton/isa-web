import {useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import DhlPickupFields from './DhlPickupFields';
export default function DhlQuoteTest({vendorId}:{vendorId:string}) {
 const [open,setOpen]=useState(false),[address,setAddress]=useState<any>({}),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 return <div className="md:col-span-2 space-y-3 rounded-xl border p-4">
  <Button type="button" variant="outline" onClick={()=>setOpen(!open)}>Test DHL quotation</Button>
  {open&&<><p className="text-sm text-muted-foreground">Save the pickup address first. This checks one available product, quantity 1. No shipment or payment.</p>
   <p className="text-sm font-medium">Test destination</p><DhlPickupFields value={address} onChange={setAddress}/>
   <Button type="button" disabled={busy} onClick={async()=>{
    setBusy(true);setMessage('');
    try {
     const products=await supabase.from('products').select('id,name').eq('vendor_id',vendorId).eq('status','approved').eq('is_active',true).limit(1);
     if(products.error || !products.data?.length)throw Error('No available product for this vendor.');
     const {data,error}=await supabase.functions.invoke('dhl-quote',{body:{destination:address,items:[{product_id:products.data[0].id,quantity:1}],preview:true}});
     if(error){let body;try{body=await error.context?.json();}catch{}throw Error(body?.error || 'DHL quote service unavailable.');}
     const rates=data?.parcels?.[0]?.rates;
     if(!rates?.length)throw Error(data?.error || 'DHL returned no rates.');
     setMessage(`${products.data[0].name}: `+rates.map((r:any)=>`${r.name || r.productCode}: KSh ${r.fee.toLocaleString()}${r.sandbox?' (DHL test rate)':''}`).join('; '));
    }catch(e){setMessage(e instanceof Error?e.message:'Could not test quotation.');}finally{setBusy(false);}
   }}>{busy?'Fetching...':'Fetch test quotation'}</Button>
   {message&&<p role="status" className="text-sm">{message}</p>}
  </>}
 </div>;
}
