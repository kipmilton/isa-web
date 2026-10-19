import { supabase } from '@/integrations/supabase/client';
import { CurrencyService } from './currencyService';
import { NotificationService } from './notificationService';
import type { OrderEmailItem } from './emailNotificationService';
import {
  Order,
  OrderItem,
  Payment,
  Shipping,
  CartItem,
  WishlistItem,
  OrderStatusHistory,
  OrderWithDetails,
  CartItemWithProduct,
  WishlistItemWithProduct,
  CreateOrderRequest,
  CreatePaymentRequest,
  UpdateOrderStatusRequest,
  AddToCartRequest,
  AddToWishlistRequest,
  UpdateCartItemRequest,
  CheckoutRequest,
  OrderSearchParams,
  OrderStatus,
  PaymentStatus,
  ShippingStatus,
  Address
} from '@/types/order';
import { Product } from '@/types/product';

export class OrderService {
  // Get checkout total with currency conversion
  static getCheckoutTotal(cartItems: any[], currencyCode?: string) {
    const totalKES = cartItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    return CurrencyService.getCheckoutAmount(totalKES, currencyCode);
  }

  // Cart Management
  static async getCartItems(userId: string): Promise<CartItemWithProduct[]> {
    const { data, error } = await supabase
      .from('user_cart_items')
      .select(`
        *,
        product:products(*)
      `)
      .eq('user_id', userId)
      .order('added_at', { ascending: false });

    if (error) throw error;
    return (data || []) as unknown as CartItemWithProduct[];
  }

  static async addToCart(userId: string, request: AddToCartRequest): Promise<CartItem> {
    // Vendor guard: vendor accounts cannot add products to cart
    const { data: profile } = await supabase
      .from('profiles')
      .select('user_type')
      .eq('id', userId)
      .maybeSingle();

    if (profile?.user_type === 'vendor') {
      throw new Error('Vendor accounts cannot add items to cart.');
    }

    // Check if item already exists in cart
    const { data: existingItem } = await supabase
      .from('user_cart_items')
      .select('*')
      .eq('user_id', userId)
      .eq('product_id', request.product_id)
      .maybeSingle();

    if (existingItem) {
      // Update quantity
      const { data, error } = await supabase
        .from('user_cart_items')
        .update({ quantity: existingItem.quantity + request.quantity })
        .eq('id', existingItem.id)
        .select()
        .single();

      if (error) throw error;
      return data;
    } else {
      // Add new item
      const cartPayload: any = {
        user_id: userId,
        product_id: request.product_id,
        product_name: request.product_name,
        product_category: request.product_category,
        quantity: request.quantity,
        price: request.price,
        added_at: new Date().toISOString(),
        ...(request.selected_attributes || request.selected_size || request.selected_color || request.selected_style ? {
          selected_attributes: request.selected_attributes || {
            size: request.selected_size,
            color: request.selected_color,
            style: request.selected_style
          }
        } : {})
      };

      let { data, error } = await supabase
        .from('user_cart_items')
        .insert(cartPayload)
        .select()
        .single();

      if (error && error.message?.includes('selected_attributes')) {
        delete cartPayload.selected_attributes;
        const retry = await supabase
          .from('user_cart_items')
          .insert(cartPayload)
          .select()
          .single();
        data = retry.data;
        error = retry.error;
      }

      if (error) throw error;
      return data;
    }
  }

