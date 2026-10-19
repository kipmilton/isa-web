import brandLogo from '@/assets/myplug-logo.png';
﻿import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { OrderWithDetails } from '@/types/order';

export function formatVendorOrder(order: OrderWithDetails, vendorId: string): string {
  const items = (order.items || []).filter(item => item.vendor_id === vendorId);
  const money = (value: number) => `${order.currency || 'KES'} ${Number(value).toFixed(2)}`;
  return [
    'MyPlug — Order details',
    `Order: ${order.order_number || order.id}`,
    `Placed: ${new Date(order.created_at).toLocaleString()}`,
    `Recipient: ${order.recipient_name || order.customer_name || 'Customer'}`,
    `Your pickup location: ${typeof order.pickup_location === 'object' ? order.pickup_location?.address || 'Location not set' : 'Location not set'}`,
    `Delivery fee: ${money(0)}`,
    ...(order.packaging_instructions ? [`Packaging instructions: ${order.packaging_instructions}`] : []),
    `Status: ${order.status.replace(/_/g, ' ')}`,
    `Gift packaging: ${order.is_gift ? 'Yes — package as a gift' : 'No'}`,
    '',
    'Your items:',
    ...items.flatMap(item => {
      const attrs = item.selected_attributes || { size: item.selected_size, color: item.selected_color, style: item.selected_style };
      const options = Object.entries(attrs).filter(([, value]) => value).map(([key, value]) => `${key}: ${String(value)}`).join(', ');
      return [item.product_name, ...(item.product_sku ? [`SKU: ${item.product_sku}`] : []), ...(options ? [options] : []), `Quantity: ${item.quantity} | Unit price: ${money(item.unit_price)} | Total: ${money(item.total_price ?? item.unit_price * item.quantity)}`, ''];
    }),
    `Your items total: ${money(items.reduce((sum, item) => sum + (item.total_price ?? item.unit_price * item.quantity), 0))}`,
    '',
    'Package the items securely. Once ready, click Accept and a MyPlug rider will collect them.',
  ].join('\n');
}

export async function downloadVendorOrder(order: OrderWithDetails, vendorId: string): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  doc.setProperties({ title: 'MyPlug Order '+(order.order_number || order.id), author: 'MyPlug', subject: 'Vendor order details' });
  let logo: Uint8Array | undefined;
  try {
    const response = await fetch(brandLogo);
    if (response.ok) logo = new Uint8Array(await response.arrayBuffer());
  } catch { /* The wordmark still identifies the document when the logo is unavailable. */ }
  const header = () => {
    doc.setFillColor(255,106,0); doc.rect(0,0,210,3,'F');
    let textX = 16;
    if (logo) {
      try { const props = doc.getImageProperties(logo); const ratio = Math.min(24/props.width,24/props.height);
        doc.addImage(logo,'PNG',16,10,props.width*ratio,props.height*ratio); textX=46;
      } catch { /* Fall back to the wordmark. */ }
    }
    doc.setFont('helvetica','bold'); doc.setFontSize(24); doc.setTextColor(255,106,0); doc.text('MyPlug',textX,21);
    doc.setFont('helvetica','normal'); doc.setFontSize(10); doc.setTextColor(75,85,99); doc.text('Shop Through Chat',textX,28);
    doc.setFont('helvetica','bold'); doc.setFontSize(12); doc.text('ORDER DETAILS',194,21,{align:'right'});
    doc.setDrawColor(230,232,235); doc.line(16,38,194,38);
  };
  header(); let y=48;
  for (const line of formatVendorOrder(order,vendorId).split('\n').slice(1)) {
    const emphasis = line.startsWith('Order:') || line === 'Your items:' || line.startsWith('Your items total:') || line.startsWith('Gift packaging:');
    doc.setFont('helvetica',emphasis?'bold':'normal'); doc.setFontSize(11); doc.setTextColor(31,41,55);
    const wrapped = line ? doc.splitTextToSize(line,178) as string[] : [''];
    for(const part of wrapped) {
      if(y>272) { doc.addPage(); header(); y=48; }
      doc.text(part,16,y); y+=6;
    }
  }
  const pages=doc.getNumberOfPages();
  for(let page=1;page<=pages;page++) {
    doc.setPage(page); doc.setDrawColor(230,232,235); doc.line(16,281,194,281);
    doc.setFont('helvetica','normal'); doc.setFontSize(9); doc.setTextColor(107,114,128);
    doc.text('MyPlug | Vendor order details',16,288); doc.text(page+' / '+pages,194,288,{align:'right'});
  }
  const filename = `MyPlug-order-${(order.order_number || order.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
  if (Capacitor.isNativePlatform()) {
    const file = await Filesystem.writeFile({ path: filename, data: doc.output('datauristring').split(',')[1], directory: Directory.Cache });
    // The native sheet lets the vendor save the file to a location of their choice.
    await Share.share({ title: 'Order details', files: [file.uri], dialogTitle: 'Save order details' });
    return;
  }
  const url = URL.createObjectURL(doc.output('blob'));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
