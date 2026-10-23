import { postalAddress } from './parcel.ts';

// Customs values come from the paid order; admins supply classification and legal details.
export function prepareCustoms(input:any, order:any, orderItems:any[], quoted:any[]) {
 const text=(v:any,label:string,max=100)=>{
  const s=String(v || '').trim(); if(!s || s.length>max)throw Error(`Enter ${label}`);return s;
 };
 const party=(p:any,label:string)=>{
  const address=postalAddress(p?.address);
  const name=text(p?.name,`${label} legal name`);
  const phone=text(p?.phone,`${label} phone`,30);
  if(!/^\+?[1-9]\d{6,14}$/.test(phone.replace(/[ ()-]/g,'')))throw Error(`Enter ${label} international phone`);
  const email=text(p?.email,`${label} email`,100);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw Error(`Enter ${label} email`);
  const taxType=p?.taxType||'VAT';
  if(!['VAT','EIN','SSN','EOR','FED','STA','CNP','NID','PAS','FTN','CIC','FII','RGP','SDT'].includes(taxType))throw Error('Choose a supported tax registration type');
  const registrationNumbers=p?.taxNumber?[{typeCode:taxType,number:text(p.taxNumber,`${label} tax number`,35),issuerCountryCode:address.countryCode}]:[];
  return {address,name,phone:phone.replace(/[ ()-]/g,''),email,registrationNumbers};
 };
 if(input?.confirmed!==true)throw Error('Confirm customs details and destination requirements have been checked');
 const exporter=party(input.exporter,'exporter'),recipient=party(input.recipient,'recipient');
 if(exporter.address.countryCode!=='KE' || recipient.address.countryCode==='KE')throw Error('International exports must ship from the Kenyan vendor to an overseas recipient');
 const destination=order.delivery_destination;
 if(!destination || !['countryCode','city','postalCode','street','state'].every(k=>(recipient.address[k] || '')===(destination[k] || '')))throw Error('Recipient address must match the paid order');
 if(!quoted?.length || !orderItems.length || !Array.isArray(input.lines) || input.lines.length!==orderItems.length)throw Error('Complete customs details for every order item');
 const seen=new Set();
 const items:any[]=[];
 const lines=orderItems.map((item:any,index:number)=>{
  const line=input.lines.find((x:any)=>x.order_item_id===item.id);
  if(!line || seen.has(item.id))throw Error('Customs item mismatch');seen.add(item.id);
  const description=text(line.description,'a specific customs description',70);
  const hsCode=text(line.hsCode,'HS commodity code',12);
  if(!/^\d{6,12}$/.test(hsCode))throw Error('HS commodity codes must contain 6 to 12 digits');
  const country=text(line.manufacturerCountry,'country of manufacture',2).toUpperCase();
  if(!/^[A-Z]{2}$/.test(country))throw Error('Use a two-letter country of manufacture');
  const packed=quoted.find((q:any)=>q.product?.id===item.product_id);
  if(!packed || packed.quantity!==item.quantity)throw Error('Paid parcel snapshot does not match order items');
  const product={...packed.product};
  for(const key of ['weight_kg','length_cm','width_cm','height_cm']) {
   const value=Number(line[key]);if(!Number.isFinite(value) || value<=0)throw Error('Enter positive packed weight and dimensions for every item');product[key]=value;
  }
  items.push({product,quantity:item.quantity});
  const netWeight=Number(line.netWeightKg);
  if(!Number.isFinite(netWeight) || netWeight<=0 || netWeight>product.weight_kg)throw Error('Net item weight must be positive and no greater than its packed weight');
  if(!Number.isInteger(item.quantity) || item.quantity<1 || !Number.isFinite(Number(item.unit_price)) || Number(item.unit_price)<=0)throw Error('Invalid paid order item');
  return {number:index+1,description,price:Number(item.unit_price),quantity:{value:item.quantity,unitOfMeasurement:'PCS'},
   commodityCodes:[{typeCode:'outbound',value:hsCode}],manufacturerCountry:country,
   weight:{netValue:netWeight*item.quantity,grossValue:product.weight_kg*item.quantity}};
 });
 const number=text(input.invoiceNumber,'invoice number',35),date=text(input.invoiceDate,'invoice date',10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)))throw Error('Enter a valid invoice date');
 return {items,exporter,recipient,incoterm:'DAP',currency:'KES',declaredValue:orderItems.reduce((s:any,i:any)=>s+Number(i.unit_price)*i.quantity,0),
  exportDeclaration:{lineItems:lines,invoice:{number,date},exportReasonType:'commercial_purpose_or_sale',exportReason:'Sale of goods'},confirmed:true};
}

export function applyCustoms(payload:any,customs:any,postal:(address:any)=>any) {
 if(!customs?.confirmed || customs.incoterm!=='DAP' || customs.currency!=='KES' || !customs.exportDeclaration?.lineItems?.length)throw Error('DHL_CUSTOMS_REVIEW_REQUIRED');
 const party=(p:any)=>({postalAddress:postal(p.address),
  contactInformation:{fullName:p.name,companyName:p.name,phone:p.phone,email:p.email},...(p.registrationNumbers.length?{registrationNumbers:p.registrationNumbers}:{})});
 payload.customerDetails.shipperDetails=party(customs.exporter);
 payload.customerDetails.receiverDetails=party(customs.recipient);
 payload.content={...payload.content,isCustomsDeclarable:true,incoterm:'DAP',declaredValue:customs.declaredValue,declaredValueCurrency:'KES',exportDeclaration:customs.exportDeclaration,
  description:customs.exportDeclaration.lineItems.map((i:any)=>i.description).join('; ').slice(0,70)};
 payload.outputImageProperties={encodingFormat:'pdf',imageOptions:[{typeCode:'invoice',templateName:'COMMERCIAL_INVOICE_P_10',isRequested:true,invoiceType:'commercial'}]};
 return payload;
}
