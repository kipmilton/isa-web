import { useState, useMemo, useEffect } from 'react';
import { Loader2, Truck, AlertCircle, ArrowLeft, MapPin, CheckCircle2 } from 'lucide-react';
import { KENYA_COUNTIES, getFargoOptionsForCounty, calculateFargoFee, FargoBranch } from '@/data/fargoTariffs';
import { FargoDeliveryService } from '@/services/fargoDeliveryService';
import type { ShippingDestination } from '@/types/delivery';

const fieldClass = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-3 text-sm text-slate-900 outline-none focus:border-orange-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white';

interface FargoDestinationFormProps {
  cartItems: any[];
  customerId: string;
  initialName?: string;
  initialPhone?: string;
  onBack: () => void;
  onQuoteConfirmed: (quoteResult: {
    total: number;
    destination: ShippingDestination;
    carrier: any;
    estimateIds: string[];
  }) => void;
}

export default function FargoDestinationForm({
  cartItems,
  customerId,
  initialName = '',
  initialPhone = '',
  onBack,
  onQuoteConfirmed,
}: FargoDestinationFormProps) {
  const [selectedCounty, setSelectedCounty] = useState('');
  const [selectedBranchName, setSelectedBranchName] = useState('');
  const [streetAddress, setStreetAddress] = useState('');
  const [recipientName, setRecipientName] = useState(initialName);
  const [recipientPhone, setRecipientPhone] = useState(initialPhone);
  useEffect(() => {
    if (initialName) setRecipientName((prev) => prev || initialName);
    if (initialPhone) setRecipientPhone((prev) => prev || initialPhone);
  }, [initialName, initialPhone]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Total cart weight
  const cartWeight = useMemo(() => {
    return cartItems.reduce((sum, item) => {
      const w = Number(item.product?.weight_kg) || 0.5;
      return sum + w * (item.quantity || 1);
    }, 0);
  }, [cartItems]);

  // Options for chosen county
  const countyOptions = useMemo(() => {
    if (!selectedCounty) return null;
    return getFargoOptionsForCounty(selectedCounty);
  }, [selectedCounty]);

  // Selected branch details
  const selectedBranch = useMemo(() => {
    if (!countyOptions || !selectedBranchName) return null;
    return countyOptions.branches.find((b) => b.name === selectedBranchName) || null;
  }, [countyOptions, selectedBranchName]);

  // Estimated fee calculation
  const feeDetails = useMemo(() => {
    if (!selectedBranch) return null;
    return calculateFargoFee(selectedBranch, cartWeight);
  }, [selectedBranch, cartWeight]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy || !selectedBranch) return;

    if (!recipientName.trim()) {
      setError('Please provide recipient name.');
      return;
    }
    if (!recipientPhone.trim()) {
      setError('Please provide phone number.');
      return;
    }

    setBusy(true);
    setError('');

    try {
      const quote = await FargoDeliveryService.quoteFargo({
        branchName: selectedBranch.name,
        county: selectedCounty,
        street: streetAddress.trim() || selectedBranch.name,
        cartItems,
        recipientName: recipientName.trim(),
        recipientPhone: recipientPhone.trim(),
        customerId,
      });

      onQuoteConfirmed({
        total: quote.totalFee,
        destination: {
          ...quote.destination,
          name: recipientName.trim(),
          phone: recipientPhone.trim(),
        },
        carrier: {
          partner: 'fargo',
          name: `Fargo Courier (${selectedBranch.name})`,
          tagline: 'Standard Countrywide Delivery (24–48 hrs)',
          estimatedTime: '24–48 hours across Kenya',
          isCountrywide: true,
          badgeColor: 'bg-orange-100 text-orange-950 border-orange-300 dark:bg-orange-950/60 dark:text-orange-200',
        },
        estimateIds: quote.estimateIds,
      });
    } catch (err: any) {
      setError(err?.message || 'Could not fetch Fargo delivery rates. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="p-1 rounded-full text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            title="Back to delivery options"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h3 className="text-xl font-bold text-foreground">Standard Countrywide Delivery</h3>
            <p className="text-xs text-muted-foreground">Fargo Courier (24–48 hrs nationwide)</p>
          </div>
        </div>
      </div>



      {/* County Dropdown */}
      <div className="space-y-1 text-sm">
        <label className="font-medium text-foreground">Select Destination County</label>
        <select
          required
          className={fieldClass}
          value={selectedCounty}
          onChange={(e) => {
            setSelectedCounty(e.target.value);
            setSelectedBranchName('');
          }}
        >
          <option value="">Choose county...</option>
          {KENYA_COUNTIES.map((c) => (
            <option key={c} value={c}>
              {c} County
            </option>
          ))}
        </select>
      </div>

      {/* Town / Branch Selection */}
      {selectedCounty && countyOptions && (
        <div className="space-y-2">
          {!countyOptions.hasDirect && countyOptions.nearestNote && (
            <div className="rounded-lg bg-amber-50 p-2.5 text-xs text-amber-900 border border-amber-200 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{countyOptions.nearestNote}</span>
            </div>
          )}

          <div className="space-y-1 text-sm">
            <label className="font-medium text-foreground">
              {countyOptions.hasDirect ? 'Select Town / Delivery Branch' : 'Select Nearest Pickup Depot'}
            </label>
            <select
              required
              className={fieldClass}
              value={selectedBranchName}
              onChange={(e) => setSelectedBranchName(e.target.value)}
            >
              <option value="">
                {countyOptions.hasDirect ? 'Choose town / branch...' : 'Choose nearest depot...'}
              </option>
              {countyOptions.branches.map((b) => (
                <option key={b.name} value={b.name}>
                  {b.name} {b.isRemote ? '(* Remote location)' : ''} — Est. KES {calculateFargoFee(b, cartWeight).roundedTotal.toLocaleString()}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {/* Delivery Fee Summary Preview */}
      {feeDetails && selectedBranch && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/50 p-3.5 space-y-2 text-xs">
          <div className="flex justify-between items-center font-semibold text-slate-800 dark:text-slate-100">
            <span>Estimated Fargo Courier Fee:</span>
            <span className="text-base text-orange-600 font-bold">
              KES {feeDetails.roundedTotal.toLocaleString()}
            </span>
          </div>

        </div>
      )}

      {/* Street / Landmark Address */}
      <div className="space-y-1 text-sm">
        <label className="font-medium text-foreground">Specific Street, Building or Pickup Landmark</label>
        <input
          required
          className={fieldClass}
          value={streetAddress}
          onChange={(e) => setStreetAddress(e.target.value)}
          placeholder="e.g. Near Posta, Kenyatta Avenue / Gate 2"
          maxLength={200}
        />
      </div>

      {/* Recipient Details */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1 text-sm">
          <label className="font-medium text-foreground">Recipient Name</label>
          <input
            required
            className={fieldClass}
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="Full name"
            maxLength={100}
          />
        </div>
        <div className="space-y-1 text-sm">
          <label className="font-medium text-foreground">Phone Number</label>
          <input
            required
            type="tel"
            className={fieldClass}
            value={recipientPhone}
            onChange={(e) => setRecipientPhone(e.target.value)}
            placeholder="+254 7..."
            maxLength={25}
          />
        </div>
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 p-2.5 text-xs text-red-700 border border-red-200">
          {error}
        </div>
      )}

      <button
        type="submit"
        disabled={busy || !selectedBranch}
        className="w-full rounded-xl bg-orange-500 py-3 text-sm font-semibold text-white shadow-md hover:bg-orange-600 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
      >
        {busy ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Calculating Fargo quote...
          </>
        ) : (
          <>
            <CheckCircle2 className="w-4 h-4" />
            Proceed
          </>
        )}
      </button>
    </form>
  );
}
