// @ts-nocheck
import { supabase } from "@/integrations/supabase/client";
import { OrderWithDetails } from "@/types/order";

export class OrderService {
  static async createOrder(userId: string, orderData: any) {
    try {
      // Generate order number using the same pattern as app
      const { data: orderNumber, error: orderNumberError } = await supabase.rpc('generate_order_number');
      const generatedOrderNumber = orderNumberError ? `OR${Date.now()}` : orderNumber;
      
      if (orderNumberError) {
        console.error('Error generating order number:', orderNumberError);
        console.warn('Using timestamp-based order number fallback');
      }

      const paymentMethod = orderData.payment_method || 'pesapal';
      const paymentStatus = orderData.payment_status || 'pending';
      // Paid orders go straight to the vendor for acceptance; 
      // Failed payment attempts are marked as 'failed' so vendors never see them;
      // Pending orders remain pending payment until completed.
      let initialStatus = 'pending';
      if (['paid', 'completed'].includes(paymentStatus)) {
        initialStatus = 'awaiting_vendor_acceptance';
      } else if (['failed', 'cancelled', 'declined'].includes(paymentStatus) || orderData.status === 'failed') {
        initialStatus = 'failed';
      }

      // Create the order in the database
      const { data: order, error: orderError } = await supabase
        .from('orders')
        .insert({
          user_id: userId,
          order_number: generatedOrderNumber,
          status: initialStatus,
          payment_status: paymentStatus,
          total_amount: orderData.total_amount || 0,
          subtotal: orderData.subtotal || 0,
          delivery_fee: orderData.delivery_fee || 0,
          customer_email: orderData.customer_email,
          customer_phone: orderData.customer_phone,
          shipping_address: orderData.shipping_address,
          billing_address: orderData.billing_address,
          payment_method: paymentMethod,
          delivery_type: orderData.delivery_type,
          delivery_location_address: orderData.delivery_location_address,
          delivery_location_lat: orderData.delivery_location_lat ?? null,
          delivery_location_lng: orderData.delivery_location_lng ?? null,
          delivery_estimate_id: orderData.delivery_estimate_id ?? null,
          customer_address_id: orderData.customer_address_id ?? null,
          is_gift: orderData.is_gift || false,
          notes: orderData.notes
        })
        .select()
        .single();


      if (orderError) {
        console.error('Error creating order:', orderError);
        throw orderError;
      }

      const { error: paymentError } = await supabase
        .from('payments')
        .insert({
          order_id: order.id,
          payment_method: paymentMethod,
          amount: orderData.total_amount || 0,
          currency: orderData.currency || 'KES',
          status: paymentStatus,
          transaction_id: orderData.transaction_id || null
        });

      if (paymentError) {
        console.error('Error creating payment record:', paymentError);
        throw paymentError;
      }

      // Link the transaction to the newly created order
      if (orderData.transaction_id && orderData.transaction_id.trim() !== '') {
        const { error: txLinkError } = await supabase
          .from('transactions')
          .update({ order_id: order.id })
          .eq('id', orderData.transaction_id);
        
        if (txLinkError) {
          console.error('Error linking transaction to order:', txLinkError);
          // Don't throw — order was created successfully, this is non-fatal
        }
      } else {
        console.warn('createOrder called without a valid transaction_id — skipping transaction link');
      }

      const { error: historyError } = await supabase
        .from('order_status_history')
        .insert({
          order_id: order.id,
          status: initialStatus,
          notes: initialStatus === 'failed' ? 'Order checkout payment failed' : 'Order created'
        });

      if (historyError) {
        console.error('Error creating order status history:', historyError);
      }

      // Create order items from cart with product details
      let orderItems: any[] = [];
      if (orderData.items && orderData.items.length > 0) {
        // Fetch product details for names, images, vendor IDs
        const { data: products } = await supabase
          .from('products')
          .select('id, name, main_image, vendor_id, sku')
          .in('id', orderData.items.map((item: any) => item.product_id));

        const productMap = new Map((products || []).map((p: any) => [p.id, p]));

        orderItems = orderData.items.map((item: any) => {
          const product = productMap.get(item.product_id);
          return {
            order_id: order.id,
            product_id: item.product_id,
            product_name: product?.name || item.product_name || 'Unknown Product',
            product_image: product?.main_image || null,
            product_sku: product?.sku || null,
            vendor_id: product?.vendor_id || null,
            quantity: item.quantity,
            unit_price: item.unit_price || 0,
            total_price: (item.unit_price || 0) * item.quantity
          };
        });

        const { error: itemsError } = await supabase
          .from('order_items')
          .insert(orderItems);

        if (itemsError) {
          console.error('Error creating order items:', itemsError);
        }
      }

      // Trigger transactional order placed email and notifications
      try {
        const { EmailNotificationService } = await import('./emailNotificationService');
        const deliveryAddress = orderData.delivery_location_address ||
          (orderData.shipping_address ? `${orderData.shipping_address.street || orderData.shipping_address.address || ''}, ${orderData.shipping_address.city || ''}`.replace(/^[,\s]+|[,\s]+$/g, '') : null);

        await EmailNotificationService.sendOrderPlacedEmail({
          orderId: order.id,
          orderNumber: generatedOrderNumber,
          userId: userId,
          customerEmail: orderData.customer_email,
          customerPhone: orderData.customer_phone,
          deliveryAddress: deliveryAddress,
          items: orderItems.map((it: any) => ({
            product_name: it.product_name || 'Product',
            quantity: it.quantity,
            unit_price: it.unit_price,
            total_price: it.total_price,
            product_image: it.product_image,
            product_sku: it.product_sku
          })),
          subtotalAmount: orderData.subtotal,
          deliveryFee: orderData.delivery_fee,
          totalAmount: orderData.total_amount || 0,
          createdAt: order.created_at || new Date().toISOString()
        });
      } catch (emailError) {
        console.error('Failed to send order placed email:', emailError);
      }

      // If the order is created after successful payment, trigger vendor notifications
      if (['completed', 'paid'].includes(paymentStatus) && orderData.transaction_id) {
        try {
          const vendorTotals = new Map<string, number>();
          for (const item of orderItems) {
            if (item.vendor_id) {
              vendorTotals.set(item.vendor_id, (vendorTotals.get(item.vendor_id) || 0) + item.total_price);
            }
          }

          for (const [vendorId, total] of vendorTotals) {
            await supabase.functions.invoke('send-email', {
              body: {
                userId: vendorId,
                subject: `New paid order #${generatedOrderNumber}`,
                templateName: 'vendor_new_order',
                dedupKey: `vendor_paid_order_${order.id}_${vendorId}`,
                variables: {
                  order_number: generatedOrderNumber,
                  total,
                  click_action: '/vendor-dashboard?section=orders',
                },
              },
            });
          }
        } catch (emailError) {
          console.error('Failed to send vendor payment confirmation emails:', emailError);
        }
      }

      return {
        id: order.id,
        order_number: generatedOrderNumber,
        user_id: userId,
        status: initialStatus,
        payment_status: paymentStatus,
        ...orderData
      };
    } catch (error: any) {
      console.error('Error in createOrder:', error);
      throw error;
    }
  }

