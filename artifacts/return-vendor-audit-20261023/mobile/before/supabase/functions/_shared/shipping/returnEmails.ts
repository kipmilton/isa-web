export async function processReturnEmail(db:any) {
 const check=(r:any)=>{if(r.error)throw Error('Return email data unavailable');return r.data;};
 const job=check(await db.rpc('claim_return_email'))?.[0];if(!job)return;
 const save=async(patch:any)=>check(await db.from('return_email_jobs').update({...patch,updated_at:new Date().toISOString()}).eq('id',job.id).eq('status','processing'));
 try {
  const r=check(await db.from('return_requests').select('id,order_id,user_id,status').eq('id',job.return_id).single());
  const c=check(await db.from('return_collections').select('courier_provider,state,trip_id,start_code,received_at').eq('return_id',r.id).maybeSingle());
  const wallet=job.kind==='refunded'?check(await db.from('return_wallet_entries').select('amount,currency').eq('return_id',r.id).maybeSingle()):null;
  if((job.kind==='approved'&&!['approved','completed'].includes(r.status)) || (job.kind==='pickup'&&(!['approved','completed'].includes(r.status)||c?.courier_provider!=='little_cab'||c.state!=='booked'||c.received_at||!/^\d{4}$/.test(c.start_code||''))) || (job.kind==='refunded'&&!wallet)){
   await save({status:'skipped',last_error:'Return notification no longer applies'});return;
  }
  const order=check(await db.from('orders').select('order_number,customer_email').eq('id',r.order_id).single());
  const customer=check(await db.from('profiles').select('email').eq('id',r.user_id).single());
  const to=customer.email||order.customer_email;if(!to)throw Error('Customer email unavailable');
  const escape=(v:any)=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
  const templates:any={approved:['return_approved','Your return was approved'],pickup:['return_pickup_code','Your return pickup code'],refunded:['return_refunded','Your return wallet refund']};
  const [templateName,title]=templates[job.kind];
  const sent=await db.functions.invoke('website-send-email',{body:{to,userId:r.user_id,templateName,subject:`${title} — ${order.order_number}`,
   dedupKey:`return:${r.id}:${job.kind}`,variables:{order_number:escape(order.order_number),return_id:escape(r.id),
    ...(job.kind==='pickup'?{start_code:escape(c.start_code)}:{}),...(wallet?{amount:escape(Number(wallet.amount).toLocaleString('en-KE')),currency:escape(wallet.currency)}:{})}}});
  if(sent.error||sent.data?.error||(!sent.data?.ok&&!sent.data?.skipped))throw Error('Return email submission failed');
  await save({status:'sent',last_error:null});
 }catch {
  await save({status:'failed',last_error:'Customer return email failed. Check email configuration and retry.',next_attempt_at:new Date(Date.now()+300000).toISOString()});
 }
}
