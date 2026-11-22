// @ts-nocheck
import { analytics } from "@/services/analyticsService";
import { supabase } from "@/integrations/supabase/client";
import { OrderWithDetails } from "@/types/order";

export class OrderService {
  static async createOrder(userId: string, orderData: any) {
    if (!Array.isArray(orderData.items) || !orderData.items.length || orderData.items.length>50) throw new Error('Cart items required');
    if (orderData.transaction_id || (orderData.payment_status && !['pending','unpaid'].includes(orderData.payment_status))) throw new Error('Payment must be verified by the server after checkout');
    if (orderData.currency && orderData.currency!=='KES') throw new Error('Checkout currency must be KES');
    const {data:products,error:productError}=await supabase.from('products')
      .select('id,name,main_image,vendor_id,sku,price,currency,status,is_active,banned,stock_quantity')
      .in('id',orderData.items.map((item:any)=>item.product_id));
    if(productError)throw productError;
    const catalog=new Map((products || []).map((product:any)=>[product.id,product]));
    const quantities=new Map<string,number>();
    const items=orderData.items.map((item:any)=>{
      const p:any=catalog.get(item.product_id),quantity=item.quantity;
      if(!p?.vendor_id || p.status!=='approved' || p.is_active!==true || p.banned || (p.currency && p.currency!=='KES') || !Number.isInteger(quantity) || quantity<1 || quantity>99 || !Number.isFinite(Number(p.price)) || Number(p.price)<=0) throw new Error('A cart product changed or is unavailable. Refresh your cart.');
      quantities.set(p.id,(quantities.get(p.id)||0)+quantity);
      if(p.stock_quantity==null || quantities.get(p.id)!>Number(p.stock_quantity))throw new Error('A cart product no longer has enough stock.');
      return {product_id:p.id,product_name:p.name,product_image:p.main_image || null,product_sku:p.sku || null,vendor_id:p.vendor_id,quantity,unit_price:Number(p.price),total_price:Math.round(Number(p.price)*quantity*100)/100,
        ...(item.selected_attributes?{selected_attributes:item.selected_attributes}:{})};
    });
    const subtotal=Math.round(items.reduce((sum:any,item:any)=>sum+item.total_price,0)*100)/100;
    const deliveryFee=Number(orderData.delivery_fee ?? 0);
    if(!Number.isFinite(deliveryFee) || deliveryFee<0)throw new Error('A saved delivery quote is required');
    const total=Math.round((subtotal+deliveryFee)*100)/100;
    if(!Number.isFinite(Number(orderData.subtotal)) || Math.abs(Number(orderData.subtotal)-subtotal)>=0.01)throw new Error('Cart prices changed. Refresh your cart before payment.');
    if(!orderData.promo_code && (!Number.isFinite(Number(orderData.total_amount)) || Math.abs(Number(orderData.total_amount)-total)>=0.01))throw new Error('Cart prices changed. Refresh your cart before payment.');
    const numberResult=await supabase.rpc('generate_order_number');
    if(numberResult.error || !numberResult.data)throw numberResult.error || new Error('Could not generate order number');
    const {data:order,error:orderError}=await supabase.from('orders').insert({
      user_id:userId,order_number:numberResult.data,status:'pending',payment_status:'pending',payment_method:'pesapal',currency:'KES',fulfillment_method:'delivery',
      subtotal,total_amount:total,delivery_fee:deliveryFee,shipping_amount:deliveryFee,tax_amount:0,
      customer_email:orderData.customer_email,customer_phone:orderData.customer_phone,recipient_name:orderData.recipient_name,
      delivery_instructions:orderData.delivery_instructions,packaging_instructions:orderData.packaging_instructions,
      shipping_address:orderData.shipping_address,billing_address:orderData.billing_address,delivery_type:orderData.delivery_type==='pickup'?'pickup':'delivery',
      delivery_location_address:orderData.delivery_location_address,delivery_location_lat:orderData.delivery_location_lat ?? null,delivery_location_lng:orderData.delivery_location_lng ?? null,
      delivery_estimate_id:orderData.delivery_estimate_id ?? null,customer_address_id:orderData.customer_address_id ?? null,is_gift:orderData.is_gift ?? false,notes:orderData.notes,
    }).select().single();
    if(orderError)throw orderError;
    const records=items.map((item:any)=>({...item,order_id:order.id}));
    const inserted=await supabase.from('order_items').insert(records);
    if(inserted.error)throw inserted.error;
    const estimateIds=Array.from(new Set([orderData.delivery_estimate_id,...(orderData.delivery_estimate_ids || [])].filter(Boolean)));
    const linked=await supabase.rpc('link_order_delivery_estimates',{p_order_id:order.id,p_estimate_ids:estimateIds});
    if(linked.error)throw new Error('Delivery details could not be saved: '+linked.error.message);
    let finalTotal=total;
    let discountAmount=0;
    let appliedPromoCode:string|null=null;
    const rawPromo=typeof orderData.promo_code==='string'?orderData.promo_code.trim():'';
    if(rawPromo){
      const {data:promoResult,error:promoError}=await supabase.rpc('apply_promo_code_to_order',{p_order_id:order.id,p_code:rawPromo});
      if(promoError)throw new Error(promoError.message || 'Promo code could not be applied');
      finalTotal=Number(promoResult.total_amount);
      discountAmount=Number(promoResult.discount_amount || 0);
      appliedPromoCode=promoResult.promo_code || rawPromo.toUpperCase();
      order.total_amount=finalTotal;
      order.discount_amount=discountAmount;
      order.promo_code=appliedPromoCode;
    }
    const payment=await supabase.from('payments').insert({order_id:order.id,payment_method:'pesapal',amount:finalTotal,currency:'KES',status:'pending'});
    if(payment.error)throw payment.error;
    await supabase.from('order_status_history').insert({order_id:order.id,status:'pending',notes:'Order created'});
    analytics.trackCheckoutStarted(order.id);
    // Payment initiation and confirmation remain authenticated server actions.
    return {...orderData,...order,items:records,status:'pending',payment_status:'pending',subtotal,discount_amount:discountAmount,promo_code:appliedPromoCode,total_amount:finalTotal,delivery_fee:deliveryFee,currency:'KES'};
  }

