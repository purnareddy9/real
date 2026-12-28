import * as React from 'react';
import { cn } from '@/lib/utils';

interface KpiTileProps {
  label: string;
  value: React.ReactNode;
  sublabel?: React.ReactNode;
  variant?: 'glass' | 'charcoal';
  tone?: 'default' | 'primary' | 'success' | 'danger' | 'warning';
  className?: string;
}

const TONE_VALUE_CLASS: Record<NonNullable<KpiTileProps['tone']>, string> = {
  default: 'text-[var(--text-primary)]',
  primary: 'text-[var(--brand-primary)]',
  success: 'text-emerald-700 dark:text-emerald-400',
  danger: 'text-red-600/90 dark:text-rose-400',
  warning: 'text-amber-600/95 dark:text-amber-400',
};

/**
 * PropValue metric card preserving either the soft glass tile or dark charcoal highlight look.
 */
export function KpiTile({
  label,
  value,
  sublabel,
  variant = 'glass',
  tone = 'default',
  className,
}: KpiTileProps) {
  if (variant === 'charcoal') {
    return (
      <div className={cn('slate-dark-summary rounded-2xl p-4 space-y-1', className)}>
        <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300 block">
          {label}
        </span>
        <div className="font-editorial text-2xl sm:text-[1.7rem] font-semibold tabular-nums text-white leading-tight">
          {value}
        </div>
        {sublabel !== undefined && (
          <span className="text-[11px] text-slate-300 block">{sublabel}</span>
        )}
      </div>
    );
  }

  return (
    <div className={cn('glass-tile rounded-xl p-3.5 space-y-1', className)}>
      <span
        className={cn(
          'block text-[10px] font-semibold uppercase tracking-wider',
          tone === 'primary'
            ? 'text-[var(--brand-primary)]'
            : tone === 'success'
            ? 'text-emerald-700 dark:text-emerald-400'
            : 'text-[var(--text-muted)]'
        )}
      >
        {label}
      </span>
      <div className={cn('font-mono-num text-lg sm:text-xl font-bold', TONE_VALUE_CLASS[tone])}>
        {value}
      </div>
      {sublabel !== undefined && (
        <span className="block text-[11px] text-[var(--text-muted)]">{sublabel}</span>
      )}
    </div>
  );
}
