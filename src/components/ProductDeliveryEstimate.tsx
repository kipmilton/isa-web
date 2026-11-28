import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Loader2, MapPin, Truck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CustomerAddressService, type CustomerAddress } from '@/services/customerAddressService';
import { getProductDeliveryQuote } from '@/services/productDeliveryQuote';
import type { DeliveryEstimate } from '@/types/delivery';
import type { PickedLocation } from '@/components/location/GeoapifyLocationPicker';

const LocationPicker = lazy(() => import('@/components/location/GeoapifyLocationPicker'));

function fromAddress(address: CustomerAddress): PickedLocation | null {
  if (address.latitude == null || address.longitude == null) return null;
  const latitude = Number(address.latitude), longitude = Number(address.longitude);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
  return { address: address.address || `${latitude}, ${longitude}`, latitude, longitude,
    source: 'MANUAL', county: address.county || undefined,
    constituency: address.constituency || undefined, ward: address.ward || undefined };
}

export default function ProductDeliveryEstimate({ vendorId, userId }: { vendorId: string; userId?: string }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [addressId, setAddressId] = useState('');
  const [picked, setPicked] = useState<PickedLocation | null>(null);
  const [saveAddress, setSaveAddress] = useState(true);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [quote, setQuote] = useState<{ estimate: DeliveryEstimate; address: string } | null>(null);
  const addressesLoaded = useRef(false);
  const locked = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);

  const start = async () => {
    if (!userId) {
      navigate('/signin', { state: { from: location.pathname + location.search } });
      return;
    }
    setOpen(true); setError('');
    if (addressesLoaded.current || locked.current) return;
    locked.current = true; setLoadingAddresses(true);
    try {
      const saved = await CustomerAddressService.list(userId);
      if (!active.current) return;
      setAddresses(saved); addressesLoaded.current = true;
      const defaultAddress = saved.find(item => item.is_default && fromAddress(item)) || saved.find(item => fromAddress(item));
      if (defaultAddress) { setAddressId(defaultAddress.id); setPicked(fromAddress(defaultAddress)); }
    } catch {
      if (active.current) setError('Saved addresses could not be loaded. You can search for your location below.');
    } finally {
      locked.current = false;
      if (active.current) setLoadingAddresses(false);
    }
  };

  const calculate = async () => {
    if (!userId || !picked || locked.current) return;
    locked.current = true; setBusy(true); setError('');
    try {
      if (saveAddress && !addressId) {
        const saved = await CustomerAddressService.create({ user_id: userId, address_label: 'Delivery',
          address: picked.address, latitude: picked.latitude, longitude: picked.longitude,
          county: picked.county || null, constituency: picked.constituency || null, ward: picked.ward || null,
          location_source: picked.source, google_place_id: picked.placeId || null,
          gps_accuracy_m: picked.accuracy ?? null, is_default: addressesLoaded.current && addresses.length === 0 });
        if (!active.current) return;
        setAddressId(saved.id); setAddresses(previous => [...previous, saved]);
      }
      const estimate = await getProductDeliveryQuote(userId, vendorId, picked);
      if (!active.current) return;
      setQuote({ estimate, address: picked.address }); setOpen(false);
    } catch (reason) {
      if (active.current) setError(reason instanceof Error ? reason.message : 'Unable to get delivery pricing. Please try again.');
    } finally {
      locked.current = false;
      if (active.current) setBusy(false);
    }
  };

  return <>
    <div className="space-y-2 rounded-lg border border-blue-100 bg-blue-50 p-4 dark:border-blue-800 dark:bg-blue-900/20">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-lg font-semibold"><Truck className="h-5 w-5" />
          {quote ? `Delivery estimate: KSh ${quote.estimate.fee.toLocaleString('en-KE')}` : 'Delivery cost'}
        </span>
        <Button type="button" variant="outline" size="sm" onClick={() => void start()}>
          {quote ? 'Change location' : 'Get delivery cost'}
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {quote ? `To ${quote.address}. Final delivery cost is confirmed at checkout.`
          : 'Choose your delivery location to get a courier estimate from this vendor.'}
      </p>
    </div>
    <Dialog open={open} onOpenChange={next => { if (!busy) setOpen(next); }}>
      <DialogContent className="max-h-[90dvh] max-w-xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><MapPin className="h-5 w-5" />Delivery location</DialogTitle>
          <DialogDescription>Choose a saved address, search for a location, or use your current location.</DialogDescription>
        </DialogHeader>
        {loadingAddresses ? <p role="status">Loading saved addresses…</p> : open && <fieldset disabled={busy} className="min-w-0 space-y-4">
          {addresses.some(item => fromAddress(item)) && <div className="space-y-1">
            <label htmlFor="product-delivery-address" className="text-sm font-medium">Saved address</label>
            <select id="product-delivery-address" className="w-full rounded-md border bg-background p-2" value={addressId}
              onChange={event => {
                const id = event.target.value; setAddressId(id); setError('');
                setPicked(id ? fromAddress(addresses.find(item => item.id === id)!) : null);
              }}>
              <option value="">Use another location</option>
              {addresses.filter(item => fromAddress(item)).map(item => <option key={item.id} value={item.id}>{item.address_label || 'Address'}: {item.address}</option>)}
            </select>
          </div>}
          {!addressId && <Suspense fallback={<p role="status">Loading location search…</p>}>
            <LocationPicker value={picked} onChange={value => { setPicked(value); setError(''); }} heightClass="h-48" />
          </Suspense>}
          {picked && <p className="text-sm">Deliver to: {picked.address}</p>}
          {!addressId && <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={saveAddress} onChange={event => setSaveAddress(event.target.checked)} />Save this address for next time
          </label>}
          <p className="text-xs text-muted-foreground">Your location is used for pricing when you click below. This does not book a delivery.</p>
          <Button type="button" disabled={!picked || busy} onClick={() => void calculate()} className="w-full">
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}{busy ? 'Getting delivery cost…' : 'Get delivery estimate'}
          </Button>
        </fieldset>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </DialogContent>
    </Dialog>
  </>;
}
