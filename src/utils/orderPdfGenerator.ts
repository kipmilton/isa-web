// PDF Generator for Orders
// Uses browser print functionality for clean PDF generation

interface OrderPdfData {
  orderId: string;
  orderNumber: string;
  orderDate: string;
  status: string;
  paymentStatus: string;
  items: Array<{
    name: string;
    quantity: number;
    unitPrice: number;
    total: number;
    sku?: string;
  }>;
  subtotal: number;
  deliveryFee: number;
  totalAmount: number;
  packagingGuidelines?: string;
  customerRequests?: string;
  // Vendor specific
  pickupLocation?: {
    county?: string;
    constituency?: string;
    ward?: string;
    address?: string;
  };
  customerName?: string;
  // Admin specific
  customerEmail?: string;
  customerPhone?: string;
  customerWhatsapp?: string;
  deliveryAddress?: string;
  deliveryLocation?: {
    county?: string;
    constituency?: string;
    ward?: string;
  };
  vendorInfo?: {
    name: string;
    email?: string;
    phone?: string;
    pickupLocation?: {
      county?: string;
      constituency?: string;
      ward?: string;
      address?: string;
    };
  };
  paymentMethod?: string;
}

const escapeHtml = (value: unknown): string => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]!));

const COMPANY_LOGO = '/myplug-logo.png';
const COMPANY_NAME = 'MyPlug Technologies Limited';
const COMPANY_EMAIL = 'support@myplug.co.ke';

const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-KE', {
    style: 'currency',
    currency: 'KES',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount || 0).replace('KSh', 'KSh ');
};

const formatLocation = (location?: { county?: string; constituency?: string; ward?: string; address?: string }): string => {
  if (!location) return 'Not specified';
  const parts = [location.county, location.constituency, location.ward].filter(Boolean);
  const locationStr = parts.join(', ');
  if (location.address) {
    return locationStr ? `${location.address} (${locationStr})` : location.address;
  }
  return locationStr || 'Not specified';
};

