// Live delivery status timeline for a single order. Subscribes to the
// `deliveries` row via Supabase Realtime so the customer sees driver updates
// without refreshing.
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, Truck, User } from "lucide-react";

const STEPS: { key: string; label: string }[] = [
  { key: "awaiting_dispatch", label: "Awaiting dispatch" },
  { key: "driver_assigned", label: "Driver assigned" },
  { key: "driver_arrived", label: "Driver at pickup" },
  { key: "in_transit", label: "On the way" },
  { key: "delivered", label: "Delivered" },
];

interface Delivery {
  id: string;
  status: string;
  driver_name?: string | null;
  driver_phone?: string | null;
  vehicle_reg?: string | null;
  fee_kes?: number | null;
}

const DeliveryTracker = ({ orderId }: { orderId: string }) => {
  const [delivery, setDelivery] = useState<Delivery | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      const { data } = await (supabase as any)
        .from("deliveries")
        .select("id,status,driver_name,driver_phone,vehicle_reg,fee_kes")
        .eq("order_id", orderId)
        .maybeSingle();
      if (active) {
        setDelivery(data ?? null);
        setLoading(false);
      }
    })();

    const channel = supabase
      .channel(`delivery-${orderId}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "deliveries", filter: `order_id=eq.${orderId}` },
        (payload) => setDelivery(payload.new as Delivery),
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  if (loading || !delivery) return null;

  const failed = ["delivery_failed", "cancelled", "delivery_cancelled"].includes(delivery.status);
  const currentIndex = STEPS.findIndex((s) => s.key === delivery.status);

  return (
    <div className="mt-4 rounded-lg border bg-muted/30 p-4">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2 font-medium">
          <Truck className="w-4 h-4 text-primary" /> Delivery
        </div>
        <Badge variant={failed ? "destructive" : "secondary"}>
          {(failed ? delivery.status : STEPS[currentIndex]?.label ?? delivery.status).replace(/_/g, " ")}
        </Badge>
      </div>

      {!failed && (
        <ol className="space-y-2">
          {STEPS.map((step, i) => {
            const done = currentIndex >= i;
            return (
              <li key={step.key} className="flex items-center gap-2 text-sm">
                {done ? (
                  <CheckCircle2 className="w-4 h-4 text-primary" />
                ) : (
                  <Circle className="w-4 h-4 text-muted-foreground" />
                )}
                <span className={done ? "text-foreground" : "text-muted-foreground"}>{step.label}</span>
              </li>
            );
          })}
        </ol>
      )}

      {delivery.driver_name && (
        <div className="mt-3 flex items-center gap-2 text-sm text-muted-foreground">
          <User className="w-4 h-4" />
          <span>
            {delivery.driver_name}
            {delivery.vehicle_reg ? ` · ${delivery.vehicle_reg}` : ""}
            {delivery.driver_phone ? ` · ${delivery.driver_phone}` : ""}
          </span>
        </div>
      )}
    </div>
  );
};

export default DeliveryTracker;
