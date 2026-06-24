interface Props {
  label: string;
  value: number | string;
  target?: number;
  suffix?: string;
  showProgress?: boolean;
}

export default function KpiCard({ label, value, target, suffix, showProgress }: Props) {
  const numericValue = typeof value === "number" ? value : Number(value) || 0;
  const pct = target && target > 0 ? Math.min(100, Math.round((numericValue / target) * 100)) : 0;
  return (
    <div className="bg-white border border-border/60 rounded-lg p-4 flex flex-col gap-2">
      <div className="text-xs text-gray-500 uppercase tracking-wide">{label}</div>
      <div className="flex items-baseline gap-2">
        <div className="text-2xl font-semibold text-gray-900">
          {value}
          {suffix}
        </div>
        {target !== undefined && (
          <div className="text-xs text-gray-500">/ {target}{suffix}</div>
        )}
      </div>
      {showProgress && target !== undefined && (
        <div className="mt-1">
          <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#F5A623] transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          <div className="text-xs text-gray-500 mt-1">{pct}% complete</div>
        </div>
      )}
    </div>
  );
}
