import { MapPin, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUserLocation } from "@/hooks/useUserLocation";

/**
 * Compact banner that surfaces the shopper's detected location and lets them refresh it.
 * Drop it into any page that benefits from location context (homepage, shop, AskMyPlug).
 */
export default function LocationBanner() {
  const { location, loading, detect } = useUserLocation();

  const label =
    location?.formatted ||
    [location?.ward, location?.constituency, location?.county].filter(Boolean).join(", ") ||
    "Detecting your location…";

  return (
    <div className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2 text-sm">
      <MapPin className="h-4 w-4 text-primary shrink-0" />
      <span className="truncate flex-1">{label}</span>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => detect()}
        disabled={loading}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Update"}
      </Button>
    </div>
  );
}
