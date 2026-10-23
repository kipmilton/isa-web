import { DhlRateError, dhlAccessConfigured } from './myDhl.ts';
import { postalAddress, dhlPackages } from './parcel.ts';
import { applyCustoms } from './customs.ts';
export function dhlEnvironment(){return Deno.env.get('DHL_ENVIRONMENT') || 'test';}
async function request(path:string,body?:any,reference?:string) {
 if(!dhlAccessConfigured())throw new DhlRateError('DHL_NOT_CONFIGURED');
 const environment=dhlEnvironment();
 if(!['test','production'].includes(environment))throw new DhlRateError('DHL_ENVIRONMENT_INVALID');
 const headers:Record<string,string>={Authorization:'Basic '+btoa(Deno.env.get('DHL_API_USERNAME')+':'+Deno.env.get('DHL_API_PASSWORD')),Accept:'application/json','Content-Type':'application/json'};
 if(reference)headers['Message-Reference']=reference;
 let response;
 try{response=await fetch('https://express.api.dhl.com/mydhlapi'+(environment==='test'?'/test':'')+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,redirect:'error',signal:AbortSignal.timeout(30000)});}
 catch(err){console.error('[DHL Fetch Error]',err);throw new DhlRateError('DHL_RESULT_UNKNOWN');}
 if(!response.ok){
   const errText = await response.text().catch(()=> '');
   console.error('[DHL Error Response]', response.status, errText);
   throw new DhlRateError(`DHL_${response.status}: ${errText.slice(0, 300)}`, response.status);
 }
 try{return await response.json();}catch{throw new DhlRateError('DHL_RESPONSE_INVALID');}
}
const KENYA_DHL_HUBS: Record<string, string> = {
  'nairobi': 'Nairobi',
  'mombasa': 'Mombasa',
  'kwale': 'Mombasa',
  'kilifi': 'Malindi',
  'tana river': 'Malindi',
  'lamu': 'Lamu',
  'taita-taveta': 'Voi',
  'taita taveta': 'Voi',
  'garissa': 'Garissa',
  'wajir': 'Wajir',
  'mandera': 'Mandera',
  'marsabit': 'Marsabit',
  'isiolo': 'Isiolo',
  'meru': 'Meru',
  'tharaka-nithi': 'Meru',
  'tharaka nithi': 'Meru',
  'embu': 'Embu',
  'kitui': 'Kitui',
  'machakos': 'Machakos',
  'makueni': 'Machakos',
  'nyandarua': 'Nakuru',
  'nyeri': 'Nyeri',
  'kirinyaga': 'Kerugoya',
  'murang\'a': 'Thika',
  'muranga': 'Thika',
  'kiambu': 'Thika',
  'turkana': 'Lodwar',
  'west pokot': 'Kitale',
  'samburu': 'Nanyuki',
  'trans-nzoia': 'Kitale',
  'trans nzoia': 'Kitale',
  'uasin gishu': 'Eldoret',
  'elgeyo-marakwet': 'Eldoret',
  'elgeyo marakwet': 'Eldoret',
  'nandi': 'Eldoret',
  'baringo': 'Nakuru',
  'laikipia': 'Nanyuki',
  'nakuru': 'Nakuru',
  'narok': 'Nakuru',
  'kajiado': 'Nairobi',
  'kericho': 'Kericho',
  'bomet': 'Kericho',
  'kakamega': 'Kakamega',
  'vihiga': 'Kisumu',
  'bungoma': 'Bungoma',
  'busia': 'Kisumu',
  'siaya': 'Kisumu',
  'kisumu': 'Kisumu',
  'homa bay': 'Kisumu',
  'migori': 'Kisumu',
  'kisii': 'Kisii',
  'nyamira': 'Kisii',
};

const MAJOR_KENYA_DHL_STATIONS = new Set([
  'nairobi', 'mombasa', 'kisumu', 'nakuru', 'eldoret', 'malindi',
  'nyeri', 'nanyuki', 'thika', 'kericho', 'kisii', 'kitale',
  'machakos', 'embu', 'meru', 'kakamega', 'bungoma', 'kerugoya',
  'garissa', 'lamu', 'lodwar', 'voi', 'isiolo', 'naivasha'
]);

