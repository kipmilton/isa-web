const editable=['vendor_id','label','address','county','constituency','ward','latitude','longitude','contact_phone','contact_name','notes','is_primary','is_active','google_place_id','gps_accuracy_m','location_source','dhl_address'];
export function vendorPickupPayload(input:Record<string,any>,requireAddress=true) {
 const payload:Record<string,any>={};
 for(const key of editable)if(input[key]!==undefined)payload[key]=input[key];
 if(payload.dhl_address && Object.keys(payload.dhl_address).length){
  const a=payload.dhl_address;
  payload.dhl_address={countryCode:String(a.countryCode || 'KE').trim(),county:String(a.county || '').trim(),city:String(a.city || a.town || '').trim(),town:String(a.town || a.city || '').trim(),postalCode:String(a.postalCode || '').trim(),street:String(a.street || '').trim()};
  const p=payload.dhl_address;
  if(p.countryCode!=='KE' || !p.county || !p.city || !/^\d{5}$/.test(p.postalCode) || p.street.length<3 || p.street.length>300)throw Error('Complete the DHL county, town, five-digit postal code and street.');
  if(requireAddress && !String(payload.address || '').trim())payload.address=[p.street,p.city,p.county,p.postalCode,'Kenya'].join(', ');
 }
 if(requireAddress && !String(payload.address || '').trim())throw Error('Enter a pickup address or complete the DHL address.');
 if(payload.address!==undefined)payload.address=String(payload.address).trim();
 if(payload.label!==undefined)payload.label=String(payload.label || '').trim() || 'Primary Pickup';
 for(const key of ['latitude','longitude','gps_accuracy_m'])if(payload[key]==='')payload[key]=null;
 return payload;
}
