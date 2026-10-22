export async function requireConfirmedDhlQuote(db:any,orderId:string) {
 const result=await db.from('delivery_estimates').select('courier_provider,pricing_policy').eq('order_id',orderId);
 if(result.error)throw new Error('Unable to verify shipping quote. Try again.');
 if((result.data || []).some((quote:any)=>quote.courier_provider==='dhl' && !['dhl_account_rate','dhl_admin_approved'].includes(quote.pricing_policy)))throw new Error('Request a fresh DHL shipping quote before payment.');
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
  if (!Number.isFinite(Number(order.delivery_location_lat)) || !Number.isFinite(Number(order.delivery_location_lng)) || order.delivery_location_lat == null || order.delivery_location_lng == null) throw new Error('Delivery location required');
  const quoted = new Set<string>();
  let delivery = 0;
  for (const quote of estimates) {
    if(quote.courier_provider==='dhl' && !['dhl_account_rate','dhl_admin_approved'].includes(quote.pricing_policy)) throw new Error('Request a fresh DHL shipping quote before payment.');
    if (!vendors.has(quote.vendor_id) || quoted.has(quote.vendor_id) || quote.customer_id !== order.user_id ||
      quote.currency !== 'KES' || quote.order_id !== order.id || !Number.isFinite(Number(quote.fee_kes)) || quote.fee_kes == null || Number(quote.fee_kes) < 0 ||
      quote.dropoff_lat == null || quote.dropoff_lng == null ||
      Math.abs(Number(quote.dropoff_lat) - Number(order.delivery_location_lat)) >= 0.00001 ||
      Math.abs(Number(quote.dropoff_lng) - Number(order.delivery_location_lng)) >= 0.00001) throw new Error('Delivery quote does not match this order');
    quoted.add(quote.vendor_id);
    delivery += Number(quote.fee_kes);
  }
  if (quoted.size !== vendors.size || !sameAmount(order.subtotal, subtotal) ||
    !sameAmount(order.delivery_fee, delivery) || !sameAmount(order.total_amount, subtotal + delivery)) throw new Error('Order total does not match current products and saved delivery quotes');
}
