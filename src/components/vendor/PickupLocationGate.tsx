// Blocks product listing UI until the vendor has an active pickup location.
// Uses the vendor_has_pickup_location RPC for a single source of truth.

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";

interface Props {
  vendorId: string;
  onGoToPickup: () => void;
  children: React.ReactNode;
}

const PickupLocationGate = ({ vendorId, onGoToPickup, children }: Props) => {
  const [checking, setChecking] = useState(true);
  const [hasPickup, setHasPickup] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const { data, error } = await (supabase as any).rpc("vendor_has_pickup_location", { _vendor_id: vendorId });
        if (error) throw error;
        setHasPickup(Boolean(data));
      } catch {
        setHasPickup(false);
      } finally { setChecking(false); }
    })();
  }, [vendorId]);

  if (checking) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
      </div>
    );
  }
  if (!hasPickup) {
    return (
      <div className="max-w-2xl mx-auto mt-6 border border-orange-200 bg-orange-50 rounded-lg p-6 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-orange-100 text-orange-600 mb-3">
          <MapPin className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-semibold text-gray-900 mb-2">Set your pickup location first</h2>
        <p className="text-gray-700 mb-4">
          Little Cab drivers need one confirmed pickup point before you can list products or accept orders.
        </p>
        <Button onClick={onGoToPickup} className="bg-orange-500 hover:bg-orange-600">
          <AlertTriangle className="w-4 h-4 mr-2" />
          Set pickup location
        </Button>
      </div>
    );
  }
  return <>{children}</>;
};

export default PickupLocationGate;
