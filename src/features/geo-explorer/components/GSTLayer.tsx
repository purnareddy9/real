import { ExternalLink } from 'lucide-react';
import { Badge } from '@/shared/ui';
import { formatGeoRateMetric } from '../services/propertyMetricsService';
import type { GstDataset, GstTreatmentRule } from '../types/geographicTypes';

interface GSTLayerProps {
  regionName: string;
  dataset: GstDataset | null;
}

function GstRuleCard({ rule }: { rule: GstTreatmentRule }) {
  return (
    <div className="glass-tile rounded-2xl p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--text-primary)]">{rule.category}</span>
        <div className="flex items-center gap-1.5">
          <Badge variant={rule.ratePercent.value === 0 ? 'success' : 'primary'}>
            {formatGeoRateMetric(rule.ratePercent)}
          </Badge>
          <Badge variant="neutral">
            {rule.itcAllowed ? 'ITC Available' : 'No ITC'}
          </Badge>
        </div>
      </div>

      <ul className="list-disc pl-4 space-y-1 text-[11px] text-[var(--text-secondary)]">
        {rule.eligibilityConditions.map((c) => (
          <li key={c}>{c}</li>
        ))}
      </ul>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-[var(--text-muted)] border-t border-[var(--border-subtle)] pt-1.5">
        <span>
          {rule.ratePercent.source} · Effective {rule.ratePercent.effectiveDate} · Verified{' '}
          {rule.ratePercent.lastVerifiedDate}
        </span>
        {rule.ratePercent.sourceUrl && (
          <a
            href={rule.ratePercent.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
          >
            <span>GST Council</span>
            <ExternalLink className="h-2.5 w-2.5" />
          </a>
        )}
      </div>
    </div>
  );
}

export function GSTLayer({ regionName, dataset }: GSTLayerProps) {
  if (!dataset) {
    return (
      <div className="glass-tile rounded-2xl p-4 space-y-2 border border-dashed border-[var(--border-strong)]">
        <span className="text-xs font-semibold text-[var(--text-primary)]">
          GST Rules ({regionName})
        </span>
        <p className="text-xs text-[var(--text-secondary)]">Data not available</p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
          Conditional Statutory GST (Never Single Flat Rate)
        </span>
        <Badge variant="success">Official Schedule · CBIC 03/2019</Badge>
      </div>

      <GstRuleCard rule={dataset.underConstructionNonAffordable} />
      <GstRuleCard rule={dataset.underConstructionAffordable} />
      <GstRuleCard rule={dataset.completedReadyToMove} />
      <GstRuleCard rule={dataset.resaleIndividual} />

      <div className="glass-tile rounded-xl p-3 space-y-1 text-[11px] text-[var(--text-secondary)]">
        {dataset.generalNotes.map((note) => (
          <p key={note}>• {note}</p>
        ))}
      </div>
    </div>
  );
}
