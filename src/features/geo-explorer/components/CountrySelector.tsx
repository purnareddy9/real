import { Label, Select } from '@/shared/ui';
import type { CurrencyCode } from '@/types/property';
import { AVAILABLE_DISPLAY_CURRENCIES } from '../data/countries';
import type {
  CountrySummaryRecord,
  DistrictDirectoryItem,
} from '../types/geographicTypes';

interface CountrySelectorProps {
  countries: readonly CountrySummaryRecord[];
  selectedCountryCode: string | null;
  onSelectCountry: (iso2: string) => void;
  onResetToGlobe: () => void;
  displayCurrency: CurrencyCode;
  onChangeCurrency: (currency: CurrencyCode) => void;
  states?: readonly { id: string; name: string; dataAvailable: boolean }[];
  selectedStateId: string | null;
  onSelectState: (stateId: string) => void;
  districts?: readonly DistrictDirectoryItem[];
  selectedDistrictId: string | null;
  onSelectDistrict: (districtId: string) => void;
  onResetToState: () => void;
}

export function CountrySelector({
  countries,
  selectedCountryCode,
  onSelectCountry,
  onResetToGlobe,
  displayCurrency,
  onChangeCurrency,
  states,
  selectedStateId,
  onSelectState,
  districts,
  selectedDistrictId,
  onSelectDistrict,
  onResetToState,
}: CountrySelectorProps) {
  const showStateSelector = selectedCountryCode === 'IN' && states && states.length > 0;
  const showDistrictSelector =
    selectedCountryCode === 'IN' &&
    Boolean(selectedStateId) &&
    districts &&
    districts.length > 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
      <div className="space-y-1">
        <Label htmlFor="geo-country-select" className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
          Country / Boundaries
        </Label>
        <Select
          id="geo-country-select"
          value={selectedCountryCode ?? ''}
          onChange={(e) => {
            const val = e.target.value;
            if (!val) {
              onResetToGlobe();
            } else {
              onSelectCountry(val);
            }
          }}
        >
          <option value="">Global 3D View (Select Country)</option>
          {countries.map((country) => (
            <option key={country.iso2} value={country.iso2}>
              {country.name} {country.phaseSupported ? '· Phase 2 Active' : '· Phase 4 Planned'}
            </option>
          ))}
        </Select>
      </div>

      {showStateSelector && (
        <div className="space-y-1">
          <Label htmlFor="geo-state-select" className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            State / Union Territory
          </Label>
          <Select
            id="geo-state-select"
            value={selectedStateId ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              if (val) onSelectState(val);
            }}
          >
            <option value="">All India States ({states.length})</option>
            {states.map((st) => (
              <option key={st.id} value={st.id}>
                {st.name} {st.dataAvailable ? '· Sample Data' : '· Boundary Only'}
              </option>
            ))}
          </Select>
        </div>
      )}

      {showDistrictSelector && (
        <div className="space-y-1">
          <Label htmlFor="geo-district-select" className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
            District (Phase 2)
          </Label>
          <Select
            id="geo-district-select"
            value={selectedDistrictId ?? ''}
            onChange={(e) => {
              const val = e.target.value;
              if (!val) {
                onResetToState();
              } else {
                onSelectDistrict(val);
              }
            }}
          >
            <option value="">All Districts ({districts.length})</option>
            {districts.map((dist) => (
              <option key={dist.id} value={dist.id}>
                {dist.name} {dist.dataAvailable ? '· Sample Price' : '· Boundary Only'}
              </option>
            ))}
          </Select>
        </div>
      )}

      <div className="space-y-1">
        <Label htmlFor="geo-currency-select" className="text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
          Display Currency (Independent)
        </Label>
        <Select
          id="geo-currency-select"
          value={displayCurrency}
          onChange={(e) => onChangeCurrency(e.target.value as CurrencyCode)}
        >
          {AVAILABLE_DISPLAY_CURRENCIES.map((cur) => (
            <option key={cur.code} value={cur.code}>
              {cur.label}
            </option>
          ))}
        </Select>
      </div>
    </div>
  );
}
