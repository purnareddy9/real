import { cn } from '@/lib/utils';
import type { CurrencyCode } from '@/types/property';
import { formatGeoMonetaryValue } from '../services/propertyMetricsService';
import type {
  CityMarkerRecord,
  DistrictDirectoryItem,
} from '../types/geographicTypes';

interface DistrictMapProps {
  stateName: string;
  districts: readonly DistrictDirectoryItem[];
  selectedDistrictId: string | null;
  onSelectDistrict: (districtId: string) => void;
  cities: readonly CityMarkerRecord[];
  selectedCityId: string | null;
  onSelectCity: (city: CityMarkerRecord) => void;
  displayCurrency: CurrencyCode;
  isLoadingDistricts: boolean;
}

/**
 * Accessible & non-WebGL interactive district list and city marker bar.
 * Renders cleanly whenever a state is selected even if district geometry is unavailable or WebGL is disabled.
 */
export function DistrictMap({
  stateName,
  districts,
  selectedDistrictId,
  onSelectDistrict,
  cities,
  selectedCityId,
  onSelectCity,
  displayCurrency,
  isLoadingDistricts,
}: DistrictMapProps) {
  return (
    <div className="space-y-3">
      {cities.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Major City Markers in {stateName} ({cities.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {cities.map((city) => {
              const active = selectedCityId === city.id;
              return (
                <button
                  key={city.id}
                  type="button"
                  onClick={() => onSelectCity(city)}
                  className={cn(
                    'rounded-full px-3 py-1 text-xs font-semibold border transition-colors cursor-pointer',
                    active
                      ? 'bg-[var(--brand-charcoal)] text-white border-transparent'
                      : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--brand-primary)]'
                  )}
                >
                  {city.name} ·{' '}
                  <span className="font-mono-num">
                    {formatGeoMonetaryValue(city.averagePricePerSqftInr.value, displayCurrency)}/sqft
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Districts in {stateName} ({districts.length})
          </p>
          {isLoadingDistricts && (
            <span className="text-[11px] text-[var(--brand-primary)]">Loading districts…</span>
          )}
        </div>

        {districts.length === 0 && !isLoadingDistricts ? (
          <p className="text-xs text-[var(--text-secondary)]">
            District-level boundary data is unavailable for this region.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[240px] overflow-y-auto pr-1">
            {districts.map((dist) => {
              const active = selectedDistrictId === dist.id;
              return (
                <button
                  key={dist.id}
                  type="button"
                  onClick={() => onSelectDistrict(dist.id)}
                  className={cn(
                    'text-left rounded-xl px-3 py-2 border transition-colors cursor-pointer',
                    active
                      ? 'bg-[var(--brand-primary)]/12 border-[var(--brand-primary)]'
                      : 'bg-[var(--surface-card)]/90 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                      {dist.name}
                    </span>
                    <span className="font-mono-num text-[11px] text-[var(--text-secondary)] shrink-0">
                      {dist.avgPriceInr !== null
                        ? `${formatGeoMonetaryValue(dist.avgPriceInr, displayCurrency)}/sqft`
                        : 'Boundary only'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