export function dhlPostal(input:any) {
 const a=postalAddress(input);
 // DHL address lines are limited to 45 characters; reject truncation/lost instructions.
 if(a.street.length>135)throw Error('DHL_STREET_TOO_LONG');
 const lines=a.street.match(/.{1,45}/g)!;

 let cityName = a.city;
 if (a.countryCode === 'KE') {
   const county = (a.state || input?.county || '').trim().toLowerCase();
   const postal = (a.postalCode || '').trim();
   const cityLower = (a.city || '').trim().toLowerCase();

   if (postal.startsWith('00') || county.includes('nairobi')) {
     cityName = 'Nairobi';
   } else if (MAJOR_KENYA_DHL_STATIONS.has(cityLower)) {
     cityName = a.city;
   } else if (KENYA_DHL_HUBS[county]) {
     cityName = KENYA_DHL_HUBS[county];
   } else {
     cityName = a.city || 'Nairobi';
   }
 }

 return {
   countryCode: a.countryCode,
   cityName: cityName,
   postalCode: a.postalCode,
   addressLine1: lines[0],
   ...(lines[1]?{addressLine2:lines[1]}:{}),
   ...(lines[2]?{addressLine3:lines[2]}:{}),
   ...(a.countryCode!=='KE' && a.state?{provinceCode:a.state}:{})
 };
}
export async function quoteDhl(input:{origin:any;destination:any;items:any[];shippingDateTime:string;declaredValue:number}) {
 const origin=dhlPostal(input.origin),destination=dhlPostal(input.destination);
 const packages=dhlPackages(input.items);
 if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}GMT[+-]\d{2}:\d{2}$/.test(input.shippingDateTime))throw Error('DHL_DATE_REQUIRED');
 if(!Number.isFinite(input.declaredValue) || input.declaredValue<=0)throw Error('DHL_VALUE_REQUIRED');
 const payload={customerDetails:{shipperDetails:origin,receiverDetails:destination},accounts:[{typeCode:'shipper',number:Deno.env.get('DHL_ACCOUNT_NUMBER')}],
 plannedShippingDateAndTime:input.shippingDateTime,unitOfMeasurement:'metric',isCustomsDeclarable:origin.countryCode!==destination.countryCode,
 monetaryAmount:[{typeCode:'declaredValue',value:input.declaredValue,currency:'KES'}],estimatedDeliveryDate:{isRequested:true,typeCode:'QDDC'},nextBusinessDay:true,packages};
 const response=await request('/rates',payload);
 const rates=(Array.isArray(response?.products)?response.products:[]).flatMap((p:any)=>{
  const price=Array.isArray(p?.totalPrice)?p.totalPrice.find((v:any)=>v?.currencyType==='BILLC' && v.priceCurrency==='KES'):null;
  return price && typeof price.price==='number' && Number.isFinite(price.price) && price.price>=0 && typeof p.productCode==='string'
   ?[{productCode:p.productCode,name:p.productName,fee:price.price,currency:'KES',sandbox:dhlEnvironment()==='test',estimatedDelivery:p.deliveryCapabilities?.estimatedDeliveryDateAndTime || null}]:[];
 });
 if(!rates.length)throw new DhlRateError('DHL_NO_KES_RATE');
 return {rates,packages};
}
export function buildDhlShipment(input:{origin:any;destination:any;shipper:any;receiver:any;items:any[];productCode:string;shippingDateTime:string;reference:string;accountNumber:string;customs?:any}) {
 const international=input.origin.countryCode!==input.destination.countryCode;
 if(international && !input.customs)throw Error('DHL_CUSTOMS_REVIEW_REQUIRED');
 const party=(address:any,contact:any)=>{
  const phone=String(contact.phone || '').replace(/[^0-9+]/g,'');
  if(!contact.name?.trim() || !/^\+?[1-9]\d{6,14}$/.test(phone))throw Error('DHL_CONTACT_REQUIRED');
  return {postalAddress:dhlPostal(address),contactInformation:{fullName:contact.name.slice(0,100),companyName:(contact.company || contact.name).slice(0,100),phone,...(contact.email?{email:contact.email}:{})}};
 };
 const payload={plannedShippingDateAndTime:input.shippingDateTime,pickup:{isRequested:true,closeTime:'17:00',location:'Reception'},productCode:input.productCode,
 accounts:[{typeCode:'shipper',number:input.accountNumber}],customerDetails:{shipperDetails:party(input.origin,input.shipper),receiverDetails:party(input.destination,input.receiver)},
 customerReferences:[{typeCode:'CU',value:input.reference}],content:{packages:dhlPackages(input.items),isCustomsDeclarable:false,description:'Clothing and accessories',unitOfMeasurement:'metric',incoterm:'DAP'},
 outputImageProperties:{encodingFormat:'pdf'},estimatedDeliveryDate:{isRequested:true,typeCode:'QDDC'}};
 return international?applyCustoms(payload,input.customs,dhlPostal):payload;
}
export async function createDhlShipment(payload:any,reference:string) {
 // A POST is deliberately issued once. An uncertain result needs reconciliation.
 return await request('/shipments',payload,reference);
}
export async function getDhlTracking(waybill:string) {
 if(!/^\d{10}$/.test(waybill))throw Error('DHL_WAYBILL_INVALID');
 return await request('/shipments/'+encodeURIComponent(waybill)+'/tracking?levelOfDetail=shipment');
}
export function nextDhlShippingTime(now=new Date()) {
 // Pickup lead time and account cut-offs must be confirmed in DHL UAT.
 const next=new Date(now);next.setUTCDate(next.getUTCDate()+1);next.setUTCHours(7,0,0,0);
 if(next.getUTCDay()===0)next.setUTCDate(next.getUTCDate()+1);
 return next.toISOString().slice(0,19)+'GMT+00:00';
}
