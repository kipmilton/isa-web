import { supabase } from '@/integrations/supabase/client';
import { CustomerAddress, PickedLocation } from '@/types/delivery';

/**
 * Customer address management.
 * Uses the `customer_addresses` table shared with the backend.
 */
export const AddressService = {
  async list(userId: string): Promise<CustomerAddress[]> {
    const { data, error } = await supabase
      .from('customer_addresses')
      .select('*')
      .eq('user_id', userId)
      .order('is_default', { ascending: false })
      .order('updated_at', { ascending: false });

    if (error) {
      console.warn('Could not load saved addresses:', error.message);
      return [];
    }
    return (data || []) as CustomerAddress[];
  },

  async getDefault(userId: string): Promise<CustomerAddress | null> {
    const { data, error } = await supabase
      .from('customer_addresses')
      .select('*')
      .eq('user_id', userId)
      .eq('is_default', true)
      .maybeSingle();

    if (error) return null;
    return (data as CustomerAddress) || null;
  },

  async create(
    userId: string,
    input: Partial<CustomerAddress> & { address_label: string; county: string }
  ): Promise<CustomerAddress> {
    const { data, error } = await supabase
      .from('customer_addresses')
      .insert({ ...input, user_id: userId })
      .select('*')
      .single();

    if (error) throw error;
    return data as CustomerAddress;
  },

  async update(id: string, patch: Partial<CustomerAddress>): Promise<CustomerAddress> {
    const { data, error } = await supabase
      .from('customer_addresses')
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq('id', id)
      .select('*')
      .single();

    if (error) throw error;
    return data as CustomerAddress;
  },

  async remove(id: string): Promise<void> {
    const { error } = await supabase.from('customer_addresses').delete().eq('id', id);
    if (error) throw error;
  },

  async setDefault(id: string): Promise<void> {
    const { error } = await supabase
      .from('customer_addresses')
      .update({ is_default: true, updated_at: new Date().toISOString() })
      .eq('id', id);
    if (error) throw error;
  },

  /** Persist a picked map/GPS location as a saved address */
  async saveFromPickedLocation(
    userId: string,
    picked: PickedLocation,
    opts: { label: string; county: string; additionalInfo?: string; whatsapp?: string; makeDefault?: boolean }
  ): Promise<CustomerAddress> {
    return AddressService.create(userId, {
      address_label: opts.label,
      county: opts.county,
      address: picked.address,
      latitude: picked.latitude,
      longitude: picked.longitude,
      google_place_id: picked.placeId ?? null,
      gps_accuracy_m: picked.accuracy ?? null,
      location_source: (['GPS', 'MANUAL', 'SAVED', 'GEOAPIFY', 'GOOGLE', 'NOMINATIM'].includes(picked.source) ? picked.source : 'MANUAL') as any,
      additional_info: opts.additionalInfo ?? null,
      whatsapp_number: opts.whatsapp ?? null,
      is_default: opts.makeDefault ?? false,
    });
  },
};

/** Convert a saved address back into the canonical picker contract */
export function addressToPickedLocation(a: CustomerAddress): PickedLocation | null {
  if (a.latitude == null || a.longitude == null) return null;
  return {
    address: a.address || [a.county, a.additional_info].filter(Boolean).join(', '),
    latitude: Number(a.latitude),
    longitude: Number(a.longitude),
    placeId: a.google_place_id || undefined,
    accuracy: a.gps_accuracy_m || undefined,
    source: 'SAVED',
  };
}
