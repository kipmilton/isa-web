import { KENYA_REST_OF_COUNTRY } from './locations.ts';

export function domesticDestination(input: any) {
 const county=KENYA_REST_OF_COUNTRY.find(c=>c.county===input?.county);
 const town=county?.towns.find(t=>t.name===input?.town && t.postalCode===input?.postalCode);
 const street=typeof input?.street==='string' ? input.street.trim() : '';
 if(!county || !town || town.latitude < -5 || town.latitude > 5 || town.longitude < 33 || town.longitude > 43 || street.length<3 || street.length>300) throw Error('Choose a valid county, town and delivery address.');
 return {latitude:town.latitude,longitude:town.longitude,
  address:[street,town.name,county.county,`Postal Code ${town.postalCode}`,'Kenya'].join(', '),
  destination:{countryCode:'KE',country:'Kenya',county:county.county,town:town.name,street,postalCode:town.postalCode}};
}
