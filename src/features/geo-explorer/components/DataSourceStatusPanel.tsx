import { useMemo, useState } from 'react';
import { CheckCircle2, Database, Download, ExternalLink } from 'lucide-react';
import { Badge } from '@/shared/ui';
import { cn } from '@/lib/utils';
import { getDataAuditSummary, getDataSourceRegistry } from '../services/propertyMetricsService';
import type { DataSourceRegistryEntry } from '../types/geographicTypes';

type RegistryFilter = 'all' | 'official' | 'market' | 'boundaries';

export function DataSourceStatusPanel() {
  const [filter, setFilter] = useState<RegistryFilter>('all');
  const [query, setQuery] = useState<string>('');

  const summary = useMemo(() => getDataAuditSummary(), []);
  const registry = useMemo(() => getDataSourceRegistry(), []);

  const filteredEntries = useMemo(() => {
    const q = query.trim().toLowerCase();
    return registry.filter((entry) => {
      if (filter === 'official' && (entry.dataKind !== 'official_reference' || entry.category === 'boundaries')) {
        return false;
      }
      if (filter === 'market' && entry.dataKind !== 'market_estimate') {
        return false;
      }
      if (filter === 'boundaries' && entry.category !== 'boundaries') {
        return false;
      }
      if (!q) return true;
      return (
        entry.name.toLowerCase().includes(q) ||
        entry.geographicScope.toLowerCase().includes(q) ||
        entry.authorityOrPublisher.toLowerCase().includes(q)
      );
    });
  }, [registry, filter, query]);

  const handleExportAuditJson = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const payload = {
      exportedAt: new Date().toISOString(),
      auditSummary: summary,
      sources: registry,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `propvalue-geo-sources-${summary.lastAuditDate}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Geographic Data Sources and Verification Management"
      className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            — Governance &amp; Provenance Registry
          </p>
          <h3 className="font-editorial text-xl sm:text-2xl text-[var(--text-primary)] mt-0.5 flex items-center gap-2">
            <Database className="h-5 w-5 text-[var(--brand-primary)]" />
            <span>Verified Data Sources &amp; Update Management</span>
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Official Stamp Duty, Registration &amp; CBIC GST schedules are tracked separately from
            indicative market property benchmarks.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExportAuditJson}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] cursor-pointer"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Export Audit JSON</span>
        </button>
      </div>

      {/* Coverage Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="glass-tile rounded-2xl p-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Official Tax Schedules
          </span>
          <p className="font-mono-num text-lg font-bold text-[var(--text-primary)] mt-0.5">
            {summary.verifiedTaxStates} / {summary.totalStates} States
          </p>
          <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
            + All-India CBIC GST 03/2019
          </span>
        </div>
        <div className="glass-tile rounded-2xl p-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Market Price Coverage
          </span>
          <p className="font-mono-num text-lg font-bold text-[var(--text-primary)] mt-0.5">
            {summary.marketPriceDistricts} Districts
          </p>
          <span className="text-[11px] text-[var(--text-secondary)]">
            {summary.cityHubsCount} City Hubs (Indicative)
          </span>
        </div>
        <div className="glass-tile rounded-2xl p-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Pending Regions
          </span>
          <p className="font-mono-num text-lg font-bold text-[var(--text-primary)] mt-0.5">
            {summary.pendingStates} States/UTs
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            Marked &ldquo;Data not available&rdquo;
          </span>
        </div>
        <div className="glass-tile rounded-2xl p-3">
          <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            Last Full Audit
          </span>
          <p className="font-mono-num text-lg font-bold text-[var(--text-primary)] mt-0.5 flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <span>{summary.lastAuditDate}</span>
          </p>
          <span className="text-[11px] text-[var(--text-secondary)]">
            {summary.officialPortalsCount} Official Gov Portals Linked
          </span>
        </div>
      </div>

      {/* Filters & Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'all', label: `All (${registry.length})` },
              { id: 'official', label: 'Official Gov Schedules' },
              { id: 'market', label: 'Market Benchmarks' },
              { id: 'boundaries', label: 'Geographic Boundaries' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={cn(
                'rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                filter === item.id
                  ? 'bg-[var(--brand-charcoal)] text-white'
                  : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search state, GST or authority..."
          aria-label="Search geographic data sources"
          className="h-9 min-w-[220px] rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
        />
      </div>

      {/* Registry Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
        {filteredEntries.map((entry: DataSourceRegistryEntry) => (
          <article
            key={entry.id}
            className="glass-tile rounded-2xl p-3.5 space-y-2 text-xs"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-[var(--text-primary)] leading-snug">
                  {entry.name}
                </p>
                <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                  {entry.authorityOrPublisher}
                </p>
              </div>
              <Badge
                variant={entry.dataKind === 'official_reference' ? 'success' : 'warning'}
              >
                {entry.dataKind === 'official_reference' ? 'Official Source' : 'Market Estimate'}
              </Badge>
            </div>

            <p className="text-[11px] text-[var(--text-secondary)]">{entry.coverageNote}</p>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2 text-[10px] text-[var(--text-muted)]">
              <span className="font-mono-num">
                Eff: {entry.effectiveDate} · Verified: {entry.lastVerifiedDate} ·{' '}
                {entry.reviewCadence}
              </span>
              <a
                href={entry.officialPortalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
              >
                <span>Portal</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
