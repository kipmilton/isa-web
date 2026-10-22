// CRUD helpers for vendor_pickup_locations. Admin-managed but vendor-owned.
import { supabase } from "@/integrations/supabase/client";
import {vendorPickupPayload} from '@/lib/vendorPickupPayload';

export interface VendorPickupLocation {
  id: string;
  vendor_id: string;
  label: string;
  address: string;
  county?: string | null;
  dhl_address?: {countryCode:string;county?:string;town?:string;city:string;postalCode:string;street:string};
  constituency?: string | null;
  ward?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  contact_phone?: string | null;
  contact_name?: string | null;
  notes?: string | null;
  is_primary: boolean;
  is_active: boolean;
  created_at?: string;
  updated_at?: string;
}

export const VendorPickupService = {
  async listAll(): Promise<VendorPickupLocation[]> {
    const { data, error } = await (supabase as any)
      .from("vendor_pickup_locations")
      .select("*")
      .order("vendor_id", { ascending: true })
      .order("is_primary", { ascending: false });
    if (error) throw error;
    return (data ?? []) as VendorPickupLocation[];
  },

  async listForVendor(vendorId: string): Promise<VendorPickupLocation[]> {
    const { data, error } = await (supabase as any)
      .from("vendor_pickup_locations")
      .select("*")
      .eq("vendor_id", vendorId)
      .order("is_primary", { ascending: false });
    if (error) throw error;
    return (data ?? []) as VendorPickupLocation[];
  },

  async getPrimary(vendorId: string): Promise<VendorPickupLocation | null> {
    const { data, error } = await (supabase as any)
      .from("vendor_pickup_locations")
      .select("*")
      .eq("vendor_id", vendorId)
      .eq("is_active", true)
      .order("is_primary", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return (data ?? null) as VendorPickupLocation | null;
  },

  async create(payload: Partial<VendorPickupLocation>): Promise<VendorPickupLocation> {
    const { data, error } = await (supabase as any)
      .from("vendor_pickup_locations")
      .insert(vendorPickupPayload(payload))
      .select()
      .single();
    if (error) throw error;
    return data as VendorPickupLocation;
  },

  async update(id: string, patch: Partial<VendorPickupLocation>): Promise<VendorPickupLocation> {
    const { data, error } = await (supabase as any)
      .from("vendor_pickup_locations")
      .update(vendorPickupPayload(patch,false))
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data as VendorPickupLocation;
  },

  async remove(id: string): Promise<void> {
    const { error } = await (supabase as any)
      .from("vendor_pickup_locations")
      .delete()
      .eq("id", id);
    if (error) throw error;
  },
};
