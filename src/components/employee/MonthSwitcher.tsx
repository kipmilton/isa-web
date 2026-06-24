import { cn } from "@/lib/utils";

interface Props {
  value: 1 | 2 | 3;
  onChange: (m: 1 | 2 | 3) => void;
}

export default function MonthSwitcher({ value, onChange }: Props) {
  return (
    <div className="inline-flex rounded-md border border-border/60 bg-white p-1">
      {[1, 2, 3].map((m) => (
        <button
          key={m}
          type="button"
          onClick={() => onChange(m as 1 | 2 | 3)}
          className={cn(
            "px-4 py-1.5 text-sm font-medium rounded transition-colors",
            value === m
              ? "bg-[#F5A623] text-white"
              : "text-gray-700 hover:bg-gray-50"
          )}
        >
          Month {m}
        </button>
      ))}
    </div>
  );
}
