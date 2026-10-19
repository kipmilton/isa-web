import { useState } from 'react';
import { Pencil } from 'lucide-react';

export function RecipientNameInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [editing, setEditing] = useState(false);
  return <div className="space-y-1.5 text-sm text-slate-900 dark:text-white">
    <p className="font-semibold">Recipient name</p>
    {editing ? <input aria-label="Recipient name" type="text" autoComplete="name" maxLength={120} required autoFocus value={value} onChange={e => onChange(e.target.value)} placeholder="Recipient's full name"
      onBlur={() => { if (value.trim()) setEditing(false); }}
      onKeyDown={e => { if (e.key === 'Enter' && value.trim()) { e.preventDefault(); setEditing(false); } }}
      className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm outline-none focus:border-orange-500 dark:border-slate-800 dark:bg-slate-800/40" />
      : <div className="flex items-center gap-2">
        <span>{value || 'Add recipient name'}</span>
        <button type="button" aria-label="Edit recipient name" onClick={() => setEditing(true)} className="rounded-full p-2 text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/40">
          <Pencil className="h-4 w-4" />
        </button>
      </div>}
  </div>;
}
export function PackagingInstructionsInput({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return <label className="block space-y-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300">
    Packaging instructions <span className="font-normal text-slate-500">(optional)</span>
    <input type="text" maxLength={500} value={value} onChange={e => onChange(e.target.value)} placeholder="For example: wrap separately or remove price tags"
      className="block w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-normal outline-none focus:border-orange-500 dark:border-slate-800 dark:bg-slate-800/40" />
  </label>;
}
