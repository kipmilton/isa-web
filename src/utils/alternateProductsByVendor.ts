// Keep the feed stable during browsing; choose fresh vendor priorities each turn.
const feedSeed = Math.random().toString(36).slice(2);
function hash(value: string): number {
  let result = 2166136261;
  for (let i = 0; i < value.length; i++) result = Math.imul(result ^ value.charCodeAt(i), 16777619);
  return result >>> 0;
}

export function alternateProductsByVendor<T extends Record<string, any>>(items: T[], seed = feedSeed): T[] {
  if (!items || items.length <= 1) return items;
  const buckets = new Map<string, { items: T[]; used: number }>();
  for (const item of items) {
    const key = String(item.vendor_id || item.vendorId || item.profiles?.id || item.profiles?.company || item.brand || 'other').trim();
    if (!buckets.has(key)) buckets.set(key, { items: [], used: 0 });
    buckets.get(key)!.items.push(item);
  }
  if (buckets.size <= 1) return items;
  for (const bucket of buckets.values()) {
    bucket.items.sort((a, b) => hash(`${seed}:product:${a.id}`) - hash(`${seed}:product:${b.id}`) || String(a.id).localeCompare(String(b.id)));
  }
  const output: T[] = [];
  let previous = '', beforePrevious = '';
  while (output.length < items.length) {
    const active = [...buckets.entries()].filter(([, bucket]) => bucket.used < bucket.items.length);
    const penalty = (key: string) => active.length > 2 ? Number(key === previous) + Number(key === beforePrevious) : 0;
    // Each available seller gets a turn before any seller gets another.
    // With two sellers, random row orientations prevent fixed left/right lanes.
    active.sort(([a, x], [b, y]) => x.used - y.used || penalty(a) - penalty(b) ||
      hash(`${seed}:${output.length}:${a}`) - hash(`${seed}:${output.length}:${b}`) || a.localeCompare(b));
    const [key, bucket] = active[0];
    output.push(bucket.items[bucket.used++]);
    beforePrevious = previous;
    previous = key;
  }
  return output;
}
