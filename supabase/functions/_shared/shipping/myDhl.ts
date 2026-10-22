// Official MyDHL REST rating transport. This reads prices; it never books a shipment.
// Live checkout activation still requires DHL credentials, parcel data and account testing.
export class DhlRateError extends Error {
 constructor(public code:string,public status?:number){super(code);}
}
export function dhlAccessConfigured() {
 return !!(Deno.env.get('DHL_API_USERNAME') && Deno.env.get('DHL_API_PASSWORD') && Deno.env.get('DHL_ACCOUNT_NUMBER'));
}
export async function getMyDhlRates(input:{
 origin:{countryCode:string;city:string;postalCode?:string};
 destination:{countryCode:string;city:string;postalCode?:string};
 package:{weightKg:number;lengthCm:number;widthCm:number;heightCm:number};
 plannedShippingDate:string;
}) {
 if(!dhlAccessConfigured())throw new DhlRateError('DHL_NOT_CONFIGURED');
 const environment=Deno.env.get('DHL_ENVIRONMENT') || 'test';
 if(!['test','production'].includes(environment))throw new DhlRateError('DHL_ENVIRONMENT_INVALID');
 for(const address of [input.origin,input.destination])if(!/^[A-Z]{2}$/.test(address.countryCode) || !address.city.trim())throw new DhlRateError('DHL_ADDRESS_REQUIRED');
 if(Object.values(input.package).some(value=>typeof value!=='number' || !Number.isFinite(value) || value<=0))throw new DhlRateError('DHL_PACKAGE_REQUIRED');
 if(!/^\d{4}-\d{2}-\d{2}$/.test(input.plannedShippingDate))throw new DhlRateError('DHL_DATE_REQUIRED');
 const params=new URLSearchParams({accountNumber:Deno.env.get('DHL_ACCOUNT_NUMBER')!,
  originCountryCode:input.origin.countryCode,originCityName:input.origin.city,
  destinationCountryCode:input.destination.countryCode,destinationCityName:input.destination.city,
  weight:String(input.package.weightKg),length:String(input.package.lengthCm),width:String(input.package.widthCm),height:String(input.package.heightCm),
  plannedShippingDate:input.plannedShippingDate,unitOfMeasurement:'metric',
  isCustomsDeclarable:String(input.origin.countryCode!==input.destination.countryCode),requestEstimatedDeliveryDate:'true'});
 if(input.origin.postalCode)params.set('originPostalCode',input.origin.postalCode);
 if(input.destination.postalCode)params.set('destinationPostalCode',input.destination.postalCode);
 const base='https://express.api.dhl.com/mydhlapi'+(environment==='test'?'/test':'');
 let response;
 try{response=await fetch(base+'/rates?'+params,{headers:{Authorization:'Basic '+btoa(Deno.env.get('DHL_API_USERNAME')+':'+Deno.env.get('DHL_API_PASSWORD')),Accept:'application/json'},signal:AbortSignal.timeout(20000),redirect:'error'});}
 catch{throw new DhlRateError('DHL_UNAVAILABLE');}
 if(!response.ok)throw new DhlRateError('DHL_RATE_REQUEST_FAILED',response.status);
 let body;try{body=await response.json();}catch{throw new DhlRateError('DHL_RATE_FORMAT');}
 if(!Array.isArray(body?.products))throw new DhlRateError('DHL_RATE_FORMAT');
 const rates=body.products.flatMap((product:any)=>{
  if(!product || !Array.isArray(product.totalPrice))return [];
  const price=product.totalPrice.find((p:any)=>p?.currencyType==='BILLC' && p.priceCurrency==='KES');
  return typeof product.productCode==='string' && price && typeof price.price==='number' && Number.isFinite(price.price) && price.price>=0
   ? [{productCode:product.productCode,name:product.productName,fee:price.price,currency:'KES',sandbox:environment==='test'}]:[];
 });
 if(!rates.length)throw new DhlRateError('DHL_NO_KES_RATE');
 return rates;
}
