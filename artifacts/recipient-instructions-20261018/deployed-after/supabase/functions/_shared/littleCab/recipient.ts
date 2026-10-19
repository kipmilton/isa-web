export function deliveryRecipient(order: any, customer: any): { name: string; instructions: string } {
  const name = String(order.recipient_name || [customer.first_name, customer.last_name].filter(Boolean).join(' ') || 'Customer').trim();
  // Old orders used notes. An explicitly empty new field means no instructions.
  const instructions = String(order.delivery_instructions ?? order.notes ?? '').trim();
  return { name, instructions: instructions.slice(0, 2000) };
}
