export async function processReturnEmail(db:any) {
 const check=(r:any)=>{if(r.error)throw Error('Return email data unavailable');return r.data;};
 const job=check(await db.rpc('claim_return_email'))?.[0];if(!job)return;
 const save=async(patch:any)=>check(await db.from('return_email_jobs').update({...patch,updated_at:new Date().toISOString()}).eq('id',job.id).eq('status','processing'));
 try {
  const r=check(await db.from('return_requests').select('id,order_id,user_id,status').eq('id',job.return_id).single());
  const c=check(await db.from('return_collections').select('courier_provider,state,trip_id,start_code,received_at').eq('return_id',r.id).maybeSingle());
  if(job.kind!=='pickup' || !['approved','completed'].includes(r.status)||c?.courier_provider!=='little_cab'||c.state!=='booked'||c.received_at||!/^\d{4}$/.test(c.start_code||'')){
   await save({status:'skipped',last_error:'Return notification no longer applies'});return;
  }
  const order=check(await db.from('orders').select('order_number,customer_email').eq('id',r.order_id).single());
  const customer=check(await db.from('profiles').select('email').eq('id',r.user_id).single());
  const to=customer.email||order.customer_email;if(!to)throw Error('Customer email unavailable');
  const escape=(v:any)=>String(v??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));
  const sent=await db.functions.invoke('website-send-email',{body:{to,userId:r.user_id,templateName:'return_pickup_code',subject:`Your return pickup code — ${order.order_number}`,
   dedupKey:`return:${r.id}:${job.kind}`,variables:{order_number:escape(order.order_number),return_id:escape(r.id),
    start_code:escape(c.start_code)}}});
  if(sent.error||sent.data?.error||(!sent.data?.ok&&!sent.data?.skipped))throw Error('Return email submission failed');
  await save({status:'sent',last_error:null});
 }catch {
  await save({status:'failed',last_error:'Customer return email failed. Check email configuration and retry.',next_attempt_at:new Date(Date.now()+300000).toISOString()});
 }
}
