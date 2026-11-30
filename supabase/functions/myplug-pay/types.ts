export type ProviderName = 'Pesapal';
export type InitiateMethod = 'pesapal';
export interface InitiateRequestBody {
  user_id: string;
  amount: number;
  currency: string;
  method?: InitiateMethod;
  order_id?: string;
  description?: string;
  phone_number?: string;
  email?: string;
  first_name?: string;
  last_name?: string;
  callback_url?: string;
  platform?: string;
  subscription_plan_type?: 'premium_weekly' | 'premium_monthly' | 'premium_yearly' | 'pro';
}
export interface MyPlugPayResponse {
  transaction_id: string;
  provider: ProviderName;
  status: 'pending' | 'success' | 'failed';
  amount: number;
  currency: string;
  redirect_url?: string;
  reference_id?: string;
  metadata?: Record<string, unknown>;
}
export type IsaPayResponse = MyPlugPayResponse;