  private static async createOrderFallback(userId: string, orderData: any, orderNumber: string) {
    // Fallback if database order creation fails
    console.warn('Using fallback order creation');
    
    return {
      id: `order_${Date.now()}`,
      order_number: orderNumber,
      user_id: userId,
      ...orderData
    };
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
    try {
      // Vendors MUST ONLY see orders where payment was completed/paid successfully.
      // Failed payment attempts and unpaid pending checkouts are hidden from vendors.
      const { data: orders, error } = await supabase
        .from('orders')
        .select(`
          *,
          order_items!inner (
            *,
            products!inner (
              vendor_id
            )
          )
        `)
        .eq('order_items.products.vendor_id', vendorId)
        .in('payment_status', ['completed', 'paid'])
        .order('created_at', { ascending: false });

      if (error) {
        console.error('Error fetching vendor orders:', error);
        return [];
      }

      return orders || [];
    } catch (error) {
      console.error('Exception fetching vendor orders:', error);
      return [];
    }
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
      .single();

    if (error) throw error;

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
        }

        // If newly paid or awaiting vendor acceptance
        if (status === 'paid' || status === 'awaiting_vendor_acceptance') {
          await EmailNotificationService.sendOrderPlacedEmail(emailPayload);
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
          stock_quantity
        )
      `)
      .eq('user_id', userId)
      .is('removed_at', null)
      .order('added_at', { ascending: false });
    if (error) {
      console.error('Error fetching cart items:', error);
      return [];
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
      .select('id, quantity')
      .eq('user_id', userId)
      .eq('product_id', item.product_id)
      .maybeSingle();

    if (existingError) {
      throw new Error(existingError.message);
    }

    if (existingItem) {
      const { error: updateError } = await supabase
        .from('user_cart_items')
        .update({
          quantity: (existingItem.quantity || 0) + quantityToAdd,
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
  }

  static async removeFromCart(cartItemId: string) {
    const { error } = await supabase
      .from('user_cart_items')
      .update({ removed_at: new Date().toISOString() })
      .eq('id', cartItemId);
    if (error) {
      throw new Error(error.message);
    }
  }

  static async updateCartItem(cartItemId: string, quantity: number) {
    const { error } = await supabase
      .from('user_cart_items')
      .update({ quantity })
      .eq('id', cartItemId);
    if (error) {
      throw new Error(error.message);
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
  }
}
