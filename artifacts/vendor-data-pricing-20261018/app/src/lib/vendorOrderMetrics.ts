export const awaitingVendor = (order: any) => ['pending', 'paid', 'awaiting_vendor_acceptance'].includes(order.status);
export function vendorPeriodStart(period: string, now = new Date()): number {
  if (period === 'all') return 0;
  const local = new Date(now.getTime() + 3 * 3600000);
  let day = local.getUTCDate();
  if (period === 'week') day -= (local.getUTCDay() + 6) % 7;
  if (period === 'month') day = 1;
  return Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), day) - 3 * 3600000;
}
export function vendorOrderMetrics(orders: any[], period = 'all', now = new Date()) {
  const selected = orders.filter(o => Date.parse(o.created_at) >= vendorPeriodStart(period, now));
  const sales = selected.filter(o => !['cancelled','refunded','vendor_rejected','failed'].includes(o.status));
  return {
    totalSales: sales.reduce((sum, o) => sum + Number(o.total_amount || 0), 0),
    pendingOrders: selected.filter(awaitingVendor).length,
    productsSold: sales.reduce((sum, o) => sum + (o.items || o.order_items || []).reduce((n: number, i: any) => n + Number(i.quantity || 0), 0), 0),
    performance: selected.length ? Math.round(selected.filter(o => ['delivered','completed'].includes(o.status)).length / selected.length * 100) : null,
  };
}
