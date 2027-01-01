import { ExternalLink } from 'lucide-react';
import { Badge } from '@/shared/ui';
import type { CurrencyCode } from '@/types/property';
import {
  formatGeoMonetaryValue,
  getMetricProvenanceLabel,
} from '../services/propertyMetricsService';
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
          Residential market benchmark is Data not available for {regionName}. Official guideline
          / circle rates are checked directly on the state registration portal.
        </p>
      </div>
    );
  }

  const avgMetric = dataset.averageResidentialPerSqft;
  const provenance = getMetricProvenanceLabel(avgMetric);

  return (
    <div className="space-y-3">
      <div className="glass-tile rounded-2xl p-4 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Average Residential Price / sq.ft
          </span>
          <Badge variant={provenance.variant}>{provenance.label}</Badge>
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
            <dt className="inline font-semibold text-[var(--text-primary)]">Last Verified: </dt>
            <dd className="inline font-mono-num">{avgMetric.lastVerifiedDate}</dd>
          </div>
        </dl>

        {dataset.officialGuidelinePortalUrl && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--surface-card)]/80 border border-[var(--border-subtle)] px-3 py-2 text-[11px]">
            <span className="text-[var(--text-secondary)]">
              {dataset.officialGuidelineNote ?? 'Check Official Guideline / Circle Rate:'}
            </span>
            <a
              href={dataset.officialGuidelinePortalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
            >
              <span>Official Portal</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            City Market Estimates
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
                    Verified {city.averagePerSqft.lastVerifiedDate}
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
        <span className="font-semibold text-[var(--text-primary)]">District Coverage: </span>
        {dataset.districtLevelNote}
      </div>
    </div>
  );
}
