export function RecipientNameInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="block space-y-1.5 text-sm font-semibold text-slate-900 dark:text-white">
    Delivery recipient name
    <input type="text" autoComplete="name" maxLength={120} required value={value} onChange={e => onChange(e.target.value)} placeholder="Recipient's full name"
      className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm font-normal outline-none focus:border-orange-500 dark:border-slate-800 dark:bg-slate-800/40" />
    <span className="block text-xs font-normal text-slate-500">Filled from your account. You can edit it for this delivery. Shared with the vendor and courier.</span>
  </label>;
}
export function PackagingInstructionsInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="block space-y-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
    Packaging instructions <span className="font-normal text-slate-500">(optional)</span>
    <input type="text" maxLength={500} value={value} onChange={e => onChange(e.target.value)} placeholder="For example: wrap separately or remove price tags"
      className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal outline-none focus:border-orange-500 dark:border-slate-800 dark:bg-slate-800/40" />
    <span className="block font-normal text-slate-500">Shared with the vendor only. Keep phone numbers and drop-off details in the courier instructions above.</span>
  </label>;
}
