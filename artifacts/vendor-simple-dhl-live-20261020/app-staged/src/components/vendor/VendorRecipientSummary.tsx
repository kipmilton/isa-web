type VendorSummaryOrder = {
  recipient_name?: string;
  customer_name?: string;
  packaging_instructions?: string;
  packaging_guidelines?: string;
  pickup_location?: string | { address?: string; latitude?: number; longitude?: number };
};

export function VendorRecipientSummary({ order, fallbackPickup, compact=false }: {
  compact?: boolean;
  order: VendorSummaryOrder;
  fallbackPickup?: { address?: string };
}) {
  const pickup = typeof order.pickup_location === 'object' ? order.pickup_location : null;
  const address = pickup?.address || fallbackPickup?.address ||
    (pickup?.latitude != null && pickup?.longitude != null ? `${pickup.latitude}, ${pickup.longitude}` : 'Location not set');
  const packaging = order.packaging_instructions ?? order.packaging_guidelines;
  if(compact)return <div className="space-y-2 text-sm"><p><span className="text-muted-foreground">For </span>{order.recipient_name || order.customer_name || 'Customer'}</p>{packaging && <p className="rounded-xl bg-blue-50 p-3 text-blue-900 dark:bg-blue-950/30 dark:text-blue-200"><strong>Packaging: </strong>{packaging}</p>}<details className="rounded-xl border p-3"><summary className="cursor-pointer text-xs font-semibold">Pickup address</summary><p className="pt-2 text-xs text-muted-foreground">{address}</p></details></div>;
  return <div className="space-y-4">
    <div>
      <h3 className="font-semibold mb-1">Delivery recipient</h3>
      <p className="text-sm text-muted-foreground">{order.recipient_name || order.customer_name || 'Customer'}</p>
    </div>
    <div className="rounded-xl border border-orange-200 dark:border-orange-900 bg-orange-50 dark:bg-orange-950/30 p-4">
      <h3 className="font-semibold mb-1">Your pickup location</h3>
      <p className="text-sm text-orange-700 dark:text-orange-300 whitespace-pre-wrap">{address}</p>
    </div>
    {packaging && <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/30 p-4">
      <h3 className="font-semibold mb-1">Packaging instructions</h3>
      <p className="text-sm text-blue-700 dark:text-blue-300 whitespace-pre-wrap break-words">{packaging}</p>
    </div>}
    <p className="text-sm text-muted-foreground">Delivery fee: Ksh 0</p>
  </div>;
}
