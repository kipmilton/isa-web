// Vendor Pickup Location — single primary pickup point that gates product
// uploads. Uses the reusable GeoapifyLocationPicker. Saves lat/lng/address plus
// Google Place ID, accuracy, and source into vendor_pickup_locations.

import { useEffect, useState } from "react";
import { Loader2, MapPin, Navigation, Pencil, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import GeoapifyLocationPicker, { PickedLocation } from "@/components/location/GeoapifyLocationPicker";
import { VendorPickupService, VendorPickupLocation as PickupRow } from "@/services/vendorPickupService";

interface Props {
  vendorId: string;
}

const VendorPickupLocation = ({ vendorId }: Props) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [current, setCurrent] = useState<PickupRow | null>(null);
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<PickedLocation | null>(null);
  const [label, setLabel] = useState("Main pickup");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [notes, setNotes] = useState("");
  const { toast } = useToast();

  useEffect(() => {
    (async () => {
      try {
        const primary = await VendorPickupService.getPrimary(vendorId);
        setCurrent(primary);
        if (primary) {
          setLabel(primary.label || "Main pickup");
          setContactName(primary.contact_name || "");
          setContactPhone(primary.contact_phone || "");
          setNotes(primary.notes || "");
        } else {
          setEditing(true);
        }
      } catch (e: any) {
        toast({ title: "Failed to load pickup location", description: e.message, variant: "destructive" });
      } finally { setLoading(false); }
    })();
  }, [vendorId, toast]);

  async function handleSave() {
    if (!picked && !current) {
      toast({ title: "Choose a location", description: "Search, drop a pin, or use your current location.", variant: "destructive" });
      return;
    }
    if (!contactPhone || contactPhone.trim().length < 9) {
      toast({ title: "Sender Phone Required", description: "Please enter a valid sender contact phone number for LittleCab parcel pickup.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload: any = {
        vendor_id: vendorId,
        label,
        contact_name: contactName || null,
        contact_phone: contactPhone || null,
        notes: notes || null,
        is_primary: true,
        is_active: true,
      };
      if (picked) {
        payload.address = picked.address;
        payload.latitude = picked.latitude;
        payload.longitude = picked.longitude;
        payload.google_place_id = picked.placeId ?? null;
        payload.gps_accuracy_m = picked.accuracy ? Math.round(picked.accuracy) : null;
        payload.location_source = picked.source;
        payload.county = picked.county ?? null;
        payload.constituency = picked.constituency ?? null;
        payload.ward = picked.ward ?? null;
        payload.last_updated_at = new Date().toISOString();
      }
      const saved = current
        ? await VendorPickupService.update(current.id, payload)
        : await VendorPickupService.create(payload);
      setCurrent(saved);
      setEditing(false);
      setPicked(null);
      toast({ title: "Pickup location saved", description: "Vendors are now cleared to list products for delivery." });
    } catch (e: any) {
      toast({ title: "Save failed", description: e.message, variant: "destructive" });
    } finally { setSaving(false); }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-6 h-6 animate-spin text-orange-500" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900">Pickup Location</h1>
        <p className="text-gray-600 mt-1">
          Little Cab drivers collect every order from this address. You must set it before you can list products.
        </p>
      </div>

      {current && !editing && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0">
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldCheck className="w-5 h-5 text-green-600" /> Primary pickup point
            </CardTitle>
            <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
              <Pencil className="w-4 h-4 mr-2" /> Edit
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-start gap-2">
              <MapPin className="w-4 h-4 mt-1 text-orange-500" />
              <div>
                <div className="font-medium text-gray-900">{current.label}</div>
                <div className="text-sm text-gray-700">{current.address}</div>
                <div className="text-xs text-gray-500 mt-1">
                  {typeof current.latitude === "number" && typeof current.longitude === "number"
                    ? `${current.latitude.toFixed(5)}, ${current.longitude.toFixed(5)}`
                    : "No coordinates on file"}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {(current as any).location_source && (
                <Badge variant="secondary">Source: {(current as any).location_source}</Badge>
              )}
              {(current as any).gps_accuracy_m != null && (
                <Badge variant="secondary">±{(current as any).gps_accuracy_m} m</Badge>
              )}
              {current.county && <Badge variant="outline">{current.county}</Badge>}
            </div>
            {(current.contact_name || current.contact_phone) && (
              <div className="text-sm text-gray-600">
                Contact: {current.contact_name || "—"} · {current.contact_phone || "—"}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {editing && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">
              {current ? "Update pickup location" : "Set your pickup location"}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <GeoapifyLocationPicker
              value={picked ?? (current ? {
                address: current.address,
                latitude: current.latitude ?? undefined,
                longitude: current.longitude ?? undefined,
              } as any : null)}
              onChange={setPicked}
              heightClass="h-80"
            />
            {picked?.accuracy && picked.accuracy > 50 && (
              <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2 flex items-center gap-2">
                <Navigation className="w-4 h-4" />
                GPS accuracy is ±{Math.round(picked.accuracy)}m. Drag the pin to fine-tune.
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <Label htmlFor="label">Label</Label>
                <Input id="label" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="e.g. Main store" />
              </div>
              <div>
                <Label htmlFor="cname">Contact name</Label>
                <Input id="cname" value={contactName} onChange={(e) => setContactName(e.target.value)} placeholder="Person meeting the driver" />
              </div>
              <div>
                <Label htmlFor="cphone">Contact phone</Label>
                <Input id="cphone" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} placeholder="+2547…" />
              </div>
              <div className="sm:col-span-2">
                <Label htmlFor="notes">Notes for the driver</Label>
                <Input id="notes" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Landmark, gate, floor…" />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button onClick={handleSave} disabled={saving} className="bg-orange-500 hover:bg-orange-600">
                {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Save pickup location
              </Button>
              {current && (
                <Button variant="ghost" onClick={() => { setEditing(false); setPicked(null); }}>
                  Cancel
                </Button>
              )}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};

export default VendorPickupLocation;
