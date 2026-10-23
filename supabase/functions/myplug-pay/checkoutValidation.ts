export async function requireConfirmedDhlQuote(db:any,orderId:string) {
 const result=await db.from('delivery_estimates').select('*').eq('order_id',orderId);
 if(result.error)throw new Error('Unable to verify shipping quote. Try again.');
 if((result.data || []).some((quote:any)=>quote.courier_provider==='dhl' && !['dhl_account_rate','dhl_admin_approved'].includes(quote.pricing_policy)))throw new Error('Request a fresh DHL shipping quote before payment.');
 if((result.data || []).some((quote:any)=>quote.courier_provider==='dhl' && quote.pricing_policy==='dhl_account_rate' && (!quote.dhl_quote?.productCode || quote.dhl_quote.sandbox!==false)))throw new Error('Request a fresh production DHL shipping quote before payment.');
 if((result.data || []).some((q:any)=>q.courier_provider==='dhl' && q.dhl_quote?.productCode)) {
  const [order,items]=await Promise.all([db.from('orders').select('*').eq('id',orderId).single(),db.from('order_items').select('*').eq('order_id',orderId)]);
  if(order.error || items.error || !order.data)throw new Error('Unable to verify DHL order');
  const products=await db.from('products').select('id,price,currency,status,is_active,banned,stock_quantity,vendor_id').in('id',items.data.map((i:any)=>i.product_id));
  if(products.error)throw new Error('Unable to verify DHL products');
  validateCheckout(order.data,items.data,products.data || [],result.data);
 }
}
export function validateCheckout(order: any, items: any[], products: any[], estimates: any[]) {
  if (!items.length || String(order.currency || '').toUpperCase() !== 'KES') throw new Error('Invalid order');
  const catalog = new Map(products.map(product => [product.id, product]));
  const vendors = new Set<string>();
  const quantities = new Map<string, number>();
  let subtotal = 0;
  const sameAmount = (a: unknown, b: unknown) => Number.isFinite(Number(a)) && Number.isFinite(Number(b)) && Math.abs(Number(a) - Number(b)) < 0.01;
  for (const item of items) {
    const product = catalog.get(item.product_id);
    if (!product || product.status !== 'approved' || product.is_active !== true || product.banned || !product.vendor_id ||
      !Number.isInteger(item.quantity) || item.quantity < 1 || Number(product.price) <= 0 ||
      !sameAmount(item.unit_price, product.price) || item.vendor_id !== product.vendor_id ||
      !sameAmount(item.total_price, Number(product.price) * item.quantity) ||
      (product.currency && product.currency !== 'KES')) throw new Error('A product changed or is unavailable. Refresh your cart before payment.');
    quantities.set(product.id, (quantities.get(product.id) || 0) + item.quantity);
    if (product.stock_quantity == null || quantities.get(product.id)! > Number(product.stock_quantity)) throw new Error('A product no longer has enough stock. Refresh your cart.');
    subtotal += Number(product.price) * item.quantity;
    vendors.add(product.vendor_id);
  }
  if (order.fulfillment_method === 'pickup') {
    if (!sameAmount(order.subtotal, subtotal) || !sameAmount(order.delivery_fee, 0) || !sameAmount(order.total_amount, subtotal)) throw new Error('Pickup total does not match current products');
    return;
  }
  const postalOnly=estimates.length>0 && estimates.every(q=>q.courier_provider==='dhl');
  if (!postalOnly && (!Number.isFinite(Number(order.delivery_location_lat)) || !Number.isFinite(Number(order.delivery_location_lng)) || order.delivery_location_lat == null || order.delivery_location_lng == null)) throw new Error('Delivery location required');
  const quoted = new Set<string>();
  let delivery = 0;
  for (const quote of estimates) {
    if(quote.courier_provider==='dhl') {
      const destination=quote.shipping_destination || {},saved=order.delivery_destination || {};
      if(destination.countryCode!=='KE' && (quote.dhl_quote?.customsReviewRequired!==true || quote.dhl_quote?.dutiesPayer!=='recipient'))throw new Error('Refresh your international DHL quote for admin customs review.');
      if(!destination.countryCode || !destination.street || !['countryCode','city','town','postalCode','street','state'].every(k=>(destination[k] || '')===(saved[k] || '')))throw new Error('DHL postal destination changed. Refresh shipping quote.');
      if(quote.pricing_policy==='dhl_account_rate') {
        const data=quote.dhl_quote;
        if(data?.sandbox!==false || !data.expiresAt || Date.parse(data.expiresAt)<=Date.now())throw new Error('Refresh your DHL quote.');
        const vendorItems=items.filter(i=>i.vendor_id===quote.vendor_id);
        if(!Array.isArray(data.items) || data.items.length!==vendorItems.length || vendorItems.some(i=>!data.items.some((q:any)=>q.product?.id===i.product_id && q.quantity===i.quantity)))throw new Error('Cart changed. Refresh your DHL quote.');
        if(data.items.some((item:any)=>['weight_kg','length_cm','width_cm','height_cm'].some(key=>!Number.isFinite(Number(item.product?.[key])) || Number(item.product[key])<=0)))throw new Error('The vendor must add packed parcel weight and dimensions before DHL checkout.');
      }
    }
    if(quote.courier_provider==='dhl' && !['dhl_account_rate','dhl_admin_approved'].includes(quote.pricing_policy)) throw new Error('Request a fresh DHL shipping quote before payment.');
    if (!vendors.has(quote.vendor_id) || quoted.has(quote.vendor_id) || quote.customer_id !== order.user_id ||
      quote.currency !== 'KES' || quote.order_id !== order.id || !Number.isFinite(Number(quote.fee_kes)) || quote.fee_kes == null || Number(quote.fee_kes) < 0 ||
      (quote.courier_provider!=='dhl' && (quote.dropoff_lat == null || quote.dropoff_lng == null ||
      Math.abs(Number(quote.dropoff_lat) - Number(order.delivery_location_lat)) >= 0.00001 ||
      Math.abs(Number(quote.dropoff_lng) - Number(order.delivery_location_lng)) >= 0.00001))) throw new Error('Delivery quote does not match this order');
    quoted.add(quote.vendor_id);
    delivery += Number(quote.fee_kes);
  }
  if (quoted.size !== vendors.size || !sameAmount(order.subtotal, subtotal) ||
    !sameAmount(order.delivery_fee, delivery) || !sameAmount(order.total_amount, subtotal + delivery)) throw new Error('Order total does not match current products and saved delivery quotes');
}
