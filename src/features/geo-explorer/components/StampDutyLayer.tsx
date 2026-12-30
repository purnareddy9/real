import { Badge } from '@/shared/ui';
import { formatGeoRateMetric } from '../services/propertyMetricsService';
import type { StampDutyDataset } from '../types/geographicTypes';

interface StampDutyLayerProps {
  regionName: string;
  dataset: StampDutyDataset | null;
}

export function StampDutyLayer({ regionName, dataset }: StampDutyLayerProps) {
  if (!dataset) {
    return (
      <div className="glass-tile rounded-2xl p-4 space-y-2 border border-dashed border-[var(--border-strong)]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--text-primary)]">
            Stamp Duty ({regionName})
          </span>
          <Badge variant="neutral">Data not available</Badge>
        </div>
        <p className="text-xs text-[var(--text-secondary)]">
          Stamp duty schedule is Data not available in Phase 1 sample data for {regionName}.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div className="glass-tile rounded-2xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            State Stamp Duty Rates
          </span>
          <Badge variant="warning">SAMPLE DATA</Badge>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-[var(--surface-card)]/90 border border-[var(--border-subtle)] p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Standard Rate
            </span>
            <p className="font-mono-num text-xl font-bold text-[var(--text-primary)] mt-0.5">
              {formatGeoRateMetric(dataset.standardRatePercent)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-card)]/90 border border-[var(--border-subtle)] p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Female Buyer Rate
            </span>
            <p className="font-mono-num text-base font-semibold text-[var(--text-primary)] mt-1">
              {formatGeoRateMetric(dataset.femaleBuyerRatePercent)}
            </p>
          </div>
          <div className="rounded-xl bg-[var(--surface-card)]/90 border border-[var(--border-subtle)] p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Transfer Duty
            </span>
            <p className="font-mono-num text-base font-semibold text-[var(--text-primary)] mt-1">
              {formatGeoRateMetric(dataset.transferDutyPercent)}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 border-t border-[var(--border-subtle)] pt-2.5 text-[11px] text-[var(--text-secondary)]">
          <div>
            <dt className="inline font-semibold text-[var(--text-primary)]">Authority Ref: </dt>
            <dd className="inline">{dataset.governmentReferenceName}</dd>
          </div>
          <div>
            <dt className="inline font-semibold text-[var(--text-primary)]">Effective Date: </dt>
            <dd className="inline font-mono-num">{dataset.standardRatePercent.effectiveDate}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="inline font-semibold text-[var(--text-primary)]">Source &amp; Status: </dt>
            <dd className="inline">
              {dataset.standardRatePercent.source} (Verified: {dataset.standardRatePercent.lastVerifiedDate})
            </dd>
          </div>
        </dl>
      </div>

      <div className="glass-tile rounded-2xl p-4 space-y-2 text-xs">
        <h4 className="font-semibold text-[var(--text-primary)]">Applicable Conditions</h4>
        <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
          {dataset.conditions.map((cond) => (
            <li key={cond}>{cond}</li>
          ))}
        </ul>
        <h4 className="font-semibold text-[var(--text-primary)] pt-2">Exemptions &amp; Notes</h4>
        <ul className="list-disc pl-4 space-y-1 text-[var(--text-secondary)]">
          {dataset.exemptions.map((ex) => (
            <li key={ex}>{ex}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
