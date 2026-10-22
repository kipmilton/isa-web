import {useCallback,useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
export default function ReturnOperations({vendor=false}:{vendor?:boolean}){
 const [rows,setRows]=useState<any[]>([]),[notes,setNotes]=useState<Record<string,string>>({}),[error,setError]=useState(''),[busy,setBusy]=useState<string|null>(null);
 const load=useCallback(async()=>{const {data,error}=await (supabase as any).rpc('return_collection_list');if(error)setError(error.message);else{setRows(data||[]);setError('');}},[]);
 useEffect(()=>{void load();const timer=setInterval(()=>void load(),30000);return()=>clearInterval(timer);},[load]);
 async function act(row:any,receipt:boolean){setBusy(row.return_id);setError('');try{
 if(!receipt&&!notes[row.return_id]?.trim())throw new Error('Please enter approval or receipt notes.');
 const {error}=await (supabase as any).rpc(receipt?'confirm_return_receipt':'approve_return_collection',{p_return_id:row.return_id,p_notes:notes[row.return_id]?.trim()||(receipt?'Vendor confirmed returned parcel received':'')});
 if(error)throw error;await load();
 }catch(e:any){setError(e.message||'Unable to update return');}finally{setBusy(null);}}
 return <section className="space-y-4"><h2 className="text-xl font-semibold">Returns and collections</h2>
 <p className="text-sm text-muted-foreground">Admin approval schedules collection from the customer to the vendor. LittleCab customers receive a pickup code; DHL returns use shipment tracking. Click Received when the parcel is in your hands to complete the return and reveal the LittleCab end code. Refunds credit the customer wallet and deduct the vendor balance at receipt.</p>
 <Button variant="outline" onClick={()=>void load()}>Refresh returns</Button>{error&&<p role="alert" className="text-red-700">{error}</p>}
 {!rows.length&&<p>No returns found.</p>}{rows.map(r=><article key={r.return_id} className="rounded-lg border p-4 space-y-3">
 <h3 className="font-semibold">{r.order_number ? r.order_number+' - ' : ''}{r.product_name||'Order item'}</h3><p className="text-sm">Return {r.return_id} · {r.return_type} · {r.status}</p><p>{r.reason}</p>{r.message&&<p>{r.message}</p>}
 <p>Collection: {r.collection_state==='not_required'?'No courier collection requested':r.collection_state||'Awaiting approval'}{r.parcel_status?' · '+r.parcel_status:''}</p>{r.last_error&&<p role="status" className="text-amber-800">{r.last_error}</p>}
 {r.refund_amount&&<p>Wallet refund: KSh {Number(r.refund_amount).toLocaleString()}</p>}{r.received_at&&<p>Receipt confirmed: {new Date(r.received_at).toLocaleString()}</p>}
 {r.tracking_reference&&<p>DHL return tracking: <a className="underline" href={'https://www.dhl.com/global-en/home/tracking.html?tracking-id='+encodeURIComponent(r.tracking_reference)} target="_blank" rel="noopener noreferrer">{r.tracking_reference}</a></p>}
 {r.end_code&&<p>Return end code: <strong>{r.end_code}</strong></p>}
 {((!vendor&&r.status==='pending')||(vendor&&['approved','completed'].includes(r.status)&&!r.received_at&&r.can_receive))&&<><Textarea aria-label={'Notes for return '+r.return_id} value={notes[r.return_id]||''} onChange={e=>setNotes({...notes,[r.return_id]:e.target.value})} placeholder={r.status==='pending'?'Approval notes':'Receipt notes (optional)'}/>
 <Button disabled={busy!==null} onClick={()=>void act(r,r.status!=='pending')}>{busy===r.return_id?'Saving…':r.status==='pending'?'Approve return and arrange collection':'Received'}</Button></>}
 </article>)}</section>;
}
