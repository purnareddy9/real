import * as React from 'react';
import { cn } from '@/lib/utils';

interface StatusBannerProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

const BANNER_STYLES: Record<NonNullable<StatusBannerProps['variant']>, string> = {
  info: 'border-[var(--brand-primary)]/25 bg-[var(--brand-primary)]/8 text-[var(--text-primary)]',
  success: 'border-emerald-500/35 bg-[var(--status-success-bg)] text-[var(--status-success)]',
  warning: 'border-amber-500/35 bg-[var(--status-warning-bg)] text-[var(--status-warning)]',
  danger: 'border-red-500/35 bg-[var(--status-danger-bg)] text-[var(--status-danger)]',
};

export function StatusBanner({
  variant = 'info',
  icon,
  children,
  action,
  className,
}: StatusBannerProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs',
        BANNER_STYLES[variant],
        className
      )}
    >
      <div className="flex items-center gap-2 min-w-0">
        {icon && <span className="shrink-0">{icon}</span>}
        <div className="min-w-0">{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
