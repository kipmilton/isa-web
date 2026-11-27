import { supabase } from "@/integrations/supabase/client";

export type ContactInquiryType = "customer" | "vendor";
export type ContactInquiryStatus = "new" | "contacted" | "resolved";

export interface ContactInquiry {
  id: string;
  inquiry_type: ContactInquiryType;
  name: string;
  email: string;
  phone: string;
  subject?: string | null;
  message?: string | null;
  source?: string | null;
  status: ContactInquiryStatus;
  admin_notes?: string | null;
  created_at: string;
  updated_at: string;
}

export interface CreateContactInquiryInput {
  inquiry_type: ContactInquiryType;
  name: string;
  email: string;
  phone: string;
  subject?: string;
  message?: string;
  source?: string;
}

export class ContactInquiryService {
  static async submitInquiry(
    input: CreateContactInquiryInput
  ): Promise<{ error: any }> {
    try {
      const { error } = await (supabase as any)
        .from("contact_inquiries")
        .insert([
          {
            inquiry_type: input.inquiry_type,
            name: input.name.trim(),
            email: input.email.trim(),
            phone: input.phone.trim(),
            subject: input.subject?.trim() || null,
            message: input.message?.trim() || null,
            source: input.source || "homepage",
            status: "new",
          },
        ]);

      return { error };
    } catch (error) {
      console.error("Error submitting contact inquiry:", error);
      return { error };
    }
  }

  static async getInquiries(
    type: ContactInquiryType
  ): Promise<{ data: ContactInquiry[]; error: any }> {
    try {
      const { data, error } = await (supabase as any)
        .from("contact_inquiries")
        .select("*")
        .eq("inquiry_type", type)
        .order("created_at", { ascending: false });

      return { data: (data as ContactInquiry[]) || [], error };
    } catch (error) {
      console.error("Error fetching contact inquiries:", error);
      return { data: [], error };
    }
  }

  static async getNewCount(type: ContactInquiryType): Promise<number> {
    try {
      const { count, error } = await (supabase as any)
        .from("contact_inquiries")
        .select("id", { count: "exact", head: true })
        .eq("inquiry_type", type)
        .eq("status", "new");

      if (error) return 0;
      return count || 0;
    } catch {
      return 0;
    }
  }

  static async updateInquiry(
    id: string,
    updates: { status?: ContactInquiryStatus; admin_notes?: string }
  ): Promise<{ error: any }> {
    try {
      const { error } = await (supabase as any)
        .from("contact_inquiries")
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq("id", id);

      return { error };
    } catch (error) {
      console.error("Error updating contact inquiry:", error);
      return { error };
    }
  }

  static async deleteInquiry(id: string): Promise<{ error: any }> {
    try {
      const { error } = await (supabase as any)
        .from("contact_inquiries")
        .delete()
        .eq("id", id);

      return { error };
    } catch (error) {
      console.error("Error deleting contact inquiry:", error);
      return { error };
    }
  }
}
