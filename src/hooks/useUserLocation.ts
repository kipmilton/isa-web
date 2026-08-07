// Tries browser geolocation first, falls back to stored profile location.
// Reverse-geocoding goes through the `geoapify-proxy` edge function so the
// Geoapify API key stays server-side.

import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";

export interface UserLocation {
  latitude?: number;
  longitude?: number;
  county?: string;
  constituency?: string;
  ward?: string;
  formatted?: string;
  source: "geolocation" | "profile" | "manual" | "unknown";
}

const STORAGE_KEY = "myplug.userLocation.v1";

export function useUserLocation() {
  const [location, setLocation] = useState<UserLocation | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as UserLocation) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(false);

  function persist(next: UserLocation) {
    setLocation(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore storage errors (Edge fallback handles persistence elsewhere) */
    }
  }

  async function detect() {
    setLoading(true);
    try {
      // 1. Try browser geolocation.
      if (typeof navigator !== "undefined" && navigator.geolocation) {
        const coords = await new Promise<GeolocationCoordinates | null>((resolve) => {
          navigator.geolocation.getCurrentPosition(
            (pos) => resolve(pos.coords),
            () => resolve(null),
            { timeout: 8000, maximumAge: 60_000 },
          );
        });
        if (coords) {
          let parsed: Partial<UserLocation> = {};
          try {
            const { data } = await supabase.functions.invoke("geoapify-proxy", {
              body: { action: "reverse", latitude: coords.latitude, longitude: coords.longitude },
            });
            parsed = data ?? {};
          } catch {
            /* reverse geocode optional */
          }
          const next: UserLocation = {
            latitude: coords.latitude,
            longitude: coords.longitude,
            county: parsed.county,
            constituency: parsed.constituency,
            ward: parsed.ward,
            formatted: parsed.formatted,
            source: "geolocation",
          };
          persist(next);
          return next;
        }
      }
      // 2. Fall back to profile.
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { data: profile } = await (supabase as any)
          .from("profiles")
          .select("county,constituency,ward")
          .eq("id", user.id)
          .maybeSingle();
        const p = profile as { county?: string; constituency?: string; ward?: string } | null;
        if (p?.county) {
          const next: UserLocation = {
            county: p.county,
            constituency: p.constituency || undefined,
            ward: p.ward || undefined,
            source: "profile",
          };
          persist(next);
          return next;
        }
      }
      const fallback: UserLocation = { source: "unknown" };
      persist(fallback);
      return fallback;
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!location) {
      detect();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function setManual(next: Partial<UserLocation>) {
    persist({ ...(location ?? { source: "manual" }), ...next, source: "manual" });
  }

  return { location, loading, detect, setManual };
}
