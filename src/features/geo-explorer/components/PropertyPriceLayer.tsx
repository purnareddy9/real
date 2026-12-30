import { Badge } from '@/shared/ui';
import type { CurrencyCode } from '@/types/property';
import { formatGeoMonetaryValue } from '../services/propertyMetricsService';
import type { PropertyPriceDataset } from '../types/geographicTypes';

interface PropertyPriceLayerProps {
  regionName: string;
  dataset: PropertyPriceDataset | null;
  displayCurrency: CurrencyCode;
}

export function PropertyPriceLayer({
  regionName,
  dataset,
  displayCurrency,
}: PropertyPriceLayerProps) {
  if (!dataset) {
    return (
      <div className="glass-tile rounded-2xl p-4 space-y-2 border border-dashed border-[var(--border-strong)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Residential Price / sq.ft ({regionName})
          </span>
          <Badge variant="neutral">Data not available</Badge>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Data not available in Phase 1 sample dataset for {regionName}. Verified state-wise
          benchmarks roll out in Phase 3.
        </p>
      </div>
    );
  }

  const avgMetric = dataset.averageResidentialPerSqft;

  return (
    <div className="space-y-3">
      <div className="glass-tile rounded-2xl p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Average Residential Price / sq.ft
          </span>
          <Badge variant="warning">SAMPLE DATA</Badge>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {formatGeoMonetaryValue(avgMetric.value, displayCurrency)}
            <span className="text-xs font-normal text-[var(--text-muted)]"> / sq.ft</span>
          </p>
          <span className="font-mono-num text-xs text-[var(--text-secondary)]">
            Range:{' '}
            {dataset.minPerSqft !== null && dataset.maxPerSqft !== null
              ? `${formatGeoMonetaryValue(dataset.minPerSqft, displayCurrency)} – ${formatGeoMonetaryValue(dataset.maxPerSqft, displayCurrency)}`
              : 'Data not available'}
          </span>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-[11px] text-[var(--text-secondary)]">
          <div>
            <dt className="inline font-semibold text-[var(--text-primary)]">Scope: </dt>
            <dd className="inline">{avgMetric.geographicScope}</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-[var(--text-primary)]">Source: </dt>
            <dd className="inline">{avgMetric.source}</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-[var(--text-primary)]">Effective: </dt>
            <dd className="inline font-mono-num">{avgMetric.effectiveDate}</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-[var(--text-primary)]">Last Updated: </dt>
            <dd className="inline font-mono-num">{avgMetric.lastVerifiedDate}</dd>
          </div>
        </dl>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Major Cities (Sample Estimates)
          </h4>
          <span className="text-[11px] text-[var(--text-muted)]">
            Display: {displayCurrency}
          </span>
        </div>
        {dataset.cityPrices.length === 0 ? (
          <p className="text-xs text-[var(--text-secondary)]">Data not available</p>
        ) : (
          <div className="space-y-2">
            {dataset.cityPrices.map((city) => (
              <div
                key={city.city}
                className="glass-tile rounded-xl px-3.5 py-2.5 flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    {city.city}
                  </span>
                  <span className="font-mono-num text-sm font-bold text-[var(--brand-primary)]">
                    {formatGeoMonetaryValue(city.averagePerSqft.value, displayCurrency)}/sqft
                  </span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
                  <span>
                    Range:{' '}
                    {city.minPerSqft !== null && city.maxPerSqft !== null
                      ? `${formatGeoMonetaryValue(city.minPerSqft, displayCurrency)} – ${formatGeoMonetaryValue(city.maxPerSqft, displayCurrency)}`
                      : 'Data not available'}
                  </span>
                  <span className="font-mono-num">
                    {city.averagePerSqft.lastVerifiedDate}
                  </span>
                </div>
                {city.trendNote && (
                  <p className="text-[11px] text-[var(--text-secondary)]">{city.trendNote}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="glass-tile rounded-xl p-3 border border-dashed border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
        <span className="font-semibold text-[var(--text-primary)]">District-Level Data: </span>
        {dataset.districtPricesAvailable
          ? `Phase 2 Sample Active — ${dataset.districtLevelNote}`
          : `Data not available in Phase 2 — ${dataset.districtLevelNote}`}
      </div>
    </div>
  );
}
