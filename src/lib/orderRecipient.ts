export function accountRecipientName(user: any): string {
  return [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim()
    || String(user?.name || user?.user_metadata?.full_name || user?.user_metadata?.name || '').trim();
}
export function validateRecipientName(value: string): string {
  const name = value.trim();
  if (!name || name.length > 120) throw new Error('Enter a recipient name between 1 and 120 characters.');
  return name;
}
export function courierInstructions(quickNotes: string[], instructions: string): string {
  return [...quickNotes, instructions.trim()].filter(Boolean).join(' | ').slice(0, 2000);
}