export const generateVendorOrderPdf = (data: OrderPdfData): void => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow pop-ups to download the PDF');
    return;
  }

  const pickupLocationStr = formatLocation(data.pickupLocation);

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Order ${data.orderNumber} - Vendor Copy</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 40px; color: #333; max-width: 800px; margin: 0 auto; }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #f97316; padding-bottom: 20px; }
        .logo { max-height: 60px; margin-bottom: 10px; }
        .company-name { font-size: 24px; font-weight: bold; color: #f97316; }
        .company-email { font-size: 12px; color: #666; }
        .document-title { font-size: 18px; font-weight: bold; margin: 20px 0; color: #333; }
        .section { margin-bottom: 20px; }
        .section-title { font-size: 14px; font-weight: bold; margin-bottom: 10px; color: #f97316; border-bottom: 1px solid #eee; padding-bottom: 5px; }
        .info-row { display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 13px; }
        .info-label { color: #666; }
        .info-value { font-weight: 500; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th, td { padding: 10px; text-align: left; border-bottom: 1px solid #eee; font-size: 13px; }
        th { background-color: #f8f8f8; font-weight: 600; }
        .total-row { font-weight: bold; background-color: #fff7ed; }
        .highlight-box { background-color: #fef3e2; border: 1px solid #fed7aa; border-radius: 8px; padding: 15px; margin: 15px 0; }
        .highlight-title { font-weight: bold; color: #ea580c; margin-bottom: 5px; }
        .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 500; }
        .badge-pending { background-color: #fef3c7; color: #92400e; }
        .badge-processing { background-color: #dbeafe; color: #1e40af; }
        .badge-out-for-delivery { background-color: #e9d5ff; color: #7c3aed; }
        .badge-completed { background-color: #d1fae5; color: #065f46; }
        .footer { margin-top: 40px; text-align: center; font-size: 11px; color: #666; border-top: 1px solid #eee; padding-top: 20px; }
        .route-box { background-color: #ecfdf5; border: 1px solid #6ee7b7; border-radius: 8px; padding: 15px; margin: 15px 0; }
        .route-title { font-weight: bold; color: #059669; margin-bottom: 10px; }
        .route-arrow { text-align: center; font-size: 20px; color: #059669; margin: 10px 0; }
        @media print { body { padding: 20px; } }
      </style>
    </head>
    <body>
      <div class="header">
        <img src="${COMPANY_LOGO}" class="logo" alt="MyPlug Logo" onerror="this.style.display='none'" />
        <div class="company-name">${COMPANY_NAME}</div>
        <div class="company-email">${COMPANY_EMAIL}</div>
      </div>

      <div class="document-title">VENDOR ORDER COPY - ${data.orderNumber}</div>

      <div class="section">
        <div class="section-title">Order Information</div>
        <div class="info-row">
          <span class="info-label">Order Number:</span>
          <span class="info-value">${data.orderNumber}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Order Date:</span>
          <span class="info-value">${data.orderDate}</span>
        </div>
        <div class="info-row">
          <span class="info-label">Status:</span>
          <span class="badge badge-${data.status.replace(/\s+/g, '-').toLowerCase()}">${data.status}</span>
        </div>
        ${data.customerName ? `
        <div class="info-row">
          <span class="info-label">Customer Name:</span>
          <span class="info-value">${escapeHtml(data.customerName)}</span>
        </div>
        ` : ''}
      </div>

      <div class="route-box">
        <div class="route-title">📍 Pickup Location (Your Store)</div>
        <div style="font-size: 14px; font-weight: 500;">${escapeHtml(pickupLocationStr)}</div>
        <p style="font-size: 12px; color: #666; margin-top: 5px;">Prepare items at this location for pickup by delivery partner</p>
      </div>

      <div class="section">
        <div class="section-title">Order Items</div>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Quantity</th>
              <th>Unit Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${data.items.map(item => `
            <tr>
              <td>${escapeHtml(item.name)}${item.sku ? ` <br><small style="color:#666">SKU: ${escapeHtml(item.sku)}</small>` : ''}</td>
              <td>${item.quantity}</td>
              <td>${formatCurrency(item.unitPrice)}</td>
              <td>${formatCurrency(item.total)}</td>
            </tr>
            `).join('')}
            <tr class="total-row">
              <td colspan="3">Subtotal</td>
              <td>${formatCurrency(data.subtotal)}</td>
            </tr>
            <tr>
              <td colspan="3">Delivery Fee</td>
              <td>${formatCurrency(data.deliveryFee)}</td>
            </tr>
            <tr class="total-row">
              <td colspan="3"><strong>Total Amount</strong></td>
              <td><strong>${formatCurrency(data.totalAmount)}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      ${data.packagingGuidelines ? `
      <div class="highlight-box">
        <div class="highlight-title">📦 Packaging Guidelines</div>
        <div>${escapeHtml(data.packagingGuidelines)}</div>
      </div>
      ` : ''}

      ${data.customerRequests ? `
      <div class="highlight-box">
        <div class="highlight-title">📝 Special Requests</div>
        <div>${escapeHtml(data.customerRequests)}</div>
      </div>
      ` : ''}

      <div class="footer">
        <p>Generated on ${new Date().toLocaleString()}</p>
        <p>This is a vendor copy - Customer delivery address is not included for privacy</p>
        <p>© ${new Date().getFullYear()} ${COMPANY_NAME}</p>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  
  printWindow.onload = () => {
    printWindow.print();
  };
};

export const generateAdminOrderPdf = (data: OrderPdfData): void => {
  const printWindow = window.open('', '_blank');
  if (!printWindow) {
    alert('Please allow pop-ups to download the PDF');
    return;
  }

  const deliveryLocationStr = formatLocation(data.deliveryLocation);
  const pickupLocationStr = data.vendorInfo?.pickupLocation 
    ? formatLocation(data.vendorInfo.pickupLocation)
    : 'Not specified';

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Order ${data.orderNumber} - Admin Copy</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: Arial, sans-serif; padding: 40px; color: #333; max-width: 800px; margin: 0 auto; }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #f97316; padding-bottom: 20px; }
        .logo { max-height: 60px; margin-bottom: 10px; }
        .company-name { font-size: 24px; font-weight: bold; color: #f97316; }
        .company-email { font-size: 12px; color: #666; }
        .document-title { font-size: 18px; font-weight: bold; margin: 20px 0; color: #333; }
        .section { margin-bottom: 20px; }
        .section-title { font-size: 14px; font-weight: bold; margin-bottom: 10px; color: #f97316; border-bottom: 1px solid #eee; padding-bottom: 5px; }
        .info-row { display: flex; justify-content: space-between; margin-bottom: 5px; font-size: 13px; }
        .info-label { color: #666; }
        .info-value { font-weight: 500; }
        table { width: 100%; border-collapse: collapse; margin: 10px 0; }
        th, td { padding: 10px; text-align: left; border-bottom: 1px solid #eee; font-size: 13px; }
        th { background-color: #f8f8f8; font-weight: 600; }
        .total-row { font-weight: bold; background-color: #fff7ed; }
        .highlight-box { background-color: #fef3e2; border: 1px solid #fed7aa; border-radius: 8px; padding: 15px; margin: 15px 0; }
        .highlight-title { font-weight: bold; color: #ea580c; margin-bottom: 5px; }
        .badge { display: inline-block; padding: 4px 12px; border-radius: 20px; font-size: 12px; font-weight: 500; }
        .badge-pending { background-color: #fef3c7; color: #92400e; }
        .badge-processing { background-color: #dbeafe; color: #1e40af; }
        .badge-out-for-delivery { background-color: #e9d5ff; color: #7c3aed; }
        .badge-completed { background-color: #d1fae5; color: #065f46; }
        .two-column { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
        .route-box { background-color: #ecfdf5; border: 1px solid #6ee7b7; border-radius: 8px; padding: 15px; margin: 15px 0; }
        .route-title { font-weight: bold; color: #059669; margin-bottom: 10px; font-size: 14px; }
        .route-section { margin-bottom: 15px; }
        .route-label { font-size: 12px; color: #666; margin-bottom: 3px; }
        .route-value { font-size: 14px; font-weight: 500; }
        .route-arrow { text-align: center; font-size: 24px; color: #059669; margin: 10px 0; }
        .footer { margin-top: 40px; text-align: center; font-size: 11px; color: #666; border-top: 1px solid #eee; padding-top: 20px; }
        @media print { body { padding: 20px; } }
      </style>
    </head>
    <body>
      <div class="header">
        <img src="${COMPANY_LOGO}" class="logo" alt="MyPlug Logo" onerror="this.style.display='none'" />
        <div class="company-name">${COMPANY_NAME}</div>
        <div class="company-email">${COMPANY_EMAIL}</div>
      </div>

      <div class="document-title">ADMIN ORDER COPY - ${data.orderNumber}</div>

      <div class="two-column">
        <div class="section">
          <div class="section-title">Order Information</div>
          <div class="info-row">
            <span class="info-label">Order Number:</span>
            <span class="info-value">${data.orderNumber}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Order Date:</span>
            <span class="info-value">${data.orderDate}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Status:</span>
            <span class="badge badge-${data.status.replace(/\s+/g, '-').toLowerCase()}">${data.status}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Payment Status:</span>
            <span class="badge badge-${data.paymentStatus.replace(/\s+/g, '-').toLowerCase()}">${data.paymentStatus}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Payment Method:</span>
            <span class="info-value">${data.paymentMethod || 'N/A'}</span>
          </div>
        </div>

        <div class="section">
          <div class="section-title">Customer Information</div>
          <div class="info-row">
            <span class="info-label">Name:</span>
            <span class="info-value">${data.customerName || 'N/A'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Email:</span>
            <span class="info-value">${data.customerEmail || 'N/A'}</span>
          </div>
          <div class="info-row">
            <span class="info-label">Phone:</span>
            <span class="info-value">${data.customerPhone || 'N/A'}</span>
          </div>
          ${data.customerWhatsapp ? `
          <div class="info-row">
            <span class="info-label">WhatsApp:</span>
            <span class="info-value">${data.customerWhatsapp}</span>
          </div>
          ` : ''}
        </div>
      </div>

      <!-- Delivery Route Section -->
      <div class="route-box">
        <div class="route-title">🚚 Delivery Route</div>
        
        <div class="route-section">
          <div class="route-label">📍 PICKUP FROM (Vendor Location)</div>
          <div class="route-value">${pickupLocationStr}</div>
          ${data.vendorInfo ? `
          <div style="font-size: 12px; color: #666; margin-top: 5px;">
            Vendor: ${data.vendorInfo.name}
            ${data.vendorInfo.phone ? ` | Phone: ${data.vendorInfo.phone}` : ''}
            ${data.vendorInfo.email ? ` | Email: ${data.vendorInfo.email}` : ''}
          </div>
          ` : ''}
        </div>
        
        <div class="route-arrow">↓</div>
        
        <div class="route-section">
          <div class="route-label">📍 DELIVER TO (Customer Location)</div>
          <div class="route-value">${deliveryLocationStr}</div>
          ${data.deliveryAddress ? `
          <div style="font-size: 12px; color: #666; margin-top: 5px;">Address: ${data.deliveryAddress}</div>
          ` : ''}
        </div>
      </div>

      ${data.vendorInfo ? `
      <div class="section">
        <div class="section-title">Vendor Information</div>
        <div class="info-row">
          <span class="info-label">Vendor Name:</span>
          <span class="info-value">${data.vendorInfo.name}</span>
        </div>
        ${data.vendorInfo.email ? `
        <div class="info-row">
          <span class="info-label">Vendor Email:</span>
          <span class="info-value">${data.vendorInfo.email}</span>
        </div>
        ` : ''}
        ${data.vendorInfo.phone ? `
        <div class="info-row">
          <span class="info-label">Vendor Phone:</span>
          <span class="info-value">${data.vendorInfo.phone}</span>
        </div>
        ` : ''}
        ${data.vendorInfo.pickupLocation ? `
        <div class="info-row">
          <span class="info-label">Pickup Location:</span>
          <span class="info-value">${pickupLocationStr}</span>
        </div>
        ` : ''}
      </div>
      ` : ''}

      <div class="section">
        <div class="section-title">Order Items</div>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Quantity</th>
              <th>Unit Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${data.items.map(item => `
            <tr>
              <td>${item.name}${item.sku ? ` <br><small style="color:#666">SKU: ${item.sku}</small>` : ''}</td>
              <td>${item.quantity}</td>
              <td>${formatCurrency(item.unitPrice)}</td>
              <td>${formatCurrency(item.total)}</td>
            </tr>
            `).join('')}
            <tr class="total-row">
              <td colspan="3">Subtotal</td>
              <td>${formatCurrency(data.subtotal)}</td>
            </tr>
            <tr>
              <td colspan="3">Delivery Fee</td>
              <td>${formatCurrency(data.deliveryFee)}</td>
            </tr>
            <tr class="total-row">
              <td colspan="3"><strong>Total Amount</strong></td>
              <td><strong>${formatCurrency(data.totalAmount)}</strong></td>
            </tr>
          </tbody>
        </table>
      </div>

      ${data.packagingGuidelines ? `
      <div class="highlight-box">
        <div class="highlight-title">📦 Packaging Guidelines</div>
        <div>${data.packagingGuidelines}</div>
      </div>
      ` : ''}

      ${data.customerRequests ? `
      <div class="highlight-box">
        <div class="highlight-title">📝 Special Requests</div>
        <div>${data.customerRequests}</div>
      </div>
      ` : ''}

      <div class="footer">
        <p>Generated on ${new Date().toLocaleString()}</p>
        <p>CONFIDENTIAL - Admin Copy with Full Delivery Details</p>
        <p>© ${new Date().getFullYear()} ${COMPANY_NAME}</p>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
  
  printWindow.onload = () => {
    printWindow.print();
  };
};