  static async getOrderById(orderId: string) {
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (orderError) throw orderError;

    const { data: items, error: itemsError } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderId);

    if (itemsError) throw itemsError;

    return {
      ...order,
      items: items || []
    };
  }

  static async getVendorOrders(vendorId: string): Promise<OrderWithDetails[]> {
    // The server derives the vendor from auth.uid() and returns recipient name and packaging only, excluding private delivery contacts.
    const { data, error } = await supabase.rpc('vendor_orders_safe');
    if (error) throw error;
    return (data || []).map((order: any) => ({ ...order, order_items: order.items || [] }));
  }

  static async updateOrderStatus(orderId: string, statusOrRequest: any, notifyCustomer = true) {
    const status = typeof statusOrRequest === 'object' && statusOrRequest !== null 
      ? statusOrRequest.status 
      : statusOrRequest;
    const notes = typeof statusOrRequest === 'object' && statusOrRequest !== null 
      ? statusOrRequest.notes 
      : `Order status updated to ${status}`;

    const updateData: any = { status };

    // Set actual_delivery_date when marking as delivered (triggers return window)
    if (status === 'delivered') {
      updateData.actual_delivery_date = new Date().toISOString();
    }
    if (status === 'paid') {
      updateData.payment_status = 'completed';
    }

    const { data, error } = await supabase
      .from('orders')
      .update(updateData)
      .eq('id', orderId)
      .select('user_id, order_number')
      .maybeSingle();

    if (error) throw error;
    if (!data) throw new Error('No order was updated. Your account may not have permission to update this order, or the order no longer exists.');

    // Add status history record
    await supabase
      .from('order_status_history')
      .insert({
        order_id: orderId,
        status: status,
        notes: notes || `Order status updated to ${status}`
      })
      .catch((err) => console.warn('Status history insert error:', err));

    // Asynchronously send notifications and emails
    void (async () => {
      try {
        const fullOrder = await this.getOrderById(orderId);
        if (!fullOrder) return;

        const orderNum = fullOrder.order_number || fullOrder.id.slice(0, 8);
        const userId = fullOrder.user_id;

        if (notifyCustomer && userId) {
          try {
            const { NotificationService } = await import('./notificationService');
            await NotificationService.notifyOrderUpdate(userId, orderNum, status);
          } catch (notifError) {
            console.error('Error notifying customer of status change:', notifError);
          }
        }

        const { EmailNotificationService } = await import('./emailNotificationService');
        const deliveryAddr = fullOrder.delivery_location_address ||
          (fullOrder.shipping_address ? `${fullOrder.shipping_address.street || fullOrder.shipping_address.address || ''}, ${fullOrder.shipping_address.city || ''}`.replace(/^[,\s]+|[,\s]+$/g, '') : null);

        const emailItems = (fullOrder.items || []).map((it: any) => ({
          product_name: it.product_name || 'Product',
          quantity: it.quantity,
          unit_price: it.unit_price,
          total_price: it.total_price,
          product_image: it.product_image,
          product_sku: it.product_sku
        }));

        const emailPayload = {
          orderId: fullOrder.id,
          orderNumber: orderNum,
          userId: userId,
          customerEmail: fullOrder.customer_email,
          customerPhone: fullOrder.customer_phone,
          deliveryAddress: deliveryAddr,
          items: emailItems,
          totalAmount: fullOrder.total_amount || 0,
          createdAt: fullOrder.created_at
        };

        // Out for delivery Email
        if (status === 'out_for_delivery' || status === 'in_transit' || status === 'shipped') {
          await EmailNotificationService.sendOrderOutForDeliveryEmail(emailPayload);
        }

        // Delivered Email
        if (status === 'delivered' || status === 'completed') {
          await EmailNotificationService.sendOrderDeliveredEmail(emailPayload);

          // Notify vendors of completed order and earnings credited
          const vendorMap = new Map<string, number>();
          for (const item of fullOrder.items || []) {
            if (item.vendor_id) {
              const itemTotal = item.total_price ?? ((item.unit_price || 0) * (item.quantity || 1));
              vendorMap.set(item.vendor_id, (vendorMap.get(item.vendor_id) || 0) + itemTotal);
            }
          }
          for (const [vendorId, total] of vendorMap.entries()) {
            await EmailNotificationService.sendVendorOrderCompletedEmail({
              vendorId,
              orderId: fullOrder.id,
              orderNumber: orderNum,
              totalAmount: total,
            });
          }
        }

        // If newly paid or awaiting vendor acceptance
        if (status === 'paid' || status === 'awaiting_vendor_acceptance') {
          await EmailNotificationService.sendOrderPlacedEmail(emailPayload);

          const vendorMap = new Map<string, number>();
          for (const item of fullOrder.items || []) {
            if (item.vendor_id) {
              const itemTotal = item.total_price ?? ((item.unit_price || 0) * (item.quantity || 1));
              vendorMap.set(item.vendor_id, (vendorMap.get(item.vendor_id) || 0) + itemTotal);
            }
          }
          for (const [vendorId, total] of vendorMap.entries()) {
            const vendorItems = (fullOrder.items || []).filter((it: any) => it.vendor_id === vendorId);
            await EmailNotificationService.sendVendorNewOrderEmail({
              vendorId,
              orderId: fullOrder.id,
              orderNumber: orderNum,
              totalAmount: total,
              items: vendorItems.map((it: any) => ({
                product_name: it.product_name,
                quantity: it.quantity,
                unit_price: it.unit_price,
                product_image: it.product_image,
              })),
            });
          }
        }
      } catch (err) {
        console.warn('[OrderService] Error sending status update email/notification:', err);
      }
    })();

    return { data, error: null };
  }

  static async updatePaymentStatus(orderId: string, paymentStatus: string) {
    return await supabase
      .from('orders')
      .update({ payment_status: paymentStatus })
      .eq('id', orderId);
  }

  static async getCartItems(userId: string) {
    const { data, error } = await supabase
      .from('user_cart_items')
      .select(`
        *,
        products!inner (
          id,
          name,
          price,
          main_image,
          category,
          stock_quantity,
          vendor_id
        )
      `)
      .eq('user_id', userId)
      .is('removed_at', null)
      .order('added_at', { ascending: false });
    if (error) {
      console.error('Error fetching cart items:', error);
      throw error;
    }
    
    // Transform to match CartItemWithProduct type
    return (data || []).map(item => ({
      id: item.id,
      user_id: item.user_id,
      product_id: item.product_id,
      quantity: item.quantity,
      added_at: item.added_at,
      cart_name: item.product_category,
      product: Array.isArray(item.products) ? item.products[0] : item.products
    }));
  }

  static async addToCart(userId: string, item: { product_id: string; product_name?: string; product_category?: string; quantity?: number; price?: number; cart_name?: string; }) {
    const quantityToAdd = item.quantity || 1;
    const cartName = item.cart_name?.trim() || null;

    const { data: existingItem, error: existingError } = await supabase
      .from('user_cart_items')
      .select('id, quantity, removed_at')
      .eq('user_id', userId)
      .eq('product_id', item.product_id)
      .maybeSingle();

    if (existingError) {
      throw new Error(existingError.message);
    }

    if (existingItem) {
      const nextQuantity = existingItem.removed_at
        ? quantityToAdd
        : (existingItem.quantity || 0) + quantityToAdd;
      const { error: updateError } = await supabase
        .from('user_cart_items')
        .update({
          quantity: nextQuantity,
          removed_at: null,
          added_at: new Date().toISOString(),
          product_name: item.product_name,
          product_category: cartName,
          price: item.price
        })
        .eq('id', existingItem.id);

      if (updateError) {
        throw new Error(updateError.message);
      }
      analytics.trackAddToCart(item.product_id, quantityToAdd);
      return;
    }

    const { error: insertError } = await supabase
      .from('user_cart_items')
      .insert({
        user_id: userId,
        product_id: item.product_id,
        product_name: item.product_name,
        product_category: cartName,
        quantity: quantityToAdd,
        price: item.price,
        added_at: new Date().toISOString(),
        removed_at: null
      });

    if (insertError) {
      throw new Error(insertError.message);
    }
    analytics.trackAddToCart(item.product_id, quantityToAdd);
  }

  static async removeFromCart(cartItemId: string) {
    const { data, error } = await supabase
      .from('user_cart_items')
      .update({ removed_at: new Date().toISOString() })
      .eq('id', cartItemId).select('product_id,quantity').maybeSingle();
    if (error) {
      throw new Error(error.message);
    }
    if (data) analytics.trackRemoveFromCart(data.product_id, data.quantity);
  }

  static async updateCartItem(cartItemId: string, quantity: number) {
    let previous: { product_id: string; quantity: number } | null = null;
    try { const result = await supabase.from("user_cart_items").select("product_id,quantity").eq("id", cartItemId).maybeSingle(); previous = result.data; } catch { /* Optional telemetry must not block the cart update. */ }
    const { error } = await supabase
      .from('user_cart_items')
      .update({ quantity })
      .eq('id', cartItemId);
    if (error) {
      throw new Error(error.message);
    }
    if (previous && quantity !== previous.quantity) {
      if (quantity > previous.quantity) analytics.trackAddToCart(previous.product_id, quantity - previous.quantity);
      else analytics.trackRemoveFromCart(previous.product_id, previous.quantity - quantity);
    }
  }

  static async clearCartItems(cartItemIds: string[]) {
    if (!cartItemIds.length) return;

    const { error } = await supabase
      .from('user_cart_items')
      .update({ removed_at: new Date().toISOString() })
      .in('id', cartItemIds);

    if (error) {
      throw new Error(error.message);
    }
  }

  static async getWishlistItems(userId: string) {
    const { data, error } = await supabase
      .from('user_likes')
      .select('*')
      .eq('user_id', userId);
    if (error) {
      console.error('Error fetching wishlist items:', error);
      return [];
    }
    return data || [];
  }

  static async getWishlistGroups(userId: string) {
    const { data, error } = await supabase
      .from('wishlist_groups')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new Error(error.message);
    }

    return data || [];
  }

  static async createWishlistGroup(userId: string, name: string) {
    const cleanName = name.trim();
    if (!cleanName) {
      throw new Error('Wishlist group name is required');
    }

    const { data: existing, error: existingError } = await supabase
      .from('wishlist_groups')
      .select('*')
      .eq('user_id', userId)
      .ilike('name', cleanName)
      .maybeSingle();

    if (existingError) {
      throw new Error(existingError.message);
    }

    if (existing) {
      return existing;
    }

    const { data, error } = await supabase
      .from('wishlist_groups')
      .insert({
        user_id: userId,
        name: cleanName,
      })
      .select()
      .single();

    if (error) {
      throw new Error(error.message);
    }

    return data;
  }

  static async addToWishlist(userId: string, item: { product_id: string; product_name?: string; product_category?: string; wishlist_group_id?: string | null; custom_note?: string | null; }) {
    const { error } = await supabase
      .from('user_likes')
      .insert({
        user_id: userId,
        product_id: item.product_id,
        product_name: item.product_name,
        product_category: item.product_category,
        wishlist_group_id: item.wishlist_group_id || null,
        custom_note: item.custom_note || null,
      });
    if (error) {
      throw new Error(error.message);
    }
    analytics.trackWishlistAdded(item.product_id);
  }

  static async removeFromWishlist(userId: string, productId: string) {
    const { error } = await supabase
      .from('user_likes')
      .delete()
      .eq('user_id', userId)
      .eq('product_id', productId);
    if (error) {
      throw new Error(error.message);
    }
    analytics.trackWishlistRemoved(productId);
  }
}
