import { supabase } from "@/integrations/supabase/client";
import { buildOfficialUrl } from "@/lib/appConfig";

export interface OrderEmailItem {
  product_name: string;
  quantity: number;
  unit_price: number;
  total_price?: number;
  product_image?: string | null;
  product_sku?: string | null;
}

export interface OrderEmailPayload {
  orderId: string;
  orderNumber: string;
  userId?: string | null;
  customerEmail?: string | null;
  customerName?: string | null;
  customerPhone?: string | null;
  deliveryAddress?: string | null;
  items: OrderEmailItem[];
  subtotalAmount?: number;
  deliveryFee?: number;
  totalAmount: number;
  currency?: string;
  createdAt?: string | Date;
}

export interface VendorOrderEmailPayload {
  vendorId: string;
  orderId: string;
  orderNumber: string;
  customerName?: string | null;
  totalAmount: number;
  items?: OrderEmailItem[];
  currency?: string;
}

export class EmailNotificationService {
  /**
   * Formats numbers into clean currency string (e.g. KES 2,500)
   */
  private static formatCurrency(amount: number, currency = 'KES'): string {
    return `${currency} ${Number(amount || 0).toLocaleString('en-KE', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
  }

  /**
   * Formats date string into readable e.g. "Sep 20, 2026, 3:45 PM"
   */
  private static formatDate(date?: string | Date): string {
    const d = date ? new Date(date) : new Date();
    return d.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  /**
   * Generates a responsive, email-client-friendly HTML table for ordered products
   */
  private static renderItemsTableHtml(items: OrderEmailItem[], currency = 'KES'): string {
    if (!items || items.length === 0) {
      return '<p style="color:#777;font-style:italic;">No items specified.</p>';
    }

    const rows = items.map((item) => {
      const itemTotal = item.total_price ?? (item.unit_price * item.quantity);
      const imgTag = item.product_image
        ? `<img src="${item.product_image}" alt="${item.product_name}" width="48" height="48" style="width:48px;height:48px;object-fit:cover;border-radius:6px;display:block;border:1px solid #eee;" />`
        : `<div style="width:48px;height:48px;background:#f3f4f6;border-radius:6px;display:flex;align-items:center;justify-content:center;color:#9ca3af;font-size:20px;line-height:48px;text-align:center;">🛍️</div>`;

      return `
        <tr style="border-bottom:1px solid #f0f0f0;">
          <td style="padding:10px 8px 10px 0;width:56px;vertical-align:middle;">
            ${imgTag}
          </td>
          <td style="padding:10px 8px;vertical-align:middle;">
            <div style="font-weight:600;color:#222;font-size:14px;line-height:1.3;">${item.product_name}</div>
            <div style="font-size:12px;color:#777;margin-top:2px;">Qty: ${item.quantity} × ${this.formatCurrency(item.unit_price, currency)}</div>
          </td>
          <td style="padding:10px 0 10px 8px;vertical-align:middle;text-align:right;font-weight:bold;color:#333;font-size:14px;">
            ${this.formatCurrency(itemTotal, currency)}
          </td>
        </tr>
      `;
    }).join('');

    return `
      <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;border-collapse:collapse;margin:8px 0;">
        <tbody>
          ${rows}
        </tbody>
      </table>
    `;
  }

  /**
   * Resolve customer email & name if missing in payload
   */
  private static async resolveCustomerInfo(payload: OrderEmailPayload): Promise<{ email: string | null; name: string }> {
    let email = payload.customerEmail || null;
    let name = payload.customerName || 'Shopper';

    if ((!email || name === 'Shopper') && payload.userId) {
      try {
        const { data: profile } = await supabase
          .from('profiles')
          .select('email, first_name, last_name')
          .eq('id', payload.userId)
          .maybeSingle();

        if (profile) {
          if (!email && profile.email) email = profile.email;
          if (name === 'Shopper' && (profile.first_name || profile.last_name)) {
            name = `${profile.first_name || ''} ${profile.last_name || ''}`.trim() || 'Shopper';
          }
        }
      } catch (err) {
        console.warn('[EmailService] Failed to lookup customer profile:', err);
      }
    }

    return { email, name };
  }

  /**
   * 1. Send Order Placed / Confirmed Email
   */
  static async sendOrderPlacedEmail(payload: OrderEmailPayload): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
    try {
      const { email, name } = await this.resolveCustomerInfo(payload);
      if (!email) {
        console.warn('[EmailService] Cannot send order placed email: No recipient email found for order #', payload.orderNumber);
        return { success: false, error: 'No recipient email' };
      }

      const currency = payload.currency || 'KES';
      const itemsHtml = this.renderItemsTableHtml(payload.items, currency);
      const trackingUrl = buildOfficialUrl('/shop');
      const formattedDate = this.formatDate(payload.createdAt);
      const deliveryAddress = payload.deliveryAddress || 'Standard Delivery Address';

      const calculatedSubtotal = payload.subtotalAmount ?? payload.items.reduce((sum, it) => sum + (it.unit_price * it.quantity), 0);
      const calculatedDelivery = payload.deliveryFee ?? Math.max(0, payload.totalAmount - calculatedSubtotal);

      const variables = {
        customer_name: name,
        order_number: payload.orderNumber,
        order_date: formattedDate,
        delivery_address: deliveryAddress,
        items_table_html: itemsHtml,
        subtotal_amount: this.formatCurrency(calculatedSubtotal, currency),
        delivery_fee: calculatedDelivery > 0 ? this.formatCurrency(calculatedDelivery, currency) : 'Free',
        total_amount: this.formatCurrency(payload.totalAmount, currency),
        tracking_url: trackingUrl,
        dedup_key: `order-${payload.orderId}-placed`,
      };

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: `Order Confirmed: #${payload.orderNumber} - MyPlug`,
          templateName: 'order_confirmed',
          variables,
          userId: payload.userId || null,
          dedupKey: `order-${payload.orderId}-placed`,
        },
      });

      if (error) {
        console.error('[EmailService] Failed to invoke send-email for order placed:', error);
        return { success: false, error: error.message };
      }

      console.log('[EmailService] Order placed email sent successfully:', data);
      return { success: true, skipped: data?.skipped };
    } catch (err: any) {
      console.error('[EmailService] Exception sending order placed email:', err);
      return { success: false, error: err?.message || 'Unknown error' };
    }
  }

  /**
   * 2. Send Order Shipped / Out For Delivery Email
   */
  static async sendOrderOutForDeliveryEmail(payload: OrderEmailPayload): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
    try {
      const { email, name } = await this.resolveCustomerInfo(payload);
      if (!email) {
        console.warn('[EmailService] Cannot send out for delivery email: No recipient email for order #', payload.orderNumber);
        return { success: false, error: 'No recipient email' };
      }

      const currency = payload.currency || 'KES';
      const itemsHtml = this.renderItemsTableHtml(payload.items, currency);
      const trackingUrl = buildOfficialUrl(`/track-order/${payload.orderId}`);
      const deliveryAddress = payload.deliveryAddress || 'Your delivery location';
      const customerPhone = payload.customerPhone || 'your registered phone number';

      const variables = {
        customer_name: name,
        order_number: payload.orderNumber,
        delivery_address: deliveryAddress,
        customer_phone: customerPhone,
        items_table_html: itemsHtml,
        tracking_url: trackingUrl,
        dedup_key: `order-${payload.orderId}-out-for-delivery`,
      };

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: `🚚 Your Order #${payload.orderNumber} is Out for Delivery! - MyPlug`,
          templateName: 'order_shipped',
          variables,
          userId: payload.userId || null,
          dedupKey: `order-${payload.orderId}-out-for-delivery`,
        },
      });

      if (error) {
        console.error('[EmailService] Failed to invoke send-email for out for delivery:', error);
        return { success: false, error: error.message };
      }

      console.log('[EmailService] Out for delivery email sent successfully:', data);
      return { success: true, skipped: data?.skipped };
    } catch (err: any) {
      console.error('[EmailService] Exception sending out for delivery email:', err);
      return { success: false, error: err?.message || 'Unknown error' };
    }
  }

  /**
   * 3. Send Order Completed / Delivered Email
   */
  static async sendOrderDeliveredEmail(payload: OrderEmailPayload): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
    try {
      const { email, name } = await this.resolveCustomerInfo(payload);
      if (!email) {
        console.warn('[EmailService] Cannot send delivered email: No recipient email for order #', payload.orderNumber);
        return { success: false, error: 'No recipient email' };
      }

      const currency = payload.currency || 'KES';
      const itemsHtml = this.renderItemsTableHtml(payload.items, currency);
      const trackingUrl = buildOfficialUrl(`/review/${payload.orderId}`);
      const deliveryAddress = payload.deliveryAddress || 'Your delivery location';

      const variables = {
        customer_name: name,
        order_number: payload.orderNumber,
        delivery_address: deliveryAddress,
        items_table_html: itemsHtml,
        tracking_url: trackingUrl,
        dedup_key: `order-${payload.orderId}-delivered`,
      };

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: `🎁 Order #${payload.orderNumber} Delivered - Thank you for shopping with MyPlug!`,
          templateName: 'order_delivered',
          variables,
          userId: payload.userId || null,
          dedupKey: `order-${payload.orderId}-delivered`,
        },
      });

      if (error) {
        console.error('[EmailService] Failed to invoke send-email for delivered order:', error);
        return { success: false, error: error.message };
      }

      console.log('[EmailService] Order delivered email sent successfully:', data);
      return { success: true, skipped: data?.skipped };
    } catch (err: any) {
      console.error('[EmailService] Exception sending delivered email:', err);
      return { success: false, error: err?.message || 'Unknown error' };
    }
  }

  /**
   * 4. Send Vendor New Order Notification Email
   */
  static async sendVendorNewOrderEmail(payload: VendorOrderEmailPayload): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('email, first_name, last_name, company, brand_name')
        .eq('id', payload.vendorId)
        .maybeSingle();

      const email = profile?.email;
      if (!email) {
        console.warn('[EmailService] Cannot send vendor new order email: No email found for vendor', payload.vendorId);
        return { success: false, error: 'No vendor email' };
      }

      const vendorName = profile?.brand_name || profile?.company || profile?.first_name || 'Vendor Partner';
      const currency = payload.currency || 'KES';
      const itemsHtml = payload.items && payload.items.length > 0 ? this.renderItemsTableHtml(payload.items, currency) : '';
      const ordersUrl = buildOfficialUrl('/vendor-dashboard?section=orders');

      const variables = {
        vendor_name: vendorName,
        customer_name: payload.customerName || undefined,
        order_number: payload.orderNumber,
        total_amount: this.formatCurrency(payload.totalAmount, currency),
        items_table_html: itemsHtml,
        orders_url: ordersUrl,
        dedup_key: `order-${payload.orderId}-vendor-${payload.vendorId}-new`,
      };

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: `🛒 New Order Received: #${payload.orderNumber} - MyPlug Vendor`,
          templateName: 'vendor_new_order',
          variables,
          userId: payload.vendorId,
          dedupKey: `order-${payload.orderId}-vendor-${payload.vendorId}-new`,
        },
      });

      if (error) {
        console.error('[EmailService] Failed to invoke send-email for vendor new order:', error);
        return { success: false, error: error.message };
      }

      console.log('[EmailService] Vendor new order email sent successfully:', data);
      return { success: true, skipped: data?.skipped };
    } catch (err: any) {
      console.error('[EmailService] Exception sending vendor new order email:', err);
      return { success: false, error: err?.message || 'Unknown error' };
    }
  }

  /**
   * 5. Send Vendor Order Completed / Payout Ready Email
   */
  static async sendVendorOrderCompletedEmail(payload: VendorOrderEmailPayload): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
    try {
      const { data: profile } = await supabase
        .from('profiles')
        .select('email, first_name, last_name, company, brand_name')
        .eq('id', payload.vendorId)
        .maybeSingle();

      const email = profile?.email;
      if (!email) {
        console.warn('[EmailService] Cannot send vendor completed email: No email for vendor', payload.vendorId);
        return { success: false, error: 'No vendor email' };
      }

      const vendorName = profile?.brand_name || profile?.company || profile?.first_name || 'Vendor Partner';
      const currency = payload.currency || 'KES';
      const walletUrl = buildOfficialUrl('/vendor-dashboard?section=wallet');

      const variables = {
        vendor_name: vendorName,
        customer_name: payload.customerName || undefined,
        order_number: payload.orderNumber,
        vendor_earnings: this.formatCurrency(payload.totalAmount, currency),
        wallet_url: walletUrl,
        dedup_key: `order-${payload.orderId}-vendor-${payload.vendorId}-completed`,
      };

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: `✅ Order #${payload.orderNumber} Completed - Earnings Credited - MyPlug`,
          templateName: 'vendor_order_completed',
          variables,
          userId: payload.vendorId,
          dedupKey: `order-${payload.orderId}-vendor-${payload.vendorId}-completed`,
        },
      });

      if (error) {
        console.error('[EmailService] Failed to invoke send-email for vendor completed:', error);
        return { success: false, error: error.message };
      }

      console.log('[EmailService] Vendor completed email sent successfully:', data);
      return { success: true, skipped: data?.skipped };
    } catch (err: any) {
      console.error('[EmailService] Exception sending vendor completed email:', err);
      return { success: false, error: err?.message || 'Unknown error' };
    }
  }

  /**
   * 6. Send Customer Welcome Email (website customer signups only)
   */
  static async sendCustomerWelcomeEmail(payload: {
    userId: string;
    email: string;
    firstName?: string | null;
  }): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
    try {
      const email = payload.email?.trim().toLowerCase();
      if (!email || !payload.userId) {
        return { success: false, error: 'Missing recipient email or userId' };
      }

      const firstName = payload.firstName?.trim() || 'there';
      const dedupKey = `customer-welcome-${payload.userId}`;

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: 'Welcome to MyPlug: 5% off all your orders this December',
          templateName: 'customer_welcome',
          variables: {
            first_name: firstName,
            dedup_key: dedupKey,
          },
          userId: payload.userId,
          dedupKey,
        },
      });

      if (error) {
        console.error('[EmailService] Failed to invoke send-email for customer welcome:', error);
        return { success: false, error: error.message };
      }

      return { success: true, skipped: data?.skipped };
    } catch (err: any) {
      console.error('[EmailService] Exception sending customer welcome email:', err);
      return { success: false, error: err?.message || 'Unknown error' };
    }
  }

  /**
   * 7. Send Vendor Welcome Email (on vendor signup)
   */
  static async sendVendorWelcomeEmail(payload: {
    userId: string;
    email: string;
    firstName?: string | null;
  }): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
    try {
      const email = payload.email?.trim().toLowerCase();
      if (!email || !payload.userId) {
        return { success: false, error: 'Missing recipient email or userId' };
      }

      const firstName = payload.firstName?.trim() || 'there';
      const dedupKey = `vendor-welcome-${payload.userId}`;

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: 'Welcome to MyPlug: Complete your vendor onboarding',
          templateName: 'vendor_welcome',
          variables: {
            first_name: firstName,
            dedup_key: dedupKey,
          },
          userId: payload.userId,
          dedupKey,
        },
      });

      if (error) {
        console.error('[EmailService] Failed to invoke send-email for vendor welcome:', error);
        return { success: false, error: error.message };
      }

      return { success: true, skipped: data?.skipped };
    } catch (err: any) {
      console.error('[EmailService] Exception sending vendor welcome email:', err);
      return { success: false, error: err?.message || 'Unknown error' };
    }
  }

  /**
   * 8. Send Vendor Approved Email (when admin approves a vendor store)
   */
  static async sendVendorApprovedEmail(payload: {
    userId: string;
    email: string;
    firstName?: string | null;
  }): Promise<{ success: boolean; skipped?: boolean; error?: string }> {
    try {
      const email = payload.email?.trim().toLowerCase();
      if (!email || !payload.userId) {
        return { success: false, error: 'Missing recipient email or userId' };
      }

      const firstName = payload.firstName?.trim() || 'there';
      const dedupKey = `vendor-approved-${payload.userId}`;

      const { data, error } = await supabase.functions.invoke('send-email', {
        body: {
          to: email,
          subject: 'Congratulations! Your MyPlug vendor store is approved',
          templateName: 'vendor_approved',
          variables: {
            first_name: firstName,
            dedup_key: dedupKey,
          },
          userId: payload.userId,
          dedupKey,
        },
      });

      if (error) {
        console.error('[EmailService] Failed to invoke send-email for vendor approved:', error);
        return { success: false, error: error.message };
      }

      return { success: true, skipped: data?.skipped };
    } catch (err: any) {
      console.error('[EmailService] Exception sending vendor approved email:', err);
      return { success: false, error: err?.message || 'Unknown error' };
    }
  }
}
