import {useEffect,useRef,useState} from 'react';
import {useVendorOrders} from '@/hooks/useVendorOrders';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';

export function ordersNeedingAcceptance(orders:any[]) {
 return orders.filter(o=>['pending','paid','awaiting_vendor_acceptance'].includes(o.status) &&
  !['verification_pending','queued','processing','submitted','needs_review','blocked','booked','pickup','rejected'].includes(o.booking_state||''));
}

export default function VendorPendingOrderPrompt({vendorId,onOpenOrders}:{vendorId:string;onOpenOrders:()=>void}) {
 const {orders,isPending,error}=useVendorOrders(vendorId);
 const [open,setOpen]=useState(false);
 const seen=useRef(new Set<string>()),owner=useRef(vendorId);
 const pending=ordersNeedingAcceptance(orders);
 const signature=pending.map(o=>o.id).sort().join(',');
 useEffect(()=>{
  if(owner.current!==vendorId){owner.current=vendorId;seen.current.clear();setOpen(false);}
  if(isPending||error)return;
  if(pending.some(o=>!seen.current.has(o.id))){pending.forEach(o=>seen.current.add(o.id));setOpen(true);}
  if(!pending.length)setOpen(false);
 },[vendorId,signature,isPending,error]);
 return <Dialog open={open&&pending.length>0} onOpenChange={setOpen}><DialogContent className="max-w-md rounded-2xl"><DialogHeader>
  <DialogTitle>{pending.length===1?'You have a new order':`${pending.length} orders need your acceptance`}</DialogTitle>
  <DialogDescription>Open Orders to review the items and accept or decline. Courier arrangements begin after you accept.</DialogDescription>
 </DialogHeader><div className="max-h-48 overflow-y-auto space-y-3">{pending.map(o=><div key={o.id} className="rounded-xl border p-3"><strong>{o.order_number}</strong><p className="text-sm">{(o.items||[]).map((i:any)=>`${i.quantity} × ${i.product_name||i.name||'Item'}`).join(', ')}</p></div>)}</div>
 <Button onClick={()=>{setOpen(false);onOpenOrders();}}>View details in Orders</Button><Button variant="outline" onClick={()=>setOpen(false)}>Later</Button>
 </DialogContent></Dialog>;
}
