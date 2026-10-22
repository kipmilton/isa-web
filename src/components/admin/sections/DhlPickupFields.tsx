import { KENYA_REST_OF_COUNTRY, NAIROBI_POSTAL_HUBS, KenyaTown } from '@/data/dhlLocations';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export interface DhlAddress {
  countryCode?: string;
  county?: string;
  city?: string;
  town?: string;
  postalCode?: string;
  street?: string;
}

interface Props {
  value?: DhlAddress | null;
  onChange: (value: DhlAddress) => void;
  title?: string;
  description?: string;
}

export default function DhlPickupFields({
  value,
  onChange,
  title = "DHL Express Pickup Address",
  description = "Required for countrywide (Rest of Kenya) & international parcel collections. Must have a valid 5-digit postal code.",
}: Props) {
  const address = value || {};
  const counties = ['Nairobi', ...KENYA_REST_OF_COUNTRY.map(c => c.county)];
  const towns: KenyaTown[] = address.county === 'Nairobi'
    ? NAIROBI_POSTAL_HUBS
    : (KENYA_REST_OF_COUNTRY.find(c => c.county === address.county)?.towns || []);

  const field = 'w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2';

  return (
    <fieldset className="md:col-span-2 space-y-3 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
      <legend className="px-2 font-semibold text-gray-900 text-sm flex items-center gap-1.5">
        <span>📦</span> {title}
      </legend>
      <p className="text-xs text-muted-foreground -mt-1">{description}</p>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="space-y-1 text-sm font-medium text-gray-700">
          <span>County</span>
          <select
            className={field}
            value={address.county || ''}
            onChange={e => onChange({
              countryCode: 'KE',
              county: e.target.value,
              city: '',
              town: '',
              postalCode: '',
              street: address.street || '',
            })}
          >
            <option value="">Choose county</option>
            {counties.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>

        <label className="space-y-1 text-sm font-medium text-gray-700">
          <span>Town / Postal Hub</span>
          {towns.length > 0 ? (
            <select
              className={field}
              value={`${address.town || address.city || ''}|${address.postalCode || ''}`}
              onChange={e => {
                const t = towns.find(t => `${t.name}|${t.postalCode}` === e.target.value);
                if (t) {
                  onChange({
                    ...address,
                    countryCode: 'KE',
                    town: t.name,
                    city: t.name,
                    postalCode: t.postalCode,
                  });
                }
              }}
            >
              <option value="|">Choose town / postal hub ({towns.length} available)</option>
              {towns.map(t => (
                <option key={`${t.name}|${t.postalCode}`} value={`${t.name}|${t.postalCode}`}>
                  {t.name} ({t.postalCode})
                </option>
              ))}
            </select>
          ) : (
            <Input
              placeholder="e.g. Town / Center"
              value={address.city || address.town || ''}
              onChange={e => onChange({
                ...address,
                countryCode: 'KE',
                city: e.target.value,
                town: e.target.value,
              })}
            />
          )}
        </label>

        <div>
          <Label className="text-sm font-medium text-gray-700">5-digit Postal Code</Label>
          <Input
            inputMode="numeric"
            maxLength={5}
            placeholder="e.g. 00100"
            value={address.postalCode || ''}
            onChange={e => onChange({ ...address, countryCode: 'KE', postalCode: e.target.value })}
          />
        </div>

        <div>
          <Label className="text-sm font-medium text-gray-700">Street / Building / Floor / Unit</Label>
          <Input
            maxLength={300}
            placeholder="e.g. Kimathi Street, Eagle House 3rd Flr"
            value={address.street || ''}
            onChange={e => onChange({ ...address, countryCode: 'KE', street: e.target.value })}
          />
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <p className="text-[11px] text-muted-foreground">
          Confirm the postal code & building where the courier can collect packages.
        </p>
        {Object.keys(address).length > 0 && (
          <button
            type="button"
            className="text-xs text-red-600 hover:text-red-700 underline font-medium"
            onClick={() => onChange({})}
          >
            Clear DHL address
          </button>
        )}
      </div>
    </fieldset>
  );
}
