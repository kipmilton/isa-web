// Vendor Pickup Location — Primary dispatch point for orders.
// Handles BOTH:
// 1. Local Rider Dispatch (Nairobi & Environs via Little Cab GPS coordinates)
// 2. Countrywide & International Dispatch (Rest of Kenya & Worldwide via DHL Express postal address)
// Required during vendor onboarding and editable anytime by existing vendors.

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Copy,
  Globe2,
  Loader2,
  MapPin,
  Navigation,
  Package,
  Pencil,
  Phone,
  ShieldCheck,
  Truck,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";
import GeoapifyLocationPicker, { PickedLocation } from "@/components/location/GeoapifyLocationPicker";
import DhlPickupFields, { DhlAddress } from "@/components/admin/sections/DhlPickupFields";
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
  const [dhlAddress, setDhlAddress] = useState<DhlAddress>({});
  const [label, setLabel] = useState("Main store");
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
          setLabel(primary.label || "Main store");
          setContactName(primary.contact_name || "");
          setContactPhone(primary.contact_phone || "");
          setNotes(primary.notes || "");
          setDhlAddress(primary.dhl_address || {});
        } else {
          setEditing(true);
        }
      } catch (e: any) {
        toast({
          title: "Failed to load pickup location",
          description: e.message,
          variant: "destructive",
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [vendorId, toast]);

  const hasValidDhl = Boolean(
    current?.dhl_address &&
      current.dhl_address.county &&
      current.dhl_address.postalCode &&
      current.dhl_address.street &&
      /^\d{5}$/.test(current.dhl_address.postalCode)
  );

  const hasValidGps = Boolean(
    current?.latitude != null &&
      current?.longitude != null &&
      current?.address
  );

  function copyMapAddressToDhlStreet() {
    const sourceAddress = picked?.address || current?.address;
    if (!sourceAddress) {
      toast({
        title: "No address found",
        description: "Please select your location on the map first.",
        variant: "destructive",
      });
      return;
    }
    setDhlAddress((prev) => ({
      ...prev,
      street: sourceAddress.slice(0, 250),
    }));
    toast({
      title: "Address copied",
      description: "Map address copied to DHL street field. Please verify building or unit details.",
    });
  }

  async function handleSave() {
    // 1. Must have a local pickup location (either newly picked or existing)
    if (!picked && !current?.address) {
      toast({
        title: "Local location required",
        description: "Please search or drop a pin on the map for local courier collections.",
        variant: "destructive",
      });
      return;
    }

    // 2. Sender phone required for driver communication
    if (!contactPhone || contactPhone.trim().length < 9) {
      toast({
        title: "Sender Phone Required",
        description: "Please enter a valid sender phone number (e.g. +254 712 345 678) for couriers.",
        variant: "destructive",
      });
      return;
    }

    // 3. If DHL address is partially filled, validate required fields
    const dhlFilled = dhlAddress && Object.keys(dhlAddress).length > 0 && (
      Boolean(dhlAddress.county) ||
      Boolean(dhlAddress.city) ||
      Boolean(dhlAddress.town) ||
      Boolean(dhlAddress.postalCode) ||
      Boolean(dhlAddress.street)
    );

    if (dhlFilled) {
      if (!dhlAddress.county) {
        toast({ title: "DHL County required", description: "Please select the county for DHL pickup.", variant: "destructive" });
        return;
      }
      if (!dhlAddress.city && !dhlAddress.town) {
        toast({ title: "DHL Town required", description: "Please select or enter the town / postal hub for DHL pickup.", variant: "destructive" });
        return;
      }
      if (!dhlAddress.postalCode || !/^\d{5}$/.test(dhlAddress.postalCode.trim())) {
        toast({ title: "Valid 5-digit Postal Code required", description: "DHL requires a 5-digit postal code (e.g. 00100 for Nairobi GPO).", variant: "destructive" });
        return;
      }
      if (!dhlAddress.street || dhlAddress.street.trim().length < 3) {
        toast({ title: "DHL Street / Building required", description: "Please provide a specific street, building name or shop number.", variant: "destructive" });
        return;
      }
    }

    setSaving(true);
    try {
      const payload: any = {
        vendor_id: vendorId,
        label: label.trim() || "Main store",
        contact_name: contactName.trim() || null,
        contact_phone: contactPhone.trim() || null,
        notes: notes.trim() || null,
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
      } else if (current) {
        payload.address = current.address;
        payload.latitude = current.latitude;
        payload.longitude = current.longitude;
      }

      if (dhlFilled) {
        payload.dhl_address = {
          countryCode: "KE",
          county: dhlAddress.county!.trim(),
          city: (dhlAddress.city || dhlAddress.town || "").trim(),
          town: (dhlAddress.town || dhlAddress.city || "").trim(),
          postalCode: dhlAddress.postalCode!.trim(),
          street: dhlAddress.street!.trim(),
        };
      } else {
        payload.dhl_address = {};
      }

      const saved = current
        ? await VendorPickupService.update(current.id, payload)
        : await VendorPickupService.create(payload);

      setCurrent(saved);
      setEditing(false);
      setPicked(null);
      toast({
        title: "Pickup locations saved successfully",
        description: "Your store is ready to dispatch orders via local couriers and DHL Express.",
      });
    } catch (e: any) {
      toast({
        title: "Save failed",
        description: e.message || "Could not save pickup location",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
            Store Pickup & Dispatch Locations
          </h1>
          <p className="text-gray-600 mt-1 text-sm sm:text-base">
            Configure where couriers collect customer orders. Set your local map pin for local riders and postal details for DHL Express.
          </p>
        </div>
        {current && !editing && (
          <Button
            onClick={() => setEditing(true)}
            className="self-start sm:self-auto bg-orange-500 hover:bg-orange-600 shadow-sm"
          >
            <Pencil className="w-4 h-4 mr-2" />
            Edit Pickup Details
          </Button>
        )}
      </div>

      {/* VIEW MODE: When saved and not editing */}
      {current && !editing && (
        <div className="space-y-6">
          {/* Status summary banner */}
          {!hasValidDhl ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <h4 className="font-semibold text-amber-900 text-sm">DHL Pickup Address Not Set</h4>
                  <p className="text-xs text-amber-800 mt-0.5">
                    Customers in other counties (Nakuru, Mombasa, Kisumu, etc.) and international destinations cannot calculate shipping quotes until you set your DHL postal pickup address.
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                onClick={() => setEditing(true)}
                className="bg-amber-600 hover:bg-amber-700 text-white shrink-0"
              >
                + Set DHL Pickup
              </Button>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
              <p className="text-xs text-emerald-900">
                <span className="font-semibold">All dispatch systems active:</span> Both Local Courier (Direct Rider) and Countrywide & International (DHL Express) are configured.
              </p>
            </div>
          )}

          {/* Dual Pickup Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {/* 1. Local Rider Pickup Card */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader className="pb-3 border-b bg-gray-50/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-emerald-100 text-emerald-700 rounded-lg">
                      <Truck className="w-5 h-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold text-gray-900">
                        Local Courier Pickup
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Nairobi, Kiambu, Rongai & Environs
                      </CardDescription>
                    </div>
                  </div>
                  {hasValidGps ? (
                    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300">
                      Active
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-red-50 text-red-700 border-red-300">
                      Pending
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                <div>
                  <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                    Collection Address
                  </div>
                  <div className="text-sm font-medium text-gray-900 mt-1 flex items-start gap-1.5">
                    <MapPin className="w-4 h-4 text-orange-500 shrink-0 mt-0.5" />
                    <span>{current.address || "No address on file"}</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t">
                  <div>
                    <span className="text-gray-500">Coordinates:</span>
                    <div className="font-mono text-gray-700">
                      {typeof current.latitude === "number" && typeof current.longitude === "number"
                        ? `${current.latitude.toFixed(4)}, ${current.longitude.toFixed(4)}`
                        : "—"}
                    </div>
                  </div>
                  <div>
                    <span className="text-gray-500">County / Area:</span>
                    <div className="font-medium text-gray-700">
                      {current.county || "—"}
                    </div>
                  </div>
                </div>

                {(current as any).gps_accuracy_m != null && (
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    <Navigation className="w-3.5 h-3.5" />
                    GPS Accuracy: ±{(current as any).gps_accuracy_m} m
                  </div>
                )}
              </CardContent>
            </Card>

            {/* 2. DHL Express Pickup Card */}
            <Card className="border border-gray-200 shadow-sm">
              <CardHeader className="pb-3 border-b bg-gray-50/50">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="p-2 bg-amber-100 text-amber-800 rounded-lg">
                      <Package className="w-5 h-5" />
                    </div>
                    <div>
                      <CardTitle className="text-base font-bold text-gray-900">
                        DHL Express Pickup
                      </CardTitle>
                      <CardDescription className="text-xs">
                        Rest of Kenya & International
                      </CardDescription>
                    </div>
                  </div>
                  {hasValidDhl ? (
                    <Badge variant="outline" className="bg-amber-50 text-amber-900 border-amber-300">
                      Configured
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-gray-100 text-gray-600">
                      Not Set
                    </Badge>
                  )}
                </div>
              </CardHeader>
              <CardContent className="pt-4 space-y-3">
                {hasValidDhl ? (
                  <>
                    <div>
                      <div className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                        Registered Postal Collection
                      </div>
                      <div className="text-sm font-medium text-gray-900 mt-1 flex items-start gap-1.5">
                        <Building2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span>{current.dhl_address?.street}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-xs pt-2 border-t">
                      <div>
                        <span className="text-gray-500">County:</span>
                        <div className="font-medium text-gray-700">
                          {current.dhl_address?.county}
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500">Town / Hub:</span>
                        <div className="font-medium text-gray-700">
                          {current.dhl_address?.city || current.dhl_address?.town}
                        </div>
                      </div>
                      <div>
                        <span className="text-gray-500">Postal Code:</span>
                        <div className="font-mono font-semibold text-gray-900">
                          {current.dhl_address?.postalCode}
                        </div>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="py-4 text-center space-y-2">
                    <p className="text-xs text-muted-foreground">
                      No DHL pickup address configured. Inter-county and international quotes require a postal code.
                    </p>
                    <Button
                      size="sm"
                      variant="outline"
                      className="border-dashed border-orange-300 text-orange-600 hover:bg-orange-50"
                      onClick={() => setEditing(true)}
                    >
                      + Configure DHL Pickup Now
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          {/* 3. Sender & Handover Contact */}
          <Card className="border border-gray-200 shadow-sm">
            <CardHeader className="pb-3 border-b bg-gray-50/50">
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-gray-600" />
                <CardTitle className="text-sm font-bold text-gray-900">
                  Sender & Handover Contact
                </CardTitle>
              </div>
            </CardHeader>
            <CardContent className="pt-4 grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
              <div>
                <span className="text-xs text-muted-foreground">Store / Pickup Label</span>
                <div className="font-medium text-gray-900">{current.label || "Main store"}</div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Contact Person</span>
                <div className="font-medium text-gray-900">{current.contact_name || "—"}</div>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Driver Contact Phone</span>
                <div className="font-medium text-gray-900 flex items-center gap-1.5">
                  <Phone className="w-3.5 h-3.5 text-orange-500" />
                  {current.contact_phone || "—"}
                </div>
              </div>
              {current.notes && (
                <div className="sm:col-span-3 pt-2 border-t text-xs text-gray-600">
                  <span className="font-semibold text-gray-700">Driver Instructions: </span>
                  {current.notes}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* EDIT / ONBOARDING MODE */}
      {editing && (
        <div className="space-y-6">
          <div className="bg-orange-50/70 border border-orange-200 rounded-xl p-4">
            <h3 className="font-semibold text-orange-900 text-sm flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-orange-600" />
              {current ? "Update Store Pickup Locations" : "Set Up Store Pickup Locations"}
            </h3>
            <p className="text-xs text-orange-800 mt-1 leading-relaxed">
              We need both your local map pin and your DHL postal address so customers in Nairobi, across Kenya, and worldwide can have products delivered directly from you.
            </p>
          </div>

          {/* Section 1: Local Rider Pickup */}
          <Card className="border border-gray-200 shadow-sm overflow-hidden">
            <CardHeader className="bg-gray-50/80 border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-emerald-100 text-emerald-800 rounded-md">
                  <Truck className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold text-gray-900">
                    1. Local Courier Pickup (Nairobi & Environs)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Riders use exact GPS coordinates for same-day & 24hr deliveries.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4 space-y-3">
              <GeoapifyLocationPicker
                value={
                  picked ??
                  (current
                    ? ({
                        address: current.address,
                        latitude: current.latitude ?? undefined,
                        longitude: current.longitude ?? undefined,
                      } as any)
                    : null)
                }
                onChange={setPicked}
                heightClass="h-72"
              />
              {picked?.accuracy && picked.accuracy > 50 && (
                <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2 flex items-center gap-2">
                  <Navigation className="w-4 h-4" />
                  GPS accuracy is ±{Math.round(picked.accuracy)}m. Drag the pin to pinpoint your entrance or gate.
                </div>
              )}
            </CardContent>
          </Card>

          {/* Section 2: DHL Express Postal Pickup */}
          <Card className="border border-gray-200 shadow-sm overflow-hidden">
            <CardHeader className="bg-gray-50/80 border-b pb-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 bg-amber-100 text-amber-800 rounded-md">
                    <Globe2 className="w-4 h-4" />
                  </div>
                  <div>
                    <CardTitle className="text-base font-semibold text-gray-900">
                      2. DHL Express Pickup (Rest of Kenya & International)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      DHL requires a registered 5-digit postal code and building/street address.
                    </CardDescription>
                  </div>
                </div>
                {(picked?.address || current?.address) && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={copyMapAddressToDhlStreet}
                    className="text-xs h-8 border-orange-200 text-orange-700 hover:bg-orange-50"
                  >
                    <Copy className="w-3.5 h-3.5 mr-1.5" />
                    Copy Map Address to Street
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <DhlPickupFields
                value={dhlAddress}
                onChange={setDhlAddress}
                title="DHL Postal Pickup Information"
                description="Select your county and town/hub to automatically set the 5-digit postal code."
              />
            </CardContent>
          </Card>

          {/* Section 3: Sender Contact & Handover Details */}
          <Card className="border border-gray-200 shadow-sm">
            <CardHeader className="bg-gray-50/80 border-b pb-3">
              <div className="flex items-center gap-2">
                <div className="p-1.5 bg-blue-100 text-blue-800 rounded-md">
                  <Phone className="w-4 h-4" />
                </div>
                <div>
                  <CardTitle className="text-base font-semibold text-gray-900">
                    3. Sender & Driver Handover Contact
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Couriers call this number when arriving to collect packaged orders.
                  </CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="pt-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="label" className="text-xs font-medium text-gray-700">
                    Store / Location Label
                  </Label>
                  <Input
                    id="label"
                    value={label}
                    onChange={(e) => setLabel(e.target.value)}
                    placeholder="e.g. Main Store, CBD Branch"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="cname" className="text-xs font-medium text-gray-700">
                    Contact Person Name
                  </Label>
                  <Input
                    id="cname"
                    value={contactName}
                    onChange={(e) => setContactName(e.target.value)}
                    placeholder="Person handing parcel to driver"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="cphone" className="text-xs font-medium text-gray-700">
                    Driver Contact Phone <span className="text-red-500">*</span>
                  </Label>
                  <Input
                    id="cphone"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder="+254 712 345 678"
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="notes" className="text-xs font-medium text-gray-700">
                    Handover Notes for Couriers
                  </Label>
                  <Input
                    id="notes"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. 2nd floor, Shop G12, ring bell"
                    className="mt-1"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-3 pt-2">
            <Button
              onClick={handleSave}
              disabled={saving}
              className="bg-orange-500 hover:bg-orange-600 text-white font-medium px-6 shadow-sm"
            >
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              {current ? "Save Pickup Locations" : "Complete Pickup Setup & Continue"}
            </Button>
            {current && (
              <Button
                variant="outline"
                onClick={() => {
                  setEditing(false);
                  setPicked(null);
                  setDhlAddress(current.dhl_address || {});
                }}
              >
                Cancel
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default VendorPickupLocation;
