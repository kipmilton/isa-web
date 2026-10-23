import {useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
export default function AdminProductShipping({product,onSaved}:{product:any;onSaved:()=>void}){
 const [open,setOpen]=useState(false),[form,setForm]=useState<any>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const fields={weight_kg:'Packed weight (kg)',length_cm:'Packed length (cm)',width_cm:'Packed width (cm)',height_cm:'Packed height (cm)',customs_description:'Customs description (optional template)',hs_code:'HS commodity code (optional template)',manufacturer_country:'Country of manufacture (two-letter code, optional template)'};
 const save=async()=>{setBusy(true);setError('');try{
  if(!['weight_kg','length_cm','width_cm','height_cm'].every(k=>Number.isFinite(Number(form[k]))&&Number(form[k])>0))throw Error('Enter positive packed weight and dimensions.');
  const {error}=await(supabase as any).rpc('admin_product_shipping_update',{p_product_id:product.id,p_values:form});if(error)throw error;
  setOpen(false);onSaved();
 }catch(e:any){setError(e.message);}finally{setBusy(false);}};
 return <><Button size="sm" variant="outline" onClick={()=>{setForm(Object.fromEntries(Object.keys(fields).map(k=>[k,product[k]??''])));setError('');setOpen(true);}}>Edit shipping details</Button>
 <Dialog open={open} onOpenChange={value=>{if(!busy)setOpen(value);}}><DialogContent><DialogHeader><DialogTitle>Shipping — {product.name}</DialogTitle><DialogDescription>Updates future delivery quotes. Paid order snapshots remain unchanged. Customs templates can be completed during order review.</DialogDescription></DialogHeader>
 <div className="space-y-3">{Object.entries(fields).map(([key,label])=><label key={key} className="block text-sm space-y-1"><span>{label}</span><Input value={form[key]??''} type={key.endsWith('_kg')||key.endsWith('_cm')?'number':'text'} step="any" onChange={e=>setForm({...form,[key]:key==='manufacturer_country'?e.target.value.toUpperCase():e.target.value})}/></label>)}{error&&<p role="alert" className="text-red-600">{error}</p>}<Button disabled={busy} onClick={()=>void save()}>{busy?'Saving…':'Save shipping details'}</Button></div>
 </DialogContent></Dialog></>;
}