  static async updateCartItem(cartItemId: string, quantity: number): Promise<CartItem> {
    const { data, error } = await supabase
      .from('user_cart_items')
      .update({ quantity })
      .eq('id', cartItemId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async removeFromCart(cartItemId: string): Promise<void> {
    const { error } = await supabase
      .from('user_cart_items')
      .delete()
      .eq('id', cartItemId);

    if (error) throw error;
  }

  static async clearCart(userId: string): Promise<void> {
    const { error } = await supabase
      .from('user_cart_items')
      .delete()
      .eq('user_id', userId);

    if (error) throw error;
  }

  // Wishlist Management
  static async getWishlistItems(userId: string): Promise<WishlistItemWithProduct[]> {
    try {
      const { data, error } = await supabase
        .from('user_likes')
        .select(`
          *,
          product:products(*)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (!error && data && data.length > 0 && data.every(d => d.product)) {
        return data as unknown as WishlistItemWithProduct[];
      }
    } catch (_) {}

    // Fallback: fetch user_likes directly and join products manually
    const { data: likes, error: likesError } = await supabase
      .from('user_likes')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (likesError || !likes || likes.length === 0) {
      return [];
    }

    const productIds = likes.map(item => item.product_id).filter(Boolean);
    if (productIds.length === 0) {
      return likes as unknown as WishlistItemWithProduct[];
    }

    const { data: prods } = await supabase
      .from('products')
      .select('*')
      .in('id', productIds);

    const prodMap = new Map((prods || []).map(p => [String(p.id), p]));

    return likes.map(like => {
      const product = prodMap.get(String(like.product_id)) || null;
      return {
        ...like,
        product,
      };
    }) as unknown as WishlistItemWithProduct[];
  }

  static async getWishlistGroups(userId: string): Promise<Array<{ id: string; name: string }>> {
    const { data, error } = await supabase
      .from('wishlist_groups')
      .select('id,name')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });

    if (error) throw error;
    return (data || []) as Array<{ id: string; name: string }>;
  }

  static async findOrCreateWishlistGroup(userId: string, name: string): Promise<{ id: string; name: string }> {
    const cleanedName = name.trim();
    if (!cleanedName) {
      throw new Error('Wishlist name cannot be empty');
    }

    const { data: existing, error: existingError } = await supabase
      .from('wishlist_groups')
      .select('*')
      .eq('user_id', userId)
      .ilike('name', cleanedName)
      .maybeSingle();

    if (existingError) throw existingError;
    if (existing) {
      return { id: existing.id, name: existing.name };
    }

    const { data, error } = await supabase
      .from('wishlist_groups')
      .insert({
        user_id: userId,
        name: cleanedName,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (error) throw error;
    return { id: data.id, name: data.name };
  }

  static async addToWishlist(userId: string, product: AddToWishlistRequest): Promise<WishlistItem> {
    const wishlistGroupId = product.wishlist_group_id || null;
    let groupId = wishlistGroupId;

    if (!groupId && product.wishlist_group_name) {
      const group = await this.findOrCreateWishlistGroup(userId, product.wishlist_group_name);
      groupId = group.id;
    }

    const { data, error } = await supabase
      .from('user_likes')
      .upsert({
        user_id: userId,
        product_id: product.product_id,
        product_name: product.product_name,
        product_category: product.product_category,
        wishlist_group_id: groupId,
        created_at: new Date().toISOString(),
      }, { onConflict: 'user_id,product_id' })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  static async removeFromWishlist(userId: string, productId: string): Promise<void> {
    const { error } = await supabase
      .from('user_likes')
      .delete()
      .eq('user_id', userId)
      .eq('product_id', productId);

    if (error) throw error;
  }

  // Order Management
  static async createOrder(userId: string, request: CreateOrderRequest): Promise<OrderWithDetails> {
    // Create the order and related records (not an atomic database transaction).
    const { data: orderNumber, error: orderNumberError } = await supabase.rpc('generate_order_number');
    if (orderNumberError) throw orderNumberError;
    if (!orderNumber || typeof orderNumber !== 'string') {
      throw new Error('Failed to generate order number');
    }
    // Get cart items for the user
    const cartItems = await this.getCartItems(userId);
    if (cartItems.length === 0) {
      throw new Error('Cart is empty');
    }
    // Calculate totals
    const subtotal = cartItems.reduce((sum, item) => {
      return sum + (item.product.price * item.quantity);
    }, 0);
    // Determine delivery method and fees
    const isPickup = request.notes?.includes('Pickup from vendor');
    const deliveryFee = isPickup ? 0 : (request.delivery_fee ?? 500); // Use provided delivery fee or default to 500 KES
    const taxAmount = subtotal * 0.16; // 16% VAT for Kenya
    let totalAmount = subtotal + taxAmount + deliveryFee;
    // Validate required fields
    if (!request.shipping_address || !request.billing_address || !request.customer_email) {
      throw new Error('Missing required order fields');
    }
    // Create order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .insert({
        user_id: userId,
        subtotal,
        tax_amount: taxAmount,
        shipping_amount: deliveryFee,
        delivery_fee: deliveryFee,
        total_amount: totalAmount,
        shipping_address: request.shipping_address,
        billing_address: request.billing_address,
        customer_email: request.customer_email,
        customer_phone: request.customer_phone,
        notes: request.notes,
        is_gift: request.is_gift ?? true,
        fulfillment_method: isPickup ? 'pickup' : 'delivery',
        delivery_location_lat: request.delivery_location_lat ?? null,
        delivery_location_lng: request.delivery_location_lng ?? null,
        delivery_location_address: request.delivery_location_address ?? request.shipping_address?.street ?? null,
        delivery_estimate_id: request.delivery_estimate_id ?? request.delivery_estimate_ids?.[0] ?? null,
        customer_address_id: request.customer_address_id ?? null,
        order_number: orderNumber
      } as any)
      .select()
      .single();
    if (orderError) throw orderError;

    const deliveryEstimateIds = Array.from(
      new Set([
        request.delivery_estimate_id,
        ...(request.delivery_estimate_ids || []),
      ].filter(Boolean) as string[])
    );
    // Create order items
    const orderItems: OrderItem[] = [];
    for (const cartItem of cartItems) {
      const selectedAttrs = cartItem.selected_attributes || (cartItem as any).selected_attributes || (
        (cartItem.selected_size || cartItem.selected_color || cartItem.selected_style)
          ? { size: cartItem.selected_size, color: cartItem.selected_color, style: cartItem.selected_style }
          : null
      );

      const orderItemPayload: any = {
        order_id: order.id,
        product_id: cartItem.product_id,
        quantity: cartItem.quantity,
        unit_price: cartItem.product.price,
        total_price: cartItem.product.price * cartItem.quantity,
        product_name: cartItem.product.name,
        product_sku: cartItem.product.sku,
        product_image: cartItem.product.main_image,
        vendor_id: cartItem.product.vendor_id,
        ...(selectedAttrs ? { selected_attributes: selectedAttrs } : {})
      };

      let orderItem: any = null;
      let itemError: any = null;

      const insertResult = await supabase
        .from('order_items')
        .insert(orderItemPayload)
        .select()
        .single();

      if (insertResult.error && insertResult.error.message?.includes('selected_attributes')) {
        delete orderItemPayload.selected_attributes;
        const retryResult = await supabase
          .from('order_items')
          .insert(orderItemPayload)
          .select()
          .single();
        orderItem = retryResult.data;
        itemError = retryResult.error;
      } else {
        orderItem = insertResult.data;
        itemError = insertResult.error;
      }

      if (itemError) throw itemError;
      orderItems.push(orderItem);
    }

    if (!isPickup) {
      const { error: quoteError } = await (supabase as any).rpc('link_order_delivery_estimates', {
        p_order_id: order.id, p_estimate_ids: deliveryEstimateIds,
      });
      if (quoteError) throw new Error('Delivery details could not be saved: ' + quoteError.message);
    }

    // Stock reservation/deduction must be performed atomically by the backend.
    // A shopper cannot update vendor-owned products through the browser client.

    if ((request as any).uat_delivery_waiver) {
      const { data: waivedTotal, error: waiverError } = await (supabase as any).rpc('apply_uat_delivery_waiver', { p_order_id: order.id });
      if (waiverError) throw waiverError;
      totalAmount = Number(waivedTotal);
      order.total_amount = totalAmount;
      order.shipping_amount = 0;
      order.tax_amount = 0;
    }

    // Create payment record
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .insert({
        order_id: order.id,
        payment_method: request.payment_method,
        amount: totalAmount,
        status: 'pending'
      })
      .select()
      .single();

    if (paymentError) throw paymentError;

    // Create shipping record
    const { data: shipping, error: shippingError } = await supabase
      .from('shipping')
      .insert({
        order_id: order.id,
        carrier: isPickup ? 'vendor_pickup' : 'myplug_delivery',
        shipping_method: isPickup ? 'pickup' : 'delivery',
        status: 'pending'
      })
      .select()
      .single();

    if (shippingError) throw shippingError;

    // Create initial status history
    await supabase
      .from('order_status_history')
      .insert({
        order_id: order.id,
        status: 'pending',
        notes: 'Order created'
      });

    // Clear cart
    await this.clearCart(userId);

    // Award purchase points for order completion
    try {
      const { LoyaltyService } = await import('./loyaltyService');
      await LoyaltyService.awardSpendingPoints(userId, totalAmount);
    } catch (error) {
      console.error('Error awarding purchase points:', error);
      // Don't fail the order if points awarding fails
    }

    // Send push notifications and emails
    try {
      // Notify customer about order creation
      await NotificationService.notifyOrderUpdate(userId, orderNumber, 'created');
      
      // Trigger transactional order placed emails (orders@myplug.co.ke)
      const { EmailNotificationService } = await import('./emailNotificationService');

      // Notify vendors about new orders (push + email)
      const vendorIds = [...new Set(cartItems.map(item => item.product.vendor_id))];
      for (const vendorId of vendorIds) {
        const vendorOrderItems = cartItems.filter(item => item.product.vendor_id === vendorId);
        const vendorTotal = vendorOrderItems.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
        await NotificationService.notifyVendorNewOrder(vendorId, orderNumber, vendorTotal);
        await EmailNotificationService.sendVendorNewOrderEmail({
          vendorId,
          orderId: order.id,
          orderNumber,
          totalAmount: vendorTotal,
          items: vendorOrderItems.map(it => ({
            product_name: it.product.name,
            quantity: it.quantity,
            unit_price: it.product.price,
            product_image: it.product.main_image,
          }))
        }).catch(err => console.warn('[OrderService] Vendor email notification failed:', err));
      }
      const deliveryAddress = request.delivery_location_address ||
        (request.shipping_address ? `${request.shipping_address.street || ''}, ${request.shipping_address.city || ''}, ${request.shipping_address.state || ''}`.replace(/^[,\s]+|[,\s]+$/g, '') : null);

      await EmailNotificationService.sendOrderPlacedEmail({
        orderId: order.id,
        orderNumber: orderNumber,
        userId: userId,
        customerEmail: request.customer_email,
        customerPhone: request.customer_phone,
        deliveryAddress: deliveryAddress,
        items: orderItems.map(it => ({
          product_name: it.product_name || 'Product',
          quantity: it.quantity,
          unit_price: it.unit_price,
          total_price: it.total_price,
          product_image: it.product_image,
          product_sku: it.product_sku
        })),
        totalAmount: totalAmount,
        createdAt: order.created_at || new Date().toISOString()
      });
    } catch (error) {
      console.error('Error sending order placed notifications/emails:', error);
    }

    // Return complete order with details
    return {
      ...order,
      items: orderItems,
      payment: payment as unknown as Payment,
      shipping: shipping as unknown as Shipping,
      status_history: []
    } as unknown as OrderWithDetails;
  }

  static async getOrders(userId: string, params?: OrderSearchParams): Promise<Order[]> {
    let query = supabase
      .from('orders')
      .select('*')
      .eq('user_id', userId);

    if (params?.filters) {
      if (params.filters.status) {
        query = query.eq('status', params.filters.status);
      }
      if (params.filters.date_from) {
        query = query.gte('created_at', params.filters.date_from);
      }
      if (params.filters.date_to) {
        query = query.lte('created_at', params.filters.date_to);
      }
      if (params.filters.min_amount) {
        query = query.gte('total_amount', params.filters.min_amount);
      }
      if (params.filters.max_amount) {
        query = query.lte('total_amount', params.filters.max_amount);
      }
    }

    if (params?.sort) {
      query = query.order(params.sort.field, { ascending: params.sort.direction === 'asc' });
    } else {
      query = query.order('created_at', { ascending: false });
    }

    if (params?.page && params?.limit) {
      const offset = (params.page - 1) * params.limit;
      query = query.range(offset, offset + params.limit - 1);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as unknown as Order[];
  }

  static async getOrderById(orderId: string): Promise<OrderWithDetails> {
    // Get order
    const { data: order, error: orderError } = await supabase
      .from('orders')
      .select('*')
      .eq('id', orderId)
      .single();

    if (orderError) throw orderError;

    // Get order items
    const { data: items, error: itemsError } = await supabase
      .from('order_items')
      .select('*')
      .eq('order_id', orderId);

    if (itemsError) throw itemsError;

    // Get payment
    const { data: payment, error: paymentError } = await supabase
      .from('payments')
      .select('*')
      .eq('order_id', orderId)
      .single();

    if (paymentError && paymentError.code !== 'PGRST116') throw paymentError;

    // Get shipping
    const { data: shipping, error: shippingError } = await supabase
      .from('shipping')
      .select('*')
      .eq('order_id', orderId)
      .single();

    if (shippingError && shippingError.code !== 'PGRST116') throw shippingError;

    // Get status history
    const { data: statusHistory, error: historyError } = await supabase
      .from('order_status_history')
      .select('*')
      .eq('order_id', orderId)
      .order('created_at', { ascending: true });

    if (historyError) throw historyError;

    return {
      ...order,
      items: items || [],
      payment: payment as unknown as Payment | undefined,
      shipping: shipping as unknown as Shipping | undefined,
      status_history: (statusHistory || []) as unknown as OrderStatusHistory[]
    } as unknown as OrderWithDetails;
  }

  static async updateOrderStatus(orderId: string, request: UpdateOrderStatusRequest): Promise<void> {
    // Build update payload
    const updatePayload: Record<string, any> = { status: request.status };

    // Set actual_delivery_date when marking as delivered
    if (request.status === 'delivered') {
      updatePayload.actual_delivery_date = new Date().toISOString();
    }

    // Update payment status when order is paid
    if (request.status === 'paid') {
      updatePayload.payment_status = 'completed';
    }

    try {
      const { error: orderError } = await supabase
        .from('orders')
        .update(updatePayload)
        .eq('id', orderId);

      if (orderError) throw orderError;

      // Add status history record
      const { error: historyError } = await supabase
        .from('order_status_history')
        .insert({
          order_id: orderId,
          status: request.status,
          notes: request.notes || `Order status updated to ${request.status}`
        });
      if (historyError) console.warn('Status history insert error:', historyError);

      // Trigger asynchronous notifications and emails for out for delivery & delivered
      void (async () => {
        try {
          const fullOrder = await this.getOrderById(orderId);
          if (!fullOrder) return;

          const orderNum = fullOrder.order_number || fullOrder.id.slice(0, 8);
          const userId = fullOrder.user_id;

          // 1. Push Notification
          if (userId) {
            await NotificationService.notifyOrderUpdate(userId, orderNum, request.status);
          }

          const { EmailNotificationService } = await import('./emailNotificationService');
          const deliveryAddr = fullOrder.delivery_location_address ||
            (fullOrder.shipping_address ? `${fullOrder.shipping_address.street || ''}, ${fullOrder.shipping_address.city || ''}, ${fullOrder.shipping_address.state || ''}`.replace(/^[,\s]+|[,\s]+$/g, '') : null);

          const emailItems: OrderEmailItem[] = (fullOrder.items || []).map(it => ({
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

          // 2. Out for delivery Email
          if (request.status === 'out_for_delivery' || request.status === 'in_transit' || request.status === 'shipped') {
            await EmailNotificationService.sendOrderOutForDeliveryEmail(emailPayload);
          }

          // 3. Delivered Email
          if (request.status === 'delivered') {
            await EmailNotificationService.sendOrderDeliveredEmail(emailPayload);

            // Also notify each vendor with products in this order
            const vendorMap = new Map<string, number>();
            for (const it of fullOrder.items || []) {
              const vId = (it as any).vendor_id;
              if (vId) {
                vendorMap.set(vId, (vendorMap.get(vId) || 0) + (it.total_price || (it.unit_price * it.quantity)));
              }
            }
            for (const [vendorId, total] of vendorMap.entries()) {
              await EmailNotificationService.sendVendorOrderCompletedEmail({
                vendorId,
                orderId: fullOrder.id,
                orderNumber: orderNum,
                totalAmount: total,
              }).catch(err => console.warn('[OrderService] Vendor completed email failed:', err));
            }
          }
        } catch (notifErr) {
          console.warn('[OrderService] Error sending status update notification/email:', notifErr);
        }
      })();
    } catch (err) {
      console.error('Error updating order status:', err);
      throw err;
    }
  }

  // Vendor-specific methods
  static async getVendorOrders(_vendorId: string): Promise<OrderWithDetails[]> {
    // RPC derives vendor identity from auth.uid(); never fetch private customer order rows.
    const { data, error } = await (supabase as any).rpc('vendor_orders_safe');
    if (error) throw error;
    return (data || []) as OrderWithDetails[];
  }

  // User-specific methods
  static async getUserOrders(userId: string): Promise<OrderWithDetails[]> {
    if (!userId) {
      console.warn('getUserOrders called with undefined userId');
      return [];
    }
    
    try {
      const { data, error } = await supabase
        .from('orders')
        .select(`
          *,
          items:order_items(*),
          payment:payments(*),
          status_history:order_status_history(*)
        `)
        .eq('user_id', userId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as unknown as OrderWithDetails[];
    } catch (error) {
      console.error('Error fetching user orders:', error);
      return [];
    }
  }

  static async getOrderStats(userId: string): Promise<{
    total_orders: number;
    total_spent: number;
    pending_orders: number;
    delivered_orders: number;
  }> {
    const { data, error } = await supabase
      .from('orders')
      .select('status, total_amount')
      .eq('user_id', userId);

    if (error) throw error;

    const stats = {
      total_orders: data?.length || 0,
      total_spent: (data || []).reduce((sum, order) => sum + (order.total_amount || 0), 0),
      pending_orders: (data || []).filter(order => ['pending', 'confirmed', 'processing'].includes(order.status)).length,
      delivered_orders: (data || []).filter(order => order.status === 'delivered').length
    };

    return stats;
  }

  static formatOrderNumber(orderNumber: string): string {
    return orderNumber.replace(/(.{2})(.{6})(.{4})/, '$1-$2-$3');
  }

  static calculateEstimatedDelivery(): Date {
    const deliveryDate = new Date();
    deliveryDate.setHours(deliveryDate.getHours() + 48);
    return deliveryDate;
  }
}
