import {useCallback,useEffect,useState} from 'react';
import {supabase} from '@/integrations/supabase/client';
import {Button} from '@/components/ui/button';
import {Textarea} from '@/components/ui/textarea';
export default function ReturnOperations({vendor=false}:{vendor?:boolean}){
 const [rows,setRows]=useState<any[]>([]),[notes,setNotes]=useState<Record<string,string>>({}),[error,setError]=useState(''),[busy,setBusy]=useState<string|null>(null);
 const load=useCallback(async()=>{const {data,error}=await (supabase as any).rpc('return_collection_list');if(error)setError(error.message);else{setRows(data||[]);setError('');}},[]);
 useEffect(()=>{void load();const timer=setInterval(()=>void load(),30000);return()=>clearInterval(timer);},[load]);
 async function act(row:any,receipt:boolean){setBusy(row.return_id);setError('');try{
 if(!notes[row.return_id]?.trim())throw new Error('Please enter approval or receipt notes.');
 const {error}=await (supabase as any).rpc(receipt?'confirm_return_receipt':'approve_return_collection',{p_return_id:row.return_id,p_notes:notes[row.return_id]});
 if(error)throw error;await load();
 }catch(e:any){setError(e.message||'Unable to update return');}finally{setBusy(null);}}
 return <section className="space-y-4"><h2 className="text-xl font-semibold">Returns and collections</h2>
 <p className="text-sm text-muted-foreground">Approval schedules collection from the customer back to your vendor location. Refund returns credit the purchased item amount to the customer’s MyPlug cash wallet and deduct the same amount from the vendor balance. Confirm receipt after courier delivery.</p>
 <Button variant="outline" onClick={()=>void load()}>Refresh returns</Button>{error&&<p role="alert" className="text-red-700">{error}</p>}
 {!rows.length&&<p>No returns found.</p>}{rows.map(r=><article key={r.return_id} className="rounded-lg border p-4 space-y-3">
 <h3 className="font-semibold">{r.product_name||'Order item'}</h3><p className="text-sm">Return {r.return_id} · {r.return_type} · {r.status}</p><p>{r.reason}</p>{r.message&&<p>{r.message}</p>}
 <p>Collection: {r.collection_state||'Awaiting approval'}{r.parcel_status?' · '+r.parcel_status:''}</p>{r.last_error&&<p role="status" className="text-amber-800">{r.last_error}</p>}
 {r.refund_amount&&<p>Wallet refund: KSh {Number(r.refund_amount).toLocaleString()}</p>}{r.received_at&&<p>Receipt confirmed: {new Date(r.received_at).toLocaleString()}</p>}
 {(r.status==='pending'||(r.status==='approved'&&r.collection_state==='delivered'))&&<><Textarea aria-label={'Notes for return '+r.return_id} value={notes[r.return_id]||''} onChange={e=>setNotes({...notes,[r.return_id]:e.target.value})} placeholder="Approval or receipt notes"/>
 <Button disabled={busy!==null} onClick={()=>void act(r,r.status==='approved')}>{busy===r.return_id?'Saving…':r.status==='pending'?(vendor?'Accept return and arrange collection':'Approve return and arrange collection'):'Confirm returned parcel received'}</Button></>}
 </article>)}</section>;
}
