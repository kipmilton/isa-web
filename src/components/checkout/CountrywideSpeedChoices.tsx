import { ArrowLeft, ChevronRight } from 'lucide-react';

interface CountrywideSpeedChoicesProps {
  onSelect: (speed: 'standard' | 'express') => void;
  onBack: () => void;
}

export default function CountrywideSpeedChoices({ onSelect, onBack }: CountrywideSpeedChoicesProps) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="p-1 -ml-1 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          title="Back"
        >
          <ArrowLeft className="w-5 h-5 text-slate-700 dark:text-slate-300" />
        </button>
        <h3 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">How fast?</h3>
      </div>

      <div className="divide-y divide-slate-100 dark:divide-slate-800 pt-1">
        {/* Standard option: Fargo Courier */}
        <button
          type="button"
          onClick={() => onSelect('standard')}
          className="flex w-full items-center justify-between py-4 text-left hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group"
        >
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-base">Standard</h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">1–2 days</p>
          </div>
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-normal text-sm">
            <span>From KES 300</span>
            <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
          </div>
        </button>

        {/* Express option: DHL Express */}
        <button
          type="button"
          onClick={() => onSelect('express')}
          className="flex w-full items-center justify-between py-4 text-left hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-colors group"
        >
          <div>
            <h4 className="font-bold text-slate-900 dark:text-white text-base">Express</h4>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">Next morning</p>
          </div>
          <div className="flex items-center gap-2 text-slate-900 dark:text-white font-normal text-sm">
            <span>From KES 2,000</span>
            <ChevronRight className="h-4 w-4 text-slate-400 group-hover:text-slate-600 transition-colors" />
          </div>
        </button>
      </div>
    </div>
  );
}
