import { supabase } from '@/integrations/supabase/client';
import { PickedLocation, VendorPickupLocation } from '@/types/delivery';

export const VendorPickupService = {
  async getPrimary(vendorId: string): Promise<VendorPickupLocation | null> {
    const { data, error } = await supabase
      .from('vendor_pickup_locations')
      .select('*')
      .eq('vendor_id', vendorId)
      .eq('is_active', true)
      .order('is_primary', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return (data as VendorPickupLocation) || null;
  },

  async savePrimary(
    vendorId: string,
    picked: PickedLocation,
    opts: { county: string; label?: string; contactName?: string; contactPhone?: string; notes?: string }
  ): Promise<VendorPickupLocation> {
    let phone = (opts.contactPhone || '').replace(/[\s()+-]/g, '');
    if (/^0[17]\d{8}$/.test(phone)) phone = '254' + phone.slice(1);
    if (/^[17]\d{8}$/.test(phone)) phone = '254' + phone;
    if (!/^254[17]\d{8}$/.test(phone)) {
      throw new Error('Enter a valid Kenya pickup phone, for example 0712345678 or +254712345678.');
    }
    const existing = await VendorPickupService.getPrimary(vendorId);
    const payload = {
      vendor_id: vendorId,
      label: opts.label || 'Main pickup',
      address: picked.address,
      county: opts.county,
      latitude: picked.latitude,
      longitude: picked.longitude,
      contact_name: opts.contactName || null,
      contact_phone: phone,
      notes: opts.notes || null,
      ...(picked.source === 'SAVED' && existing ? {} : {
        google_place_id: picked.placeId ?? null,
        gps_accuracy_m: picked.accuracy ?? null,
        location_source: picked.source === 'SAVED' ? 'MANUAL' : picked.source,
      }),
      is_primary: true,
      is_active: true,
      last_updated_at: new Date().toISOString(),
    };

    const query = existing
      ? supabase.from('vendor_pickup_locations').update(payload).eq('id', existing.id)
      : supabase.from('vendor_pickup_locations').insert(payload);

    const { data, error } = await query.select('*').single();
    if (error) throw error;
    return data as VendorPickupLocation;
  },
};
