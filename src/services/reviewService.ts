import { supabase } from '@/integrations/supabase/client';

export async function submitOrderReview(orderId: string, feedback: {
  productRating?: number; deliveryRating?: number; productComment?: string; deliveryComment?: string;
}) {
  const { data, error } = await (supabase as any).rpc('submit_order_review', {
    p_order_id: orderId,
    p_product_rating: feedback.productRating ?? null,
    p_delivery_rating: feedback.deliveryRating ?? null,
    p_product_comment: feedback.productComment?.trim() || null,
    p_delivery_comment: feedback.deliveryComment?.trim() || null,
  });
  if (error) throw error;
  if (data?.saved !== true) throw new Error('Review was not saved. Please try again.');
  window.dispatchEvent(new Event('myplug:reviews-updated'));
  return data;
}
