export function customerProductPrice(entered: number, includesVat = true): number {
  if (!Number.isFinite(entered) || entered < 0) throw new Error('Enter a valid product price');
  return includesVat ? entered : Math.round(entered * 1.16);
}
