// KES mobile payments may collect the next whole shilling. Accept only that
// exact round-up; never accept an underpayment or alter the recorded order total.
export function matchesPesapalAmount(actual: unknown, expected: unknown, currency: unknown): boolean {
  if (actual == null || expected == null || actual === '' || expected === '') return false;
  const paid = Number(actual);
  const due = Number(expected);
  if (!Number.isFinite(paid) || !Number.isFinite(due) || due <= 0 || paid <= 0) return false;
  if (Math.abs(paid - due) < 0.01) return true;
  return String(currency).toUpperCase() === 'KES' && paid === Math.ceil(due) && paid > due && paid - due < 1;
}
