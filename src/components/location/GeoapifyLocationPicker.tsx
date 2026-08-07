// Reusable location picker powered by Geoapify.
// Search autocomplete + device location + a draggable-free static map you can
// tap to fine-tune the pin. All Geoapify calls go through the
// `geoapify-proxy` edge function so the API key stays server-side.

import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Minus, Navigation, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";

export interface PickedLocation {
  address: string;
  latitude: number;
  longitude: number;
  placeId?: string;
  accuracy?: number; // metres
  source: "GPS" | "GEOAPIFY" | "MANUAL";
  county?: string;
  constituency?: string;
  ward?: string;
}

interface Props {
  value?: Partial<PickedLocation> | null;
  onChange: (loc: PickedLocation) => void;
  className?: string;
  heightClass?: string;
}

const DEFAULT_CENTER = { lat: -1.286389, lng: 36.817223 }; // Nairobi
const MAP_W = 800;
const MAP_H = 400;

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/geoapify-proxy`;

/** Web-Mercator helpers so tapping the static map yields real coordinates. */
function pixelsToLatLng(
  px: number,
  py: number,
  center: { lat: number; lng: number },
  zoom: number,
) {
  const world = 256 * Math.pow(2, zoom);
  const sinLat = Math.sin((center.lat * Math.PI) / 180);
  const cx = ((center.lng + 180) / 360) * world;
  const cy = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * world;
  const x = cx + (px - MAP_W / 2);
  const y = cy + (py - MAP_H / 2);
  const lng = (x / world) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / world))) * 180) / Math.PI;
  return { lat, lng };
}

const GeoapifyLocationPicker = ({ value, onChange, className, heightClass = "h-72" }: Props) => {
  const [center, setCenter] = useState({
    lat: value?.latitude ?? DEFAULT_CENTER.lat,
    lng: value?.longitude ?? DEFAULT_CENTER.lng,
  });
  const [zoom, setZoom] = useState(value?.latitude ? 16 : 12);
  const [hasPin, setHasPin] = useState(!!(value?.latitude && value?.longitude));
  const [gpsBusy, setGpsBusy] = useState(false);
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [searchText, setSearchText] = useState(value?.address ?? "");
  const debounceRef = useRef<any>(null);

  async function reverseGeocode(lat: number, lng: number) {
    try {
      const { data } = await supabase.functions.invoke("geoapify-proxy", {
        body: { action: "reverse", latitude: lat, longitude: lng },
      });
      return (data ?? null) as Partial<PickedLocation> | null;
    } catch {
      return null;
    }
  }

  async function emit(
    base: Partial<PickedLocation> & { latitude: number; longitude: number; source: PickedLocation["source"] },
  ) {
    let address = base.address;
    let county = base.county, constituency = base.constituency, ward = base.ward;
    if (!address || !county) {
      const rev = await reverseGeocode(base.latitude, base.longitude);
      address = address || rev?.address || `${base.latitude.toFixed(5)}, ${base.longitude.toFixed(5)}`;
      county = county || rev?.county;
      constituency = constituency || rev?.constituency;
      ward = ward || rev?.ward;
    }
    setSearchText(address);
    setCenter({ lat: base.latitude, lng: base.longitude });
    setHasPin(true);
    onChange({
      address: address!,
      latitude: base.latitude,
      longitude: base.longitude,
      placeId: base.placeId,
      accuracy: base.accuracy,
      source: base.source,
      county, constituency, ward,
    });
  }

  // Debounced autocomplete
  function handleSearchChange(text: string) {
    setSearchText(text);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!text || text.trim().length < 3) { setSuggestions([]); return; }
    debounceRef.current = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await supabase.functions.invoke("geoapify-proxy", {
          body: { action: "autocomplete", text },
        });
        setSuggestions(data?.results ?? []);
      } catch {
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, 350);
  }

  useEffect(() => () => { if (debounceRef.current) clearTimeout(debounceRef.current); }, []);

  async function pickSuggestion(s: any) {
    setSuggestions([]);
    setZoom(17);
    await emit({
      latitude: s.latitude,
      longitude: s.longitude,
      address: s.formatted,
      placeId: s.placeId,
      county: s.county,
      constituency: s.constituency,
      ward: s.ward,
      source: "GEOAPIFY",
    });
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) return;
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        setZoom(17);
        await emit({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
          accuracy: pos.coords.accuracy,
          source: "GPS",
        });
        setGpsBusy(false);
      },
      () => setGpsBusy(false),
      { enableHighAccuracy: true, timeout: 10_000, maximumAge: 0 },
    );
  }

  async function handleMapClick(e: React.MouseEvent<HTMLDivElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * MAP_W;
    const py = ((e.clientY - rect.top) / rect.height) * MAP_H;
    const { lat, lng } = pixelsToLatLng(px, py, center, zoom);
    await emit({ latitude: lat, longitude: lng, source: "MANUAL" });
  }

  const mapSrc =
    `${FN_URL}?static=1&lat=${center.lat}&lon=${center.lng}&zoom=${zoom}&width=${MAP_W}&height=${MAP_H}`;

  return (
    <div className={className}>
      <div className="flex flex-col sm:flex-row gap-2 mb-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            value={searchText}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search address, area, or landmark"
            className="pl-9"
          />
          {searching && (
            <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-orange-500" />
          )}
          {suggestions.length > 0 && (
            <div className="absolute z-20 bg-white border border-gray-200 rounded-md shadow-lg mt-1 w-full max-h-72 overflow-auto">
              {suggestions.map((s, i) => (
                <button
                  key={s.id ?? i}
                  type="button"
                  onClick={() => pickSuggestion(s)}
                  className="w-full text-left px-3 py-2 hover:bg-orange-50 flex items-start gap-2"
                >
                  <MapPin className="w-4 h-4 mt-0.5 text-orange-500 shrink-0" />
                  <div>
                    <div className="text-sm text-gray-900">{s.label}</div>
                    <div className="text-xs text-gray-500">{s.secondary}</div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
        <Button type="button" variant="outline" onClick={useCurrentLocation} disabled={gpsBusy}>
          {gpsBusy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Navigation className="w-4 h-4 mr-2" />}
          Use my location
        </Button>
      </div>

      <div className={`${heightClass} w-full rounded-md overflow-hidden border border-gray-200 bg-gray-100 relative`}>
        <div className="absolute inset-0 cursor-crosshair" onClick={handleMapClick}>
          <img
            src={mapSrc}
            alt="Map preview"
            className="w-full h-full object-cover select-none pointer-events-none"
            draggable={false}
          />
        </div>
        <div className="absolute right-2 top-2 flex flex-col gap-1">
          <Button type="button" size="icon" variant="secondary" className="h-8 w-8"
            onClick={() => setZoom((z) => Math.min(19, z + 1))}>
            <Plus className="h-4 w-4" />
          </Button>
          <Button type="button" size="icon" variant="secondary" className="h-8 w-8"
            onClick={() => setZoom((z) => Math.max(5, z - 1))}>
            <Minus className="h-4 w-4" />
          </Button>
        </div>
      </div>
      <p className="text-xs text-gray-500 mt-2">
        {hasPin ? "Tap the map to fine-tune the exact pin position." : "Search, use your location, or tap the map to drop a pin."}
      </p>
    </div>
  );
};

export default GeoapifyLocationPicker;
