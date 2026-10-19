import { useEffect, useState } from 'react';
import { deliveryWindowNotice } from '@/lib/deliveryHours';
export default function DeliveryHoursNotice() {
  const [notice, setNotice] = useState(() => deliveryWindowNotice());
  useEffect(() => {
    const refresh = () => setNotice(deliveryWindowNotice());
    const timer = setInterval(refresh, 15000);
    window.addEventListener('focus', refresh);
    return () => { clearInterval(timer); window.removeEventListener('focus', refresh); };
  }, []);
  return notice ? <p role="status" className="my-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">{notice}</p> : null;
}
