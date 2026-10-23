import {useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Card,CardHeader,CardTitle,CardContent} from '@/components/ui/card';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';

export default function AdminDhlCustoms(){
 const [rows,setRows]=useState<any[]>([]),[active,setActive]=useState<any>(null),[form,setForm]=useState<any>(null);
 const [info,setInfo]=useState<any>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 const call=async(body:any)=>{
  const r=await supabase.functions.invoke('dhl-customs',{body});
  if(r.error){let message=r.error.message;try{message=(await r.error.context.json()).error||message;}catch{}throw Error(message);}
  if(r.data?.error)throw Error(r.data.error);return r.data;
 };
 const load=async()=>{try{setRows((await call({action:'list'})).rows);}catch(e:any){setError(e.message);}};
 useEffect(()=>{void load();},[]);
 const open=async(row:any)=>{setError('');setNotice('');setBusy(true);try{const data=await call({action:'load',orderId:row.order_id,vendorId:row.vendor_id});setInfo(data);setForm(data.form);setActive(row);}catch(e:any){setError(e.message);}finally{setBusy(false);}};
 const save=async(action:string)=>{
  setBusy(true);setError('');try{await call({action,orderId:active.order_id,vendorId:active.vendor_id,form});setNotice(action==='approve'?'Customs approved. DHL booking is queued.':'Customs draft saved.');setActive(null);await load();}catch(e:any){setError(e.message);}finally{setBusy(false);}
 };
 const field=(label:string,value:any,change:(v:string)=>void,type='text')=><label className="block space-y-1 text-sm"><span>{label}</span><Input type={type} value={value??''} onChange={e=>change(e.target.value)}/></label>;
 const party=(key:string,title:string)=><fieldset className="space-y-3 rounded-xl border p-4"><legend className="px-2 font-semibold">{title}</legend><div className="grid gap-3 sm:grid-cols-2">
  {['name','phone','email','taxNumber'].map(k=><div key={k}>{field(({name:'Legal / business name',phone:'Phone with country code',email:'Email',taxNumber:'Tax registration number (if required)'} as any)[k],form[key]?.[k],v=>setForm({...form,[key]:{...form[key],[k]:v}}))}</div>)}
  <label className="text-sm space-y-1">Registration type<select className="block w-full rounded border p-2" value={form[key]?.taxType||'VAT'} onChange={e=>setForm({...form,[key]:{...form[key],taxType:e.target.value}})}>{['VAT','EIN','SSN','EOR','FED','STA','CNP','NID','PAS','FTN','CIC','FII','RGP','SDT'].map(type=><option key={type}>{type}</option>)}</select></label>
  {['countryCode','city','postalCode','state','street'].map(k=><div key={k}>{field(({countryCode:'Country code (e.g. KE)',city:'City',postalCode:'Postal code',state:'State / province',street:'Street address'} as any)[k],form[key]?.address?.[k],v=>setForm({...form,[key]:{...form[key],address:{...form[key]?.address,[k]:k==='countryCode'?v.toUpperCase():v}}}))}</div>)}
 </div>{key==='recipient'&&<p className="text-xs text-muted-foreground">Delivery address must match the paid order. Obtain any required destination tax registration from the customer.</p>}</fieldset>;
 return <Card><CardHeader><CardTitle>International DHL customs</CardTitle></CardHeader><CardContent className="space-y-4">
  <p className="text-sm text-muted-foreground">Vendor-accepted international orders wait here. Complete the export details, then approve the shipment and collection. Customers pay destination duties and taxes.</p>
  <Button variant="outline" disabled={busy} onClick={()=>{setError('');void load();}}>Refresh orders</Button>
  {notice&&<p role="status">{notice}</p>}{error&&!active&&<p role="alert" className="text-red-600">{error}</p>}
  {!rows.length&&<p className="text-sm">No accepted international orders awaiting customs.</p>}
  {rows.map(row=><div key={row.order_id+row.vendor_id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-3"><div><strong>{row.order_number}</strong><p className="text-sm">{row.shipping_destination?.city}, {row.shipping_destination?.countryCode} · KSh {row.fee_kes}</p><p className="text-xs text-muted-foreground">{row.booking_state==='blocked'?'Awaiting admin customs review':row.booking_state}{row.last_error&&` · ${row.last_error}`}</p></div><Button disabled={busy||['queued','processing','submitted','booked','needs_review'].includes(row.booking_state)} onClick={()=>void open(row)}>Review customs</Button></div>)}
  <Dialog open={!!active} onOpenChange={open=>{if(!open&&!busy){setActive(null);setError('');}}}><DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto"><DialogHeader><DialogTitle>Customs — {info?.orderNumber}</DialogTitle><DialogDescription>Complete accurate details for this order. The customer has paid KSh {info?.paidFee} for shipping; sale values and quantities come from their order.</DialogDescription></DialogHeader>
   {form&&<div className="space-y-5">
    {party('exporter','Vendor / exporter')}{party('recipient','Customer / recipient')}
    <div className="grid gap-3 sm:grid-cols-2">{field('Commercial invoice number',form.invoiceNumber,v=>setForm({...form,invoiceNumber:v}))}{field('Invoice date',form.invoiceDate,v=>setForm({...form,invoiceDate:v}),'date')}</div>
    {form.lines.map((line:any,index:number)=><fieldset key={line.order_item_id} className="rounded-xl border p-4 space-y-3"><legend className="font-semibold px-2">{line.name||`Item ${index+1}`}</legend><p className="text-sm">Quantity: {info.items[index]?.quantity} · Unit sale value: KSh {info.items[index]?.unit_price}</p><div className="grid gap-3 sm:grid-cols-2">
     {Object.entries({description:'Specific customs description (include material)',hsCode:'HS commodity code (6–12 digits)',manufacturerCountry:'Country of manufacture (e.g. CN)',netWeightKg:'Net weight per item (kg)',weight_kg:'Packed weight per item (kg)',length_cm:'Packed length (cm)',width_cm:'Packed width (cm)',height_cm:'Packed height (cm)'}).map(([k,label])=><div key={k}>{field(label,line[k],v=>setForm({...form,lines:form.lines.map((l:any,n:number)=>n===index?{...l,[k]:k==='manufacturerCountry'?v.toUpperCase():v}:l)}),['netWeightKg','weight_kg','length_cm','width_cm','height_cm'].includes(k)?'number':'text')}</div>)}
    </div></fieldset>)}
    <p className="text-sm">Reason for export: sale of goods. Terms: DAP — recipient pays destination duties and taxes. Changes here apply to this shipment; use Approved Products to update future quotes.</p>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={!!form.confirmed} onChange={e=>setForm({...form,confirmed:e.target.checked})}/>I have verified the classifications, manufacture countries, invoice details and any destination-specific tax IDs, permits or supporting documents required for these goods.</label>
    <label className="flex gap-2 text-sm"><input type="checkbox" checked={!!form.absorbExtraCost} onChange={e=>setForm({...form,absorbExtraCost:e.target.checked})}/>If the fresh DHL quote exceeds the paid delivery fee, MyPlug will cover the difference. The customer’s total stays unchanged.</label>
    {error&&<p role="alert" className="text-red-600">{error}</p>}
    <div className="flex flex-wrap gap-3"><Button variant="outline" disabled={busy} onClick={()=>void save('draft')}>Save draft</Button><Button disabled={busy||!form.confirmed} onClick={()=>void save('approve')}>{busy?'Saving…':'Approve customs & book DHL collection'}</Button></div>
   </div>}
  </DialogContent></Dialog>
 </CardContent></Card>;
}
