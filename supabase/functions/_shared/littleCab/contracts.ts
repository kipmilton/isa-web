export function providerStatus(payload: any): string | null {
  const candidates = [payload?.tripStatus, payload?.status?.tripStatus, payload?.data?.tripStatus, typeof payload?.status === 'string' ? payload.status : null];
  const states: Record<string,string> = { ACCEPTED:'driver_assigned', ASSIGNED:'driver_assigned', DRIVER_ASSIGNED:'driver_assigned', EN_ROUTE:'driver_en_route', ARRIVED:'driver_arrived', PICKUP_COMPLETE:'picked_up', PICKED_UP:'picked_up', STARTED:'in_transit', ONGOING:'in_transit', IN_TRANSIT:'in_transit', COMPLETED:'delivered', ENDED:'delivered', DELIVERED:'delivered', CANCELLED:'cancelled', CANCELED:'cancelled', FAILED:'delivery_failed' };
  // A top-level RATED marker can accompany status.tripStatus=ENDED.
  // Ignore unrecognized metadata and use the documented progress field.
  for (const raw of candidates) {
    const key = String(raw || '').trim().toUpperCase().replace(/[ -]/g, '_');
    if (key === 'PARTIAL_DELIVERY') return 'in_transit';
    if (states[key]) return states[key];
  }
  return null;
}
export function normalizeCourierPayload(payload: any): any {
  const driver = payload?.driver ?? payload?.Driver;
  const car = payload?.car ?? payload?.Car;
  return { ...payload,
    ...(driver && typeof driver === 'object' && !Array.isArray(driver) ? { driver: { ...driver,
      name: driver.name || driver.Name, mobile: driver.mobile || driver.phone || driver.Phone || driver.mobileNumber,
      picture: driver.picture || driver.Picture, rating: driver.rating || driver.Rating } } : {}),
    ...(car && typeof car === 'object' && !Array.isArray(car) ? { car: { ...car, plate: car.plate || car.registration || car.reg } } : {}),
  };
}
export function coordinates(lat: unknown,lng: unknown): boolean {
  return lat !== null && lat !== undefined && lat !== '' && lng !== null && lng !== undefined && lng !== '' && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng)) && Math.abs(Number(lat))<=90 && Math.abs(Number(lng))<=180;
}
export function kenyaPhone(value: unknown): string {
  let phone=String(value || '').replace(/[\s()+-]/g,'');
  if (/^[17]\d{8}$/.test(phone)) phone='254'+phone;
  if (/^0[17]\d{8}$/.test(phone)) phone='254'+phone.slice(1);
  if (!/^254[17]\d{8}$/.test(phone)) throw new Error('A valid Kenya pickup and recipient phone is required');
  return phone;
}
export function pickupPhone(...values: unknown[]): string {
  for (const value of values) {
    try { return kenyaPhone(value); } catch { /* Try the vendor's other saved contact. */ }
  }
  throw new Error('Valid vendor pickup phone required');
}
export function trackingUrl(payload: any,field: string,hosts: string[]): string | null {
  if (!field || !hosts.length) return null;
  const value=field.split('.').reduce((o,k)=>o && typeof o==='object' ? o[k] : undefined,payload);
  if(typeof value!=='string') return null;
  try {const url=new URL(value);return url.protocol==='https:' && !url.username && !url.password && hosts.includes(url.hostname) ? url.href : null;} catch {return null;}
}
export function estimateAmount(payload: any,field: string): number {
  const value=field.split('.').reduce((o,k)=>o && typeof o==='object' ? o[k] : undefined,payload);
  if(!field || value===null || value===undefined || value==='' || !Number.isFinite(Number(value)) || Number(value)<0) throw new Error('Courier quote format is not configured or returned an invalid amount');
  return Number(value);
}

// Observed UAT response: estimates:[{vehicle:'PARCELS',estimate:'380 - 400'}].
// Select by category, never by array position; choosing a charge is a separate policy.
export function vehicleEstimate(payload: any, vehicle: string): { minimum: number; maximum: number; currency: string; vehicle: string } {
  if (!vehicle || payload?.currency !== 'KES' || !Array.isArray(payload?.estimates)) throw new Error('Invalid courier estimate response');
  const matches = payload.estimates.filter((entry: any) => entry?.vehicle === vehicle);
  if (matches.length !== 1) throw new Error('Configured courier category has no unique estimate');
  const value = matches[0].estimate;
  const match = (typeof value === 'string' || typeof value === 'number')
    ? String(value).trim().match(/^(\d+(?:\.\d+)?)\s*(?:[-–]\s*(\d+(?:\.\d+)?))?$/) : null;
  if (!match) throw new Error('Invalid courier estimate range');
  const minimum = Number(match[1]), maximum = Number(match[2] ?? match[1]);
  if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || maximum < minimum) throw new Error('Invalid courier estimate range');
  return { minimum, maximum, currency: 'KES', vehicle };
}

/** The threshold selects a courier; DHL charges require a separate account quote. */
export function deliveryPricing(sourceFee: number) {
  if (!Number.isFinite(sourceFee) || sourceFee < 0) throw new Error('Invalid delivery fee');
  const countrywide = sourceFee > 2000;
  return { fee: countrywide ? null : sourceFee, courierProvider: countrywide ? 'dhl' : 'little_cab',
    pricingPolicy: countrywide ? 'dhl_live_quote_required' : 'little_cab_upper_estimate',
    etaMessage: countrywide ? 'DHL delivery; arrival date confirmed after booking' : 'Up to 48 hours' };
}
