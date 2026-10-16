import { OrderService } from '@/services/orderService';
import type { CartItemWithProduct } from '@/types/order';

export function rememberCheckoutCart(orderId: string, userId: string, items: CartItemWithProduct[]) {
  try {
    sessionStorage.setItem(`myplug-checkout:${orderId}`, JSON.stringify({ userId,
      items: items.map(item => ({ id: item.id, quantity: item.quantity, name: item.cart_name || '' })),
    }));
  } catch { /* Checkout remains available when browser storage is disabled. */ }
}

// Called only after the backend confirms payment; survives a full-page gateway redirect.
export async function clearConfirmedCheckoutCart(orderId: string, userId: string) {
  const key = `myplug-checkout:${orderId}`;
  let snapshot;
  try { snapshot = JSON.parse(sessionStorage.getItem(key) || 'null'); } catch { return; }
  if (snapshot?.userId !== userId || !Array.isArray(snapshot.items)) return;
  const current = await OrderService.getCartItems(userId);
  // Do not remove items edited or regrouped while payment was open in another tab.
  const ids = current.filter(item => snapshot.items.some((saved: any) =>
    saved.id === item.id && saved.quantity === item.quantity && saved.name === (item.cart_name || ''))).map(item => item.id);
  if (ids.length) await OrderService.clearCartItems(ids);
  sessionStorage.removeItem(key);
}
