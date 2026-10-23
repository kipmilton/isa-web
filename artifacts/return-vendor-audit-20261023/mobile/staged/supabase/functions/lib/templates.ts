// Email templates bundled directly as TypeScript modules to guarantee bundling on Supabase edge functions

export const TEMPLATES: Record<string, string> = {
  'return_pickup_code': `<h2>Your return pickup is booked</h2><p>Order {{ order_number }}</p><p>Give this start code to the LittleCab rider only when handing over your returned item:</p><p style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#FF6A00">{{ start_code }}</p><p>You can also find this code in your return details. The vendor confirms receipt at the other end.</p>`,
  'vendor_rider_assigned': `<h2>Your rider is assigned</h2><p>Order {{ order_number }}</p><p>{{ rider_name }} | {{ rider_phone }} | {{ vehicle_reg }}</p><p>Give this pickup code to the rider when handing over the package:</p><p style="font-size:36px;font-weight:bold;letter-spacing:8px;color:#FF6A00">{{ start_code }}</p><p>View the latest rider details in your vendor orders.</p>`,
  'customer_rider_on_way': `<h2>Your order is on its way</h2><p>Order {{ order_number }}</p><p>Rider: {{ rider_name }} | {{ rider_phone }} | {{ vehicle_reg }}</p><p>Your rider will call when they arrive. Check your items, then open My Orders or My Shipping and tap <strong>Get rider code</strong>.</p><p>Need help? Call 0782009417.</p>`,
  'base': `<div style="max-width:600px;margin:auto;font-family:Arial,sans-serif;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #eee;box-shadow:0 2px 8px rgba(0,0,0,0.05);">

  <!-- Header -->
  <div style="background:#FF8C00;padding:24px 20px;text-align:center;color:#fff;">
    <h1 style="margin:0;font-size:26px;letter-spacing:1px;font-weight:bold;">MyPlug</h1>
    <p style="margin:4px 0 0 0;font-size:12px;opacity:0.95;letter-spacing:0.5px;">Shop Through Chat Kenya</p>
  </div>

  <!-- Body -->
  <div style="padding:32px 24px;color:#333;line-height:1.6;">
    {{ body_html }}
    
    <p style="margin-top:30px;color:#555;">
      Regards,<br>
      <strong style="color:#222;">MyPlug Team</strong>
    </p>
  </div>

  <!-- Footer -->
  <div style="background:#f8f9fa;padding:24px 20px;text-align:center;font-size:13px;color:#666;border-top:1px solid #edf0f2;">

    <p style="margin:0 0 6px 0;font-weight:600;color:#444;">Visit our website:</p>
    <p style="margin:0 0 16px 0;"><a href="https://myplug.co.ke" style="color:#FF8C00;text-decoration:none;font-weight:bold;">https://myplug.co.ke</a></p>

    <p style="margin:0 0 6px 0;font-weight:600;color:#444;">Follow us:</p>
    <p style="margin:0 0 20px 0;">
      <a href="https://www.tiktok.com/@myplug.co.ke?" style="margin:0 8px;color:#FF8C00;text-decoration:none;">TikTok</a> |
      <a href="https://www.instagram.com/myplug.co.ke/" style="margin:0 8px;color:#FF8C00;text-decoration:none;">Instagram</a> |
      <a href="https://www.youtube.com/@MyPlug-Shop-Through-Chat" style="margin:0 8px;color:#FF8C00;text-decoration:none;">YouTube</a>
    </p>

    <p style="margin-top:20px;margin-bottom:12px;font-weight:bold;color:#444;font-size:14px;">Get the App</p>

    <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 auto;">
      <tr>

        <!-- Apple App Store -->
        <td style="padding:0 6px;">
          <a href="https://apps.apple.com/us/app/myplug-shop-through-chat/id6762205728"
             style="display:inline-block;background:#000000;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-family:Arial,sans-serif;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="vertical-align:middle;padding-right:8px;">
                  <img src="https://upload.wikimedia.org/wikipedia/commons/f/fa/Apple_logo_black.svg"
                       width="18" height="22" alt="Apple" style="display:block;filter:invert(1);" />
                </td>
                <td style="vertical-align:middle;text-align:left;">
                  <div style="font-size:9px;color:#ffffff;line-height:1.2;">Download on the</div>
                  <div style="font-size:14px;font-weight:bold;color:#ffffff;line-height:1.4;">App Store</div>
                </td>
              </tr>
            </table>
          </a>
        </td>

        <!-- Google Play -->
        <td style="padding:0 6px;">
          <a href="https://play.google.com/store/apps/details?id=com.myplugshopke.app"
             style="display:inline-block;background:#000000;color:#ffffff;text-decoration:none;padding:10px 16px;border-radius:8px;font-family:Arial,sans-serif;">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="vertical-align:middle;padding-right:8px;">
                  <img src="https://www.gstatic.com/android/market_images/web/play_prism_holo_dark_cropped.png"
                       width="18" height="18" alt="Google Play" style="display:block;" />
                </td>
                <td style="vertical-align:middle;text-align:left;">
                  <div style="font-size:9px;color:#ffffff;line-height:1.2;">Get it on</div>
                  <div style="font-size:14px;font-weight:bold;color:#ffffff;line-height:1.4;">Google Play</div>
                </td>
              </tr>
            </table>
          </a>
        </td>

      </tr>
    </table>

    <p style="margin-top:24px;font-size:12px;color:#888;">© 2026 MyPlug. All rights reserved.</p>

  </div>

</div>`,

  'order_confirmed': `<h2 style="margin-top:0;color:#222;font-size:22px;">Order Confirmed! 🎉</h2>

<p style="font-size:15px;color:#444;">Hi <strong>{{ customer_name }}</strong>,</p>

<p style="font-size:15px;color:#444;line-height:1.6;">
  Thank you for shopping with <strong>MyPlug</strong>! We have received your order and payment successfully. Our team and verified partners are now preparing your items.
</p>

<!-- Order Overview Box -->
<div style="background:#fff8f0;border-left:4px solid #FF8C00;padding:16px 20px;border-radius:6px;margin:24px 0;">
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Order Number:</strong> #{{ order_number }}</p>
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Order Date:</strong> {{ order_date }}</p>
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Delivery Destination:</strong> {{ delivery_address }}</p>
  <p style="margin:0;font-size:14px;color:#333;"><strong>Payment Status:</strong> <span style="color:#0F6E56;font-weight:bold;">Paid / Completed</span></p>
</div>

<!-- Order Items -->
<h3 style="color:#222;font-size:16px;border-bottom:2px solid #f0f0f0;padding-bottom:8px;margin-top:28px;">Items Ordered</h3>
<div style="margin:16px 0;">
  {{ items_table_html }}
</div>

<!-- Total Breakdown -->
<table style="width:100%;margin-top:16px;border-collapse:collapse;">
  <tr>
    <td style="padding:6px 0;font-size:14px;color:#666;">Subtotal:</td>
    <td style="padding:6px 0;font-size:14px;color:#333;text-align:right;font-weight:600;">{{ subtotal_amount }}</td>
  </tr>
  <tr>
    <td style="padding:6px 0;font-size:14px;color:#666;">Delivery Fee:</td>
    <td style="padding:6px 0;font-size:14px;color:#333;text-align:right;font-weight:600;">{{ delivery_fee }}</td>
  </tr>
  <tr style="border-top:2px solid #eee;">
    <td style="padding:12px 0 6px 0;font-size:16px;color:#222;font-weight:bold;">Total Paid:</td>
    <td style="padding:12px 0 6px 0;font-size:18px;color:#FF8C00;text-align:right;font-weight:bold;">{{ total_amount }}</td>
  </tr>
</table>

<!-- Next Steps Info -->
<div style="background:#f4f9f7;border:1px solid #d4ece3;padding:16px;border-radius:8px;margin:28px 0;text-align:center;">
  <p style="margin:0;font-size:14px;color:#0F6E56;font-weight:600;">
    📦 What's next? You will receive another email as soon as your order is on the way for delivery!
  </p>
</div>

<!-- CTA Button -->
<div style="text-align:center;margin:32px 0 20px 0;">
  <a href="{{ tracking_url }}" style="display:inline-block;background:#FF8C00;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:bold;font-size:15px;box-shadow:0 3px 6px rgba(255,140,0,0.3);">
    Track Your Order
  </a>
</div>`,

  'order_shipped': `<h2 style="margin-top:0;color:#222;font-size:22px;">Your Order is Out for Delivery! 🚚</h2>

<p style="font-size:15px;color:#444;">Hi <strong>{{ customer_name }}</strong>,</p>

<p style="font-size:15px;color:#444;line-height:1.6;">
  Great news! Your order <strong>#{{ order_number }}</strong> is on its way and will be delivered to your doorstep today.
</p>

<!-- Delivery Destination Box -->
<div style="background:#fff8f0;border-left:4px solid #FF8C00;padding:16px 20px;border-radius:6px;margin:24px 0;">
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Order Number:</strong> #{{ order_number }}</p>
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Delivering To:</strong> {{ delivery_address }}</p>
  <p style="margin:0;font-size:14px;color:#333;"><strong>Contact Phone:</strong> {{ customer_phone }}</p>
</div>

<!-- Items Ordered -->
<h3 style="color:#222;font-size:16px;border-bottom:2px solid #f0f0f0;padding-bottom:8px;margin-top:24px;">Items in this Shipment</h3>
<div style="margin:16px 0;">
  {{ items_table_html }}
</div>

<p style="font-size:14px;color:#555;margin-top:20px;line-height:1.5;">
  Please ensure your phone is accessible so our delivery rider can contact you upon arrival.
</p>

<!-- CTA Button -->
<div style="text-align:center;margin:32px 0 20px 0;">
  <a href="{{ tracking_url }}" style="display:inline-block;background:#FF8C00;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:bold;font-size:15px;box-shadow:0 3px 6px rgba(255,140,0,0.3);">
    Track Live Delivery
  </a>
</div>`,

  'order_delivered': `<h2 style="margin-top:0;color:#222;font-size:22px;">Your Order Has Been Delivered! 🎁</h2>

<p style="font-size:15px;color:#444;">Hi <strong>{{ customer_name }}</strong>,</p>

<p style="font-size:15px;color:#444;line-height:1.6;">
  Your order <strong>#{{ order_number }}</strong> has been delivered successfully. Thank you for shopping with <strong>MyPlug</strong>!
</p>

<!-- Delivery Confirmation Box -->
<div style="background:#f4f9f7;border-left:4px solid #0F6E56;padding:16px 20px;border-radius:6px;margin:24px 0;">
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Order Number:</strong> #{{ order_number }}</p>
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Delivered To:</strong> {{ delivery_address }}</p>
  <p style="margin:0;font-size:14px;color:#0F6E56;font-weight:bold;">Status: Completed & Delivered</p>
</div>

<!-- Delivered Items Summary -->
<h3 style="color:#222;font-size:16px;border-bottom:2px solid #f0f0f0;padding-bottom:8px;margin-top:24px;">Items Delivered</h3>
<div style="margin:16px 0;">
  {{ items_table_html }}
</div>

<div style="background:#fff8f0;border:1px solid #ffe2c4;padding:20px;border-radius:8px;margin:28px 0;text-align:center;">
  <h4 style="margin:0 0 8px 0;color:#222;font-size:15px;">How was your experience? ⭐</h4>
  <p style="margin:0 0 16px 0;font-size:13px;color:#666;line-height:1.4;">
    We'd love to hear your feedback! Leave a rating and review for your products.
  </p>
  <a href="{{ tracking_url }}" style="display:inline-block;background:#FF8C00;color:#ffffff;text-decoration:none;padding:10px 24px;border-radius:6px;font-weight:bold;font-size:14px;">
    Leave a Review
  </a>
</div>

<p style="font-size:14px;color:#555;margin-top:20px;">
  If you have any questions or need assistance with your order, feel free to contact us via the MyPlug Support Center in the app.
</p>`,

  'vendor_new_order': `<h2 style="margin-top:0;color:#222;font-size:22px;">New Order Received! 🛒</h2>

<p style="font-size:15px;color:#444;">Hi <strong>{{ vendor_name }}</strong>,</p>

<p style="font-size:15px;color:#444;line-height:1.6;">
  You have received a new order on <strong>MyPlug</strong>! Please prepare the item(s) so they are ready for dispatch pickup.
</p>

<!-- Order Overview Box -->
<div style="background:#fff8f0;border-left:4px solid #FF8C00;padding:16px 20px;border-radius:6px;margin:24px 0;">
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Order Number:</strong> #{{ order_number }}</p>
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Order Total:</strong> <span style="color:#FF8C00;font-weight:bold;">{{ total_amount }}</span></p>
  <p style="margin:0;font-size:14px;color:#333;"><strong>Delivery Management:</strong> MyPlug Doorstep Delivery</p>
</div>

<!-- Order Items -->
<h3 style="color:#222;font-size:16px;border-bottom:2px solid #f0f0f0;padding-bottom:8px;margin-top:24px;">Items to Prepare</h3>
<div style="margin:16px 0;">
  {{ items_table_html }}
</div>

<!-- Next Steps Info -->
<div style="background:#f4f9f7;border:1px solid #d4ece3;padding:16px;border-radius:8px;margin:24px 0;">
  <p style="margin:0;font-size:13px;color:#0F6E56;line-height:1.5;">
    ℹ️ <strong>Next Step:</strong> Open your Vendor Dashboard on myplug app/website, accept the order, package your items, and tap <strong>"Ready for Pickup"</strong> when packed. A rider will be assigned to collect the package.
  </p>
</div>

<!-- CTA Button -->
<div style="text-align:center;margin:32px 0 20px 0;">
  <a href="{{ orders_url }}" style="display:inline-block;background:#FF8C00;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:bold;font-size:15px;box-shadow:0 3px 6px rgba(255,140,0,0.3);">
    View Order in Dashboard
  </a>
</div>`,

  'vendor_order_completed': `<h2 style="margin-top:0;color:#222;font-size:22px;">Order Completed! ✅</h2>

<p style="font-size:15px;color:#444;">Hi <strong>{{ vendor_name }}</strong>,</p>

<p style="font-size:15px;color:#444;line-height:1.6;">
  Order <strong>#{{ order_number }}</strong> has been successfully delivered to the customer.
</p>

<!-- Payout Info Box -->
<div style="background:#f4f9f7;border-left:4px solid #0F6E56;padding:16px 20px;border-radius:6px;margin:24px 0;">
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Order Number:</strong> #{{ order_number }}</p>
  <p style="margin:0 0 8px 0;font-size:14px;color:#333;"><strong>Earnings Credited:</strong> <span style="color:#0F6E56;font-weight:bold;">{{ vendor_earnings }}</span></p>
  <p style="margin:0;font-size:14px;color:#333;"><strong>Status:</strong> Completed</p>
</div>

<p style="font-size:14px;color:#555;margin-top:20px;">
  Your earnings have been credited to your vendor wallet balance.
</p>

<!-- CTA Button -->
<div style="text-align:center;margin:32px 0 20px 0;">
  <a href="{{ wallet_url }}" style="display:inline-block;background:#FF8C00;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:bold;font-size:15px;">
    View Vendor Wallet
  </a>
</div>`,

  'order_cancelled': `<h2 style="margin-top:0;color:#222;font-size:22px;">Order Cancelled</h2>

<p>Hi <strong>{{ customer_name }}</strong>,</p>

<p>Your order <strong>#{{ order_number }}</strong> has been cancelled.</p>

{{#if cancel_reason}}
<p>Reason: {{ cancel_reason }}</p>
{{/if}}

<p>If payment was already deducted, it will be refunded to your original payment method.</p>`,

  'generic_notification': `<h2 style="color:#111;">{{ title }}</h2>
<p>{{ body }}</p>
{{#if click_action}}
<p><a href="{{ click_action }}" style="display:inline-block;padding:10px 16px;background:#FF8C00;color:#fff;text-decoration:none;border-radius:6px;">View</a></p>
{{/if}}`
};

export function getTemplate(name: string): string {
  const clean = name.replace(/\.html$/, '');
  return TEMPLATES[clean] || '{{ body_html }}';
}
