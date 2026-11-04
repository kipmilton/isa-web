import { securityGate } from "../_shared/security.ts";
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
};

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405, headers: corsHeaders });
  if (req.headers.get('authorization') !== `Bearer ${SUPABASE_SERVICE_KEY}`) return new Response('Unauthorized', { status: 401, headers: corsHeaders });

  const security = await securityGate(req, null, 'order-status-handler', corsHeaders, true);
  if (security.response) return security.response;

  try {
    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);
    const payload = await req.json();
    const oldRow = payload.old || null;
    const requested = payload.new;
    const { data: savedOrder, error: orderError } = await supabase.from('orders').select('*').eq('id', requested?.id).single();
    if (orderError) throw orderError;
    if (requested?.status === 'paid' && !['paid', 'completed'].includes(savedOrder.payment_status)) throw new Error('Payment not confirmed');
    const newRow = { ...savedOrder, status: requested?.status || savedOrder.status };
    const { data: orderItems, error: itemsError } = await supabase.from('order_items').select('*').eq('order_id', newRow.id);
    if (itemsError) throw itemsError;
    const escape = (value: unknown) => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[character]!));
    const money = (value: unknown) => `KSh ${Number(value || 0).toLocaleString('en-KE')}`;

    if (!newRow) {
      return new Response(JSON.stringify({ error: 'no_new_row' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Authoritative DB verification: prevent unauthenticated spoofed payloads
    const { data: dbOrder, error: orderErr } = await supabase
      .from('orders')
      .select('id, user_id, status, total_amount, order_number')
      .eq('id', newRow.id)
      .maybeSingle();

    if (orderErr || !dbOrder) {
      return new Response(JSON.stringify({ error: 'Order not found in database' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const prevStatus = oldRow?.status;
    const newStatus = dbOrder.status;
    const orderId = dbOrder.id;
    const customerId = dbOrder.user_id;
    const amount = dbOrder.total_amount;
    const orderNumber = dbOrder.order_number;

    // ── Helpers ──

    async function sendEmailNotification(opts: {
      to: string; subject: string; templateName: string;
      variables: Record<string, any>; userId: string; dedupKey: string;
    }) {
      try {
        const vendorMail = opts.templateName.startsWith('vendor_');
        const items = vendorMail ? orderItems.filter((item: any) => item.vendor_id === opts.userId) : orderItems;
        const total = items.reduce((sum: number, item: any) => sum + Number(item.total_price || 0), 0);
        const variables = {
          ...opts.variables, customer_name: escape(opts.variables.first_name || 'Shopper'), vendor_name: escape(opts.variables.first_name || 'Vendor'),
          order_number: escape(newRow.order_number), order_date: escape(newRow.created_at),
          delivery_address: escape(newRow.delivery_location_address || newRow.shipping_address?.street || ''),
          items_table_html: '<table>' + items.map((item: any) => `<tr><td>${escape(item.product_name)}</td><td>${item.quantity}</td><td>${money(item.total_price)}</td></tr>`).join('') + '</table>',
          subtotal_amount: money(vendorMail ? total : newRow.subtotal), total_amount: money(vendorMail ? total : newRow.total_amount),
          delivery_fee: money(newRow.delivery_fee), tracking_url: 'https://www.myplug.co.ke/my-orders', orders_url: 'https://www.myplug.co.ke/vendor',
          dedup_key: opts.dedupKey,
        };
        const { data, error } = await supabase.functions.invoke('send-email', { body: { ...opts, variables } });
        if (error || data?.error) throw error || new Error(data.error);
      } catch (e) {
        console.error('Email send error:', e);
        throw e;
      }
    }

    async function sendPushToUser(opts: {
      userId: string; title: string; body: string;
      data: Record<string, string>; type: string; dedupKey: string;
    }) {
      try {
        await supabase.functions.invoke('send-push', { body: opts });
      } catch (e) {
        console.error('Push send error:', e);
      }
    }

    // Get customer profile
    async function getCustomerProfile() {
      const { data: users, error } = await supabase.from('profiles').select('id,email,first_name').eq('id', customerId).limit(1);
      if (error) throw error;
      const user = users?.[0] || { id: customerId, first_name: 'Shopper' };
      user.email = user.email || newRow.customer_email;
      if (!user.email) throw new Error('Customer email is missing');
      return user;
    }

    // Get vendor IDs for this order
    async function getOrderVendors() {
      const { data: items, error: vendorItemsError } = await supabase
        .from('order_items')
        .select('vendor_id')
        .eq('order_id', orderId);
      
      if (vendorItemsError) throw vendorItemsError;
      if (!items?.length) throw new Error("Order has no items");
      const vendorIds = [...new Set(items.map((i: any) => i.vendor_id).filter(Boolean))];
      
      const vendors = [];
      for (const vendorId of vendorIds) {
        const { data: vendorData, error: vendorError } = await supabase.from('profiles').select('id,email,first_name').eq('id', vendorId).limit(1);
        if (vendorError || !vendorData?.[0]?.email) throw new Error('Vendor contact unavailable');
        vendors.push(vendorData[0]);
      }
      return vendors;
    }

    // Helper to send customer notifications
    const sendCustomer = async (event: string) => {
      const templates: Record<string, { template: string; subject: string; push: string }> = {
        paid: { template: 'order_confirmed', subject: `Your Order is Confirmed – Order #${orderNumber}`, push: `Your order #${orderNumber} has been confirmed! 🎉` },
        confirmed: { template: 'order_confirmed', subject: `Your Order is Being Processed – #${orderNumber}`, push: `Your order #${orderNumber} is being processed!` },
        shipped: { template: 'order_shipped', subject: `Your Order is on the Way!`, push: `Good news! Your order #${orderNumber} is on the way 🚚` },
        out_for_delivery: { template: 'order_shipped', subject: `Your Order is Out for Delivery!`, push: `Your order #${orderNumber} is out for delivery! 📦` },
        delivered: { template: 'order_delivered', subject: `Order Delivered Successfully`, push: `Your order #${orderNumber} has been delivered ✅` },
        cancelled: { template: 'order_cancelled', subject: `Order Cancelled`, push: `Your order #${orderNumber} has been cancelled ❌` },
      };

      const t = templates[event];
      if (!t) return;

      const user = await getCustomerProfile();
      if (!user) return;

      await sendEmailNotification({
        to: user.email, subject: t.subject, templateName: t.template,
        variables: { first_name: user.first_name, order_id: orderNumber, amount },
        userId: customerId, dedupKey: `${orderId}_${event}`,
      });

      await sendPushToUser({
        userId: customerId, title: t.subject, body: t.push,
        data: { order_id: String(orderId), order_number: orderNumber, screen: 'order_details' },
        type: 'transactional', dedupKey: `${orderId}_${event}`,
      });
    };

    // Helper to notify vendors
    const sendVendors = async (event: string) => {
      const vendors = await getOrderVendors();
      const customer = await getCustomerProfile();
      const customerName = customer?.first_name || 'a customer';

      const mapping: Record<string, { template: string; subject: string; push: string }> = {
        new_order: { template: 'vendor_new_order', subject: `New Order Received – #${orderNumber}`, push: `New order #${orderNumber} from ${customerName} 🛒` },
        delivered: { template: 'vendor_order_completed', subject: `Order Completed – #${orderNumber}`, push: `Order #${orderNumber} completed ✅` },
      };

      const m = mapping[event];
      if (!m) return;

      for (const vendor of vendors) {
        await sendEmailNotification({
          to: vendor.email, subject: m.subject, templateName: m.template,
          variables: { first_name: vendor.first_name, customer_first_name: customerName, order_id: orderNumber },
          userId: vendor.id, dedupKey: `${orderId}_${event}_vendor_${vendor.id}`,
        });

        await sendPushToUser({
          userId: vendor.id, title: m.subject, body: m.push,
          data: { order_id: String(orderId), order_number: orderNumber, screen: 'vendor_orders' },
          type: 'transactional', dedupKey: `${orderId}_${event}_vendor_${vendor.id}`,
        });
      }
    };

    // ── Detect status transitions ──

    // Payment confirmed → notify customer + vendors
    if (prevStatus !== 'paid' && newStatus === 'paid') {
      await sendCustomer('paid');
      await sendVendors('new_order');
    }

    // Vendor confirmed/accepted the order
    if (prevStatus !== 'confirmed' && newStatus === 'confirmed') {
      await sendCustomer('confirmed');
    }

    // Shipped or out for delivery
    if (prevStatus !== 'shipped' && newStatus === 'shipped') {
      await sendCustomer('shipped');
    }

    if (prevStatus !== 'out_for_delivery' && newStatus === 'out_for_delivery') {
      await sendCustomer('out_for_delivery');
    }

    // Delivered
    if (prevStatus !== 'delivered' && newStatus === 'delivered') {
      await sendCustomer('delivered');
      await sendVendors('delivered');
    }

    // Cancelled
    if (prevStatus !== 'cancelled' && newStatus === 'cancelled') {
      await sendCustomer('cancelled');
    }

    return new Response(JSON.stringify({ ok: true }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (e: unknown) {
    console.error('order-status-handler error:', e);
    const message = e instanceof Error ? e.message : 'Internal server error';
    return new Response(JSON.stringify({ error: message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
