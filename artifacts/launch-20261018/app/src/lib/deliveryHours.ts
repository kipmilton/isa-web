export const DELIVERY_TIME_ZONE = 'Africa/Nairobi';
export function isDeliveryHours(now: Date = new Date()): boolean {
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: DELIVERY_TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(now));
  return hour >= 8 && hour < 22;
}
export function deliveryWindowNotice(now: Date = new Date()): string | null {
  if (isDeliveryHours(now)) return null;
  const hour = Number(new Intl.DateTimeFormat('en-GB', { timeZone: DELIVERY_TIME_ZONE, hour: '2-digit', hourCycle: 'h23' }).format(now));
  return `Delivery is scheduled for ${hour >= 22 ? 'tomorrow' : 'today'} from 8am (Nairobi time). Vendors accept orders between 8am and 10pm.`;
}
