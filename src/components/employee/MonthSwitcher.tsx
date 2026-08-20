import { cn } from "@/lib/utils";

export type MonthValue = 1 | 2 | 3 | "all";

interface Props {
  value: MonthValue;
  onChange: (m: MonthValue) => void;
}

const OPTIONS: { value: MonthValue; label: string }[] = [
  { value: "all", label: "All" },
  { value: 1, label: "Month 1" },
  { value: 2, label: "Month 2" },
  { value: 3, label: "Month 3" },
];

export default function MonthSwitcher({ value, onChange }: Props) {
  return (
    <div className="inline-flex rounded-md border border-border/60 bg-white p-1">
      {OPTIONS.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={cn(
            "px-3 sm:px-4 py-1.5 text-sm font-medium rounded transition-colors",
            value === o.value
              ? "bg-[#F5A623] text-white"
              : "text-gray-700 hover:bg-gray-50"
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
