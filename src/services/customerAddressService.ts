// CRUD helpers for customer_addresses (customer delivery address book).
import { supabase } from "@/integrations/supabase/client";

export interface CustomerAddress {
  id: string;
  user_id: string;
  address_label?: string | null;
  address?: string | null;
  county?: string | null;
  constituency?: string | null;
  ward?: string | null;
  additional_info?: string | null;
  whatsapp_number?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  google_place_id?: string | null;
  gps_accuracy_m?: number | null;
  location_source?: "GPS" | "GOOGLE" | "GEOAPIFY" | "MANUAL" | null;
  is_default?: boolean | null;
  created_at?: string;
  updated_at?: string;
}

const table = () => (supabase as any).from("customer_addresses");

export const CustomerAddressService = {
  async list(userId: string): Promise<CustomerAddress[]> {
    const { data, error } = await table()
      .select("*")
      .eq("user_id", userId)
      .order("is_default", { ascending: false })
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []) as CustomerAddress[];
  },

  async getDefault(userId: string): Promise<CustomerAddress | null> {
    const all = await this.list(userId);
    return all.find((a) => a.is_default) ?? all[0] ?? null;
  },

  async create(payload: Partial<CustomerAddress>): Promise<CustomerAddress> {
    const { data, error } = await table().insert(payload).select().single();
    if (error) throw error;
    return data as CustomerAddress;
  },

  async update(id: string, patch: Partial<CustomerAddress>): Promise<CustomerAddress> {
    const { data, error } = await table().update(patch).eq("id", id).select().single();
    if (error) throw error;
    return data as CustomerAddress;
  },

  async remove(id: string): Promise<void> {
    const { error } = await table().delete().eq("id", id);
    if (error) throw error;
  },

  async setDefault(userId: string, id: string): Promise<void> {
    // ensure_single_default_address trigger clears the others.
    const { error } = await table().update({ is_default: true }).eq("id", id).eq("user_id", userId);
    if (error) throw error;
  },
};
