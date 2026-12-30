import { ChevronRight, Globe2, MapPin } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { GeoLevel } from '../types/geographicTypes';

interface GeographicBreadcrumbsProps {
  level: GeoLevel;
  countryName: string | null;
  stateName: string | null;
  onSelectGlobe: () => void;
  onSelectCountry: () => void;
}

export function GeographicBreadcrumbs({
  level,
  countryName,
  stateName,
  onSelectGlobe,
  onSelectCountry,
}: GeographicBreadcrumbsProps) {
  return (
    <nav
      aria-label="Geographic drill-down breadcrumbs"
      className="flex flex-wrap items-center gap-1.5 text-xs"
    >
      <button
        type="button"
        onClick={onSelectGlobe}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer',
          level === 'globe'
            ? 'bg-[var(--brand-charcoal)] text-white shadow-xs'
            : 'border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        )}
      >
        <Globe2 className="h-3.5 w-3.5" />
        <span>3D Globe</span>
      </button>

      {countryName && (
        <>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <button
            type="button"
            onClick={onSelectCountry}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold transition-colors cursor-pointer',
              level === 'country'
                ? 'bg-[var(--brand-charcoal)] text-white shadow-xs'
                : 'border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            )}
          >
            <span>{countryName}</span>
          </button>
        </>
      )}

      {stateName && (
        <>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--brand-primary)]/12 border border-[var(--brand-primary)]/25 px-3 py-1 font-semibold text-[var(--brand-primary)]">
            <MapPin className="h-3.5 w-3.5" />
            <span>{stateName}</span>
          </span>
        </>
      )}

      {level === 'state' && (
        <>
          <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
          <span className="rounded-full border border-dashed border-[var(--border-strong)] px-2.5 py-0.5 text-[11px] text-[var(--text-muted)]">
            Districts &amp; Cities (Phase 2)
          </span>
        </>
      )}
    </nav>
  );
}
