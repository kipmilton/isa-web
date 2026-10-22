export function needsVendorAcceptance(order:{status:string;booking_state?:string}) {
 return ['pending','paid','awaiting_vendor_acceptance'].includes(order.status) &&
  !['verification_pending','queued','processing','submitted','needs_review','blocked','booked','pickup'].includes(order.booking_state || '');
}
