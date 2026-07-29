// Reusable location picker: search box (Places Autocomplete New) + draggable
// Google Map marker + "Use My Current Location". Emits a normalized
// PickedLocation. Never calls Google server APIs directly — geocoding goes
// through the `places-geocode` edge function.

import { useEffect, useRef, useState } from "react";
import { Loader2, MapPin, Navigation, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { loadGoogleMaps } from "@/lib/googleMapsLoader";

export interface PickedLocation {
  address: string;
  latitude: number;
  longitude: number;
  placeId?: string;
  accuracy?: number; // metres
  source: "GPS" | "GOOGLE" | "MANUAL";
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

const GoogleLocationPicker = ({ value, onChange, className, heightClass = "h-72" }: Props) => {
  const mapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const mapInstance = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const [loading, setLoading] = useState(true);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [searchText, setSearchText] = useState(value?.address ?? "");
  const sessionTokenRef = useRef<any>(null);

  // Reverse geocode via edge function (server-side, avoids exposing server key).
  async function reverseGeocode(lat: number, lng: number) {
    try {
      const { data } = await supabase.functions.invoke("places-geocode", {
        body: { latitude: lat, longitude: lng },
      });
      return data as Partial<PickedLocation> | null;
    } catch {
      return null;
    }
  }

  async function emit(base: Partial<PickedLocation> & { latitude: number; longitude: number; source: PickedLocation["source"] }) {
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

  function moveMarker(lat: number, lng: number) {
    if (!mapInstance.current) return;
    const pos = { lat, lng };
    if (!markerRef.current) {
      markerRef.current = new (window as any).google.maps.Marker({
        map: mapInstance.current, position: pos, draggable: true,
      });
      markerRef.current.addListener("dragend", async () => {
        const p = markerRef.current.getPosition();
        await emit({ latitude: p.lat(), longitude: p.lng(), source: "MANUAL" });
      });
    } else {
      markerRef.current.setPosition(pos);
    }
    mapInstance.current.panTo(pos);
    if (mapInstance.current.getZoom() < 14) mapInstance.current.setZoom(15);
  }

  useEffect(() => {
    let cancelled = false;
    loadGoogleMaps()
      .then(async (google) => {
        if (cancelled || !mapRef.current) return;
        const center = value?.latitude && value?.longitude
          ? { lat: value.latitude, lng: value.longitude }
          : DEFAULT_CENTER;
        mapInstance.current = new google.maps.Map(mapRef.current, {
          center, zoom: value?.latitude ? 15 : 12,
          disableDefaultUI: false, streetViewControl: false, mapTypeControl: false,
        });
        mapInstance.current.addListener("click", async (e: any) => {
          await emit({ latitude: e.latLng.lat(), longitude: e.latLng.lng(), source: "MANUAL" });
          moveMarker(e.latLng.lat(), e.latLng.lng());
        });
        if (value?.latitude && value?.longitude) {
          moveMarker(value.latitude, value.longitude);
        }
        try {
          const places = await (google.maps as any).importLibrary("places");
          sessionTokenRef.current = new places.AutocompleteSessionToken();
        } catch { /* autocomplete optional */ }
        setLoading(false);
      })
      .catch(() => setLoading(false));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSearchChange(text: string) {
    setSearchText(text);
    if (!text || text.length < 3) { setSuggestions([]); return; }
    try {
      const places = await ((window as any).google.maps as any).importLibrary("places");
      const { suggestions } = await places.AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: text,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ["ke"],
      });
      setSuggestions(suggestions ?? []);
    } catch { setSuggestions([]); }
  }

  async function pickSuggestion(sug: any) {
    try {
      const pred = sug.placePrediction;
      const place = pred.toPlace();
      await place.fetchFields({ fields: ["location", "formattedAddress", "id"] });
      const loc = place.location;
      const lat = typeof loc.lat === "function" ? loc.lat() : loc.lat;
      const lng = typeof loc.lng === "function" ? loc.lng() : loc.lng;
      moveMarker(lat, lng);
      await emit({
        latitude: lat, longitude: lng,
        address: place.formattedAddress, placeId: place.id, source: "GOOGLE",
      });
      setSuggestions([]);
    } catch (e) { console.error(e); }
  }

  function useCurrentLocation() {
    if (!navigator.geolocation) return;
    setGpsBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        moveMarker(pos.coords.latitude, pos.coords.longitude);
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

  return (
    <div className={className}>
      <div className="flex flex-col sm:flex-row gap-2 mb-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <Input
            ref={inputRef}
            value={searchText}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search address, area, or landmark"
            className="pl-9"
          />
          {suggestions.length > 0 && (
            <div className="absolute z-20 bg-white border border-gray-200 rounded-md shadow-lg mt-1 w-full max-h-72 overflow-auto">
              {suggestions.map((s, i) => {
                const p = s.placePrediction;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => pickSuggestion(s)}
                    className="w-full text-left px-3 py-2 hover:bg-orange-50 flex items-start gap-2"
                  >
                    <MapPin className="w-4 h-4 mt-0.5 text-orange-500 shrink-0" />
                    <div>
                      <div className="text-sm text-gray-900">{p?.mainText?.text ?? p?.text?.text}</div>
                      <div className="text-xs text-gray-500">{p?.secondaryText?.text}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
        <Button type="button" variant="outline" onClick={useCurrentLocation} disabled={gpsBusy}>
          {gpsBusy ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Navigation className="w-4 h-4 mr-2" />}
          Use my location
        </Button>
      </div>
      <div className={`${heightClass} w-full rounded-md overflow-hidden border border-gray-200 bg-gray-100 relative`}>
        {loading && (
          <div className="absolute inset-0 flex items-center justify-center bg-gray-50 z-10">
            <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
          </div>
        )}
        <div ref={mapRef} className="w-full h-full" />
      </div>
      <p className="text-xs text-gray-500 mt-2">
        Drag the pin or tap the map to fine-tune the exact location.
      </p>
    </div>
  );
};

export default GoogleLocationPicker;
