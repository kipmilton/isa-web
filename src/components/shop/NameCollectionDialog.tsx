import { useEffect, useId, useRef, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { OrderService } from '@/services/orderService';
import { toast } from 'sonner';

const PRESETS = {
  cart: ['Personal', 'Gift', 'Work / Office', 'Home', 'Essentials'],
  wishlist: ['Favorites', 'Future Gift', 'Dream List', 'Watchlist', 'Fashion'],
};

type Props = {
  userId: string;
  product: { id: string; name: string; price?: number; category?: string; main_category?: string };
  type: 'cart' | 'wishlist';
  quantity?: number;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
};

export default function NameCollectionDialog({ userId, product, type, quantity = 1, onClose, onSaved }: Props) {
  const inputId = useId();
  const [name, setName] = useState('');
  const [existingNames, setExistingNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const saveLock = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    const load = async () => {
      try {
        const rows = type === 'cart'
          ? await OrderService.getCartItems(userId)
          : await OrderService.getWishlistGroups(userId);
        if (active) setExistingNames(rows.map(row => type === 'cart' ? row.cart_name : row.name).filter(Boolean));
      } catch {
        if (active) setLoadError(true);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [userId, type, attempt]);

  const options = [...new Map([...existingNames, ...PRESETS[type]]
    .map(value => value.trim()).filter(Boolean)
    .map(value => [value.toLocaleLowerCase(), value])).values()];

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || saveLock.current || loading || loadError) return;
    const selectedName = existingNames.find(value => value.toLocaleLowerCase() === trimmed.toLocaleLowerCase()) || trimmed;
    saveLock.current = true;
    setSaving(true);
    try {
      if (type === 'cart') {
        await OrderService.addToCart(userId, {
          product_id: product.id, product_name: product.name,
          product_category: product.main_category || product.category,
          cart_name: selectedName, price: product.price, quantity,
        });
      } else {
        const group = await OrderService.createWishlistGroup(userId, selectedName);
        await OrderService.addToWishlist(userId, {
          product_id: product.id, product_name: product.name,
          product_category: selectedName, wishlist_group_id: group.id,
        });
      }
    } catch {
      toast.error('Could not save this item. Please try again.');
      saveLock.current = false;
      setSaving(false);
      return;
    }
    toast.success(`Added to "${selectedName}"`);
    window.dispatchEvent(new Event('myplug-collections-changed'));
    onClose();
    // A refresh failure must not invite a second write of a successfully saved item.
    try { await onSaved(); } catch { toast.info('Item saved. Refresh the page to update your lists.'); }
  };

  return (
    <Dialog open onOpenChange={open => { if (!open && !saving) onClose(); }}>
      <DialogContent className="w-[calc(100%-2rem)] max-w-md rounded-2xl">
        <DialogHeader>
          <DialogTitle>{type === 'cart' ? 'Name your cart' : 'Name your wishlist'}</DialogTitle>
          <DialogDescription>Pick a suggestion, reuse a group, or write your own name.</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-5">
          <p className="rounded-xl bg-stone-50 px-3 py-3 text-sm text-stone-600">Adding <span className="font-medium text-stone-900">{product.name}</span></p>
          {loading && <p role="status" className="text-sm text-stone-500">Loading your groups...</p>}
          {loadError && <div role="alert" className="text-sm text-red-700">Could not load your groups. <button type="button" className="underline" onClick={() => setAttempt(value => value + 1)}>Try again</button></div>}
          <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto" aria-label="Suggested group names">
            {options.map(option => (
              <button key={option} type="button" disabled={saving} aria-pressed={name.trim().toLocaleLowerCase() === option.toLocaleLowerCase()} onClick={() => setName(option)}
                className="rounded-full border border-stone-200 px-3 py-2 text-sm text-stone-700 transition-colors hover:border-orange-300 aria-pressed:border-orange-600 aria-pressed:bg-orange-50 aria-pressed:text-orange-800 disabled:opacity-50">
                {option}
              </button>
            ))}
          </div>
          <div className="space-y-2">
            <Label htmlFor={inputId}>Group name</Label>
            <Input id={inputId} value={name} onChange={event => setName(event.target.value)} maxLength={80} disabled={saving} placeholder={type === 'cart' ? 'e.g. Birthday gifts' : 'e.g. Summer outfits'} autoComplete="off" />
          </div>
          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" disabled={saving} onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={!name.trim() || saving || loading || loadError} className="bg-[#263c35] text-white hover:bg-[#354f45]">
              {saving ? 'Saving...' : type === 'cart' ? 'Save to cart' : 'Save to wishlist'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
