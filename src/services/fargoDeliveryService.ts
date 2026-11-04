import { supabase } from "@/integrations/supabase/client";
import { ALL_FARGO_BRANCHES, FargoBranch } from "@/data/fargoTariffs";
import type { ShippingDestination, DeliveryEstimate } from "@/types/delivery";

export interface FargoQuoteRequest {
  branchName: string;
  county: string;
  street: string;
  cartItems: {
    product_id: string;
    quantity: number;
    product?: {
      weight_kg?: number;
      price?: number;
      vendor_id?: string;
    };
  }[];
  recipientName: string;
  recipientPhone: string;
  customerId: string;
}

export interface FargoQuoteResult {
  totalFee: number;
  currency: string;
  branch: FargoBranch;
  perVendor: Record<string, DeliveryEstimate>;
  estimateIds: string[];
  destination: ShippingDestination;
  etaMessage: string;
}

export const FargoDeliveryService = {
  /**
   * Quotes Fargo Courier delivery based on destination town/branch and cart weight.
   * The authenticated server calculates and saves one trusted quote per vendor.
   */
  async quoteFargo(params: FargoQuoteRequest): Promise<FargoQuoteResult> {
    const branch = ALL_FARGO_BRANCHES.find(
      (b) => b.name.toLowerCase() === params.branchName.toLowerCase()
    );

    if (!branch) {
      throw new Error(`Fargo branch "${params.branchName}" was not found.`);
    }

    const {data,error}=await supabase.functions.invoke('fargo-quote',{body:{branchName:branch.name,street:params.street,
      items:params.cartItems.map(item=>({product_id:item.product_id,quantity:item.quantity}))}});
    if(error){
      let details:any;try{details=await error.context?.clone()?.json();}catch{}
      throw Error(details?.error || 'Fargo quote unavailable. Please try again.');
    }
    if(data?.payable!==true || data.destination?.countryCode!=='KE' || !data.destination?.street || data.currency!=='KES' || !Array.isArray(data.parcels) || !data.parcels.length)throw Error('Fargo quote unavailable');
    const perVendor:Record<string,DeliveryEstimate>={},estimateIds:string[]=[];
    let grandTotalFee=0;
    for(const parcel of data.parcels){
      if(!parcel.vendorId || perVendor[parcel.vendorId] || !parcel.estimateId || !Number.isFinite(parcel.fee) || parcel.fee<=0)throw Error('Invalid Fargo quote');
      estimateIds.push(parcel.estimateId);grandTotalFee+=parcel.fee;
      perVendor[parcel.vendorId]={estimateId:parcel.estimateId,fee:parcel.fee,courierProvider:'fargo',shippingZone:'rest_of_kenya',destination:data.destination,pricingPolicy:'fargo_standard_rate',currency:'KES',etaMessage:'Delivery within 24-48 hours (Fargo Courier)'};
    }
    return {totalFee:grandTotalFee,currency:'KES',branch,perVendor,estimateIds,destination:data.destination,etaMessage:'Delivery within 24-48 hours (Fargo Courier)'};
  },
};
