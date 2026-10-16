import type { CartItemWithProduct } from '@/types/order';

export function groupCartItems(items: CartItemWithProduct[]) {
  const groups = new Map<string, { name: string; items: CartItemWithProduct[] }>();
  for (const item of items) {
    const name = item.cart_name?.trim() || 'General';
    const key = name.toLocaleLowerCase();
    if (!groups.has(key)) groups.set(key, { name, items: [] });
    groups.get(key)!.items.push(item);
  }
  return [...groups.values()];
}

export const cartSubtotal = (items: CartItemWithProduct[]) =>
  items.reduce((sum, item) => sum + Number(item.product?.price || 0) * item.quantity, 0);

export function remainingCartItems(items: CartItemWithProduct[], purchased: CartItemWithProduct[]) {
  const purchasedIds = new Set(purchased.map(item => item.id));
  return items.filter(item => !purchasedIds.has(item.id));
}
