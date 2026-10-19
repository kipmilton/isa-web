export function overnightDeliveryNotice(createdAt: string): string {
  const placed = new Date(createdAt);
  if (!Number.isFinite(placed.getTime())) return '';
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', hour: '2-digit', hourCycle: 'h23' }).format(placed));
  if (hour >= 8 && hour < 22) return '';
  const day = new Date(placed.getTime() + (hour >= 22 ? 24 * 60 * 60 * 1000 : 0));
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Nairobi', day: 'numeric', month: 'long' }).format(day);
  return `Delivery is scheduled from 8am on ${date} (Nairobi time).`;
}
