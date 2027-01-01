import { Filter } from 'lucide-react';
import { Input, Label } from '@/shared/ui';
import { cn } from '@/lib/utils';
import type { CurrencyCode } from '@/types/property';
import { formatGeoMonetaryValue } from '../services/propertyMetricsService';
import type { PriceRangeFilter } from '../types/geographicTypes';

interface PriceRangeFilterBarProps {
  filter: PriceRangeFilter;
  onChange: (next: PriceRangeFilter) => void;
  displayCurrency: CurrencyCode;
  matchingCount: number;
  totalTrackedLocalities: number;
}

const PRESET_RANGES: readonly {
  id: string;
  label: string;
  enabled: boolean;
  min: number;
  max: number;
}[] = [
  { id: 'all', label: 'All Rates', enabled: false, min: 4500, max: 15000 },
  { id: 'budget', label: '₹4.5k – ₹6.5k', enabled: true, min: 4500, max: 6500 },
  { id: 'mid', label: '₹6.5k – ₹9k', enabled: true, min: 6500, max: 9000 },
  { id: 'luxury', label: '₹9k – ₹15k+', enabled: true, min: 9000, max: 25000 },
];

export function PriceRangeFilterBar({
  filter,
  onChange,
  displayCurrency,
  matchingCount,
  totalTrackedLocalities,
}: PriceRangeFilterBarProps) {
  return (
    <div className="glass-tile rounded-2xl p-3.5 space-y-2.5 border border-[var(--border-subtle)]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
          <Filter className="h-3.5 w-3.5 text-emerald-600" />
          <span>Flat Budget Filter (Highlights Matching Areas in Green)</span>
        </div>

        {filter.enabled && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-600/12 border border-emerald-500/35 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {totalTrackedLocalities > 0
              ? `${matchingCount} of ${totalTrackedLocalities} areas in green`
              : `${matchingCount} regions in green`}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {PRESET_RANGES.map((preset) => {
            const isSelected =
              (!preset.enabled && !filter.enabled) ||
              (preset.enabled &&
                filter.enabled &&
                filter.minInrPerSqft === preset.min &&
                filter.maxInrPerSqft === preset.max);

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    enabled: preset.enabled,
                    minInrPerSqft: preset.min,
                    maxInrPerSqft: preset.max,
                  })
                }
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  isSelected
                    ? preset.enabled
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'bg-[var(--brand-charcoal)] text-white shadow-xs'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            <Label htmlFor="geo-budget-min" className="text-[11px] text-[var(--text-muted)]">
              Min (INR/sqft)
            </Label>
            <Input
              id="geo-budget-min"
              type="number"
              min={2000}
              max={50000}
              step={250}
              value={filter.minInrPerSqft}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isFinite(val)) return;
                onChange({
                  enabled: true,
                  minInrPerSqft: Math.max(0, val),
                  maxInrPerSqft: Math.max(val, filter.maxInrPerSqft),
                });
              }}
              className="!min-h-8 w-24 !py-1 !px-2 text-xs font-mono-num"
            />
          </div>
          <span className="text-[var(--text-muted)]">to</span>
          <div className="flex items-center gap-1.5">
            <Label htmlFor="geo-budget-max" className="text-[11px] text-[var(--text-muted)]">
              Max (INR/sqft)
            </Label>
            <Input
              id="geo-budget-max"
              type="number"
              min={2000}
              max={50000}
              step={250}
              value={filter.maxInrPerSqft}
              onChange={(e) => {
                const val = Number(e.target.value);
                if (!Number.isFinite(val)) return;
                onChange({
                  enabled: true,
                  minInrPerSqft: Math.min(filter.minInrPerSqft, val),
                  maxInrPerSqft: Math.max(0, val),
                });
              }}
              className="!min-h-8 w-24 !py-1 !px-2 text-xs font-mono-num"
            />
          </div>
          {displayCurrency !== 'INR' && (
            <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
              ({formatGeoMonetaryValue(filter.minInrPerSqft, displayCurrency)}–
              {formatGeoMonetaryValue(filter.maxInrPerSqft, displayCurrency)})
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
