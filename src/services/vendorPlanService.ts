// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";

export interface Plan {
  id: string;
  name: string;
  slug: string;
  price_monthly: number;
  price_annually: number;
  product_limit: number;
  is_active: boolean;
  features: string[];
  created_at: string;
  updated_at: string;
}

export interface VendorSubscription {
  id: string;
  vendor_id: string;
  plan_id: string | null;
  plan_type: string;
  billing_cycle: string;
  amount_paid: number;
  status: string;
  started_at: string;
  expires_at: string | null;
  auto_renew: boolean;
  onboarded_by_admin: string | null;
  plan?: Plan;
}

export class VendorPlanService {
  static async getPlans(): Promise<Plan[]> {
    const { data, error } = await supabase
      .from('plans')
      .select('*')
      .eq('is_active', true)
      .order('price_monthly', { ascending: true });
    if (error) { console.error('Error fetching plans:', error); return []; }
    return (data || []).map(p => ({ ...p, features: Array.isArray(p.features) ? p.features : JSON.parse(p.features || '[]') }));
  }

  static async getVendorSubscription(vendorId: string): Promise<VendorSubscription | null> {
    const { data, error } = await supabase
      .from('vendor_subscriptions')
      .select('*')
      .eq('vendor_id', vendorId)
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    if (error && error.code !== 'PGRST116') { console.error('Error:', error); }
    return data || null;
  }

  static async getVendorProductCount(vendorId: string): Promise<number> {
    const { count, error } = await supabase
      .from('products')
      .select('id', { count: 'exact', head: true })
      .eq('vendor_id', vendorId);
    if (error) return 0;
    return count || 0;
  }

  static async getVendorPlanLimit(vendorId: string): Promise<{ plan: Plan | null; limit: number; currentCount: number }> {
    const sub = await this.getVendorSubscription(vendorId);
    const count = await this.getVendorProductCount(vendorId);
    
    if (!sub || sub.status !== 'active' || !sub.plan_id) {
      // Default freemium
      const plans = await this.getPlans();
      const freemium = plans.find(p => p.slug === 'freemium');
      return { plan: freemium || null, limit: 100, currentCount: count };
    }

    // Check if expired
    if (sub.expires_at && new Date(sub.expires_at) < new Date()) {
      const plans = await this.getPlans();
      const freemium = plans.find(p => p.slug === 'freemium');
      return { plan: freemium || null, limit: 100, currentCount: count };
    }

    const plans = await this.getPlans();
    const plan = plans.find(p => p.id === sub.plan_id);
    const limit = plan?.product_limit === -1 ? Infinity : (plan?.product_limit || 100);
    return { plan: plan || null, limit, currentCount: count };
  }

  static async subscribe(vendorId: string, planId: string, billingCycle: 'monthly' | 'annually', amountPaid: number) {
    const plans = await this.getPlans();
    const plan = plans.find(p => p.id === planId);
    if (!plan) throw new Error('Plan not found');

    const startDate = new Date();
    const expiresAt = new Date(startDate);
    if (billingCycle === 'monthly') expiresAt.setDate(expiresAt.getDate() + 30);
    else expiresAt.setFullYear(expiresAt.getFullYear() + 1);

    const { data, error } = await supabase
      .from('vendor_subscriptions')
      .upsert({
        vendor_id: vendorId,
        plan_id: planId,
        plan_type: plan.slug,
        billing_cycle: billingCycle,
        amount_paid: amountPaid,
        monthly_fee_usd: amountPaid / 100,
        status: 'active',
        started_at: startDate.toISOString(),
        expires_at: expiresAt.toISOString(),
        auto_renew: true,
      }, { onConflict: 'vendor_id' })
      .select();

    if (error) throw error;
    return data;
  }

  static async adminOnboardEnterprise(vendorEmail: string, amountPaid: number, billingCycle: string, startDate: string, expiryDate: string, adminId: string) {
    // Find vendor by email
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('email', vendorEmail)
      .eq('user_type', 'vendor')
      .single();

    if (!profile) throw new Error('Vendor not found with that email');

    const plans = await this.getPlans();
    const enterprisePlan = plans.find(p => p.slug === 'enterprise');
    if (!enterprisePlan) throw new Error('Enterprise plan not found');

    const { error } = await supabase
      .from('vendor_subscriptions')
      .upsert({
        vendor_id: profile.id,
        plan_id: enterprisePlan.id,
        plan_type: 'enterprise',
        billing_cycle: billingCycle,
        amount_paid: amountPaid,
        monthly_fee_usd: amountPaid / 100,
        status: 'active',
        started_at: startDate,
        expires_at: expiryDate,
        auto_renew: false,
        onboarded_by_admin: adminId,
      }, { onConflict: 'vendor_id' });

    if (error) throw error;
  }

  static async getAllSubscriptions() {
    const { data, error } = await supabase
      .from('vendor_subscriptions')
      .select(`*, profiles!vendor_subscriptions_vendor_id_fkey(first_name, last_name, email, company)`)
      .order('created_at', { ascending: false });
    if (error) { console.error('Error:', error); return []; }
    return data || [];
  }

  static async cancelSubscription(subscriptionId: string) {
    return await supabase
      .from('vendor_subscriptions')
      .update({ status: 'cancelled' })
      .eq('id', subscriptionId);
  }

  static async extendSubscription(subscriptionId: string, newExpiryDate: string) {
    return await supabase
      .from('vendor_subscriptions')
      .update({ expires_at: newExpiryDate })
      .eq('id', subscriptionId);
  }

  static async updatePlan(planId: string, updates: Partial<Plan>) {
    return await supabase
      .from('plans')
      .update(updates)
      .eq('id', planId);
  }
}
