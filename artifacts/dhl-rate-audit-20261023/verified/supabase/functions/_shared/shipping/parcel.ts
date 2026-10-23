// One rated package per item unit: conservative until vendors provide packed parcels.
export const DEFAULT_DHL_PARCEL = Object.freeze({weightKg:1.5,lengthCm:30,widthCm:10,heightCm:40});
export function dhlPackages(items:any[]) {
 if(!Array.isArray(items) || !items.length)throw Error('DHL_ITEMS_REQUIRED');
 const packages:any[]=[];
 for(const item of items) {
  if(!Number.isInteger(item.quantity) || item.quantity<1 || item.quantity>99)throw Error('DHL_QUANTITY_INVALID');
  const product=item.product || item;
  const read=(key:string,fallback:number)=>{
   const value=product[key];
   if(value==null || value==='' || Number(value)===0)return fallback;
   if(!Number.isFinite(Number(value)) || Number(value)<0)throw Error('DHL_MEASUREMENTS_INVALID');
   return Number(value);
  };
  const parcel={weight:read('weight_kg',1.5),dimensions:{length:read('length_cm',30),width:read('width_cm',10),height:read('height_cm',40)}};
  for(let n=0;n<item.quantity;n++)packages.push(structuredClone(parcel));
 }
 if(packages.length>99)throw Error('DHL_TOO_MANY_PACKAGES');
 return packages;
}
export function postalAddress(input:any) {
 const countryCode=String(input?.countryCode || '').trim().toUpperCase();
 const city=String(input?.city || input?.town || '').trim();
 const postalCode=String(input?.postalCode || '').trim();
 const street=String(input?.street || '').trim();
 if(!/^[A-Z]{2}$/.test(countryCode) || !city || city.length>120 || street.length<3 || street.length>300 || postalCode.length>30 || (countryCode==='KE' && !/^\d{5}$/.test(postalCode)))throw Error('DHL_POSTAL_ADDRESS_REQUIRED');
 return {countryCode,city,postalCode,street,state:String(input.state || input.county || '').trim().slice(0,120)};
}
