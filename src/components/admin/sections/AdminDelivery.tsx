// @ts-nocheck
import { useEffect, useMemo, useState } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Loader2, MapPin, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/integrations/supabase/client";
import DhlPickupFields from './DhlPickupFields';
import DhlQuoteTest from './DhlQuoteTest';
import {vendorPickupPayload} from '@/lib/vendorPickupPayload';
import {
  VendorPickupService,
  type VendorPickupLocation,
} from "@/services/vendorPickupService";

interface VendorInfo {
  id: string;
  display: string;
}

const empty: Partial<VendorPickupLocation> = {
  label: "Primary Pickup",
  address: "",
  county: "",
  constituency: "",
  ward: "",
  contact_name: "",
  contact_phone: "",
  notes: "",
  is_primary: true,
  is_active: true,
  dhl_address: {},
};

const AdminDelivery = () => {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveError,setSaveError]=useState('');
  const [rows, setRows] = useState<VendorPickupLocation[]>([]);
  const [vendors, setVendors] = useState<Record<string, VendorInfo>>({});
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Partial<VendorPickupLocation> | null>(null);
  const [geoLoading, setGeoLoading] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const data = await VendorPickupService.listAll();
      setRows(data);
        const { data: profiles, error:profileError } = await supabase
          .from("profiles")
          .select("id, first_name, last_name, brand_name, email")
          .eq("user_type", "vendor");
        if(profileError)throw profileError;
        const map: Record<string, VendorInfo> = {};
        (profiles ?? []).forEach((p: any) => {
          map[p.id] = {
            id: p.id,
            display:
              p.brand_name ||
              `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() ||
              p.email ||
              p.id.slice(0, 8),
          };
        });
        setVendors(map);
    } catch (e: any) {
      toast({
        title: "Could not load pickup locations",
        description: e?.message ?? "Unknown error",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    if (!search.trim()) return rows;
    const q = search.toLowerCase();
    return rows.filter((r) => {
      const vendor = vendors[r.vendor_id]?.display ?? "";
      return (
        vendor.toLowerCase().includes(q) ||
        r.label?.toLowerCase().includes(q) ||
        r.address?.toLowerCase().includes(q) ||
        r.county?.toLowerCase().includes(q)
      );
    });
  }, [rows, vendors, search]);

  async function handleGeocode() {
    if (!editing?.address) return;
    setGeoLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("geoapify-proxy", {
        body: { action: "search", address: editing.address },
      });
      if (error) throw error;
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              latitude: data?.latitude ?? prev.latitude,
              longitude: data?.longitude ?? prev.longitude,
              county: data?.county ?? prev.county,
              constituency: data?.constituency ?? prev.constituency,
              ward: data?.ward ?? prev.ward,
            }
          : prev,
      );
      toast({ title: "Address resolved" });
    } catch (e: any) {
      toast({
        title: "Could not resolve address",
        description: e?.message ?? "Unknown error",
        variant: "destructive",
      });
    } finally {
      setGeoLoading(false);
    }
  }

  async function handleSave() {
    if (!editing) return;
    setSaveError('');
    if (!editing.vendor_id) {
      toast({
        title: "Missing fields",
        description: "Choose a vendor.",
        variant: "destructive",
      });
      return;
    }
    setSaving(true);
    try {
      const payload=vendorPickupPayload(editing);
      if (editing.id) {
        await VendorPickupService.update(editing.id, payload);
      } else {
        await VendorPickupService.create(payload);
      }
      toast({ title: "Saved" });
      setEditing(null);
      await load();
    } catch (e: any) {
      setSaveError(e?.message || 'Could not save pickup location.');
      toast({
        title: "Save failed",
        description: e?.message ?? "Unknown error",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!confirm("Delete this pickup location?")) return;
    try {
      await VendorPickupService.remove(id);
      toast({ title: "Deleted" });
      load();
    } catch (e: any) {
      toast({
        title: "Delete failed",
        description: e?.message ?? "Unknown error",
        variant: "destructive",
      });
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <MapPin className="h-5 w-5" /> Vendor Pickup Locations
          </CardTitle>
          <CardDescription>
            All vendor pickup addresses live here. Couriers (Little Cab in
            production) read these to schedule pickups. Delivery fees are set
            via the <code className="font-mono">DELIVERY_FLAT_FEE_KSH</code>{" "}
            edge function secret.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-2 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search vendor, address, county…"
                className="pl-8"
              />
            </div>
            <Button onClick={() => setEditing({ ...empty })}>
              <Plus className="h-4 w-4 mr-1" /> Add pickup
            </Button>
          </div>

          {loading ? (
            <div className="py-12 flex justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-12 text-center text-muted-foreground">
              No pickup locations match your search.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Vendor</TableHead>
                    <TableHead>Label</TableHead>
                    <TableHead>Address</TableHead>
                    <TableHead>Area</TableHead>
                    <TableHead>DHL pickup</TableHead>
                    <TableHead>Coordinates</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filtered.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">
                        {vendors[r.vendor_id]?.display ?? r.vendor_id.slice(0, 8)}
                      </TableCell>
                      <TableCell>{r.label}</TableCell>
                      <TableCell className="max-w-xs truncate">{r.address}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {[r.ward, r.constituency, r.county].filter(Boolean).join(", ") || "—"}
                      </TableCell>
                      <TableCell>
                        {r.dhl_address?.postalCode ? (
                          <button
                            type="button"
                            onClick={() => setEditing(r)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-amber-50 text-amber-900 border border-amber-200 hover:bg-amber-100 transition-colors"
                            title="Click to view or edit DHL pickup address"
                          >
                            <span>📦</span>
                            <span className="truncate max-w-[140px]">{r.dhl_address.city} ({r.dhl_address.postalCode})</span>
                          </button>
                        ) : (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="h-7 text-xs border-dashed text-orange-600 border-orange-300 hover:bg-orange-50 font-medium"
                            onClick={() => setEditing(r)}
                          >
                            + Set DHL Pickup
                          </Button>
                        )}
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        {r.latitude && r.longitude
                          ? `${Number(r.latitude).toFixed(4)}, ${Number(r.longitude).toFixed(4)}`
                          : "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-1">
                          {r.is_primary && <Badge variant="default">Primary</Badge>}
                          {r.is_active ? (
                            <Badge variant="secondary">Active</Badge>
                          ) : (
                            <Badge variant="outline">Inactive</Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => setEditing(r)}
                          aria-label="Edit pickup and DHL address"
                          title="Edit pickup and DHL address"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          onClick={() => handleDelete(r.id)}
                        >
                          <Trash2 className="h-4 w-4 text-destructive" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-2xl max-h-[90dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing?.id ? "Edit pickup location" : "Add pickup location"}
            </DialogTitle>
          </DialogHeader>
          {editing && (
            <div className="space-y-4">
              {/* Basic Vendor Info */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-1">
                  <Label>Vendor</Label>
                  <select
                    className="w-full rounded-md border bg-background px-3 py-2 text-sm mt-1"
                    disabled={!!editing.id}
                    value={editing.vendor_id ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, vendor_id: e.target.value })
                    }
                  >
                    <option value="">Choose vendor</option>
                    {Object.values(vendors).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.display}
                      </option>
                    ))}
                    {editing.vendor_id && !vendors[editing.vendor_id] && (
                      <option value={editing.vendor_id}>{editing.vendor_id}</option>
                    )}
                  </select>
                </div>
                <div>
                  <Label>Label</Label>
                  <Input
                    className="mt-1"
                    placeholder="e.g. Main store"
                    value={editing.label ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, label: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label>Contact phone</Label>
                  <Input
                    className="mt-1"
                    placeholder="+254 7..."
                    value={editing.contact_phone ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, contact_phone: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* 1. Local Rider Pickup (GPS) */}
              <fieldset className="rounded-xl border border-gray-200 bg-white p-4 space-y-3 shadow-sm">
                <legend className="px-2 font-semibold text-gray-900 text-sm flex items-center gap-1.5">
                  <span>🛵</span> Local Rider Pickup (Nairobi & Environs)
                </legend>
                <p className="text-xs text-muted-foreground -mt-1">
                  Direct couriers (Little Cab) collect from these exact GPS coordinates.
                </p>
                <div className="space-y-3">
                  <div>
                    <Label className="text-xs">GPS Pickup Address</Label>
                    <div className="flex gap-2 mt-1">
                      <Input
                        value={editing.address ?? ""}
                        onChange={(e) =>
                          setEditing({ ...editing, address: e.target.value })
                        }
                        placeholder="e.g. Westlands, Nairobi"
                      />
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={handleGeocode}
                        disabled={geoLoading || !editing.address}
                      >
                        {geoLoading ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          "Resolve"
                        )}
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-xs">
                    <div>
                      <Label className="text-xs">County</Label>
                      <Input
                        className="mt-1 text-xs h-8"
                        value={editing.county ?? ""}
                        onChange={(e) =>
                          setEditing({ ...editing, county: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Constituency</Label>
                      <Input
                        className="mt-1 text-xs h-8"
                        value={editing.constituency ?? ""}
                        onChange={(e) =>
                          setEditing({ ...editing, constituency: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Ward</Label>
                      <Input
                        className="mt-1 text-xs h-8"
                        value={editing.ward ?? ""}
                        onChange={(e) =>
                          setEditing({ ...editing, ward: e.target.value })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Latitude</Label>
                      <Input
                        type="number"
                        step="0.0000001"
                        className="mt-1 text-xs h-8 font-mono"
                        value={editing.latitude ?? ""}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            latitude: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Longitude</Label>
                      <Input
                        type="number"
                        step="0.0000001"
                        className="mt-1 text-xs h-8 font-mono"
                        value={editing.longitude ?? ""}
                        onChange={(e) =>
                          setEditing({
                            ...editing,
                            longitude: e.target.value ? Number(e.target.value) : null,
                          })
                        }
                      />
                    </div>
                  </div>
                </div>
              </fieldset>

              {/* 2. DHL Express Pickup Address */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-muted-foreground font-medium">Rest of Kenya & International Shipping</span>
                  {editing.address && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-xs h-7 text-orange-600 hover:text-orange-700"
                      onClick={() => {
                        setEditing({
                          ...editing,
                          dhl_address: {
                            ...(editing.dhl_address || {}),
                            countryCode: 'KE',
                            street: (editing.address || '').slice(0, 250),
                          },
                        });
                      }}
                    >
                      Copy GPS address to DHL street
                    </Button>
                  )}
                </div>
                <DhlPickupFields
                  value={editing.dhl_address}
                  onChange={(dhl_address) => setEditing({ ...editing, dhl_address })}
                />
              </div>

              {/* 3. Notes & Switches */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                <div className="md:col-span-2">
                  <Label>Handover Notes for Couriers</Label>
                  <Textarea
                    className="mt-1 text-xs"
                    placeholder="Floor, suite, gate codes or person to ask for..."
                    value={editing.notes ?? ""}
                    onChange={(e) =>
                      setEditing({ ...editing, notes: e.target.value })
                    }
                  />
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={!!editing.is_primary}
                    onCheckedChange={(v) =>
                      setEditing({ ...editing, is_primary: v })
                    }
                  />
                  <Label>Primary pickup</Label>
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    checked={editing.is_active !== false}
                    onCheckedChange={(v) =>
                      setEditing({ ...editing, is_active: v })
                    }
                  />
                  <Label>Active</Label>
                </div>
              </div>

              {/* 4. Live Quote Test */}
              {editing.id && editing.dhl_address?.postalCode && (
                <div className="pt-2 border-t">
                  <DhlQuoteTest vendorId={editing.vendor_id!} />
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            {saveError && (
              <p role="alert" className="text-sm text-destructive mr-auto">
                {saveError}
              </p>
            )}
            <Button variant="ghost" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin mr-1" /> : null}
              Save
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default AdminDelivery;
