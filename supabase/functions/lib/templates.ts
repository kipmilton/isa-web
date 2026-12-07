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

  'order_confirmed': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Order Confirmed #{{ order_number }} | MyPlug</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .mob-h1 { font-size: 28px !important; line-height: 1.18 !important; }
    .stack-col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    .cta-btn, .store-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-promo-box { background-color: rgba(255,107,0,0.08) !important; border-color: #FF6B00 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
    .dm-divider { border-color: #3f3f46 !important; }
    .store-btn { background-color: #27272a !important; border-color: #FF6B00 !important; }
    .dm-items-card div, .dm-items-card td, .dm-items-card p { color: #f4f4f5 !important; }
    .dm-items-card tr { border-color: #3f3f46 !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  Hi {{ customer_name }}, your MyPlug order #{{ order_number }} ({{ total_amount }}) is confirmed!
</div>
<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">
  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">ORDER CONFIRMED</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text mob-h1" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.15;font-weight:normal;">Thank you,<br>{{ customer_name }}!</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.65;">
        We&rsquo;ve received your order and payment successfully. Our team and verified vendor are preparing your items for delivery.
      </p>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:20px 24px 8px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr>
          <td width="50%" class="stack-col dm-divider" style="padding:16px 18px;border-right:1px dashed #d4d4d8;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">ORDER NUMBER</div>
            <div class="dm-text" style="color:#111111;font-size:18px;font-weight:bold;margin-top:4px;">#{{ order_number }}</div>
            <div class="dm-subtle" style="color:#777777;font-size:12px;margin-top:4px;">{{ order_date }}</div>
          </td>
          <td width="50%" class="stack-col" style="padding:16px 18px;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">PAYMENT STATUS</div>
            <div style="color:#16a34a;font-size:15px;font-weight:bold;margin-top:4px;">Paid / Completed</div>
            <div class="dm-subtle" style="color:#777777;font-size:12px;margin-top:4px;">{{ delivery_address }}</div>
          </td>
        </tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:14px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:22px 20px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">WHAT&rsquo;S NEXT</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.3;margin:8px 0 16px;">We&rsquo;ll notify you once your order is on the way</div>
          <a href="{{ tracking_url }}" class="cta-btn" style="display:inline-block;background:#FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 32px;border-radius:12px;">
            Track Your Order &rarr;
          </a>
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:16px 24px 6px;">
      <div class="dm-text" style="color:#111111;font-size:18px;font-weight:bold;margin-bottom:10px;">Items ordered</div>
      <table role="presentation" class="dm-surface dm-items-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td style="padding:12px 16px;">
          {{ items_table_html }}
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:10px;border-top:1px dashed #d4d4d8;">
            <tr>
              <td class="dm-subtle" style="padding:10px 0 4px;font-size:13px;color:#777777;">Subtotal</td>
              <td class="dm-text" style="padding:10px 0 4px;font-size:13px;color:#111111;text-align:right;font-weight:bold;">{{ subtotal_amount }}</td>
            </tr>
            <tr>
              <td class="dm-subtle" style="padding:4px 0 10px;font-size:13px;color:#777777;">Delivery Fee</td>
              <td class="dm-text" style="padding:4px 0 10px;font-size:13px;color:#111111;text-align:right;font-weight:bold;">{{ delivery_fee }}</td>
            </tr>
            <tr>
              <td class="dm-text dm-divider" style="padding:10px 0 2px;border-top:1px solid #e3e3e6;font-size:16px;color:#111111;font-weight:bold;">Total Paid</td>
              <td class="dm-divider" style="padding:10px 0 2px;border-top:1px solid #e3e3e6;font-size:18px;color:#FF6B00;text-align:right;font-weight:bold;">{{ total_amount }}</td>
            </tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:14px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:22px 16px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">DOWNLOAD THE MYPLUG APP</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.3;margin:8px 0 16px;">Track your delivery live in the app</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:380px;">
            <tr>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://apps.apple.com/app/myplug-shop-through-chat/id6762205728?utm_source=email&amp;utm_medium=order_confirmed&amp;utm_campaign=orders&amp;utm_content=app_appstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Download on the</span>App Store
                </a>
              </td>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://play.google.com/store/apps/details?id=com.myplugshopke.app&amp;utm_source=email&amp;utm_medium=order_confirmed&amp;utm_campaign=orders&amp;utm_content=app_playstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Get it on</span>Google Play
                </a>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:10px 24px 22px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td align="center" style="padding:18px 20px;">
          <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-bottom:4px;">Need help with your order?</div>
          <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.6;">
            Call us on <a href="tel:+254782009417" style="color:#FF6B00;font-weight:bold;text-decoration:none;">+254 782 009417</a> or email <a href="mailto:support@myplug.co.ke" style="color:#FF6B00;text-decoration:underline;">support@myplug.co.ke</a>.
          </div>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:20px 24px;color:#888888;font-size:12px;line-height:1.7;">
      You&rsquo;re receiving this because you placed an order on MyPlug.<br>
      MyPlug, Nairobi, Kenya
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`,

  'order_shipped': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Order #{{ order_number }} is Out for Delivery | MyPlug</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .mob-h1 { font-size: 28px !important; line-height: 1.18 !important; }
    .stack-col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    .cta-btn, .store-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-promo-box { background-color: rgba(255,107,0,0.08) !important; border-color: #FF6B00 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
    .dm-divider { border-color: #3f3f46 !important; }
    .store-btn { background-color: #27272a !important; border-color: #FF6B00 !important; }
    .dm-items-card div, .dm-items-card td, .dm-items-card p { color: #f4f4f5 !important; }
    .dm-items-card tr { border-color: #3f3f46 !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  Good news, {{ customer_name }}! Your order #{{ order_number }} is in transit and out for delivery.
</div>
<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">
  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">IN TRANSIT &bull; OUT FOR DELIVERY</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text mob-h1" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.15;font-weight:normal;">Your order is on<br>its way, {{ customer_name }}!</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.65;">
        Order <strong>#{{ order_number }}</strong> is on the way to your doorstep. Please keep your phone nearby so our rider can reach you on arrival.
      </p>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:20px 24px 8px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr>
          <td width="50%" class="stack-col dm-divider" style="padding:16px 18px;border-right:1px dashed #d4d4d8;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">ORDER NUMBER</div>
            <div class="dm-text" style="color:#111111;font-size:18px;font-weight:bold;margin-top:4px;">#{{ order_number }}</div>
            <div class="dm-subtle" style="color:#777777;font-size:12px;margin-top:4px;">Phone: {{ customer_phone }}</div>
          </td>
          <td width="50%" class="stack-col" style="padding:16px 18px;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">DELIVERING TO</div>
            <div class="dm-text" style="color:#111111;font-size:14px;font-weight:bold;margin-top:4px;line-height:1.4;">{{ delivery_address }}</div>
          </td>
        </tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:14px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:22px 20px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">LIVE TRACKING</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.3;margin:8px 0 16px;">Follow your rider in real time</div>
          <a href="{{ tracking_url }}" class="cta-btn" style="display:inline-block;background:#FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 32px;border-radius:12px;">
            Track Live Delivery &rarr;
          </a>
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:16px 24px 12px;">
      <div class="dm-text" style="color:#111111;font-size:18px;font-weight:bold;margin-bottom:10px;">Items in this shipment</div>
      <table role="presentation" class="dm-surface dm-items-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td style="padding:10px 16px;">
          {{ items_table_html }}
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:10px 24px 22px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td align="center" style="padding:18px 20px;">
          <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-bottom:4px;">Need help with delivery?</div>
          <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.6;">
            Call us on <a href="tel:+254782009417" style="color:#FF6B00;font-weight:bold;text-decoration:none;">+254 782 009417</a> or email <a href="mailto:support@myplug.co.ke" style="color:#FF6B00;text-decoration:underline;">support@myplug.co.ke</a>.
          </div>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:20px 24px;color:#888888;font-size:12px;line-height:1.7;">
      You&rsquo;re receiving this because your MyPlug order is out for delivery.<br>
      MyPlug, Nairobi, Kenya
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`,

  'order_delivered': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Order #{{ order_number }} Delivered | MyPlug</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .mob-h1 { font-size: 28px !important; line-height: 1.18 !important; }
    .stack-col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    .cta-btn, .store-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-promo-box { background-color: rgba(255,107,0,0.08) !important; border-color: #FF6B00 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
    .dm-divider { border-color: #3f3f46 !important; }
    .store-btn { background-color: #27272a !important; border-color: #FF6B00 !important; }
    .dm-items-card div, .dm-items-card td, .dm-items-card p { color: #f4f4f5 !important; }
    .dm-items-card tr { border-color: #3f3f46 !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  Your MyPlug order #{{ order_number }} has been delivered! Tell us how it went.
</div>
<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">
  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">ORDER FULFILLED &amp; DELIVERED</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text mob-h1" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.15;font-weight:normal;">Delivered,<br>{{ customer_name }}!</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.65;">
        Your order <strong>#{{ order_number }}</strong> has been delivered. Thank you for shopping with MyPlug — we hope you love it!
      </p>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:20px 24px 8px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr>
          <td width="50%" class="stack-col dm-divider" style="padding:16px 18px;border-right:1px dashed #d4d4d8;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">ORDER NUMBER</div>
            <div class="dm-text" style="color:#111111;font-size:18px;font-weight:bold;margin-top:4px;">#{{ order_number }}</div>
            <div style="color:#16a34a;font-size:13px;font-weight:bold;margin-top:4px;">Completed &amp; Delivered</div>
          </td>
          <td width="50%" class="stack-col" style="padding:16px 18px;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">DELIVERED TO</div>
            <div class="dm-text" style="color:#111111;font-size:14px;font-weight:bold;margin-top:4px;line-height:1.4;">{{ delivery_address }}</div>
          </td>
        </tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:14px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:22px 20px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">HOW WAS YOUR EXPERIENCE?</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:21px;line-height:1.3;margin:8px 0 16px;">Leave a rating &amp; review for your items</div>
          <a href="{{ tracking_url }}" class="cta-btn" style="display:inline-block;background:#FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 32px;border-radius:12px;">
            Leave a Review &rarr;
          </a>
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:16px 24px 12px;">
      <div class="dm-text" style="color:#111111;font-size:18px;font-weight:bold;margin-bottom:10px;">Items delivered</div>
      <table role="presentation" class="dm-surface dm-items-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td style="padding:10px 16px;">
          {{ items_table_html }}
        </td></tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:10px 24px 22px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td align="center" style="padding:18px 20px;">
          <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-bottom:4px;">Need help with your order?</div>
          <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.6;">
            Call us on <a href="tel:+254782009417" style="color:#FF6B00;font-weight:bold;text-decoration:none;">+254 782 009417</a> or email <a href="mailto:support@myplug.co.ke" style="color:#FF6B00;text-decoration:underline;">support@myplug.co.ke</a>.
          </div>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:20px 24px;color:#888888;font-size:12px;line-height:1.7;">
      Thank you for shopping with MyPlug!<br>
      MyPlug, Nairobi, Kenya
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`,

  'vendor_new_order': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>New Order Received #{{ order_number }} | MyPlug</title>
<style>
  :root {
    color-scheme: light dark;
    supported-color-schemes: light dark;
  }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .mob-h1 { font-size: 28px !important; line-height: 1.18 !important; }
    .stack-col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    .cta-btn, .store-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-promo-box { background-color: rgba(255,107,0,0.08) !important; border-color: #FF6B00 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
    .dm-divider { border-color: #3f3f46 !important; }
    .store-btn { background-color: #27272a !important; border-color: #FF6B00 !important; }
    .dm-items-card div, .dm-items-card td, .dm-items-card p { color: #f4f4f5 !important; }
    .dm-items-card tr { border-color: #3f3f46 !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  New order #{{ order_number }} ({{ total_amount }}) received on MyPlug! Log in, package the items, and tap Accept Order.
</div>

<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">

  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">

    <!-- Hero -->
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">NEW ORDER RECEIVED</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text mob-h1" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.15;font-weight:normal;">You have a new order,<br>{{ vendor_name }}!</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.65;">
        A customer just placed an order from your store on MyPlug. Log in to your Vendor Dashboard to accept the order, package the item(s), and mark it ready for rider pickup.
      </p>
    </td></tr>

    <!-- Order Overview Card -->
    <tr><td class="mob-pad-sm" style="padding:20px 24px 8px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr>
          <td width="50%" class="stack-col dm-divider" style="padding:18px 20px;border-right:1px dashed #d4d4d8;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.5px;">ORDER NUMBER</div>
            <div class="dm-text" style="color:#111111;font-size:20px;font-weight:bold;margin-top:4px;">#{{ order_number }}</div>
          </td>
          <td width="50%" class="stack-col" style="padding:18px 20px;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.5px;">ORDER TOTAL</div>
            <div style="color:#FF6B00;font-size:20px;font-weight:bold;margin-top:4px;">{{ total_amount }}</div>
          </td>
        </tr>
      </table>
    </td></tr>

    <!-- Primary CTA Box -->
    <tr><td class="mob-pad-sm" style="padding:14px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:22px 20px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">ACTION REQUIRED</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;margin:8px 0 16px;">Package &amp; accept this order</div>
          <a href="{{ orders_url }}" class="cta-btn" style="display:inline-block;background:#FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 32px;border-radius:12px;">
            View Order in Dashboard &rarr;
          </a>
        </td></tr>
      </table>
    </td></tr>

    <!-- Items to Prepare -->
    <tr><td class="mob-pad-sm" style="padding:16px 24px 6px;">
      <div class="dm-text" style="color:#111111;font-size:18px;font-weight:bold;margin-bottom:10px;">Items to prepare</div>
      <table role="presentation" class="dm-surface dm-items-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td style="padding:10px 16px;">
          {{ items_table_html }}
        </td></tr>
      </table>
    </td></tr>

    <!-- Next Steps -->
    <tr><td class="mob-pad" style="padding:20px 28px 10px;">
      <div class="dm-text" style="color:#111111;font-size:18px;font-weight:bold;margin-bottom:6px;">Next steps for dispatch</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="42" valign="top" style="padding:8px 0;"><div style="width:28px;height:28px;line-height:28px;text-align:center;background:#FF6B00;color:#ffffff;font-size:13px;font-weight:bold;border-radius:14px;">1</div></td>
          <td valign="top" style="padding:8px 0;">
            <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;">Open your Vendor Dashboard &amp; accept the order</div>
            <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.55;margin-top:2px;">Log in on the MyPlug app or website and click <strong>Accept Order</strong>.</div>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="padding:8px 0;"><div style="width:28px;height:28px;line-height:28px;text-align:center;background:#FF6B00;color:#ffffff;font-size:13px;font-weight:bold;border-radius:14px;">2</div></td>
          <td valign="top" style="padding:8px 0;">
            <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;">Package the item(s) securely</div>
            <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.55;margin-top:2px;">Prepare and seal the package cleanly for doorstep delivery.</div>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="padding:8px 0;"><div style="width:28px;height:28px;line-height:28px;text-align:center;background:#FF6B00;color:#ffffff;font-size:13px;font-weight:bold;border-radius:14px;">3</div></td>
          <td valign="top" style="padding:8px 0;">
            <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;">Tap &ldquo;Ready for Pickup&rdquo;</div>
            <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.55;margin-top:2px;">A rider will be assigned immediately to come and pick up the package from your pickup location.</div>
          </td>
        </tr>
      </table>
    </td></tr>

    <!-- App download to track sales -->
    <tr><td class="mob-pad-sm" style="padding:12px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:22px 16px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">DOWNLOAD THE MYPLUG APP</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;margin:8px 0 16px;">Manage orders &amp; track sales on the go</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:380px;">
            <tr>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://apps.apple.com/app/myplug-shop-through-chat/id6762205728?utm_source=email&amp;utm_medium=vendor_new_order&amp;utm_campaign=vendor_orders&amp;utm_content=app_appstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Download on the</span>App Store
                </a>
              </td>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://play.google.com/store/apps/details?id=com.myplugshopke.app&amp;utm_source=email&amp;utm_medium=vendor_new_order&amp;utm_campaign=vendor_orders&amp;utm_content=app_playstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Get it on</span>Google Play
                </a>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </td></tr>

    <!-- Support box -->
    <tr><td class="mob-pad-sm" style="padding:10px 24px 22px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td align="center" style="padding:18px 20px;">
          <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-bottom:4px;">Need help with this order?</div>
          <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.6;">
            Call us on <a href="tel:+254782009417" style="color:#FF6B00;font-weight:bold;text-decoration:none;">+254 782 009417</a> or email <a href="mailto:support@myplug.co.ke" style="color:#FF6B00;text-decoration:underline;">support@myplug.co.ke</a>.
          </div>
        </td></tr>
      </table>
    </td></tr>

    <!-- Footer -->
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:20px 24px;color:#888888;font-size:12px;line-height:1.7;">
      You&rsquo;re receiving this because a customer placed an order with your MyPlug store.<br>
      MyPlug, Nairobi, Kenya<br>
      <a href="mailto:support@myplug.co.ke?subject=Unsubscribe" style="color:#FF6B00;">Unsubscribe</a>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`,

  'vendor_manager_new_order': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Vendor Manager Alert: Order #{{ order_number }}</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .stack-col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
    .dm-divider { border-color: #3f3f46 !important; }
    .dm-items-card div, .dm-items-card td, .dm-items-card p { color: #f4f4f5 !important; }
    .dm-items-card tr { border-color: #3f3f46 !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  Order #{{ order_number }} ({{ total_amount }}) placed by {{ customer_name }} for vendor {{ vendor_name }}.
</div>
<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">
  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">VENDOR MANAGER ALERT</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:30px;line-height:1.2;font-weight:normal;">New Order #{{ order_number }}</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.6;">
        An order was just placed by <strong class="dm-text" style="color:#111111;">{{ customer_name }}</strong> to vendor <strong class="dm-text" style="color:#111111;">{{ vendor_name }}</strong>.
      </p>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:18px 24px 8px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr>
          <td width="50%" class="stack-col dm-divider" style="padding:14px 18px;border-right:1px dashed #d4d4d8;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">CUSTOMER</div>
            <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-top:4px;">{{ customer_name }}</div>
          </td>
          <td width="50%" class="stack-col" style="padding:14px 18px;">
            <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">VENDOR</div>
            <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-top:4px;">{{ vendor_name }}</div>
            <div class="dm-subtle" style="color:#777777;font-size:12px;margin-top:2px;">{{ vendor_email }}</div>
          </td>
        </tr>
        <tr>
          <td colspan="2" class="dm-divider" style="padding:14px 18px;border-top:1px dashed #d4d4d8;">
            <span class="dm-subtle" style="color:#777777;font-size:12px;font-weight:bold;">ORDER TOTAL: </span>
            <span style="color:#FF6B00;font-size:16px;font-weight:bold;">{{ total_amount }}</span>
          </td>
        </tr>
      </table>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:12px 24px 20px;">
      <div class="dm-text" style="color:#111111;font-size:16px;font-weight:bold;margin-bottom:8px;">Order items</div>
      <table role="presentation" class="dm-surface dm-items-card" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td style="padding:10px 16px;">{{ items_table_html }}</td></tr>
      </table>
    </td></tr>
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:18px 24px;color:#888888;font-size:12px;line-height:1.6;">
      Internal vendor manager notification &bull; MyPlug, Nairobi, Kenya
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`,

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

  'order_cancelled': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Order #{{ order_number }} Cancelled | MyPlug</title>
<style>
  :root { color-scheme: light dark; supported-color-schemes: light dark; }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .mob-h1 { font-size: 28px !important; line-height: 1.18 !important; }
    .cta-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  Your MyPlug order #{{ order_number }} has been cancelled.
</div>
<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">
  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">ORDER CANCELLED</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text mob-h1" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:34px;line-height:1.15;font-weight:normal;">Order Cancelled,<br>{{ customer_name }}</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.65;">
        Your order <strong>#{{ order_number }}</strong> has been cancelled. If payment was already deducted, it will be refunded to your original payment method.
      </p>
    </td></tr>
    {{#if cancel_reason}}
    <tr><td class="mob-pad-sm" style="padding:18px 24px 8px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td style="padding:16px 20px;">
          <div class="dm-subtle" style="color:#777777;font-size:11px;font-weight:bold;letter-spacing:1.2px;">REASON</div>
          <div class="dm-text" style="color:#111111;font-size:14px;margin-top:4px;line-height:1.5;">{{ cancel_reason }}</div>
        </td></tr>
      </table>
    </td></tr>
    {{/if}}
    <tr><td align="center" class="mob-pad" style="padding:18px 24px 8px;">
      <a href="https://www.myplug.co.ke/shop" class="cta-btn" style="display:inline-block;background:#FF6B00;color:#ffffff;text-decoration:none;font-size:15px;font-weight:bold;padding:13px 28px;border-radius:12px;">
        Continue Shopping &rarr;
      </a>
    </td></tr>
    <tr><td class="mob-pad-sm" style="padding:14px 24px 22px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td align="center" style="padding:18px 20px;">
          <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-bottom:4px;">Questions about your refund?</div>
          <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.6;">
            Call us on <a href="tel:+254782009417" style="color:#FF6B00;font-weight:bold;text-decoration:none;">+254 782 009417</a> or email <a href="mailto:support@myplug.co.ke" style="color:#FF6B00;text-decoration:underline;">support@myplug.co.ke</a>.
          </div>
        </td></tr>
      </table>
    </td></tr>
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:20px 24px;color:#888888;font-size:12px;line-height:1.7;">
      MyPlug, Nairobi, Kenya
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`,

  'generic_notification': `<h2 style="color:#111;">{{ title }}</h2>
<p>{{ body }}</p>
{{#if click_action}}
<p><a href="{{ click_action }}" style="display:inline-block;padding:10px 16px;background:#FF8C00;color:#fff;text-decoration:none;border-radius:6px;">View</a></p>
{{/if}}`,

  'customer_welcome': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Welcome to MyPlug: 5% off all your orders this December</title>
<style>
  :root {
    color-scheme: light dark;
    supported-color-schemes: light dark;
  }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .mob-h1 { font-size: 30px !important; line-height: 1.18 !important; }
    .stack-col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    .ticket-left {
      display: block !important;
      width: 100% !important;
      border-right: none !important;
      border-bottom: 1px dashed #d4d4d8 !important;
      padding: 16px 12px !important;
      box-sizing: border-box !important;
    }
    .ticket-right {
      display: block !important;
      width: 100% !important;
      text-align: center !important;
      padding: 16px 12px !important;
      box-sizing: border-box !important;
    }
    .store-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-promo-box { background-color: rgba(255,107,0,0.08) !important; border-color: #FF6B00 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
    .dm-divider, .ticket-left { border-color: #3f3f46 !important; }
    .dm-icon-bg { background-color: #3f3f46 !important; }
    .store-btn { background-color: #27272a !important; border-color: #FF6B00 !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  Welcome to MyPlug, {{first_name}}! Your 5% off all your orders this December is ready.
</div>

<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">

  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">

    <!-- Hero -->
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">WELCOME TO MYPLUG</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text mob-h1" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:38px;line-height:1.15;font-weight:normal;">Welcome,<br>{{first_name}}.</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.65;">
        Your account is ready. MyPlug helps you shop through chat, find the perfect gift, and discover great products, all in one place. Here&rsquo;s 5% off all your orders this December to get you started. Download our app to make the most of it.
      </p>
    </td></tr>

    <!-- Offer ticket -->
    <tr><td class="mob-pad-sm" style="padding:22px 24px 6px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr>
          <td width="34%" align="center" class="ticket-left dm-divider" style="padding:20px 8px;border-right:1px dashed #d4d4d8;">
            <div style="color:#FF6B00;font-family:Georgia,'Times New Roman',serif;font-size:44px;line-height:44px;font-weight:bold;">5%</div>
            <div class="dm-subtle" style="color:#777777;font-size:12px;letter-spacing:3px;margin-top:6px;">OFF</div>
          </td>
          <td align="left" class="ticket-right" style="padding:20px 22px;">
            <div class="dm-subtle" style="color:#777777;font-size:12px;letter-spacing:1px;">USE CODE AT CHECKOUT</div>
            <div class="dm-text" style="color:#111111;font-size:26px;font-weight:bold;letter-spacing:4px;margin:6px 0 4px;">MYPLUG5</div>
            <div class="dm-subtle" style="color:#777777;font-size:13px;">Valid on all your orders this December.</div>
          </td>
        </tr>
      </table>
    </td></tr>

    <!-- App download (primary) -->
    <tr><td class="mob-pad-sm" style="padding:20px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:24px 16px 20px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">DOWNLOAD THE MYPLUG APP</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;margin:10px 0 18px;">The easiest way to shop with MyPlug</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:380px;">
            <tr>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://apps.apple.com/app/myplug-shop-through-chat/id6762205728?utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=app_appstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Download on the</span>App Store
                </a>
              </td>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://play.google.com/store/apps/details?id=com.myplugshopke.app&amp;utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=app_playstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Get it on</span>Google Play
                </a>
              </td>
            </tr>
          </table>
          <div class="dm-subtle" style="margin-top:16px;font-size:13px;color:#777777;">
            Prefer the browser? <a href="https://www.myplug.co.ke/promo/launch?utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=web_link" style="color:#FF6B00;text-decoration:underline;">Shop on the website</a>
          </div>
        </td></tr>
      </table>
    </td></tr>

    <!-- App features -->
    <tr><td class="mob-pad" style="padding:20px 28px 8px;">
      <div class="dm-text" style="color:#111111;font-size:20px;font-weight:bold;margin-bottom:6px;">What you can do with MyPlug</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="42" valign="top" style="padding:10px 0;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:#FF6B00;color:#ffffff;font-size:14px;font-weight:bold;border-radius:15px;">1</div></td>
          <td valign="top" style="padding:10px 0;">
            <div style="font-size:16px;font-weight:bold;"><a href="https://www.myplug.co.ke/chat?utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=feature_chat" class="dm-text" style="color:#111111;text-decoration:none;">Shop through chat</a></div>
            <div class="dm-subtle" style="color:#777777;font-size:14px;line-height:1.6;margin-top:3px;">Tell MyPlug what you&rsquo;re looking for and your budget. It gives you the best recommendations and advises you on which one to buy.</div>
            <div style="margin-top:5px;"><a href="https://www.myplug.co.ke/chat?utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=feature_chat" style="color:#FF6B00;font-size:13px;font-weight:bold;text-decoration:none;">Start chatting &rarr;</a></div>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="padding:10px 0;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:#FF6B00;color:#ffffff;font-size:14px;font-weight:bold;border-radius:15px;">2</div></td>
          <td valign="top" style="padding:10px 0;">
            <div style="font-size:16px;font-weight:bold;"><a href="https://www.myplug.co.ke/gift?utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=feature_gift" class="dm-text" style="color:#111111;text-decoration:none;">Gifting made easy</a></div>
            <div class="dm-subtle" style="color:#777777;font-size:14px;line-height:1.6;margin-top:3px;">MyPlug gift recommender helps you find gift ideas. Tell us a bit about the person you want to gift, and MyPlug does the thinking for you, then delivers a surprise to them.</div>
            <div style="margin-top:5px;"><a href="https://www.myplug.co.ke/gift?utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=feature_gift" style="color:#FF6B00;font-size:13px;font-weight:bold;text-decoration:none;">Find a gift &rarr;</a></div>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="padding:10px 0;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:#FF6B00;color:#ffffff;font-size:14px;font-weight:bold;border-radius:15px;">3</div></td>
          <td valign="top" style="padding:10px 0;">
            <div style="font-size:16px;font-weight:bold;"><a href="https://www.myplug.co.ke/shop?utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=feature_shop" class="dm-text" style="color:#111111;text-decoration:none;">Browse every category</a></div>
            <div class="dm-subtle" style="color:#777777;font-size:14px;line-height:1.6;margin-top:3px;">Browse electronics, fashion, beauty, home and more, all in one place.</div>
            <div style="margin-top:5px;"><a href="https://www.myplug.co.ke/shop?utm_source=email&amp;utm_medium=welcome&amp;utm_campaign=welcome&amp;utm_content=feature_shop" style="color:#FF6B00;font-size:13px;font-weight:bold;text-decoration:none;">Browse the shop &rarr;</a></div>
          </td>
        </tr>
      </table>
    </td></tr>

    <!-- Categories (3-col on desktop, stacked full-width on phone) -->
    <tr><td class="mob-pad-sm" style="padding:8px 18px 0;">
      <h2 class="dm-text" style="margin:0 0 10px 6px;color:#111111;font-size:20px;">Shop by category</h2>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="33.33%" align="center" class="stack-col" style="padding:6px;">
            <a href="https://www.myplug.co.ke/shop?category=electronics&amp;utm_source=email&amp;utm_campaign=welcome&amp;utm_content=cat_electronics" class="dm-surface" style="display:block;text-decoration:none;background:#f7f7f8;border:1px solid #ececec;border-radius:12px;padding:18px 8px;text-align:center;">
              <span style="display:block;"><span class="dm-icon-bg" style="display:inline-block;width:54px;height:54px;line-height:54px;border-radius:27px;background:#ececef;font-size:26px;">🎧</span></span>
              <span class="dm-text" style="display:block;margin-top:8px;color:#111111;font-size:14px;line-height:18px;font-weight:bold;min-height:36px;">Electronics</span>
              <span style="display:block;margin-top:4px;color:#FF6B00;font-size:12px;font-weight:bold;">Shop now &rarr;</span>
            </a>
          </td>
          <td width="33.33%" align="center" class="stack-col" style="padding:6px;">
            <a href="https://www.myplug.co.ke/shop?category=fashion&amp;utm_source=email&amp;utm_campaign=welcome&amp;utm_content=cat_fashion" class="dm-surface" style="display:block;text-decoration:none;background:#f7f7f8;border:1px solid #ececec;border-radius:12px;padding:18px 8px;text-align:center;">
              <span style="display:block;"><span class="dm-icon-bg" style="display:inline-block;width:54px;height:54px;line-height:54px;border-radius:27px;background:#ececef;font-size:26px;">👟</span></span>
              <span class="dm-text" style="display:block;margin-top:8px;color:#111111;font-size:14px;line-height:18px;font-weight:bold;min-height:36px;">Fashion</span>
              <span style="display:block;margin-top:4px;color:#FF6B00;font-size:12px;font-weight:bold;">Shop now &rarr;</span>
            </a>
          </td>
          <td width="33.33%" align="center" class="stack-col" style="padding:6px;">
            <a href="https://www.myplug.co.ke/shop?category=beauty-personal-care&amp;utm_source=email&amp;utm_campaign=welcome&amp;utm_content=cat_beauty" class="dm-surface" style="display:block;text-decoration:none;background:#f7f7f8;border:1px solid #ececec;border-radius:12px;padding:18px 8px;text-align:center;">
              <span style="display:block;"><span class="dm-icon-bg" style="display:inline-block;width:54px;height:54px;line-height:54px;border-radius:27px;background:#ececef;font-size:26px;">🧴</span></span>
              <span class="dm-text" style="display:block;margin-top:8px;color:#111111;font-size:14px;line-height:18px;font-weight:bold;min-height:36px;">Beauty &amp; Personal Care</span>
              <span style="display:block;margin-top:4px;color:#FF6B00;font-size:12px;font-weight:bold;">Shop now &rarr;</span>
            </a>
          </td>
        </tr>
      </table>
    </td></tr>

    <!-- Featured products (2 Male + 2 Female) -->
    <tr><td class="mob-pad-sm" style="padding:20px 18px 0;">
      <h2 class="dm-text" style="margin:0 0 10px 6px;color:#111111;font-size:20px;">Picked for you</h2>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="50%" valign="top" class="stack-col" style="padding:6px;">
            <a href="https://www.myplug.co.ke/products/beauty-personal-care/haircare/hair-treatments/raw-batana-oil-and-rosemary-growth-oil--ef9f6dbc-fc67-40dd-87f2-975aaa85b12c?utm_source=email&amp;utm_campaign=welcome&amp;utm_content=product_1" class="dm-surface" style="text-decoration:none;display:block;background:#f7f7f8;border:1px solid #ececec;border-radius:12px;overflow:hidden;">
              <img src="https://cwaeldxeuqxzcohnflun.supabase.co/storage/v1/object/public/product-images/usxl9mjj80i.jpg" width="270" alt="Raw Batana Oil and Rosemary Growth Oil" style="display:block;width:100%;height:auto;border:0;">
              <span style="display:block;padding:10px 12px 0;"><span style="display:inline-block;background:#FF6B00;color:#ffffff;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:5px;">5% OFF</span></span>
              <span class="dm-text" style="display:block;padding:8px 12px 2px;color:#111111;font-size:14px;font-weight:bold;line-height:1.4;">Raw Batana Oil and Rosemary Growth Oil</span>
              <span class="dm-subtle" style="display:block;padding:0 12px;color:#777777;font-size:12px;text-decoration:line-through;">KSh 4,000</span>
              <span style="display:block;padding:0 12px 10px;color:#FF6B00;font-size:17px;font-weight:bold;">KSh 3,800</span>
              <span style="display:block;margin:0 12px 14px;background:#FF6B00;color:#ffffff;font-size:13px;font-weight:bold;text-align:center;padding:10px 0;border-radius:8px;">BUY NOW</span>
            </a>
          </td>
          <td width="50%" valign="top" class="stack-col" style="padding:6px;">
            <a href="https://www.myplug.co.ke/products/electronics/phone-accessories/usb-c-to-lightning-cable-for-iphone--64d00963-c054-4c9c-ab2b-4c8725d0c817?utm_source=email&amp;utm_campaign=welcome&amp;utm_content=product_2" class="dm-surface" style="text-decoration:none;display:block;background:#f7f7f8;border:1px solid #ececec;border-radius:12px;overflow:hidden;">
              <img src="https://www.akyga.com/product-big-image/AK-USB-35/Akyga_USB_Type_C_Lightning_Cable_AK-USB-35_03_1600x1600.jpg" width="270" alt="USB-C to Lightning Cable for iPhone" style="display:block;width:100%;height:auto;border:0;">
              <span style="display:block;padding:10px 12px 0;"><span style="display:inline-block;background:#FF6B00;color:#ffffff;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:5px;">5% OFF</span></span>
              <span class="dm-text" style="display:block;padding:8px 12px 2px;color:#111111;font-size:14px;font-weight:bold;line-height:1.4;">USB-C to Lightning Cable for iPhone</span>
              <span class="dm-subtle" style="display:block;padding:0 12px;color:#777777;font-size:12px;text-decoration:line-through;">KSh 1,000</span>
              <span style="display:block;padding:0 12px 10px;color:#FF6B00;font-size:17px;font-weight:bold;">KSh 950</span>
              <span style="display:block;margin:0 12px 14px;background:#FF6B00;color:#ffffff;font-size:13px;font-weight:bold;text-align:center;padding:10px 0;border-radius:8px;">BUY NOW</span>
            </a>
          </td>
        </tr>
        <tr>
          <td width="50%" valign="top" class="stack-col" style="padding:6px;">
            <a href="https://www.myplug.co.ke/products/fashion/women-s-clothing/dresses/extra-large-satin-lined-shower-caps--78102840-ea9a-4578-9b58-e7e3d6fb8231?utm_source=email&amp;utm_campaign=welcome&amp;utm_content=product_3" class="dm-surface" style="text-decoration:none;display:block;background:#f7f7f8;border:1px solid #ececec;border-radius:12px;overflow:hidden;">
              <img src="https://cwaeldxeuqxzcohnflun.supabase.co/storage/v1/object/public/product-images/ibxvxo4nkg.jpg" width="270" alt="Extra Large Satin Lined Shower Caps" style="display:block;width:100%;height:auto;border:0;">
              <span style="display:block;padding:10px 12px 0;"><span style="display:inline-block;background:#FF6B00;color:#ffffff;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:5px;">5% OFF</span></span>
              <span class="dm-text" style="display:block;padding:8px 12px 2px;color:#111111;font-size:14px;font-weight:bold;line-height:1.4;">Extra Large Satin Lined Shower Caps</span>
              <span class="dm-subtle" style="display:block;padding:0 12px;color:#777777;font-size:12px;text-decoration:line-through;">KSh 999</span>
              <span style="display:block;padding:0 12px 10px;color:#FF6B00;font-size:17px;font-weight:bold;">KSh 949</span>
              <span style="display:block;margin:0 12px 14px;background:#FF6B00;color:#ffffff;font-size:13px;font-weight:bold;text-align:center;padding:10px 0;border-radius:8px;">BUY NOW</span>
            </a>
          </td>
          <td width="50%" valign="top" class="stack-col" style="padding:6px;">
            <a href="https://www.myplug.co.ke/products/travel-luggage/duffel-bags/heritage-leather-weekender--e7ebc80a-0f99-42c4-a2c1-67de08ded6a6?utm_source=email&amp;utm_campaign=welcome&amp;utm_content=product_4" class="dm-surface" style="text-decoration:none;display:block;background:#f7f7f8;border:1px solid #ececec;border-radius:12px;overflow:hidden;">
              <img src="https://cwaeldxeuqxzcohnflun.supabase.co/storage/v1/object/public/product-images/ia7fyi322d.jpg" width="270" alt="Heritage Leather Weekender" style="display:block;width:100%;height:auto;border:0;">
              <span style="display:block;padding:10px 12px 0;"><span style="display:inline-block;background:#FF6B00;color:#ffffff;font-size:11px;font-weight:bold;padding:3px 8px;border-radius:5px;">5% OFF</span></span>
              <span class="dm-text" style="display:block;padding:8px 12px 2px;color:#111111;font-size:14px;font-weight:bold;line-height:1.4;">Heritage Leather Weekender</span>
              <span class="dm-subtle" style="display:block;padding:0 12px;color:#777777;font-size:12px;text-decoration:line-through;">KSh 27,500</span>
              <span style="display:block;padding:0 12px 10px;color:#FF6B00;font-size:17px;font-weight:bold;">KSh 26,125</span>
              <span style="display:block;margin:0 12px 14px;background:#FF6B00;color:#ffffff;font-size:13px;font-weight:bold;text-align:center;padding:10px 0;border-radius:8px;">BUY NOW</span>
            </a>
          </td>
        </tr>
      </table>
    </td></tr>

    <!-- Secondary CTA -->
    <tr><td align="center" class="mob-pad" style="padding:22px 24px 8px;">
      <a href="https://www.myplug.co.ke/shop?utm_source=email&amp;utm_campaign=welcome&amp;utm_content=shop_all"
         style="display:inline-block;border:2px solid #FF6B00;color:#FF6B00;text-decoration:none;font-weight:bold;font-size:15px;padding:12px 28px;border-radius:10px;">
        Start shopping on the website
      </a>
    </td></tr>

    <!-- Trust row -->
    <tr><td align="center" class="mob-pad dm-muted" style="padding:20px 24px;color:#555555;font-size:13px;line-height:1.7;">
      Chat with <strong class="dm-text" style="color:#111111;">MyPlug</strong> to find what you need &nbsp;&bull;&nbsp; Pay with M-Pesa &nbsp;&bull;&nbsp; Delivery across Kenya
    </td></tr>

    <!-- Footer -->
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:20px 24px;color:#888888;font-size:12px;line-height:1.7;">
      You&rsquo;re receiving this because you created a MyPlug account.<br>
      MyPlug, Nairobi, Kenya<br>
      <a href="mailto:support@myplug.co.ke?subject=Unsubscribe" style="color:#FF6B00;">Unsubscribe</a>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`,

  'vendor_welcome': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Welcome to MyPlug: Complete your vendor onboarding</title>
<style>
  :root {
    color-scheme: light dark;
    supported-color-schemes: light dark;
  }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .mob-h1 { font-size: 30px !important; line-height: 1.18 !important; }
    .stack-col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    .cta-btn, .store-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-promo-box { background-color: rgba(255,107,0,0.08) !important; border-color: #FF6B00 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
    .dm-divider { border-color: #3f3f46 !important; }
    .store-btn { background-color: #27272a !important; border-color: #FF6B00 !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  Welcome to MyPlug, {{first_name}}! Complete your vendor onboarding and training to start selling.
</div>

<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">

  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">

    <!-- Hero -->
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">VENDOR ONBOARDING</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text mob-h1" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:36px;line-height:1.15;font-weight:normal;">Welcome to MyPlug,<br>{{first_name}}.</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.65;">
        Thank you for signing up as a MyPlug vendor! Your seller account has been created. The next step is to start and complete your onboarding and quick training so our team can review and approve your store.
      </p>
    </td></tr>

    <!-- Primary CTA Box -->
    <tr><td class="mob-pad-sm" style="padding:22px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:24px 20px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">NEXT STEP</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;margin:10px 0 18px;">Complete your onboarding &amp; training</div>
          <a href="https://www.myplug.co.ke/vendor-onboarding?utm_source=email&amp;utm_medium=vendor_welcome&amp;utm_campaign=vendor_onboarding&amp;utm_content=start_onboarding" class="cta-btn" style="display:inline-block;background:#FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 32px;border-radius:12px;">
            Start Onboarding Now &rarr;
          </a>
          <div class="dm-subtle" style="margin-top:14px;font-size:13px;color:#777777;">
            Takes just a few minutes to complete.
          </div>
        </td></tr>
      </table>
    </td></tr>

    <!-- Onboarding Steps -->
    <tr><td class="mob-pad" style="padding:20px 28px 10px;">
      <div class="dm-text" style="color:#111111;font-size:20px;font-weight:bold;margin-bottom:6px;">How to get your store approved</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="42" valign="top" style="padding:10px 0;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:#FF6B00;color:#ffffff;font-size:14px;font-weight:bold;border-radius:15px;">1</div></td>
          <td valign="top" style="padding:10px 0;">
            <div class="dm-text" style="color:#111111;font-size:16px;font-weight:bold;">Fill in your store &amp; payout details</div>
            <div class="dm-subtle" style="color:#777777;font-size:14px;line-height:1.6;margin-top:3px;">Add your brand name, business location, contact number, and payout information so customers and riders can reach you smoothly.</div>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="padding:10px 0;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:#FF6B00;color:#ffffff;font-size:14px;font-weight:bold;border-radius:15px;">2</div></td>
          <td valign="top" style="padding:10px 0;">
            <div class="dm-text" style="color:#111111;font-size:16px;font-weight:bold;">Complete the short vendor training</div>
            <div class="dm-subtle" style="color:#777777;font-size:14px;line-height:1.6;margin-top:3px;">Learn how orders, MyPlug Chat recommendations, packaging, and rider pickups work so your store starts strong.</div>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="padding:10px 0;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:#FF6B00;color:#ffffff;font-size:14px;font-weight:bold;border-radius:15px;">3</div></td>
          <td valign="top" style="padding:10px 0;">
            <div class="dm-text" style="color:#111111;font-size:16px;font-weight:bold;">Submit for review &amp; approval</div>
            <div class="dm-subtle" style="color:#777777;font-size:14px;line-height:1.6;margin-top:3px;">Once submitted, our team reviews your details and sends you an approval email so you can set your pickup location and upload products.</div>
          </td>
        </tr>
      </table>
    </td></tr>

    <!-- App download to track sales -->
    <tr><td class="mob-pad-sm" style="padding:12px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:22px 16px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">DOWNLOAD THE MYPLUG APP</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;margin:8px 0 16px;">Track your sales &amp; manage orders on the go</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:380px;">
            <tr>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://apps.apple.com/app/myplug-shop-through-chat/id6762205728?utm_source=email&amp;utm_medium=vendor_welcome&amp;utm_campaign=vendor_onboarding&amp;utm_content=app_appstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Download on the</span>App Store
                </a>
              </td>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://play.google.com/store/apps/details?id=com.myplugshopke.app&amp;utm_source=email&amp;utm_medium=vendor_welcome&amp;utm_campaign=vendor_onboarding&amp;utm_content=app_playstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Get it on</span>Google Play
                </a>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </td></tr>

    <!-- Support box -->
    <tr><td class="mob-pad-sm" style="padding:10px 24px 22px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td align="center" style="padding:18px 20px;">
          <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-bottom:4px;">Need help with onboarding?</div>
          <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.6;">
            Call us on <a href="tel:+254782009417" style="color:#FF6B00;font-weight:bold;text-decoration:none;">+254 782 009417</a> or email <a href="mailto:support@myplug.co.ke" style="color:#FF6B00;text-decoration:underline;">support@myplug.co.ke</a>.
          </div>
        </td></tr>
      </table>
    </td></tr>

    <!-- Footer -->
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:20px 24px;color:#888888;font-size:12px;line-height:1.7;">
      You&rsquo;re receiving this because you registered as a vendor on MyPlug.<br>
      MyPlug, Nairobi, Kenya<br>
      <a href="mailto:support@myplug.co.ke?subject=Unsubscribe" style="color:#FF6B00;">Unsubscribe</a>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`,

  'vendor_approved': `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>Congratulations! Your MyPlug vendor store is approved</title>
<style>
  :root {
    color-scheme: light dark;
    supported-color-schemes: light dark;
  }
  @media only screen and (max-width: 600px) {
    .outer-pad { padding: 0 !important; }
    .dm-card { border-radius: 0 !important; max-width: 100% !important; }
    .mob-pad { padding-left: 16px !important; padding-right: 16px !important; }
    .mob-pad-sm { padding-left: 12px !important; padding-right: 12px !important; }
    .mob-h1 { font-size: 30px !important; line-height: 1.18 !important; }
    .stack-col { display: block !important; width: 100% !important; box-sizing: border-box !important; }
    .cta-btn, .store-btn { display: block !important; width: 100% !important; box-sizing: border-box !important; text-align: center !important; }
  }
  @media (prefers-color-scheme: dark) {
    .dm-bg { background-color: #09090b !important; }
    .dm-card { background-color: #18181b !important; border: 1px solid #27272a !important; }
    .dm-surface { background-color: #27272a !important; border-color: #3f3f46 !important; }
    .dm-promo-box { background-color: rgba(255,107,0,0.08) !important; border-color: #FF6B00 !important; }
    .dm-footer { background-color: #121215 !important; color: #a1a1aa !important; }
    .dm-text { color: #f4f4f5 !important; }
    .dm-muted { color: #d4d4d8 !important; }
    .dm-subtle { color: #a1a1aa !important; }
    .dm-divider { border-color: #3f3f46 !important; }
    .store-btn { background-color: #27272a !important; border-color: #FF6B00 !important; }
  }
</style>
</head>
<body class="dm-bg" style="margin:0;padding:0;background:#f4f4f5;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:#f4f4f5;">
  Congratulations, {{first_name}}! Your MyPlug store is approved — set your pickup location and upload your products.
</div>

<table role="presentation" class="dm-bg" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f4f4f5;">
<tr><td align="center" class="outer-pad" style="padding:24px 12px;">

  <table role="presentation" class="dm-card" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:16px;overflow:hidden;font-family:Arial,Helvetica,sans-serif;">

    <!-- Hero -->
    <tr><td align="center" class="mob-pad" style="padding:28px 32px 10px;">
      <img src="https://www.myplug.co.ke/myplug-logo.png" width="140" alt="MyPlug" style="display:block;margin:0 auto 20px;border:0;height:auto;">
      <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">STORE APPROVED</div>
      <div style="width:36px;height:2px;background:#FF6B00;margin:12px auto 0;font-size:0;line-height:0;">&nbsp;</div>
      <h1 class="dm-text mob-h1" style="margin:18px 0 12px;color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:36px;line-height:1.15;font-weight:normal;">Congratulations,<br>{{first_name}}!</h1>
      <p class="dm-muted" style="margin:0;color:#444444;font-size:16px;line-height:1.65;">
        Your MyPlug vendor store is officially approved! Start by setting your <strong>pickup location</strong> in your dashboard, then upload your products so shoppers can discover and buy from you.
      </p>
    </td></tr>

    <!-- Primary CTA Box -->
    <tr><td class="mob-pad-sm" style="padding:22px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:24px 20px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">GET STARTED</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:24px;line-height:1.3;margin:10px 0 18px;">Set pickup location &amp; upload products</div>
          <a href="https://www.myplug.co.ke/vendor-dashboard?utm_source=email&amp;utm_medium=vendor_approved&amp;utm_campaign=vendor_launch&amp;utm_content=upload_products" class="cta-btn" style="display:inline-block;background:#FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:14px 32px;border-radius:12px;">
            Open Vendor Dashboard &rarr;
          </a>
        </td></tr>
      </table>
    </td></tr>

    <!-- Step 1: Pickup Location + Step 2: Upload Options -->
    <tr><td class="mob-pad" style="padding:20px 28px 10px;">
      <div class="dm-text" style="color:#111111;font-size:20px;font-weight:bold;margin-bottom:6px;">How to launch your store</div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
        <tr>
          <td width="42" valign="top" style="padding:10px 0;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:#FF6B00;color:#ffffff;font-size:14px;font-weight:bold;border-radius:15px;">1</div></td>
          <td valign="top" style="padding:10px 0;">
            <div class="dm-text" style="color:#111111;font-size:16px;font-weight:bold;">Set your Pickup Location first</div>
            <div class="dm-subtle" style="color:#777777;font-size:14px;line-height:1.6;margin-top:3px;">Open your Vendor Dashboard and pin your shop or warehouse pickup location so riders know exactly where to collect orders.</div>
          </td>
        </tr>
        <tr>
          <td width="42" valign="top" style="padding:10px 0;"><div style="width:30px;height:30px;line-height:30px;text-align:center;background:#FF6B00;color:#ffffff;font-size:14px;font-weight:bold;border-radius:15px;">2</div></td>
          <td valign="top" style="padding:10px 0;">
            <div class="dm-text" style="color:#111111;font-size:16px;font-weight:bold;">Choose how to upload your products</div>
            <div class="dm-subtle" style="color:#777777;font-size:14px;line-height:1.6;margin-top:3px;">
              MyPlug gives you 4 easy ways to add your catalog:
            </div>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:8px;">
              <tr><td class="dm-subtle" style="padding:4px 0;color:#777777;font-size:13px;line-height:1.55;"><strong class="dm-text" style="color:#111111;">&bull; Manual Upload:</strong> Add products one by one with clear photos, sizes/colors, price in KSh, and stock.</td></tr>
              <tr><td class="dm-subtle" style="padding:4px 0;color:#777777;font-size:13px;line-height:1.55;"><strong class="dm-text" style="color:#111111;">&bull; CSV / Excel Spreadsheet:</strong> Upload a spreadsheet to list dozens of products at once.</td></tr>
              <tr><td class="dm-subtle" style="padding:4px 0;color:#777777;font-size:13px;line-height:1.55;"><strong class="dm-text" style="color:#111111;">&bull; ZIP File Upload:</strong> Upload a single <code>.zip</code> file containing your product images and details in bulk.</td></tr>
              <tr><td class="dm-subtle" style="padding:4px 0;color:#777777;font-size:13px;line-height:1.55;"><strong class="dm-text" style="color:#111111;">&bull; Website / WooCommerce Import:</strong> Sync products directly from your existing website or WooCommerce store.</td></tr>
            </table>
          </td>
        </tr>
      </table>
    </td></tr>

    <!-- App download to track sales -->
    <tr><td class="mob-pad-sm" style="padding:12px 24px 8px;">
      <table role="presentation" class="dm-promo-box" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:rgba(255,107,0,0.06);border:1.5px solid #FF6B00;border-radius:16px;">
        <tr><td align="center" style="padding:22px 16px;">
          <div style="color:#FF6B00;font-size:12px;font-weight:bold;letter-spacing:3px;">DOWNLOAD THE MYPLUG APP</div>
          <div class="dm-text" style="color:#111111;font-family:Georgia,'Times New Roman',serif;font-size:22px;line-height:1.3;margin:8px 0 16px;">Track your sales &amp; manage orders anywhere</div>
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:380px;">
            <tr>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://apps.apple.com/app/myplug-shop-through-chat/id6762205728?utm_source=email&amp;utm_medium=vendor_approved&amp;utm_campaign=vendor_launch&amp;utm_content=app_appstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Download on the</span>App Store
                </a>
              </td>
              <td width="50%" class="stack-col" style="padding:5px;">
                <a href="https://play.google.com/store/apps/details?id=com.myplugshopke.app&amp;utm_source=email&amp;utm_medium=vendor_approved&amp;utm_campaign=vendor_launch&amp;utm_content=app_playstore" class="store-btn" style="display:block;text-align:center;background:#18181b;border:1.5px solid #FF6B00;color:#ffffff;text-decoration:none;font-size:16px;font-weight:bold;padding:12px 16px;border-radius:12px;">
                  <span style="display:block;font-size:10px;font-weight:normal;color:#d4d4d8;">Get it on</span>Google Play
                </a>
              </td>
            </tr>
          </table>
        </td></tr>
      </table>
    </td></tr>

    <!-- Support box -->
    <tr><td class="mob-pad-sm" style="padding:10px 24px 22px;">
      <table role="presentation" class="dm-surface" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#f7f7f8;border:1px solid #e3e3e6;border-radius:14px;">
        <tr><td align="center" style="padding:18px 20px;">
          <div class="dm-text" style="color:#111111;font-size:15px;font-weight:bold;margin-bottom:4px;">Need help setting up or uploading products?</div>
          <div class="dm-subtle" style="color:#777777;font-size:13px;line-height:1.6;">
            Call us on <a href="tel:+254782009417" style="color:#FF6B00;font-weight:bold;text-decoration:none;">+254 782 009417</a> or email <a href="mailto:support@myplug.co.ke" style="color:#FF6B00;text-decoration:underline;">support@myplug.co.ke</a>.
          </div>
        </td></tr>
      </table>
    </td></tr>

    <!-- Footer -->
    <tr><td align="center" class="dm-footer" style="background:#f0f0f1;padding:20px 24px;color:#888888;font-size:12px;line-height:1.7;">
      You&rsquo;re receiving this because your vendor store was approved on MyPlug.<br>
      MyPlug, Nairobi, Kenya<br>
      <a href="mailto:support@myplug.co.ke?subject=Unsubscribe" style="color:#FF6B00;">Unsubscribe</a>
    </td></tr>

  </table>
</td></tr>
</table>
</body>
</html>`
};

export function getTemplate(name: string): string {
  const clean = name.replace(/\.html$/, '');
  return TEMPLATES[clean] || '{{ body_html }}';
}
