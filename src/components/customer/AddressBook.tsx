// Customer delivery address book. Uses the shared GeoapifyLocationPicker so every
// saved address carries precise coordinates for Little Cab dispatch.
import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { MapPin, Plus, Star, Trash2, Pencil, Loader2 } from "lucide-react";
import GeoapifyLocationPicker, { PickedLocation } from "@/components/location/GeoapifyLocationPicker";
import { CustomerAddressService, CustomerAddress } from "@/services/customerAddressService";
import { useToast } from "@/hooks/use-toast";

const LABEL_PRESETS = ["Home", "Work", "Favourite", "Other"];

interface Props {
  userId: string;
}

const AddressBook = ({ userId }: Props) => {
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<CustomerAddress | null>(null);
  const [label, setLabel] = useState("Home");
  const [extra, setExtra] = useState("");
  const [picked, setPicked] = useState<PickedLocation | null>(null);
  const { toast } = useToast();

  const load = async () => {
    try {
      setAddresses(await CustomerAddressService.list(userId));
    } catch (e: any) {
      toast({ title: "Could not load addresses", description: e?.message, variant: "destructive" });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userId) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const startNew = () => {
    setEditing(null);
    setLabel("Home");
    setExtra("");
    setPicked(null);
    setOpen(true);
  };

  const startEdit = (a: CustomerAddress) => {
    setEditing(a);
    setLabel(a.address_label || "Home");
    setExtra(a.additional_info || "");
    setPicked(
      a.latitude && a.longitude
        ? {
            address: a.address || "",
            latitude: Number(a.latitude),
            longitude: Number(a.longitude),
            source: (a.location_source as any) || "MANUAL",
            county: a.county || undefined,
            constituency: a.constituency || undefined,
            ward: a.ward || undefined,
          }
        : null,
    );
    setOpen(true);
  };

  const save = async () => {
    if (!picked) {
      toast({ title: "Pick a location", description: "Search or drop a pin for this address.", variant: "destructive" });
      return;
    }
    setSaving(true);
    try {
      const payload: Partial<CustomerAddress> = {
        user_id: userId,
        address_label: label,
        address: picked.address,
        county: picked.county ?? null,
        constituency: picked.constituency ?? null,
        ward: picked.ward ?? null,
        latitude: picked.latitude,
        longitude: picked.longitude,
        google_place_id: picked.placeId ?? null,
        gps_accuracy_m: picked.accuracy ?? null,
        location_source: picked.source,
        additional_info: extra || null,
        is_default: editing ? editing.is_default : addresses.length === 0,
      };
      if (editing) await CustomerAddressService.update(editing.id, payload);
      else await CustomerAddressService.create(payload);
      toast({ title: editing ? "Address updated" : "Address saved" });
      setOpen(false);
      await load();
    } catch (e: any) {
      toast({ title: "Save failed", description: e?.message, variant: "destructive" });
    } finally {
      setSaving(false);
    }
  };

  const remove = async (a: CustomerAddress) => {
    try {
      await CustomerAddressService.remove(a.id);
      await load();
    } catch (e: any) {
      toast({ title: "Delete failed", description: e?.message, variant: "destructive" });
    }
  };

  const makeDefault = async (a: CustomerAddress) => {
    try {
      await CustomerAddressService.setDefault(userId, a.id);
      await load();
    } catch (e: any) {
      toast({ title: "Update failed", description: e?.message, variant: "destructive" });
    }
  };

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="flex items-center gap-2">
          <MapPin className="w-5 h-5 text-primary" />
          Delivery Addresses
        </CardTitle>
        <Button size="sm" onClick={startNew}>
          <Plus className="w-4 h-4 mr-1" /> Add
        </Button>
      </CardHeader>
      <CardContent className="space-y-3">
        {loading ? (
          <div className="space-y-2">
            {[0, 1].map((i) => (
              <div key={i} className="h-20 rounded-lg bg-muted animate-pulse" />
            ))}
          </div>
        ) : addresses.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <MapPin className="w-10 h-10 mx-auto mb-3 opacity-40" />
            <p className="text-sm">No saved addresses yet. Add one for faster checkout.</p>
          </div>
        ) : (
          addresses.map((a) => (
            <div key={a.id} className="flex items-start justify-between gap-3 rounded-lg border p-4">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-medium">{a.address_label || "Address"}</span>
                  {a.is_default && <Badge variant="secondary">Default</Badge>}
                </div>
                <p className="text-sm text-muted-foreground truncate">{a.address}</p>
                {a.additional_info && <p className="text-xs text-muted-foreground mt-1">{a.additional_info}</p>}
              </div>
              <div className="flex items-center gap-1 shrink-0">
                {!a.is_default && (
                  <Button size="icon" variant="ghost" onClick={() => makeDefault(a)} title="Set as default">
                    <Star className="w-4 h-4" />
                  </Button>
                )}
                <Button size="icon" variant="ghost" onClick={() => startEdit(a)} title="Edit">
                  <Pencil className="w-4 h-4" />
                </Button>
                <Button size="icon" variant="ghost" onClick={() => remove(a)} title="Delete">
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            </div>
          ))
        )}
      </CardContent>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing ? "Edit address" : "Add delivery address"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label>Label</Label>
              <div className="flex flex-wrap gap-2 mt-2">
                {LABEL_PRESETS.map((p) => (
                  <Button key={p} type="button" size="sm" variant={label === p ? "default" : "outline"} onClick={() => setLabel(p)}>
                    {p}
                  </Button>
                ))}
              </div>
              {label === "Other" && (
                <Input className="mt-2" placeholder="Custom label" onChange={(e) => setLabel(e.target.value)} />
              )}
            </div>
            <div>
              <Label>Location</Label>
              <GeoapifyLocationPicker value={picked} onChange={setPicked} className="mt-2" />
            </div>
            <div>
              <Label htmlFor="extra">Delivery notes (optional)</Label>
              <Textarea id="extra" value={extra} onChange={(e) => setExtra(e.target.value)} placeholder="Gate colour, floor, landmark…" rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button onClick={save} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Save address
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default AddressBook;
